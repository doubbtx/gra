import type { Difficulty } from '../../data/bots.ts';
import { GENERALS, OWN, rivals } from '../../data/generals.ts';
import { openRound, type Minigame, type OpenMinigame, type Party } from '../../game/minigame.ts';
import type { Round } from '../../net/round.ts';
import { portraits } from '../../ui/figure.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { VEHICLES } from '../data/vehicles.ts';
import { RALLY, TRACK } from '../sim/online.ts';
import { IDLE_INPUT, lapOf, placesOf, speedOf } from '../sim/race.ts';
import type { GameEvent, Input, RallyState } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { Hud, type Choice } from './hud.ts';
import { Overlay } from './overlay.ts';
import { Sound } from './sound.ts';
import { Voices } from './speech.ts';
import css from './style.css?inline';
import { positionsOf, World, type Positions } from './world.ts';

const NOBODY = -1;
const TICK_MS = 1000 / TICKS_PER_SECOND;
const SAVE_KEY = 'rajd:1';
/** Tak długo po starcie widać podpowiedź. */
const HINT_TICKS = 7 * TICKS_PER_SECOND;
/** Po tylu tickach jazdy pod prąd gra każe zawrócić. */
const WRONG_WAY_TICKS = 45;

/** Rajd jako część gry. */
export const openRally: OpenMinigame = (stage) => {
  stage.innerHTML = `<style>${css}</style><canvas id="range"></canvas><canvas id="above"></canvas><div id="ui"></div>`;
  const canvas = stage.querySelector<HTMLCanvasElement>('#range')!;
  const world = openWorld();
  const overlay = new Overlay(stage.querySelector<HTMLCanvasElement>('#above')!, TRACK);
  const controls = new Controls(canvas);
  const choice = loadChoice();
  const sound = new Sound();
  const voices = new Voices(({ player, text }) => {
    if (mode === 'menu') return;
    // Jedyne miejsce, w którym dymek wywołuje głos.
    sound.say(text, cast[player]!, player === human || state.phase === 'over' ? 0.75 : 0.5, 0, player === human);
  });

  let mode: 'off' | 'menu' | 'play' | 'paused' | 'results' = 'off';
  /** Partia zlecona przez resztę gry i miejsce, w które oddajemy jej wynik. Null, gdy minigra działa sama. */
  let order: { party: Party; done: (places: number[] | null) => void } | null = null;
  let round: Round<RallyState, Input>;
  /** Numer gracza przy tym komputerze. */
  let human = 0;
  let state: RallyState;
  let previous: Positions;
  /** cast[gracz] to numer generała. */
  let cast: number[] = [];
  /** W garażu: oglądany pojazd i czy gracz już go wziął. */
  let pick = 0;
  let taking = false;
  let wrongWay = 0;
  let wasFull = false;
  let carry = 0;
  let lastFrame = 0;
  let awake = false;

  const hud = new Hud(stage.querySelector('#ui')!, choice, portraits(world.art).hats, {
    onPlay: startGame,
    onLeave: () => leave(mode === 'results' ? placesOf(state) : null),
    onMenu: openMenu,
    onResume: resume,
    onChoice: saveChoice,
    onPick: look,
    onTake: take,
  });

  function openWorld(): World {
    try {
      return new World(canvas, TRACK);
    } catch (error) {
      const message = document.createElement('p');
      message.className = 'broken';
      message.textContent = TEXTS.no3d;
      stage.append(message);
      throw error;
    }
  }

  function loadChoice(): Choice {
    const choice: Choice = { general: 0, difficulty: 'normal', vehicle: 0 };
    try {
      const raw = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null') as Record<string, unknown> | null;
      if (raw && Number.isInteger(raw.general) && Number(raw.general) in GENERALS) choice.general = Number(raw.general);
      if (raw && Object.hasOwn(BOT_SKILLS, String(raw.difficulty))) choice.difficulty = raw.difficulty as Difficulty;
      if (raw && Number.isInteger(raw.vehicle) && Number(raw.vehicle) in VEHICLES) choice.vehicle = Number(raw.vehicle);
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
    return { cast: [choice.general, ...rivals(choice.general, OWN - 1)], seed: Math.floor(Math.random() * 2 ** 31), difficulty };
  }

  function newGame(party: Party): void {
    cast = [...party.cast];
    round = openRound(RALLY, party);
    ({ state, me: human } = round);
    pick = choice.vehicle;
    taking = wasFull = false;
    wrongWay = carry = 0;
    // W menu widać od razu jazdę, a nie garaż.
    if (mode === 'menu') while (state.phase !== 'race' || state.tick < state.startedAt + 3 * TICKS_PER_SECOND) round.advance(null);
    previous = positionsOf(state);
    voices.reset();
    world.reset(cast);
  }

  function openMenu(): void {
    mode = 'menu';
    controls.active = false;
    newGame(ownParty('normal'));
    hud.showMenu();
    wake();
  }

  function startGame(): void {
    mode = 'play';
    newGame(order?.party ?? ownParty(choice.difficulty));
    sound.unlock(cast);
    controls.clear();
    controls.active = true;
    controls.garage = { move: (by) => look((pick + by + VEHICLES.length) % VEHICLES.length), take };
    hud.closePanel();
    hud.setPlaying(true);
    hud.openGarage(world.portraits(cast[human]!));
    wake();
  }

  /** Ogląda pojazd w garażu. */
  function look(vehicle: number): void {
    if (taking || state.phase !== 'garage' || vehicle === pick) return;
    pick = vehicle;
    sound.flip();
  }

  function take(): void {
    if (state.phase !== 'garage' || taking) return;
    taking = true;
    choice.vehicle = pick;
    saveChoice();
  }

  function leave(places: number[] | null): void {
    mode = 'off';
    controls.active = false;
    const done = order?.done;
    order = null;
    hud.linked = false;
    done?.(places);
  }

  function pause(): void {
    if (mode !== 'play') return;
    mode = 'paused';
    controls.active = false;
    hud.showPause(round.live);
  }

  function resume(): void {
    if (mode !== 'paused') return;
    mode = 'play';
    controls.clear();
    controls.active = true;
    hud.closePanel();
  }

  function humanInput(): Input {
    if (state.phase === 'garage') return { ...IDLE_INPUT, pick, use: taking && !state.racers[human]!.ready };
    if (state.phase !== 'race') return IDLE_INPUT;
    return { ...IDLE_INPUT, ...controls.drive(), use: controls.use() };
  }

  function advance(now: number): void {
    const withHuman = mode !== 'menu';
    const { phase } = state;
    previous = positionsOf(state);
    const input = mode === 'play' ? humanInput() : null;
    const events = round.advance(input);
    state = round.state;
    world.onEvents(events, state, withHuman ? human : NOBODY);
    if (!withHuman) {
      if (state.phase === 'over' && mode === 'menu') newGame(ownParty('normal'));
      return;
    }
    if (phase === 'garage' && state.phase !== 'garage') {
      controls.garage = null;
      controls.clear();
      hud.closeGarage();
    }
    voices.onEvents(events, state, cast, now, (player) => {
      const spot = world.overHead(player);
      return spot.shown && spot.far < 45;
    });
    sound.onEvents(events, state, human, input?.gas ?? 0);
    for (const event of events) onHumanEvent(event);
    watch();
    if (state.phase === 'over') {
      mode = 'results';
      controls.active = false;
      hud.showResults(state, cast, human);
    }
  }

  const nameOf = (player: number) => GENERALS[cast[player]!]!.name;

  function onHumanEvent(e: GameEvent): void {
    if (e.type === 'spin' && e.player === human) hud.tell(e.by === human ? '' : TEXTS.hitBy[e.cause](nameOf(e.by)));
    if (e.type === 'spin' && e.by === human && e.player !== human) hud.tell(TEXTS.youHit(nameOf(e.player)));
    if (e.type === 'hooked' && e.victim === human) hud.tell(TEXTS.hookedYou(nameOf(e.player)));
    if (e.type === 'lap' && e.player === human && lapOf(TRACK, state.racers[human]!) === RULES.laps) hud.tell(TEXTS.lastLap);
  }

  /** Pilnuje rzeczy, których nie ma w zdarzeniach: pełnego ładunku, rakiety za plecami i jazdy pod prąd. */
  function watch(): void {
    const me = state.racers[human]!;
    if (state.phase !== 'race' || me.finishedAt >= 0) return;
    const full = me.charge >= 1;
    if (full && !wasFull && VEHICLES[me.vehicle]!.gadget !== 'horn') sound.charged();
    wasFull = full;
    if (chased() && state.tick % 12 === 0) sound.alarm();
    const m = TRACK.marks[me.at]!;
    wrongWay = me.hx * m.tx + me.hy * m.ty < -0.3 && speedOf(me) > 2 && state.tick > me.spunUntil ? wrongWay + 1 : 0;
  }

  const chased = () => state.shells.some((s) => s.kind === 'rocket' && s.prey === human);

  function updateHud(): void {
    const me = state.racers[human]!;
    const left = Math.max(0, Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND));
    const since = state.phase === 'race' ? state.tick - state.startedAt : 0;
    if (state.phase === 'garage') hud.updateGarage(pick, me.ready || taking, left);
    if (state.phase === 'countdown') hud.announce(String(left));
    else if (state.phase === 'race' && since < TICKS_PER_SECOND * 0.8) hud.announce(TEXTS.go);
    else hud.announce(me.finishedAt >= 0 && state.tick - me.finishedAt < 4 * TICKS_PER_SECOND ? TEXTS.finished(placesOf(state)[human]!) : '', true);
    const racing = state.phase === 'race' && me.finishedAt < 0;
    if (racing && chased()) hud.hint(TEXTS.rocketComing, true);
    else if (racing && wrongWay > WRONG_WAY_TICKS) hud.hint(TEXTS.turnBack, true);
    else hud.hint(state.phase === 'countdown' || (racing && since < HINT_TICKS) ? TEXTS.hint : '');
    hud.update(state, TRACK, cast, human);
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
    if (mode === 'play') updateHud();
    const shown = mode === 'menu' ? NOBODY : human;
    const winner = mode === 'results' ? placesOf(state).indexOf(1) : NOBODY;
    const panel = mode !== 'play' ? 540 : state.phase === 'garage' ? 360 : 0;
    world.render({
      state,
      previous,
      alpha: running() ? carry / TICK_MS : 1,
      time: now,
      dt: mode === 'paused' && !round.live ? 0 : elapsed / 1000,
      human: shown,
      winner,
      covered: innerWidth > 900 ? panel / innerWidth : 0,
    });
    overlay.draw({ world, state, cast, human: shown, winner, speeches: mode === 'menu' ? [] : voices.speeches, time: now, calm: world.calm });
    requestAnimationFrame(frame);
  }

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const applyCalm = () => (world.calm = calm.matches);
  applyCalm();
  calm.addEventListener('change', applyCalm);
  const resize = () => {
    const ratio = Math.min(2, devicePixelRatio || 1);
    world.resize(innerWidth, innerHeight, ratio);
    overlay.resize(innerWidth, innerHeight, ratio);
  };
  addEventListener('resize', () => mode !== 'off' && resize());
  addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => document.hidden && pause());
  addEventListener('keydown', (e) => {
    if (e.code === 'Escape') mode === 'paused' ? resume() : pause();
    if (e.code !== 'KeyM' || e.repeat || mode !== 'play') return;
    sound.muted = !sound.muted;
    hud.tell(sound.muted ? TEXTS.soundOff : TEXTS.soundOn);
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
        hud.linked = true;
        startGame();
      }),
  };
  return game;
};
