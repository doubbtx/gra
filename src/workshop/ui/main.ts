import type { Difficulty } from '../../data/bots.ts';
import { company, GENERALS, rivals } from '../../data/generals.ts';
import { openRound, resultOf, type MinigameResult, type Minigame, type OpenMinigame, type Party } from '../../game/minigame.ts';
import type { Round } from '../../net/round.ts';
import { portraits } from '../../ui/figure.ts';
import { Announcer } from '../../ui/announcer.ts';
import { Ending } from '../../ui/ending.ts';
import { Voices } from '../../portrait/ui/voices.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { PARTS } from '../data/parts.ts';
import { WORKSHOP } from '../sim/online.ts';
import type { Input, WorkshopState } from '../sim/types.ts';
import { bayOf, IDLE_INPUT, placesOf, spotsOf, TARGET } from '../sim/workshop.ts';
import { Controls } from './controls.ts';
import { Hud } from './hud.ts';
import type { Choice } from '../../ui/cards.ts';
import { partIcons } from './icons.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { World } from './world.ts';

const TICK_MS = 1000 / TICKS_PER_SECOND;
const SAVE_KEY = 'warsztat:1';

/** Warsztat jako część gry. */
export const openWorkshop: OpenMinigame = (stage) => {
  stage.innerHTML = `<style>${css}</style><canvas id="garage"></canvas><div id="ui"></div>`;
  const canvas = stage.querySelector<HTMLCanvasElement>('#garage')!;
  const world = openWorld();
  const choice = loadChoice();
  const sound = new Sound();
  const voices = new Voices((text, general) => {
    if (mode !== 'menu') sound.say(text, general, 0.7, 0, general === cast[human]);
  });
  const announcer = new Announcer((line) => sound.announce(line));

  let mode: 'off' | 'menu' | 'play' | 'paused' | 'results' = 'off';
  /** Partia zlecona przez resztę gry i miejsce, w które oddajemy jej wynik. Null, gdy minigra działa sama. */
  let order: { party: Party; done: (result: MinigameResult | null) => void } | null = null;
  let round: Round<WorkshopState, Input>;
  /** Numer gracza przy tym komputerze. */
  let human = 0;
  let state: WorkshopState;
  /** cast[gracz] to numer generała. */
  let cast: number[] = [];
  let carry = 0;
  let lastFrame = 0;
  let awake = false;

  const hud = new Hud(stage.querySelector('#ui')!, choice, portraits(world.art), partIcons(), {
    onPlay: startGame,
    onLeave: () => leave(mode === 'results' ? resultOf(WORKSHOP, state) : null),
    onMenu: openMenu,
    onResume: resume,
    onChoice: saveChoice,
  });
  const ending = new Ending(stage.querySelector('#ui')!, sound, announcer);
  const controls = new Controls(canvas);
  controls.onRelease = pause;

  function openWorld(): World {
    try {
      return new World(canvas);
    } catch (error) {
      const message = document.createElement('p');
      message.className = 'broken';
      message.textContent = TEXTS.no3d;
      stage.append(message);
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

  function ownParty(difficulty: Difficulty): Party {
    return { cast: [choice.general, ...rivals(choice.general, company.rivals)], seed: Math.floor(Math.random() * 2 ** 31), difficulty };
  }

  function newGame(party: Party): void {
    cast = [...party.cast];
    round = openRound(WORKSHOP, party, 'workshop');
    ({ state, me: human } = round);
    controls.clear();
    carry = 0;
    voices.reset();
    announcer.reset(human, sound);
    ending.reset();
    world.reset(cast, state, human);
    face();
  }

  function openMenu(): void {
    mode = 'menu';
    controls.release();
    newGame(ownParty('easy'));
    hud.setPlaying(false);
    hud.cards.showMenu();
    wake();
  }

  function startGame(): void {
    newGame(order?.party ?? ownParty(choice.difficulty));
    sound.unlock(cast, human);
    announcer.say('start', 'workshop');
    mode = 'play';
    controls.active = true;
    controls.capture();
    hud.cards.close();
    hud.setPlaying(true);
    wake();
  }

  function leave(result: MinigameResult | null): void {
    mode = 'off';
    controls.release();
    const done = order?.done;
    order = null;
    hud.cards.linked = false;
    done?.(result);
  }

  function pause(): void {
    if (mode !== 'play') return;
    mode = 'paused';
    controls.release();
    hud.cards.showPause(round.live);
  }

  function resume(): void {
    if (mode !== 'paused') return;
    mode = 'play';
    controls.active = true;
    controls.capture();
    hud.cards.close();
  }

  /** Na początku rundy gracz patrzy na swój pojazd. */
  function face(): void {
    const p = state.players[human]!;
    const bay = bayOf(state, human);
    controls.yaw = Math.atan2(bay.x - p.x, bay.y - p.y);
    controls.pitch = -0.28;
  }

  const aim = () => (state.phase === 'play' ? world.targetAt(state, human, controls.yaw, controls.pitch) : TARGET.none);

  function advance(now: number): void {
    // W menu gra sam bot. Kto otworzył pauzę w partii ze znajomymi, ten tylko patrzy.
    const events = round.advance(mode === 'play' ? controls.read(aim()) : mode === 'paused' ? IDLE_INPUT : null);
    state = round.state;
    world.onEvents(events, state, human);
    if (mode === 'menu') {
      if (state.phase === 'over') newGame(ownParty('easy'));
      return;
    }
    sound.onEvents(events, human, state, controls.yaw);
    sound.walk(state, human);
    hud.onEvents(events, state, cast, human);
    for (const e of events) {
      if (e.type === 'rush') announcer.say('workshopOut');
      if (e.type === 'round') face();
    }
    // Ręka zmienia robotę razem z graczem. Gdy ktoś go odgoni, mysz znów obraca głową.
    const { job } = state.players[human]!;
    const task = state.phase !== 'play' ? null : job?.kind === 'burst' ? 'pump' : job?.kind === 'work' ? PARTS[spotsOf(state)[job.slot]!.type]!.task : null;
    if (task === 'turn') sound.spin(turned());
    controls.begin(task);
    if (task && controls.task && job?.kind === 'work' && state.tick < job.wait) controls.pull = 0;
    const left = state.phaseEndsAt - state.tick;
    ending.watch(state.phase === 'play' ? { left, whole: RULES.playTicks, last: state.round === RULES.rounds - 1 } : null);
    if (state.phase === 'countdown' && left > 0 && left % TICKS_PER_SECOND === 0) sound.tick(left === TICKS_PER_SECOND);
    if (state.phase === 'over') {
      mode = 'results';
      controls.release();
      hud.showResults(state, cast, human);
      voices.reset();
      voices.win(cast[winner()]!, now);
    }
  }

  /** O ile radianów przekręciła się właśnie część. */
  let last = 0;
  function turned(): number {
    const { job } = state.players[human]!;
    const tight = job?.kind === 'work' ? state.cars[human]!.slots[job.slot]!.tight : 0;
    const by = Math.max(0, tight - last) * RULES.turn.full;
    last = tight;
    return by < 1 ? by : 0;
  }

  const winner = (): number => placesOf(state).indexOf(1);

  function show(alpha: number, target: number): void {
    const { socket, pull, yaw } = controls;
    if (mode === 'play') hud.update(state, cast, human, target, alpha, { socket, pull, home: world.homeward(state, human, yaw), way: world.way(state, human, yaw) });
    hud.label(state, cast, human, (player) => world.overHead(player));
    canvas.classList.toggle('hands', mode === 'play');
  }

  function frame(now: number): void {
    if (mode === 'off') {
      awake = false;
      return;
    }
    const elapsed = Math.min(100, now - lastFrame);
    lastFrame = now;
    // Partia przez internet nie czeka, aż ktoś zamknie menu.
    const running = () => mode === 'menu' || mode === 'play' || (mode === 'paused' && round.live);
    if (running()) {
      carry += elapsed * round.rate;
      while (carry >= TICK_MS && running()) {
        carry -= TICK_MS;
        advance(now);
      }
    }
    // Wyniki leżą na ostatnim obrazku z gry, więc świat już się nie rusza.
    if (mode === 'results') {
      awake = false;
      return;
    }
    const playing = mode === 'play' || mode === 'paused';
    const alpha = running() ? carry / TICK_MS : 1;
    const { yaw, pitch, pull, socket } = controls;
    const target = playing ? aim() : TARGET.none;
    world.render({ state, human, alpha, time: now, dt: mode === 'paused' && !round.live ? 0 : elapsed / 1000, playing, yaw, pitch, target, pull, socket });
    if (playing) show(alpha, target);
    requestAnimationFrame(frame);
  }

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const applyCalm = () => (world.calm = calm.matches);
  applyCalm();
  calm.addEventListener('change', applyCalm);
  const resize = () => {
    world.resize(innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1));
  };
  addEventListener('resize', () => mode !== 'off' && mode !== 'results' && resize());
  addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => document.hidden && pause());
  addEventListener('keydown', (e) => {
    if (e.code === 'Escape') mode === 'paused' ? resume() : pause();
    if (e.code === 'KeyM' && mode !== 'off') {
      sound.muted = !sound.muted;
      if (mode === 'play') hud.tell(sound.muted ? TEXTS.soundOff : TEXTS.soundOn);
    }
  });

  /** Włącza rysowanie, jeśli stało. */
  function wake(): void {
    resize();
    if (awake) return;
    awake = true;
    lastFrame = performance.now();
    requestAnimationFrame(frame);
  }

  const game: Minigame = {
    menu: openMenu,
    stop: () => order && leave(null),
    play: (party) =>
      new Promise((done) => {
        order = { party, done };
        hud.cards.linked = true;
        startGame();
      }),
  };
  return game;
};
