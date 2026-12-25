import './ui/fonts.css';
import './ui/style.css';
import { PALACE_GARDEN } from './data/arena.ts';
import { BOT_SKILLS, type Difficulty } from './data/bots.ts';
import { GENERALS } from './data/generals.ts';
import { RULES, TICKS_PER_SECOND } from './data/rules.ts';
import { TEXTS } from './data/texts.ts';
import { botInput, createBot, type BotMind } from './sim/bots.ts';
import { bulletOf, createMatch, step } from './sim/match.ts';
import { buildGrid } from './sim/navigation.ts';
import type { Input, MatchState } from './sim/types.ts';
import { Controls } from './ui/controls.ts';
import { positionsOf, Renderer } from './ui/render.ts';
import { Screens, type Choice } from './ui/screens.ts';
import { Sound } from './ui/sound.ts';

const HUMAN = 0;
const NOBODY = -1;
const TICK_MS = 1000 / TICKS_PER_SECOND;
const HUD_HEIGHT = 60;
const SAVE_KEY = 'jeden-naboj:1';

const canvas = document.querySelector<HTMLCanvasElement>('#arena')!;
const grid = buildGrid(PALACE_GARDEN);
const renderer = new Renderer(canvas, PALACE_GARDEN);
const controls = new Controls(canvas);
const sound = new Sound();
const saved = loadChoice();
const choice: Choice = saved.choice;
sound.muted = saved.muted;

let mode: 'menu' | 'play' | 'paused' | 'results' = 'menu';
let state: MatchState;
let previous: ReturnType<typeof positionsOf>;
let minds: BotMind[] = [];
/** cast[gracz] to numer generała. Człowiek jest zawsze graczem 0. */
let cast: number[] = [];
let tipsLeft = 2;
let tipShown = false;
let lastSecond = -1;
let carry = 0;
let lastFrame = performance.now();
let freeze = 0;

const screens = new Screens(document.querySelector('#ui')!, choice, sound.muted, {
  onPlay: startMatch,
  onMenu: openMenu,
  onPause: pause,
  onResume: resume,
  onMute: () => {
    sound.muted = !sound.muted;
    saveChoice();
    return sound.muted;
  },
  onChoice: saveChoice,
});

function loadChoice(): { choice: Choice; muted: boolean } {
  const fallback = { choice: { general: 0, difficulty: 'normal' as Difficulty }, muted: false };
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null') as Record<string, unknown> | null;
    if (!raw) return fallback;
    const general = Number(raw.general);
    const difficulty = String(raw.difficulty);
    return {
      choice: {
        general: Number.isInteger(general) && general in GENERALS ? general : 0,
        difficulty: Object.hasOwn(BOT_SKILLS, difficulty) ? (difficulty as Difficulty) : 'normal',
      },
      muted: raw.muted === true,
    };
  } catch {
    return fallback;
  }
}

function saveChoice(): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...choice, muted: sound.muted }));
  } catch {
    // Bez pamięci przeglądarki gra działa tak samo, tylko nie pamięta wyboru.
  }
}

function newMatch(difficulty: Difficulty): void {
  const seed = Math.floor(Math.random() * 2 ** 31);
  state = createMatch(PALACE_GARDEN, GENERALS.length, seed);
  previous = positionsOf(state);
  minds = state.players.map((p) => createBot(BOT_SKILLS[difficulty], seed + 31 * (p.id + 1)));
  cast = GENERALS.map((_, i) => i).filter((i) => i !== choice.general);
  cast.unshift(choice.general);
  renderer.reset();
  carry = 0;
  freeze = 0;
  lastSecond = -1;
}

function openMenu(): void {
  mode = 'menu';
  controls.active = false;
  newMatch('normal');
  // Za kurtyną boty grają same, bez odliczania.
  while (state.phase === 'countdown') step(state, [], PALACE_GARDEN);
  previous = positionsOf(state);
  screens.showMenu();
}

function startMatch(): void {
  sound.unlock();
  newMatch(choice.difficulty);
  mode = 'play';
  controls.clear();
  controls.active = true;
  screens.closeCurtain();
  screens.setPlaying(true);
}

function pause(): void {
  if (mode !== 'play') return;
  mode = 'paused';
  controls.active = false;
  controls.clear();
  document.body.classList.remove('aiming');
  screens.showPause();
}

function resume(): void {
  if (mode !== 'paused') return;
  mode = 'play';
  controls.clear();
  controls.active = true;
  screens.closeCurtain();
}

function humanInput(): Input {
  const move = controls.move();
  const me = state.players[HUMAN]!;
  const aim = controls.pointer.seen
    ? renderer.screenToAim(controls.pointer.x, controls.pointer.y)
    : { x: me.x + me.aimX * 100, y: me.y + me.aimY * 100 };
  return { moveX: move.x, moveY: move.y, aimX: aim.x, aimY: aim.y, fire: controls.takeFire(), charge: controls.takeCharge() };
}

function advance(): void {
  const withHuman = mode === 'play';
  previous = positionsOf(state);
  const inputs = minds.map((mind, id) => (withHuman && id === HUMAN ? humanInput() : botInput(mind, state, id, grid)));
  step(state, inputs, PALACE_GARDEN);
  renderer.onEvents(state.events, state, cast);

  if (!withHuman) {
    if (state.phase === 'over' && mode === 'menu') openQuietRematch();
    return;
  }
  sound.onEvents(state.events, state, HUMAN);
  screens.onEvents(state.events, cast, HUMAN);
  if (state.events.some((e) => e.type === 'hit' && (e.shooter === HUMAN || e.victim === HUMAN))) freeze = 70;
  if (state.phase === 'over') {
    mode = 'results';
    controls.active = false;
    controls.clear();
    screens.showResults(state, cast, HUMAN);
  }
}

function openQuietRematch(): void {
  newMatch('normal');
  while (state.phase === 'countdown') step(state, [], PALACE_GARDEN);
  previous = positionsOf(state);
}

function updateHud(): void {
  const seconds = Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND);
  const inCountdown = state.phase === 'countdown';
  const sinceStart = RULES.matchTicks - (state.phaseEndsAt - state.tick);
  if (inCountdown) screens.announce(String(seconds));
  else screens.announce(sinceStart < TICKS_PER_SECOND * 0.8 ? TEXTS.go : '');
  if (seconds !== lastSecond && (inCountdown || seconds <= 10)) sound.tick(!inCountdown && seconds <= 3);
  lastSecond = seconds;

  const me = state.players[HUMAN]!;
  const empty = !inCountdown && me.alive && !bulletOf(state, HUMAN);
  if (empty && !tipShown && tipsLeft > 0) {
    tipShown = true;
    tipsLeft--;
  } else if (!empty) tipShown = false;
  screens.update(state, cast, HUMAN, inCountdown ? RULES.matchTicks / TICKS_PER_SECOND : seconds, tipShown);
}

function frame(now: number): void {
  const elapsed = Math.min(100, now - lastFrame);
  lastFrame = now;
  // Krótkie zatrzymanie po trafieniu, żeby było czuć, że weszło.
  const held = Math.min(freeze, elapsed);
  freeze -= held;
  const running = mode === 'menu' || mode === 'play';
  if (running) {
    carry += elapsed - held;
    while (carry >= TICK_MS && (mode === 'menu' || mode === 'play')) {
      carry -= TICK_MS;
      advance();
    }
  }
  if (mode === 'play') updateHud();
  document.body.classList.toggle('aiming', mode === 'play');
  renderer.draw({
    state,
    previous,
    alpha: running ? carry / TICK_MS : 1,
    time: now,
    dt: mode === 'paused' ? 0 : (elapsed - held) / 1000,
    cast,
    human: mode === 'menu' ? NOBODY : HUMAN,
    pointer: mode === 'play' && controls.pointer.seen ? renderer.screenToAim(controls.pointer.x, controls.pointer.y) : null,
  });
  requestAnimationFrame(frame);
}

function resize(): void {
  renderer.resize(innerWidth, innerHeight, HUD_HEIGHT, Math.min(2, devicePixelRatio || 1));
}

const calm = matchMedia('(prefers-reduced-motion: reduce)');
renderer.calm = calm.matches;
calm.addEventListener('change', () => (renderer.calm = calm.matches));
addEventListener('resize', resize);
addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => document.hidden && pause());
addEventListener('keydown', (e) => {
  if (e.code !== 'Escape') return;
  if (mode === 'play') pause();
  else if (mode === 'paused') resume();
});

resize();
openMenu();
requestAnimationFrame(frame);
