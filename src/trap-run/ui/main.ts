import { openRound, type Minigame, type OpenMinigame, type Party } from '../../game/minigame.ts';
import type { Round } from '../../net/round.ts';
import { GENERALS, OWN, rivals } from '../../data/generals.ts';
import { portraits } from '../../ui/figure.ts';
import { BOT_SKILLS, type Difficulty } from '../data/bots.ts';
import { HARD_TRAPS, RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { WINTER_RANGE } from '../data/track.ts';
import { TRAP_RUN } from '../sim/online.ts';
import { phaseOf } from '../sim/track.ts';
import { canFire, IDLE_INPUT, isRunning, reloadTicks, results } from '../sim/race.ts';
import type { GameEvent, Input, RunState } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { Hud, type Choice } from './hud.ts';
import { Sound } from './sound.ts';
import { Speech } from './speech.ts';
import css from './style.css?inline';
import { generalOf, positionsOf, World, type Positions, type View } from './world.ts';

const NOBODY = -1;
const TICK_MS = 1000 / TICKS_PER_SECOND;
const SAVE_KEY = 'tor-pulapek:1';
/** Po dobiegnięciu albo odpadnięciu kamera jeszcze chwilę zostaje przy swoim. */
const LAST_LOOK_TICKS = 60;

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
  let startedAt = 0;
  let carry = 0;
  let lastFrame = 0;
  let awake = false;
  /** Kogo podgląda człowiek, który już nie biegnie. */
  let watched = NOBODY;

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
    watched = NOBODY;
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

  /** Na kogo patrzy kamera: na siebie, dopóki się biegnie, a potem na wybranego z tych, którzy jeszcze biegną. */
  function follow(): number {
    const me = state.players[human]!;
    const { players } = state;
    if (state.phase === 'break') return players.find((p) => p.places.at(-1) === 1)!.id;
    if (mode === 'menu') return players.filter(isRunning).reduce((a, b) => (b.x > a.x ? b : a), players.find(isRunning) ?? me).id;
    if (state.phase !== 'race' || isRunning(me) || state.tick - Math.max(me.finishedAt, me.outAt) < LAST_LOOK_TICKS) {
      watched = NOBODY;
      return human;
    }
    // Od pierwszego do ostatniego. Kiedy podglądany odpadnie, kamera idzie do tego, kto prowadzi.
    const runners = players.filter(isRunning).sort((a, b) => b.x - a.x);
    if (!runners.length) return watched === NOBODY ? human : watched;
    const at = runners.findIndex((p) => p.id === watched);
    const next = at < 0 ? 0 : Math.max(0, Math.min(runners.length - 1, at - Math.sign(controls.takeSteps())));
    return (watched = runners[next]!.id);
  }

  /** Pułapka pod kursorem albo -1. */
  function pointed(): number {
    return mode === 'play' && state.phase === 'race' ? world.trapAt(controls.cursor.x, controls.cursor.y) : NOBODY;
  }

  function humanInput(): Input {
    const click = controls.takeClick();
    const shove = controls.takeShove();
    if (state.phase !== 'race') return IDLE_INPUT;
    const target = pointed();
    const move = controls.move();
    return { moveX: move.x, moveY: move.y, jump: controls.jump(), shove, target, fire: click && target >= 0 };
  }

  function advance(now: number): void {
    const withHuman = mode !== 'menu';
    previous = positionsOf(state);
    const events = round.advance(mode === 'play' ? humanInput() : null);
    state = round.state;
    if (events.some((e) => e.type === 'go')) startedAt = state.tick;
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

  function whyNot(): string {
    if (state.tick < state.players[human]!.triggerReadyAt) return TEXTS.loading;
    const trap = state.traps[pointed()];
    return trap && phaseOf(trap, state.tick) !== 'idle' ? TEXTS.cooling : TEXTS.tooFar;
  }

  function onHumanEvent(e: GameEvent): void {
    if (e.type === 'finish' && e.player === human) hud.tell(TEXTS.finished(e.place));
    if (e.type === 'raceOver') {
      const me = state.players[human]!;
      if (me.outAt >= 0) hud.tell(TEXTS.finished(me.places.at(-1)!));
      else if (me.finishedAt < 0) hud.tell(TEXTS.outOfTime);
    }
    if (e.type === 'refused' && e.player === human) hud.tell(whyNot());
    if (e.type === 'out' && e.player === human) controls.takeSteps();
    if (e.type === 'ditch' && e.player === human) hud.tell(TEXTS.ditch);
    if (e.type !== 'caught') return;
    if (e.victim === human) {
      const { name } = TEXTS.traps[e.kind];
      const culprit = generalOf(cast, e.owner).name;
      const own = e.owner === human;
      if (e.lives === 0) hud.tell(own ? TEXTS.outByOwn : TEXTS.out(culprit));
      else hud.tell(own ? TEXTS.caughtByOwn(name) : TEXTS.caughtBy(name, culprit), HARD_TRAPS.includes(e.kind) ? TEXTS.bare : '');
    } else if (e.owner === human) hud.tell(TEXTS.scored(generalOf(cast, e.victim).nameAcc, e.points));
  }

  function updateHud(): void {
    const left = Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND);
    // Koniec biegu może się przybliżyć, więc od startu liczymy inaczej niż do końca.
    const sinceGo = state.phase === 'race' ? state.tick - startedAt : 0;
    if (state.phase === 'countdown') hud.announce(String(Math.max(1, left)));
    else hud.announce(state.phase === 'race' && sinceGo < TICKS_PER_SECOND * 0.7 ? TEXTS.go : '');
    hud.update(state, cast, human, state.phase === 'countdown' ? RULES.raceTicks / TICKS_PER_SECOND : left);
    const me = state.players[human]!;
    const target = pointed();
    hud.showTrigger(state.phase !== 'race' && state.phase !== 'countdown' ? null : {
      kind: target >= 0 ? state.traps[target]!.kind : null,
      charge: state.phase === 'race' ? 1 - Math.max(0, me.triggerReadyAt - state.tick) / reloadTicks(state, me) : 1,
      idle: state.phase === 'race' && !isRunning(me),
    });
  }

  function currentView(): View {
    if (mode === 'results') return { kind: 'finish', player: results(state).places.indexOf(1) };
    const player = follow();
    return { kind: mode !== 'menu' && player !== human ? 'watch' : 'chase', player };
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
    const view = currentView();
    sound.listener = view.player;
    const target = pointed();
    world.render({
      state,
      previous,
      alpha: running() ? carry / TICK_MS : 1,
      time: now,
      dt: mode === 'paused' && !round.live ? 0 : elapsed / 1000,
      cast,
      human: mode === 'menu' ? NOBODY : human,
      view,
      pointed: target >= 0 && canFire(state, state.players[human]!, state.traps[target]!, WINTER_RANGE) ? target : NOBODY,
      covered: mode !== 'play' && innerWidth > 700 ? 540 / innerWidth : 0,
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
