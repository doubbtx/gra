import type { Difficulty } from '../../data/bots.ts';
import { company, GENERALS, rivals } from '../../data/generals.ts';
import { openRound, resultOf, type MinigameResult, type Minigame, type OpenMinigame, type Party } from '../../game/minigame.ts';
import type { Round } from '../../net/round.ts';
import { portraits } from '../../ui/figure.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { SCOPES } from '../data/look.ts';
import { gunOf, isRearming, swayOf } from '../sim/flight.ts';
import { SNIPERS } from '../sim/online.ts';
import { IDLE_INPUT, placesOf } from '../sim/snipers.ts';
import type { GameEvent, Input, SniperState } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { Hud } from './hud.ts';
import type { Choice } from '../../ui/cards.ts';
import { at } from './meadow.ts';
import { Overlay, POPUP_MS, type Popup } from './overlay.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { Announcer } from '../../ui/announcer.ts';
import { Ending } from '../../ui/ending.ts';
import { Voices } from './voices.ts';
import { World } from './world.ts';

const NOBODY = -1;
const TICK_MS = 1000 / TICKS_PER_SECOND;
const SAVE_KEY = 'snajperzy:1';
/** Podpowiedzi zmieniają się o tych sekundach strzelania. Potem znikają. */
const HINTS = [[0, TEXTS.hintMarks], [9, TEXTS.hintWind], [17, TEXTS.hintCart], [24, TEXTS.hintBreath], [30, '']] as const;

/** Zawody snajperskie jako część gry. */
export const openSnipers: OpenMinigame = (stage) => {
  stage.innerHTML = `<style>${css}</style><canvas id="meadow"></canvas><canvas id="above"></canvas><div id="ui"></div>`;
  const canvas = stage.querySelector<HTMLCanvasElement>('#meadow')!;
  const world = openWorld();
  const overlay = new Overlay(stage.querySelector<HTMLCanvasElement>('#above')!);
  const controls = new Controls(canvas);
  const choice = loadChoice();
  const sound = new Sound();
  const voices = new Voices((text, general) => {
    if (mode !== 'menu') sound.say(text, general, 0.7, 0, general === cast[human]);
  });
  controls.onRelease = pause;
  const announcer = new Announcer((line) => sound.announce(line));

  let mode: 'off' | 'menu' | 'play' | 'paused' | 'results' = 'off';
  /** Partia zlecona przez resztę gry i miejsce, w które oddajemy jej wynik. Null, gdy minigra działa sama. */
  let order: { party: Party; done: (result: MinigameResult | null) => void } | null = null;
  let round: Round<SniperState, Input>;
  /** Numer gracza przy tym komputerze. */
  let human = 0;
  let state: SniperState;
  /** cast[gracz] to numer generała. */
  let cast: number[] = [];
  let popups: Popup[] = [];
  let carry = 0;
  /** Kiedy gracz strzelił i o ile mocniej buja się przez to luneta. */
  let shot = { tick: -999, kick: 0 };
  let lastFrame = 0;
  let awake = false;

  const hud = new Hud(stage.querySelector('#ui')!, choice, portraits(world.art), {
    onPlay: startGame,
    onLeave: () => leave(mode === 'results' ? resultOf(SNIPERS, state) : null),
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
    round = openRound(SNIPERS, party, 'snipers');
    ({ state, me: human } = round);
    controls.reset();
    popups = [];
    carry = 0;
    shot = { tick: -999, kick: 0 };
    voices.reset();
    announcer.reset(human, sound);
    ending.reset();
    world.reset(cast, state, human);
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
    announcer.say('start', 'range');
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

  function humanInput(): Input {
    const { x, z } = controls.aim;
    // Kliknięcie sprzed startu nie może wystrzelić po nim.
    const fire = controls.shot() && state.phase === 'shoot' && !isRearming(state);
    return { x, z, hold: controls.hold && state.phase === 'shoot' && !isRearming(state), fire };
  }

  /** Z której strony słychać miejsce na łące, względem tego, dokąd patrzy gracz. */
  const pan = (x: number, y: number) => Math.max(-0.7, Math.min(0.7, (x / Math.max(40, y) - controls.aim.x) * 5));

  function advance(now: number): void {
    // W menu gra sam bot. Kto otworzył pauzę w partii ze znajomymi, ten tylko leży.
    const input = mode === 'play' ? humanInput() : mode === 'paused' ? { ...IDLE_INPUT, ...controls.aim } : null;
    const events = round.advance(input);
    state = round.state;
    world.track(state, mode === 'menu' ? NOBODY : human);
    world.onEvents(events, state, mode === 'menu' ? NOBODY : human, now);
    if (mode === 'menu') {
      if (state.phase === 'over') newGame(ownParty('easy'));
      return;
    }
    sound.onEvents(events, human, state, pan);
    sound.carts(state, controls.aim.x, pan);
    if (events.some((e) => e.type === 'gold')) announcer.say('gnome');
    if (events.some((e) => e.type === 'rearm')) announcer.say('rearm');
    if (state.phase === 'shoot') {
      announcer.watch(state.players.map((p) => p.points));
    }
    const left = state.phaseEndsAt - state.tick;
    ending.watch(state.phase === 'shoot' ? { left, whole: RULES.shootTicks, last: true } : null);
    if (state.phase === 'countdown' && left > 0 && left <= 3 * TICKS_PER_SECOND && left % TICKS_PER_SECOND === 0) sound.tick(left === TICKS_PER_SECOND);
    if (events.some((e) => e.type === 'shot' && e.player === human)) shot = { tick: state.tick, kick: gunOf(state).kick };
    for (const event of events) onHumanEvent(event, now);
    if (state.phase === 'over') {
      mode = 'results';
      controls.release();
      hud.showResults(state, cast, human);
      popups = [];
      voices.reset();
      voices.win(cast[winner()]!, now);
    }
  }

  /** Odrzut rozbujałby lunetę w jednym ticku, a obraz by przeskoczył. Na ekranie narasta przez chwilę i jest prawdziwy, zanim da się znowu strzelić. */
  const calmed = (tick: number) => state.players.map((p, i) => (i === human ? { ...p, shake: Math.max(0, p.shake - shot.kick * Math.exp((shot.tick - 1 - tick) * 0.12)) } : p));

  const winner = (): number => placesOf(state).indexOf(1);

  function onHumanEvent(e: GameEvent, now: number): void {
    const name = (player: number) => GENERALS[cast[player]!]!.name;
    if (e.type === 'hit') {
      const mine = e.player === human;
      popups.push({ text: mine ? `+${e.points}` : `${name(e.player)} +${e.points}`, at: at(e.x, e.y, e.z), since: now, mine });
      if (e.kind === 'gold') hud.tell(mine ? `+${e.points}` : TEXTS.goldTaken(name(e.player)));
    }
    if (e.type === 'smoke') hud.tell(e.by === human ? TEXTS.youSmoked : TEXTS.smoked(name(e.by)));
    if (e.type === 'cows') hud.tell(e.by === human ? TEXTS.youRang : TEXTS.cows(name(e.by)));
    if (e.type === 'cow' && e.player === human) hud.tell(`${TEXTS.cowHit} ${String(RULES.cows.points).replace('-', '−')}`);
    if (e.type === 'gold') hud.tell(TEXTS.gold);
    if (e.type === 'rearm') popups = [];
  }

  function updateHud(now: number): void {
    popups = popups.filter((p) => now - p.since < POPUP_MS);
    const left = Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND);
    const gone = RULES.shootTicks / TICKS_PER_SECOND - left;
    const rearming = isRearming(state);
    if (state.phase === 'countdown') hud.announce(String(left));
    else hud.announce(gone < 1 ? TEXTS.go : rearming ? TEXTS.rearm : '', rearming);
    hud.arm(gunOf(state), state.phase === 'countdown' || rearming);
    const hint = [...HINTS].reverse().find(([from]) => gone >= from)![1];
    hud.hint(rearming ? '' : state.phase === 'countdown' || !controls.scoped ? TEXTS.hintScope : hint);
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
    controls.fov = SCOPES[gunOf(state).key].fov;
    if (mode === 'play') updateHud(now);
    const playing = mode === 'play' || mode === 'paused';
    const alpha = running() ? carry / TICK_MS : 1;
    const eye = playing ? human : NOBODY;
    const sway = playing && state.phase === 'shoot' ? swayOf({ tick: state.tick - 1 + alpha, players: calmed(state.tick - 1 + alpha) }, human) : { x: 0, z: 0 };
    world.render({
      state,
      alpha,
      time: now,
      dt: mode === 'paused' && !round.live ? 0 : elapsed / 1000,
      eye,
      aim: { x: controls.aim.x + sway.x, z: controls.aim.z + sway.z },
      scoped: controls.scoped && state.phase === 'shoot' && !isRearming(state),
    });
    overlay.draw({ world, state, alpha, human: eye, cast, popups, time: now });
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
