import { openRound, type Minigame, type OpenMinigame, type Party } from '../../game/minigame.ts';
import type { Round } from '../../net/round.ts';
import { GENERALS, OWN, rivals } from '../../data/generals.ts';
import { portraits } from '../../ui/figure.ts';
import { BOT_SKILLS, type Difficulty } from '../data/bots.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { WINTER_RANGE } from '../data/track.ts';
import { TRAP_RUN } from '../sim/online.ts';
import { IDLE_INPUT, mayBuild, results } from '../sim/race.ts';
import type { GameEvent, Input, RunState, TrapKind } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { Hud, type Choice } from './hud.ts';
import { Sound } from './sound.ts';
import { Speech } from './speech.ts';
import css from './style.css?inline';
import { generalOf, positionsOf, World, type Positions, type View } from './world.ts';

const NOBODY = -1;
const TICK_MS = 1000 / TICKS_PER_SECOND;
const SAVE_KEY = 'tor-pulapek:1';
/** Po biegu kamera jeszcze chwilę stoi na mecie, żeby było widać, które to miejsce. */
const FINISH_LOOK_TICKS = 45;

/** Tor pułapek jako część gry. */
export const openTrapRun: OpenMinigame = (stage) => {
  stage.innerHTML = `<style>${css}</style><canvas id="track"></canvas><div id="ui"></div>`;
  const canvas = stage.querySelector<HTMLCanvasElement>('#track')!;
  const world = openWorld();
  const controls = new Controls(canvas);
  const choice = loadChoice();
  const sound = new Sound(WINTER_RANGE);
  const speech = new Speech(speak);
  canvas.after(speech.canvas);
  const headOf = (player: number) => world.headOf(player);

  let mode: 'off' | 'menu' | 'play' | 'paused' | 'results' = 'off';
  /** Partia zlecona przez resztę gry i miejsce, w które oddajemy jej wynik. Null, gdy minigra działa sama. */
  let order: { party: Party; done: (places: number[] | null) => void } | null = null;
  let round: Round<RunState, Input>;
  /** Numer gracza przy tym komputerze. */
  let human = 0;
  let state: RunState;
  let previous: Positions;
  /** cast[gracz] to numer generała. */
  let cast: number[] = [];
  let carry = 0;
  let lastFrame = 0;
  let awake = false;

  const hud = new Hud(stage.querySelector('#ui')!, choice, portraits(world.art).hats, {
    onPlay: startGame,
    onLeave: () => leave(mode === 'results' ? results(state).places : null),
    onMenu: openMenu,
    onResume: resume,
    onChoice: saveChoice,
    onMute: toggleMute,
  });
  hud.muted = sound.muted;

  function openWorld(): World {
    try {
      return new World(canvas, WINTER_RANGE);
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

  function toggleMute(): boolean {
    sound.muted = !sound.muted;
    hud.muted = sound.muted;
    return sound.muted;
  }

  /** Jedyne miejsce, w którym dymek zamienia się w głos. */
  function speak(player: number, text: string): void {
    const p = state.players[player]!;
    const own = player === human;
    const close = own || state.phase === 'over';
    const { volume, pan } = close ? { volume: 0.75, pan: 0 } : sound.hear(state, human, p.x, p.y);
    if (volume > 0.08) sound.say(text, cast[player]!, volume, pan, own);
  }

  function ownParty(difficulty: Difficulty): Party {
    return { cast: [choice.general, ...rivals(choice.general, OWN - 1)], seed: Math.floor(Math.random() * 2 ** 31), difficulty };
  }

  function newGame(party: Party): void {
    cast = [...party.cast];
    round = openRound(TRAP_RUN, party);
    ({ state, me: human } = round);
    previous = positionsOf(state);
    carry = 0;
    world.reset();
    speech.reset();
  }

  function openMenu(): void {
    mode = 'menu';
    controls.active = false;
    newGame(ownParty('normal'));
    hud.showMenu();
    wake();
  }

  function startGame(): void {
    newGame(order?.party ?? ownParty(choice.difficulty));
    mode = 'play';
    sound.unlock(cast);
    // Wyciszenie jest wspólne, więc mogło się zmienić w innej części gry.
    hud.muted = sound.muted;
    controls.clear();
    controls.active = true;
    hud.closePanel();
    hud.setPlaying(true);
    wake();
  }

  function leave(places: number[] | null): void {
    mode = 'off';
    controls.active = false;
    speech.reset();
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

  /** Kamera pokazuje cały tor, gdy gracz ma co stawiać albo czeka na resztę. */
  function planning(): boolean {
    const me = state.players[human]!;
    if (mode !== 'play') return false;
    if (state.phase === 'build') return true;
    return state.phase === 'race' && me.finishedAt >= 0 && state.tick - me.finishedAt > FINISH_LOOK_TICKS && state.round < RULES.rounds - 1;
  }

  function aim(): { kind: TrapKind; col: number; row: number } | null {
    const me = state.players[human]!;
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
    const withHuman = mode !== 'menu';
    previous = positionsOf(state);
    const events = round.advance(mode === 'play' ? humanInput() : null);
    state = round.state;
    world.onEvents(events, state, now);
    if (!withHuman) {
      if (state.phase === 'over' && mode === 'menu') newGame(ownParty('normal'));
      return;
    }
    for (const event of events) onHumanEvent(event);
    sound.onEvents(events, state, human);
    speech.onEvents(events, state, cast, human, now, headOf);
    if (state.phase === 'over') {
      mode = 'results';
      controls.active = false;
      hud.showResults(state, cast, human);
    }
  }

  function onHumanEvent(e: GameEvent): void {
    if (e.type === 'finish' && e.player === human) hud.tell(TEXTS.finished(e.place));
    if (e.type === 'raceOver' && state.players[human]!.finishedAt < 0) hud.tell(TEXTS.outOfTime);
    if (e.type === 'refused' && e.player === human) hud.tell(TEXTS.refused);
    if (e.type === 'ditch' && e.player === human) hud.tell(TEXTS.ditch);
    if (e.type !== 'caught') return;
    if (e.victim === human) {
      const { name } = TEXTS.traps[e.kind];
      const owner = generalOf(cast, e.owner).name;
      const line = e.kind === 'ice' ? TEXTS.caughtByIce : e.kind === 'wire' ? TEXTS.caughtByWire : TEXTS.caughtBy;
      hud.tell(e.owner === human ? TEXTS.caughtByOwn(name) : line(name, owner));
    } else if (e.owner === human) hud.tell(TEXTS.scored(generalOf(cast, e.victim).nameAcc, e.points));
  }

  function updateHud(): void {
    const left = Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND);
    const sinceGo = RULES.raceTicks - (state.phaseEndsAt - state.tick);
    if (state.phase === 'countdown') hud.announce(String(left));
    else hud.announce(state.phase === 'race' && sinceGo < TICKS_PER_SECOND * 0.7 ? TEXTS.go : '');
    hud.update(state, cast, human, state.phase === 'countdown' ? RULES.raceTicks / TICKS_PER_SECOND : left);
    const me = state.players[human]!;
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
    return planning() ? { kind: 'plan' } : { kind: 'chase', player: human };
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
    world.render({
      state,
      previous,
      alpha: running() ? carry / TICK_MS : 1,
      time: now,
      dt: mode === 'paused' && !round.live ? 0 : elapsed / 1000,
      cast,
      human: mode === 'menu' ? NOBODY : human,
      view: currentView(),
      aim: aim(),
      covered: mode !== 'play' && innerWidth > 700 ? 540 / innerWidth : 0,
      lift: hud.lift,
    });
    speech.draw(now, human, headOf);
    requestAnimationFrame(frame);
  }

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const applyCalm = () => (speech.calm = world.calm = calm.matches);
  applyCalm();
  calm.addEventListener('change', applyCalm);
  const resize = () => {
    const ratio = Math.min(2, devicePixelRatio || 1);
    world.resize(innerWidth, innerHeight, ratio);
    speech.resize(innerWidth, innerHeight, ratio);
    hud.measure();
  };
  addEventListener('resize', () => mode !== 'off' && resize());
  addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => document.hidden && pause());
  addEventListener('keydown', (e) => {
    if (e.code === 'Escape') mode === 'paused' ? resume() : pause();
    if (e.code === 'KeyM' && mode === 'play') hud.tell(toggleMute() ? TEXTS.soundOff : TEXTS.soundOn);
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
