import '../../ui/fonts.css';
import './style.css';
import { GENERALS } from '../../data/generals.ts';
import { portraits } from '../../ui/figure.ts';
import { BOT_SKILLS, type Difficulty } from '../data/bots.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { WINTER_RANGE } from '../data/track.ts';
import { botInput, createBot, type BotMind } from '../sim/bots.ts';
import { createRun, IDLE_INPUT, mayBuild, results, step } from '../sim/race.ts';
import { buildWay } from '../sim/track.ts';
import type { GameEvent, Input, RunState, TrapKind } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { Hud, type Choice } from './hud.ts';
import { generalOf, positionsOf, World, type Positions, type View } from './world.ts';

const HUMAN = 0;
const NOBODY = -1;
const TICK_MS = 1000 / TICKS_PER_SECOND;
const SAVE_KEY = 'tor-pulapek:1';
/** Po biegu kamera jeszcze chwilę stoi na mecie, żeby było widać, które to miejsce. */
const FINISH_LOOK_TICKS = 45;

const canvas = document.querySelector<HTMLCanvasElement>('#track')!;
await document.fonts.load('800 60px Rubik', 'META ąęśćżźńół').catch(() => []);
const world = openWorld();
const way = buildWay(WINTER_RANGE);
const controls = new Controls(canvas);
const choice = loadChoice();

let mode: 'menu' | 'play' | 'paused' | 'results' = 'menu';
let state: RunState;
let previous: Positions;
let minds: BotMind[] = [];
/** cast[gracz] to numer generała. Człowiek jest zawsze graczem 0. */
let cast: number[] = [];
let carry = 0;
let lastFrame = performance.now();

const hud = new Hud(document.querySelector('#ui')!, choice, portraits(world.art).hats, {
  onPlay: startGame,
  onMenu: openMenu,
  onResume: resume,
  onChoice: saveChoice,
});

function openWorld(): World {
  try {
    return new World(canvas, WINTER_RANGE);
  } catch (error) {
    const message = document.createElement('p');
    message.className = 'broken';
    message.textContent = TEXTS.no3d;
    document.body.append(message);
    throw error;
  }
}

function loadChoice(): Choice {
  const choice: Choice = { general: 0, difficulty: 'normal' };
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null') as Record<string, unknown> | null;
    if (raw && Number.isInteger(raw.general) && Number(raw.general) in GENERALS) choice.general = Number(raw.general);
    if (raw && Object.hasOwn(BOT_SKILLS, String(raw.difficulty))) choice.difficulty = raw.difficulty as Difficulty;
  } catch {
    // Uszkodzony zapis: zostaje wybór domyślny.
  }
  return choice;
}

function saveChoice(): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(choice));
  } catch {
    // Bez pamięci przeglądarki gra działa tak samo, tylko nie pamięta wyboru.
  }
}

function newGame(difficulty: Difficulty): void {
  const seed = Math.floor(Math.random() * 2 ** 31);
  state = createRun(WINTER_RANGE, GENERALS.length, seed);
  previous = positionsOf(state);
  minds = state.players.map((p) => createBot(BOT_SKILLS[difficulty], seed + 31 * (p.id + 1)));
  cast = GENERALS.map((_, i) => i).filter((i) => i !== choice.general);
  cast.unshift(choice.general);
  carry = 0;
  world.reset();
}

function openMenu(): void {
  mode = 'menu';
  controls.active = false;
  newGame('normal');
  hud.showMenu();
}

function startGame(): void {
  newGame(choice.difficulty);
  mode = 'play';
  controls.clear();
  controls.active = true;
  hud.closePanel();
  hud.setPlaying(true);
}

function pause(): void {
  if (mode !== 'play') return;
  mode = 'paused';
  controls.active = false;
  hud.showPause();
}

function resume(): void {
  if (mode !== 'paused') return;
  mode = 'play';
  controls.clear();
  controls.active = true;
  hud.closePanel();
}

/** Kamera pokazuje cały tor, gdy gracz ma co stawiać albo czeka na resztę. */
function planning(): boolean {
  const me = state.players[HUMAN]!;
  if (mode !== 'play') return false;
  if (state.phase === 'build') return true;
  return state.phase === 'race' && me.finishedAt >= 0 && state.tick - me.finishedAt > FINISH_LOOK_TICKS && state.round < RULES.rounds - 1;
}

function aim(): { kind: TrapKind; col: number; row: number } | null {
  const me = state.players[HUMAN]!;
  if (!planning() || !me.hand || !mayBuild(state, me)) return null;
  const cell = world.cellAt(controls.cursor.x, controls.cursor.y);
  return cell ? { kind: me.hand, ...cell } : { kind: me.hand, col: me.aimCol, row: me.aimRow };
}

function humanInput(): Input {
  const click = controls.takeClick();
  const target = aim();
  if (target) return { ...IDLE_INPUT, col: target.col, row: target.row, place: click };
  if (state.phase !== 'race') return IDLE_INPUT;
  const move = controls.move();
  return { ...IDLE_INPUT, moveX: move.x, moveY: move.y, jump: controls.jump(), shove: click };
}

function advance(now: number): void {
  const withHuman = mode === 'play';
  previous = positionsOf(state);
  step(state, minds.map((mind, id) => (withHuman && id === HUMAN ? humanInput() : botInput(mind, state, id, WINTER_RANGE, way))), WINTER_RANGE);
  world.onEvents(state.events, state, now);
  if (!withHuman) {
    if (state.phase === 'over' && mode === 'menu') newGame('normal');
    return;
  }
  for (const event of state.events) onHumanEvent(event);
  if (state.phase === 'over') {
    mode = 'results';
    controls.active = false;
    hud.showResults(state, cast, HUMAN);
  }
}

function onHumanEvent(e: GameEvent): void {
  if (e.type === 'finish' && e.player === HUMAN) hud.tell(TEXTS.finished(e.place));
  if (e.type === 'raceOver' && state.players[HUMAN]!.finishedAt < 0) hud.tell(TEXTS.outOfTime);
  if (e.type === 'refused' && e.player === HUMAN) hud.tell(TEXTS.refused);
  if (e.type === 'ditch' && e.player === HUMAN) hud.tell(TEXTS.ditch);
  if (e.type !== 'caught') return;
  if (e.victim === HUMAN) {
    const { name } = TEXTS.traps[e.kind];
    const owner = generalOf(cast, e.owner).name;
    const line = e.kind === 'ice' ? TEXTS.caughtByIce : e.kind === 'wire' ? TEXTS.caughtByWire : TEXTS.caughtBy;
    hud.tell(e.owner === HUMAN ? TEXTS.caughtByOwn(name) : line(name, owner));
  } else if (e.owner === HUMAN) hud.tell(TEXTS.scored(generalOf(cast, e.victim).nameAcc, e.points));
}

function updateHud(): void {
  const left = Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND);
  const sinceGo = RULES.raceTicks - (state.phaseEndsAt - state.tick);
  if (state.phase === 'countdown') hud.announce(String(left));
  else hud.announce(state.phase === 'race' && sinceGo < TICKS_PER_SECOND * 0.7 ? TEXTS.go : '');
  hud.update(state, cast, HUMAN, state.phase === 'countdown' ? RULES.raceTicks / TICKS_PER_SECOND : left);
  const me = state.players[HUMAN]!;
  const plan = planning();
  hud.showHand(plan ? me.hand : null, plan && !me.hand);
}

function currentView(): View {
  if (mode === 'results') return { kind: 'finish', player: results(state).places.indexOf(1) };
  if (mode === 'menu') {
    // W menu kamera biegnie za tym, kto prowadzi, ale jeszcze nie dobiegł.
    const runners = state.players.filter((p) => p.finishedAt < 0);
    if (state.phase === 'build' || !runners.length) return { kind: 'plan' };
    return { kind: 'chase', player: runners.reduce((a, b) => (b.x > a.x ? b : a)).id };
  }
  return planning() ? { kind: 'plan' } : { kind: 'chase', player: HUMAN };
}

function frame(now: number): void {
  const elapsed = Math.min(100, now - lastFrame);
  lastFrame = now;
  const running = () => mode === 'menu' || mode === 'play';
  if (running()) {
    carry += elapsed;
    while (carry >= TICK_MS && running()) {
      carry -= TICK_MS;
      advance(now);
    }
  }
  if (mode === 'play') updateHud();
  world.render({
    state,
    previous,
    alpha: running() ? carry / TICK_MS : 1,
    time: now,
    dt: mode === 'paused' ? 0 : elapsed / 1000,
    cast,
    human: mode === 'menu' ? NOBODY : HUMAN,
    view: currentView(),
    aim: aim(),
    covered: mode !== 'play' && innerWidth > 900 ? 540 / innerWidth : 0,
    lift: hud.lift,
  });
  requestAnimationFrame(frame);
}

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const applyCalm = () => (world.calm = calm.matches);
applyCalm();
calm.addEventListener('change', applyCalm);
const resize = () => {
  world.resize(innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1));
  hud.measure();
};
addEventListener('resize', resize);
addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => document.hidden && pause());
addEventListener('keydown', (e) => e.code === 'Escape' && (mode === 'paused' ? resume() : pause()));

resize();
openMenu();
requestAnimationFrame(frame);
