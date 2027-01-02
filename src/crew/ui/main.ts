import type { Difficulty } from '../../data/bots.ts';
import { company, GENERALS, rivals } from '../../data/generals.ts';
import { openRound, resultOf, type MinigameResult, type Minigame, type OpenMinigame, type Party } from '../../game/minigame.ts';
import type { Round } from '../../net/round.ts';
import { portraits } from '../../ui/figure.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { PRICES, RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { groundOf, IDLE_INPUT, isDown, isLoaded, placesOf, seatOf } from '../sim/crew.ts';
import { CREW } from '../sim/online.ts';
import type { CrewState, GameEvent, Input } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { Hud } from './hud.ts';
import type { Choice } from '../../ui/cards.ts';
import { HURT_MS, Overlay, POPUP_MS, type Hurt, type Popup } from './overlay.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { Announcer } from '../../ui/announcer.ts';
import { Ending } from '../../ui/ending.ts';
import { Voices } from '../../portrait/ui/voices.ts';
import { positionsOf, World, type Positions } from './world.ts';

const NOBODY = -1;
const TICK_MS = 1000 / TICKS_PER_SECOND;
const SAVE_KEY = 'zaloga:1';

/** Załoga jako część gry. */
export const openCrew: OpenMinigame = (stage) => {
  stage.innerHTML = `<style>${css}</style><canvas id="plots"></canvas><canvas id="above"></canvas><div id="ui"></div>`;
  const canvas = stage.querySelector<HTMLCanvasElement>('#plots')!;
  const world = openWorld();
  const overlay = new Overlay(stage.querySelector<HTMLCanvasElement>('#above')!);
  const controls = new Controls(canvas);
  const choice = loadChoice();
  const sound = new Sound();
  const voices = new Voices((text, general) => {
    if (mode !== 'menu') sound.say(text, general, 0.7, 0, general === cast[human]);
  });
  controls.onRelease = pause;
  controls.onTrigger = () => {
    // Pusty zamek słychać od razu, inaczej wygląda to na zgubiony klik.
    const { tank, role } = seatOf(state, human);
    if (mode === 'play' && state.phase === 'play' && role === 'gunner' && !state.tanks[tank]!.ammo && !isDown(state, state.tanks[tank]!)) sound.empty();
  };
  const announcer = new Announcer((line) => sound.announce(line));

  let mode: 'off' | 'menu' | 'play' | 'paused' | 'results' = 'off';
  /** Partia zlecona przez resztę gry i miejsce, w które oddajemy jej wynik. Null, gdy minigra działa sama. */
  let order: { party: Party; done: (result: MinigameResult | null) => void } | null = null;
  let round: Round<CrewState, Input>;
  /** Numer gracza przy tym komputerze. */
  let human = 0;
  let state: CrewState;
  /** cast[gracz] to numer generała. */
  let cast: number[] = [];
  let popups: Popup[] = [];
  let hurts: Hurt[] = [];
  let previous: Positions;
  /** Runda, na którą gracz już usiadł. */
  let seated = -1;
  let dropped = -Infinity;
  let carry = 0;
  let lastFrame = 0;
  let awake = false;

    const hud = new Hud(stage.querySelector('#ui')!, choice, portraits(world.art), {
    onPlay: startGame,
    onLeave: () => leave(mode === 'results' ? resultOf(CREW, state) : null),
    onMenu: openMenu,
    onResume: resume,
    onChoice: saveChoice,
  });
  const ending = new Ending(stage.querySelector('#ui')!, sound, announcer);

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
    round = openRound(CREW, party, 'crew');
    ({ state, me: human } = round);
    controls.clear();
    popups = [];
    hurts = [];
    seated = -1;
    previous = positionsOf(state);
    carry = 0;
    voices.reset();
    announcer.reset(human, sound);
    ending.reset();
    world.reset(cast, state);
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
    announcer.say('start', 'crew');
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
    controls.clear();
    controls.active = true;
    controls.capture();
    hud.cards.close();
  }

  /** Rozkaz wysyła się cały, a zasady biorą z niego to, co pasuje do miejsca w czołgu. */
  function humanInput(): Input {
    if (state.phase !== 'play') return IDLE_INPUT;
    if (seatOf(state, human).role === 'driver') return { ...IDLE_INPUT, ...controls.drive() };
    return { ...IDLE_INPUT, lookX: Math.cos(controls.look), lookY: Math.sin(controls.look), lift: controls.lift, fire: controls.fire(), ...loading() };
  }

  /** Klawisz do działa idzie dopiero wtedy, gdy działo go weźmie, więc szybkie palce nic nie tracą. */
  function loading(): Pick<Input, 'w' | 'a' | 's' | 'd'> {
    const { tank } = seatOf(state, human);
    if (isLoaded(state, tank) || !state.tanks[tank]!.ammo) controls.forget();
    return state.tick + 1 < state.tanks[tank]!.keyAt ? { w: false, a: false, s: false, d: false } : controls.tap();
  }

  /** Na początku rundy widok ustawia się tak, jak stoi czołg. */
  function sit(): void {
    if (seated === state.round) return;
    seated = state.round;
    const { tank, role } = seatOf(state, human);
    const { gunX, gunY } = state.tanks[tank]!;
    controls.sit(role === 'driver', Math.atan2(gunY, gunX));
  }

  function advance(now: number): void {
    previous = positionsOf(state);
    // W menu gra sam bot. Kto otworzył pauzę w partii ze znajomymi, ten tylko siedzi.
    const input = mode === 'play' ? humanInput() : mode === 'paused' ? IDLE_INPUT : null;
    const events = round.advance(input);
    state = round.state;
    sit();
    world.onEvents(events, state);
    if (mode === 'menu') {
      if (state.phase === 'over') newGame(ownParty('easy'));
      return;
    }
    sound.onEvents(events, state, human, world.heading || 0);
    if (events.some((e) => e.type === 'seats' && e.round > 0)) announcer.say('crewSwap');
    if (state.phase === 'play') {
      sound.engines(state, human, world.heading || 0);
      announcer.watch(state.players.map((p) => p.points));
    }
    const left = state.phaseEndsAt - state.tick;
    ending.watch(state.phase === 'play' ? { left, whole: RULES.playTicks, last: state.round === RULES.rounds - 1 } : state.phase === 'seats' ? { left, whole: RULES.seatsTicks } : null);
    for (const event of events) onHumanEvent(event, now);
    if (state.phase === 'over') {
      mode = 'results';
      controls.release();
      hud.showResults(state, cast, human);
      popups = [];
      hurts = [];
      voices.reset();
      voices.win(cast[winner()]!, now);
    }
  }

  const winner = (): number => placesOf(state).indexOf(1);

  const names = (tank: number): string => state.roster[state.round]![tank]!.map((who) => (who < cast.length ? GENERALS[cast[who]!]!.name : TEXTS.recruit)).join(' i ');

  function onHumanEvent(e: GameEvent, now: number): void {
    const { tank: mine, role } = seatOf(state, human);
    if (e.type === 'hit') {
      if (e.by === mine) popups.push({ text: `+${e.plates * RULES.points.plate}`, x: e.x, y: e.y, high: 3, since: now, mine: true });
      if (e.tank === mine) {
        const from = state.tanks[e.by]!;
        hurts.push({ x: from.x, y: from.y, since: now });
        if (state.tanks[mine]!.health === 1) hud.tell(TEXTS.hurt);
      }
    }
    if (e.type === 'drop' && e.tank === mine && role === 'gunner') {
      dropped = now;
      controls.forget();
      hud.tell(TEXTS.dropped);
    }
    if (e.type === 'ping' && role === 'gunner') popups.push({ text: TEXTS.safe, x: e.x, y: e.y, high: 3, since: now, mine: false });
    if (e.type === 'wreck') {
      if (e.tank === mine) hud.tell(TEXTS.wrecked(names(e.by)));
      else if (e.by === mine) {
        popups.push({ text: `+${RULES.points.wreck + (e.leader ? RULES.points.leader : 0)}`, x: state.tanks[e.tank]!.x, y: state.tanks[e.tank]!.y, high: 5, since: now, mine: true });
        hud.tell(e.leader ? TEXTS.leaderWreck : TEXTS.wreck(names(e.tank)));
      }
    }
    if (e.type === 'crate' && e.tank === mine) hud.tell(TEXTS.crate[e.kind]);
    if (e.type === 'crash' && e.tank === mine) {
      const { kind, x, y } = groundOf(state).things[e.thing]!;
      popups.push({ text: TEXTS.price(PRICES[kind]), x, y, high: 1.6, since: now, mine: false });
    }
    if (e.type === 'end') hud.tell(TEXTS.roundOver(state.players[human]!.gained));
  }

  function updateHud(now: number): void {
    popups = popups.filter((p) => now - p.since < POPUP_MS);
    hurts = hurts.filter((h) => now - h.since < HURT_MS);
    const left = Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND);
    const { tank, role } = seatOf(state, human);
    const me = state.tanks[tank]!;
    const playing = state.phase === 'play';
    if (playing && isDown(state, me)) hud.announce(TEXTS.back(Math.ceil((me.downUntil - state.tick) / TICKS_PER_SECOND)), true);
    else hud.announce(playing && RULES.playTicks / TICKS_PER_SECOND - left < 1 ? TEXTS.go : '');
    hud.hint(playing && role === 'gunner' && !me.ammo && !isDown(state, me) ? TEXTS.empty : '');
    hud.update(state, cast, human);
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
    if (mode === 'play') updateHud(now);
    const playing = mode === 'play' || mode === 'paused';
    const alpha = running() ? carry / TICK_MS : 1;
    const eye = playing ? human : NOBODY;
    controls.settle(elapsed / 1000);
    world.render({
      state,
      previous,
      alpha,
      time: now,
      dt: mode === 'paused' && !round.live ? 0 : elapsed / 1000,
      human: eye,
      look: controls.look,
      lift: controls.lift,
      zoom: controls.zoom,
    });
    overlay.draw(playing ? { world, state, human, cast, dropped, popups, hurts, time: now } : null);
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
