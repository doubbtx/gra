import { openRound, resultOf, type MinigameResult, type Minigame, type OpenMinigame, type Party } from '../../game/minigame.ts';
import type { Round } from '../../net/round.ts';
import { company, GENERALS, rivals } from '../../data/generals.ts';
import { portraits } from '../../ui/figure.ts';
import { BOT_SKILLS, type Difficulty } from '../data/bots.ts';
import { roundsFor, RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { trackOf } from '../sim/build.ts';
import { bulletOf, canKneel, gunnerOf } from '../sim/gun.ts';
import { TRAP_RUN } from '../sim/online.ts';
import { canFire, IDLE_INPUT, isRunning } from '../sim/race.ts';
import type { GameEvent, Input, RunState } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { Hud, type Card } from './hud.ts';
import type { Choice } from '../../ui/cards.ts';
import { Sound } from './sound.ts';
import { Announcer } from '../../ui/announcer.ts';
import { Ending } from '../../ui/ending.ts';
import { Voices } from './speech.ts';
import css from './style.css?inline';
import { generalOf, positionsOf, World, type Positions, type View } from './world.ts';

const NOBODY = -1;
const TICK_MS = 1000 / TICKS_PER_SECOND;
const SAVE_KEY = 'tor-pulapek:1';
/** Kto dobiegł, przez tyle ticków jeszcze widzi, jak wskakuje na wieżę, zanim zmieni się kamera. */
const LAST_LOOK_TICKS = 6;
/** Tyle ticków po strzale z karabinu widać jeszcze wieżę, żeby zobaczyć, czy ktoś spada. Ruch przerywa to od razu. */
const AFTER_SHOT_TICKS = 70;
/** Przelot nad torem kończy się tyle ticków przed startem, żeby zdążyć zobaczyć, gdzie się stoi. */
const TOUR_SPARE = 45;

/** Tor pułapek jako część gry. */
export const openTrapRun: OpenMinigame = (stage) => {
  stage.innerHTML = `<style>${css}</style><canvas id="track"></canvas><div id="ui"></div>`;
  const canvas = stage.querySelector<HTMLCanvasElement>('#track')!;
  const world = openWorld();
  const controls = new Controls(canvas);
  const choice = loadChoice();
  const sound = new Sound(trackOf(0));
  const voices = new Voices((player, text) => {
    const { volume, pan } = hearing(player);
    sound.say(text, cast[player]!, volume, pan, player === human);
  });
  const announcer = new Announcer((line) => sound.announce(line));

  let mode: 'off' | 'menu' | 'play' | 'paused' | 'results' = 'off';
  /** Partia zlecona przez resztę gry i miejsce, w które oddajemy jej wynik. Null, gdy minigra działa sama. */
  let order: { party: Party; done: (result: MinigameResult | null) => void } | null = null;
  let round: Round<RunState, Input>;
  /** Numer gracza przy tym komputerze. */
  let human = 0;
  let state: RunState;
  let previous: Positions;
  /** cast[gracz] to numer generała. */
  let cast: number[] = [];
  let startedAt = 0;
  /** Numer biegu, którego tor leży teraz w widoku. */
  let laid = 0;
  let carry = 0;
  let lastFrame = 0;
  let awake = false;
  /** Kogo podgląda człowiek, który siedzi w wieży. */
  let watched = NOBODY;

  const hud = new Hud(stage.querySelector('#ui')!, choice, portraits(world.art), {
    onPlay: startGame,
    onLeave: () => leave(mode === 'results' ? resultOf(TRAP_RUN, state) : null),
    onMenu: openMenu,
    onResume: resume,
    onChoice: saveChoice,
  });
  const ending = new Ending(stage.querySelector('#ui')!, sound, announcer);

  function openWorld(): World {
    try {
      return new World(canvas, trackOf(0));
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
    return sound.muted;
  }

  /** Jak głośno i z której strony słychać gracza. */
  function hearing(player: number): { volume: number; pan: number } {
    const p = state.players[player]!;
    return player === human || state.phase === 'over' ? { volume: 0.75, pan: 0 } : sound.hear(p.x, p.y);
  }

  function ownParty(difficulty: Difficulty): Party {
    return { cast: [choice.general, ...rivals(choice.general, company.rivals)], seed: Math.floor(Math.random() * 2 ** 31), difficulty };
  }

  function newGame(party: Party): void {
    cast = [...party.cast];
    round = openRound(TRAP_RUN, party, 'trap-run');
    ({ state, me: human } = round);
    previous = positionsOf(state);
    carry = 0;
    watched = NOBODY;
    laid = 0;
    world.reset(trackOf(state.track));
    sound.track = trackOf(state.track);
    voices.reset();
    announcer.reset();
    ending.reset();
  }

  function openMenu(): void {
    mode = 'menu';
    controls.active = false;
    newGame(ownParty('normal'));
    hud.setPlaying(false);
    hud.cards.showMenu();
    wake();
  }

  function startGame(): void {
    newGame(order?.party ?? ownParty(choice.difficulty));
    mode = 'play';
    sound.unlock(cast);
    announcer.say('start');
    controls.clear();
    controls.active = true;
    hud.cards.close();
    hud.setPlaying(true);
    wake();
  }

  function leave(result: MinigameResult | null): void {
    mode = 'off';
    controls.active = false;
    const done = order?.done;
    order = null;
    hud.cards.linked = false;
    done?.(result);
  }

  function pause(): void {
    if (mode !== 'play') return;
    mode = 'paused';
    controls.active = false;
    hud.cards.showPause(round.live);
  }

  function resume(): void {
    if (mode !== 'paused') return;
    mode = 'play';
    controls.clear();
    controls.active = true;
    hud.cards.close();
  }

  /** Czy człowiek siedzi teraz przy dźwigniach. */
  const steers = () => state.players[human]!.side === 'tower' && state.stormAt < 0;

  /** Na kogo patrzy kamera z wieży: na prowadzącego albo na wybranego z tych, którzy jeszcze biegną. */
  function follow(): number {
    const runners = state.players.filter(isRunning).sort((a, b) => b.x - a.x);
    const steps = controls.takeSteps();
    if (!runners.length) return human;
    const at = runners.findIndex((p) => p.id === watched);
    const next = Math.max(0, Math.min(runners.length - 1, Math.max(0, at) - Math.sign(steps)));
    // Dopóki ktoś nie wybierze sam, kamera trzyma się prowadzącego.
    if (steps) watched = next === 0 ? NOBODY : runners[next]!.id;
    return watched === NOBODY || at < 0 ? runners[0]!.id : watched;
  }

  /** Pułapka pod kursorem albo -1. */
  function pointed(): number {
    return mode === 'play' && state.phase === 'race' && steers() ? world.trapAt(controls.cursor.x, controls.cursor.y) : NOBODY;
  }

  function humanInput(): Input {
    const click = controls.takeClick();
    const shove = controls.takeShove();
    if (state.phase !== 'race') return IDLE_INPUT;
    const me = state.players[human]!;
    if (steers()) {
      if (me.place !== 'tower') return IDLE_INPUT;
      const jump = controls.jump();
      return { ...IDLE_INPUT, target: pointed(), fire: click && !jump && pointed() >= 0, jump };
    }
    const move = controls.move();
    if (me.kneelAt >= 0) {
      const want = world.aimAt(controls.cursor.x, controls.cursor.y);
      const steer = (d: number) => Math.max(-1, Math.min(1, d / 14));
      // Kto woli klawisze, celuje klawiszami.
      const [up, right] = move.x || move.y || !want ? [move.x, move.y] : [steer(want.z - me.aimZ), steer(want.y - me.aimY)];
      return { ...IDLE_INPUT, moveX: up, moveY: right, jump: controls.jump(), fire: click };
    }
    if (click && canKneel(state, me, sound.track)) return { ...IDLE_INPUT, fire: true };
    return { ...IDLE_INPUT, moveX: move.x, moveY: move.y, jump: controls.jump(), shove: shove || click };
  }

  function advance(now: number): void {
    const withHuman = mode !== 'menu';
    previous = positionsOf(state);
    const events = round.advance(mode === 'play' ? humanInput() : null);
    state = round.state;
    const nextRun = state.round !== laid;
    if (events.some((e) => e.type === 'go')) startedAt = state.tick;
    if (sound.track !== trackOf(state.track)) {
      sound.track = trackOf(state.track);
      world.lay(sound.track, state.round);
    }
    laid = state.round;
    world.onEvents(events, state, now);
    if (!withHuman) {
      if (state.phase === 'over' && mode === 'menu') newGame(ownParty('normal'));
      return;
    }
    for (const event of events) onHumanEvent(event);
    sound.onEvents(events, state, human);
    ending.watch(state.phase === 'race' ? { left: state.phaseEndsAt - state.tick, whole: RULES.raceTicks, last: state.round === roundsFor(cast.length) - 1 } : null);
    voices.onEvents(events, state, cast, now, (player) => hearing(player).volume > 0.08);
    if (nextRun) announcer.say(state.round === roundsFor(cast.length) - 1 ? 'lastRun' : 'run');
    report(events);
    if (state.phase === 'over') {
      mode = 'results';
      controls.active = false;
      hud.showCard(null);
      hud.showResults(state, cast, human);
    }
  }

  /** Komunikaty narratorki. */
  function report(events: readonly GameEvent[]): void {
    if (events.some((e) => e.type === 'held')) announcer.say('nobody');
    if (state.phase !== 'over') announcer.watch(state.players.map((p) => p.points));
  }

  function onHumanEvent(e: GameEvent): void {
    const { side } = state.players[human]!;
    const name = (player: number) => generalOf(cast, player).name;
    const acc = (player: number) => generalOf(cast, player).nameAcc;
    if (e.type === 'refused' && e.player === human) hud.tell(state.tick < state.players[human]!.triggerReadyAt ? TEXTS.loading : TEXTS.used);
    if (e.type === 'finish' && e.player === human) hud.tell(TEXTS.finished(e.place));
    if (e.type === 'storm' && e.player !== human) side === 'tower' ? hud.tell(TEXTS.storm(name(e.player)), TEXTS.stormHow) : hud.tell(TEXTS.taken(name(e.player)), TEXTS.takenHow);
    if (e.type === 'held') hud.tell(TEXTS.held, TEXTS.heldHow(e.points));
    if (e.type === 'raceOver' && side === 'runner' && isRunning(state.players[human]!)) hud.tell(TEXTS.outOfTime);
    if (e.type === 'ditch' && e.player === human) hud.tell(TEXTS.ditch);
    if (e.type === 'caught' && e.victim === human) hud.tell(TEXTS.caughtBy(TEXTS.traps[e.kind].name, name(e.owner)));
    if (e.type === 'caught' && e.owner === human) hud.tell(TEXTS.scored(acc(e.victim), e.points));
    if (e.type === 'pushedIn' && e.victim === human) hud.tell(TEXTS.pushedBy(name(e.player)));
    if (e.type === 'pushedIn' && e.player === human) hud.tell(TEXTS.pushed(acc(e.victim), e.points));
    if (e.type === 'thrown' && e.victim === human) hud.tell(e.player < 0 ? TEXTS.fellOff : TEXTS.thrownBy(name(e.player)));
    if (e.type === 'thrown' && e.player === human) hud.tell(TEXTS.threw(acc(e.victim), e.points));
    if (e.type === 'picked' && e.player === human) hud.tell(TEXTS.picked);
    if (e.type === 'lost' && e.player === human) hud.tell(e.thief < 0 ? TEXTS.lost : TEXTS.robbed(name(e.thief)));
    if (e.type === 'lost' && e.thief === human) hud.tell(TEXTS.robs(name(e.player)));
    if (e.type === 'delivered' && e.player === human) hud.tell(TEXTS.finished(state.players[human]!.finishedAt >= 0 ? state.players.filter((p) => p.finishedAt >= 0).length : 1), TEXTS.delivered(e.points));
    if (e.type === 'shot' && e.player === human) {
      shotAt = state.tick;
      hud.tell(TEXTS.missed);
    }
    if (e.type === 'downed' && e.player === human) hud.tell(TEXTS.downed(acc(e.victim), e.points));
    if (e.type === 'downed' && e.victim === human) hud.tell(TEXTS.downedBy(name(e.player)));
  }

  /** Co napisać na karcie na dole. */
  function card(): Card | null {
    const me = state.players[human]!;
    if (state.phase === 'countdown') return TEXTS.roles[me.side];
    if (state.phase !== 'race') return null;
    const gunner = gunnerOf(state);
    if (!steers()) {
      if (me.place === 'tower') return TEXTS.brawl;
      if (me.kneelAt >= 0) return TEXTS.aim;
      if (bulletOf(state, me) < 0) return null;
      const { gun } = sound.track;
      if (state.stormAt >= 0 || me.x > gun.x + 150) return TEXTS.bulletOnly;
      if (Math.hypot(me.x - gun.x, me.y - gun.y) > RULES.gun.reach) return TEXTS.bullet;
      return gunner ? TEXTS.gunTaken : TEXTS.gun;
    }
    if (me.place !== 'tower') return TEXTS.lying;
    if (me.duck > 0) return TEXTS.ducking;
    if (gunner) return TEXTS.aimed(generalOf(cast, gunner.id).name);
    const target = state.traps[pointed()];
    const charge = 1 - Math.max(0, me.triggerReadyAt - state.tick) / RULES.triggerTicks;
    if (target && target.firedAt < 0) return { ...TEXTS.traps[target.kind], charge };
    return { how: target ? TEXTS.used : TEXTS.left(state.traps.filter((t) => t.firedAt < 0).length), charge };
  }

  function updateHud(): void {
    const left = Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND);
    // Koniec biegu może się przybliżyć, więc od startu liczymy inaczej niż do końca.
    const sinceGo = state.phase === 'race' ? state.tick - startedAt : 0;
    if (state.phase === 'countdown') hud.announce(left > 3 ? TEXTS.track(state.round + 1) : String(Math.max(1, left)));
    else hud.announce(state.phase === 'race' && sinceGo < TICKS_PER_SECOND * 0.7 && !steers() ? TEXTS.go : '');
    hud.update(state, cast, human, state.phase === 'countdown' ? RULES.raceTicks / TICKS_PER_SECOND : left);
    hud.showCard(card());
  }

  let shotAt = -AFTER_SHOT_TICKS;

  function currentView(): View {
    if (mode === 'menu') {
      const lead = state.players.filter(isRunning).reduce<number>((a, p) => (a < 0 || p.x > state.players[a]!.x ? p.id : a), NOBODY);
      return lead < 0 ? { kind: 'tower', player: 0 } : { kind: 'chase', player: lead };
    }
    const me = state.players[human]!;
    if (state.phase === 'break') return { kind: 'tower', player: human };
    if (state.phase === 'countdown') {
      const passed = RULES.countdownTicks - (state.phaseEndsAt - state.tick) + carry / TICK_MS;
      return { ...(steers() ? { kind: 'lever', player: follow() } : { kind: 'chase', player: human }), tour: passed / (RULES.countdownTicks - TOUR_SPARE) };
    }
    if (steers()) return { kind: 'lever', player: follow() };
    const { x, y } = controls.move();
    if (x || y) shotAt = -AFTER_SHOT_TICKS;
    if (me.kneelAt >= 0 || (me.place === 'track' && state.tick - shotAt < AFTER_SHOT_TICKS)) return { kind: 'aim', player: human };
    const arriving = me.finishedAt >= 0 && state.tick - me.finishedAt < LAST_LOOK_TICKS;
    return { kind: me.place === 'track' || arriving ? 'chase' : 'tower', player: human };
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
    if (mode === 'play') updateHud();
    const view = currentView();
    sound.listen(state, view);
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
      pointed: target >= 0 && canFire(state, state.players[human]!, state.traps[target]!) ? target : NOBODY,
    });
    requestAnimationFrame(frame);
  }

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const applyCalm = () => (world.calm = calm.matches);
  applyCalm();
  calm.addEventListener('change', applyCalm);
  const resize = () => {
    const ratio = Math.min(2, devicePixelRatio || 1);
    world.resize(innerWidth, innerHeight, ratio);
  };
  addEventListener('resize', () => mode !== 'off' && mode !== 'results' && resize());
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
        hud.cards.linked = true;
        startGame();
      }),
  };
  return game;
};
