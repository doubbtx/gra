import type { Difficulty } from '../../data/bots.ts';
import { company, GENERALS, rivals } from '../../data/generals.ts';
import { openRound, resultOf, type MinigameResult, type Minigame, type OpenMinigame, type Party } from '../../game/minigame.ts';
import type { Round } from '../../net/round.ts';
import { portraits } from '../../ui/figure.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { VEHICLES } from '../data/vehicles.ts';
import { RALLY } from '../sim/online.ts';
import { trackOf } from '../sim/track.ts';
import { IDLE_INPUT, inRace, isLame, lapOf, lostOf, prizeOf, roadOf, speedOf } from '../sim/race.ts';
import type { GameEvent, Input, RallyState } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { Hud, pointsOf, type Choice } from './hud.ts';
import { Overlay } from './overlay.ts';
import { Sound } from './sound.ts';
import { Announcer } from '../../ui/announcer.ts';
import { Ending } from '../../ui/ending.ts';
import { Voices } from './speech.ts';
import css from './style.css?inline';
import { positionsOf, World, type Positions } from './world.ts';

const NOBODY = -1;
const TICK_MS = 1000 / TICKS_PER_SECOND;
const SAVE_KEY = 'rajd:1';
/** Tak długo po starcie widać podpowiedź. */
const HINT_TICKS = 7 * TICKS_PER_SECOND;
/** Tyle metrów poza kręgiem wybuchu też robi się niebezpiecznie. */
const DANGER = 2.5;
/** Dalej niż tyle metrów celownik podaje już sam kierunek. Z działa przy torze celuje się dalej. Tyle mieści się w rozkazie. */
const SIGHT = 58;
const GUN_SIGHT = 78;
/** Tak długo przy dziale widać podpowiedź. */
const GUN_HINT_TICKS = 9 * TICKS_PER_SECOND;
/** Tyle ticków po awarii widać, co z nią zrobić. */
const PART_HINT_TICKS = 5 * TICKS_PER_SECOND;
/** Kto zapisał tyle punktów za jednym razem, umie już driftować. */
const LEARNED = 700;
/** Po tylu tickach jazdy pod prąd gra każe zawrócić. */
/** Tyle metrów przed wyrwą gra ostrzega, że jest za wolno na skok. */
const GAP_WARNING = 34;
/** Tyle metrów przed skocznią pojawia się podpowiedź. */
const LEAP_HINT = 130;
const WRONG_WAY_TICKS = 45;

/** Rajd jako część gry. */
export const openRally: OpenMinigame = (stage) => {
  stage.innerHTML = `<style>${css}</style><canvas id="range"></canvas><canvas id="above"></canvas><div id="ui"></div>`;
  const canvas = stage.querySelector<HTMLCanvasElement>('#range')!;
  const world = openWorld();
  const overlay = new Overlay(stage.querySelector<HTMLCanvasElement>('#above')!, trackOf(0));
  const controls = new Controls(canvas);
  const choice = loadChoice();
  const sound = new Sound();
  const voices = new Voices((player, text) => {
    if (mode === 'menu') return;
    sound.say(text, cast[player]!, player === human || state.phase === 'over' ? 0.75 : 0.5, 0, player === human);
  });
  const announcer = new Announcer((line) => sound.announce(line));

  let mode: 'off' | 'menu' | 'play' | 'paused' | 'results' = 'off';
  /** Partia zlecona przez resztę gry i miejsce, w które oddajemy jej wynik. Null, gdy minigra działa sama. */
  let order: { party: Party; done: (result: MinigameResult | null) => void } | null = null;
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
  /** Kiedy gracz usiadł do działa. */
  let seatedAt = 0;
  let brokenAt = 0;
  let wasFull = false;
  /** Czy gracz zapisał już porządny drift. Dopóki nie, gra podpowiada. */
  let learned = false;
  let carry = 0;
  let lastFrame = 0;
  let awake = false;

  const hud = new Hud(stage.querySelector('#ui')!, choice, portraits(world.art), {
    onPlay: startGame,
    onLeave: () => leave(mode === 'results' ? resultOf(RALLY, state) : null),
    onMenu: openMenu,
    onResume: resume,
    onChoice: saveChoice,
    onPick: look,
    onTake: take,
  });
  const ending = new Ending(stage.querySelector('#ui')!, sound, announcer);

  function openWorld(): World {
    try {
      return new World(canvas, 0);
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
    return { cast: [choice.general, ...rivals(choice.general, company.rivals)], seed: Math.floor(Math.random() * 2 ** 31), difficulty };
  }

  function newGame(party: Party): void {
    cast = [...party.cast];
    round = openRound(RALLY, party, 'rally');
    ({ state, me: human } = round);
    pick = choice.vehicle;
    taking = wasFull = false;
    wrongWay = carry = seatedAt = brokenAt = 0;
    // W menu widać od razu jazdę, a nie garaż.
    if (mode === 'menu') while (state.phase !== 'race' || state.tick < state.startedAt + 3 * TICKS_PER_SECOND) round.advance(null);
    previous = positionsOf(state);
    voices.reset();
    announcer.reset(human, sound);
    ending.reset();
    world.reset(cast, state.course);
    overlay.lay(trackOf(state.course));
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
    mode = 'play';
    newGame(order?.party ?? ownParty(choice.difficulty));
    sound.unlock(cast, human);
    announcer.say('start', 'rally', ...(cast.some((id) => GENERALS[id]!.name === 'Ogórek') ? (['rallyOgorek'] as const) : []));
    controls.clear();
    controls.active = true;
    controls.garage = { move: (by) => look((pick + by + VEHICLES.length) % VEHICLES.length), take };
    hud.cards.close();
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

  function humanInput(): Input {
    if (state.phase === 'garage') return { ...IDLE_INPUT, pick, use: taking && !state.racers[human]!.ready };
    if (state.phase !== 'race') return IDLE_INPUT;
    const sight = sightOf();
    return { ...IDLE_INPUT, ...controls.drive(), use: controls.use(), aimX: sight?.x ?? 0, aimY: sight?.y ?? 0 };
  }

  /** Punkt na drodze pod kursorem, w metrach od pojazdu gracza. Null, gdy nie ma czego celować. */
  function sightOf(): { x: number; y: number } | null {
    const me = state.racers[human]!;
    if (mode !== 'play' || (state.phase !== 'race' && state.phase !== 'countdown') || me.finishedAt >= 0 || (me.wreckedAt >= 0 && me.post < 0)) return null;
    const { x, y } = world.sightAt(controls.mouse.x, controls.mouse.y, me);
    const k = Math.min(1, (me.post >= 0 ? GUN_SIGHT : SIGHT) / (Math.hypot(x, y) || 1));
    return { x: x * k, y: y * k };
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
      controls.leaveGarage();
      hud.closeGarage();
    }
    sound.onEvents(events, state, human, input?.gas ?? 0);
    ending.watch(state.phase === 'race' ? { left: state.phaseEndsAt - state.tick, whole: RULES.raceTicks } : state.phase === 'garage' ? { left: state.phaseEndsAt - state.tick, whole: RULES.garageTicks } : null);
    if (state.phase === 'race') {
      announcer.watch(state.racers.map((r) => r.score));
      if (events.some((e) => e.type === 'finish' && e.place === 1)) announcer.say('closing');
      // Ostatnie okrążenie ogłasza raz, gdy wjedzie na nie pierwszy.
      const { laps } = trackOf(state.course);
      const last = (player: number) => lapOf(trackOf(state.course), state.racers[player]!) === laps;
      if (laps > 1 && events.some((e) => e.type === 'lap' && last(e.player)) && state.racers.filter((_, id) => last(id)).length === 1) announcer.say('rallyLast');
      if (events.some((e) => e.type === 'wreck' && announcer.leads(e.player))) announcer.say('leadDown');
    }
    voices.onEvents(events, state, cast, now, (player) => {
      const spot = world.overHead(player);
      return spot.shown && spot.far < 45;
    });
    for (const event of events) onHumanEvent(event, now);
    watch();
    if (state.phase === 'over') {
      mode = 'results';
      controls.active = false;
      hud.showResults(state, cast, human);
    }
  }

  const nameOf = (player: number) => GENERALS[cast[player]!]!.name;

  function onHumanEvent(e: GameEvent, now: number): void {
    if (e.type === 'spin' && e.player === human) hud.tell(TEXTS.tooDeep);
    if (e.type === 'knock' && e.player === human) hud.tell(TEXTS.hitBy[e.cause](nameOf(e.by)));
    if (e.type === 'knock' && e.by === human) hud.tell(TEXTS.youHit(nameOf(e.player)));
    if (e.type === 'choke' && !e.armour && e.player === human) hud.tell(TEXTS.chokedYou(nameOf(e.by)));
    if (e.type === 'choke' && !e.armour && e.by === human) hud.tell(TEXTS.youChoked(nameOf(e.player)));
    if (e.type === 'bank' && e.player === human && e.points > 100) {
      hud.points(TEXTS.banked(pointsOf(e.points)), 'good');
      if (e.points >= LEARNED) learned = true;
    }
    if (e.type === 'lost' && e.player === human && e.points > 100) hud.points(TEXTS.lost(pointsOf(e.points)), 'bad');
    if (e.type === 'lost' && e.by === human && e.taken > 0) hud.points(TEXTS.stolen(pointsOf(e.taken)), 'good');
    if (e.type === 'shot' && e.player === human && e.victim >= 0 && !e.armour) overlay.hit(now, false);
    const landed = (e.type === 'knock' && e.by === human) || (e.type === 'choke' && !e.armour && e.by === human) || (e.type === 'hooked' && e.player === human);
    if (landed) overlay.hit(now, true);
    if (e.type === 'broken' && e.player === human) hud.tell(TEXTS.breaking[e.stage]!);
    if (e.type === 'part' && e.player === human) {
      brokenAt = state.tick;
      hud.tell(TEXTS.lostPart[lostOf(state.racers[human]!, e.part)](nameOf(e.by)));
    }
    if (e.type === 'part' && e.by === human && e.player !== human) {
      hud.tell(TEXTS.tookPart[lostOf(state.racers[e.player]!, e.part)](nameOf(e.player)));
      overlay.hit(now, true);
    }
    if (e.type === 'fixed' && e.player === human) hud.tell(TEXTS.fixed);
    if (e.type === 'wreck' && e.player === human) hud.tell(e.by === human ? TEXTS.wreckedSelf : TEXTS.wreckedBy(nameOf(e.by)));
    if (e.type === 'wreck' && e.by === human && e.player !== human) hud.tell(TEXTS.youWrecked(nameOf(e.player)));
    if (e.type === 'prize' && e.player === human) hud.points(TEXTS.prize(pointsOf(e.points)), 'good');
    if (e.type === 'post' && e.player === human && e.first) {
      seatedAt = state.tick;
      controls.clear();
    }
    if (e.type === 'fall' && e.player === human) hud.tell(e.by === human ? TEXTS.fell : TEXTS.pushedOff(nameOf(e.by)));
    if (e.type === 'fall' && e.by === human && e.player !== human) hud.tell(TEXTS.youPushed(nameOf(e.player)));
    if (e.type === 'hooked' && e.victim === human) hud.tell(TEXTS.hookedYou(nameOf(e.player)));
    if (e.type === 'lap' && e.player === human && lapOf(trackOf(state.course), state.racers[human]!) === trackOf(state.course).laps) hud.tell(TEXTS.lastLap);
    if (e.type === 'flown' && e.player === human) hud.points(TEXTS.flown(Math.round(e.meters), e.points ? pointsOf(e.points) : ''), 'good');
  }

  /** Pilnuje rzeczy, których nie ma w zdarzeniach: pełnego ładunku, rakiety lecącej w gracza i jazdy pod prąd. */
  function watch(): void {
    const me = state.racers[human]!;
    if (state.phase !== 'race' || me.finishedAt >= 0) return;
    const full = me.charge >= 1;
    if (full && !wasFull) sound.charged();
    wasFull = full;
    if (me.wreckedAt >= 0) return;
    if (incoming() && state.tick % 8 === 0) sound.alarm();
    const m = trackOf(state.course).marks[me.at]!;
    wrongWay = me.hx * m.tx + me.hy * m.ty < -0.3 && speedOf(me) > 2 && state.tick > me.spunUntil ? wrongWay + 1 : 0;
  }

  /** Rakieta albo pocisk z działa, który wybuchnie tuż obok gracza. */
  const incoming = () => {
    const me = state.racers[human]!;
    return state.shells.find((s) => {
      if ((s.kind !== 'rocket' && s.kind !== 'mortar') || s.by === human) return false;
      const left = (s.until - state.tick) / TICKS_PER_SECOND;
      return Math.hypot(s.x + s.hx * s.speed * left - me.x - me.vx * left, s.y + s.hy * s.speed * left - me.y - me.vy * left) < RULES[s.kind].blast + DANGER;
    });
  };

  /** Zbliża się do wyrwy za wolno, żeby ją przeskoczyć. */
  const slowForGap = () => {
    const me = state.racers[human]!;
    const track = trackOf(state.course);
    const lap = ((me.travel % track.length) + track.length) % track.length;
    // Próg skoczni na mecie wyrzuca każdego, więc nie ma przed czym ostrzegać.
    const gap = track.gaps.find((g) => g.from > lap && g.from - lap < GAP_WARNING && g.from !== track.goal);
    // Z tej prędkości skok jest akurat taki długi jak wyrwa.
    return !!gap && me.z === 0 && speedOf(me) < Math.sqrt(((gap.to - gap.from + 1) * RULES.gravity) / (2 * RULES.jumpLift));
  };

  /** Ile metrów zostało do skoczni na mecie. Na pętli nie ma żadnej. */
  const toLeap = () => {
    const track = trackOf(state.course);
    return track.end ? track.goal - state.racers[human]!.travel : Infinity;
  };

  function updateHud(): void {
    const me = state.racers[human]!;
    const left = Math.max(0, Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND));
    const since = state.phase === 'race' ? state.tick - state.startedAt : 0;
    if (state.phase === 'garage') hud.updateGarage(pick, me.ready || taking, left);
    if (state.phase === 'countdown') hud.announce(String(left));
    else if (state.phase === 'race' && since < TICKS_PER_SECOND * 0.8) hud.announce(TEXTS.go);
    else if (me.wreckedAt >= 0) hud.announce(me.post < 0 ? TEXTS.wrecked : '', true);
    else hud.announce(me.finishedAt >= 0 && state.tick - me.finishedAt < 4 * TICKS_PER_SECOND ? TEXTS.finished(roadOf(state)[human]!, pointsOf(prizeOf(roadOf(state)[human]!, state.racers.length))) : '', true);
    const racing = state.phase === 'race' && inRace(me);
    const threat = racing && incoming();
    if (threat) hud.hint(threat.kind === 'mortar' ? TEXTS.shellComing : TEXTS.rocketComing, true);
    else if (racing && slowForGap()) hud.hint(TEXTS.gapHint, true);
    else if (racing && toLeap() < LEAP_HINT) hud.hint(TEXTS.leapHint);
    else if (me.post >= 0 && state.phase === 'race') hud.hint(state.tick - seatedAt < GUN_HINT_TICKS ? TEXTS.gunHint : '');
    else if (racing && wrongWay > WRONG_WAY_TICKS) hud.hint(TEXTS.turnBack, true);
    else if (racing && me.part >= 0 && state.tick - brokenAt < PART_HINT_TICKS) hud.hint(isLame(me) ? TEXTS.lameHint : TEXTS.jamHint);
    else if (racing && !learned && me.drift) hud.hint(TEXTS.slideHint);
    else hud.hint(state.phase === 'countdown' || (racing && since < HINT_TICKS) ? TEXTS.hint : '');
    hud.update(state, trackOf(state.course), cast, human);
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
    const sight = sightOf();
    canvas.style.cursor = sight ? 'none' : '';
    const shown = mode === 'menu' ? NOBODY : human;
    const panel = state.phase === 'garage' ? 360 : 0;
    world.render({
      state,
      previous,
      alpha: running() ? carry / TICK_MS : 1,
      time: now,
      dt: mode === 'paused' && !round.live ? 0 : elapsed / 1000,
      human: shown,
      covered: innerWidth > 900 ? panel / innerWidth : 0,
      sight,
      back: mode === 'play' && state.phase === 'race' && inRace(state.racers[human]!) && controls.back(),
    });
    overlay.draw({ world, state, cast, human: shown, time: now, calm: world.calm, mouse: controls.mouse, sight });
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
  addEventListener('resize', () => mode !== 'off' && mode !== 'results' && resize());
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
        hud.cards.linked = true;
        startGame();
      }),
  };
  return game;
};
