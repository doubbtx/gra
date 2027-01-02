import type { Difficulty } from '../../data/bots.ts';
import { company, GENERALS, rivals } from '../../data/generals.ts';
import { openRound, resultOf, type MinigameResult, type Minigame, type OpenMinigame, type Party } from '../../game/minigame.ts';
import type { Round } from '../../net/round.ts';
import { portraits } from '../../ui/figure.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { PARADE } from '../sim/online.ts';
import { canWrite, IDLE_INPUT, INSPECTION, MIRROR, NOWHERE, PAIRS, results, timesNow } from '../sim/parade.ts';
import type { GameEvent, Input, ParadeState, Show } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { BEAT } from './crowd.ts';
import { Hud } from './hud.ts';
import type { Choice } from '../../ui/cards.ts';
import { Overlay, POPUP_MS, type Popup } from './overlay.ts';
import { Sight } from './sight.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { Announcer } from '../../ui/announcer.ts';
import { Ending } from '../../ui/ending.ts';
import { Voices } from './voices.ts';
import { World } from './world.ts';

const NOBODY = -1;
const TICK_MS = 1000 / TICKS_PER_SECOND;
const SAVE_KEY = 'defilada:1';
/** Tyle milisekund widać na koniec, kto się za kim chował. */
const REVEAL_MS = 2600;
/** Tyle ticków czekamy z pokazaniem, kto się gdzie chował. */
const LATE_NEWS = 20;
/** Podpowiedzi zmieniają się o tych sekundach marszu. Potem znikają. */
const HINTS = [[0, TEXTS.hintMarch], [8, TEXTS.hintFind], [16, '']] as const;
/** Przy innych defiladach najpierw przypominamy ich zasadę. */
const KIND_HINTS: Partial<Record<number, string>> = { [MIRROR]: TEXTS.hintMirror, [INSPECTION]: TEXTS.hintInspection, [PAIRS]: TEXTS.hintPairs };

/** Defilada jako część gry. */
export const openParade: OpenMinigame = (stage) => {
  stage.innerHTML = `<style>${css}</style><canvas id="street"></canvas><canvas id="above"></canvas><div id="ui"></div>`;
  const canvas = stage.querySelector<HTMLCanvasElement>('#street')!;
  const world = openWorld();
  const overlay = new Overlay(stage.querySelector<HTMLCanvasElement>('#above')!);
  const controls = new Controls(canvas);
  const choice = loadChoice();
  const sound = new Sound();
  const voices = new Voices((text, general, recruit) => {
    if (mode !== 'menu') sound.say(text, general, 0.7, pan(recruit), general === cast[human]);
  });
  const announcer = new Announcer((line) => sound.announce(line));

  let mode: 'off' | 'menu' | 'play' | 'paused' | 'results' = 'off';
  /** Partia zlecona przez resztę gry i miejsce, w które oddajemy jej wynik. Null, gdy minigra działa sama. */
  let order: { party: Party; done: (result: MinigameResult | null) => void } | null = null;
  let round: Round<ParadeState, Input>;
  /** Numer gracza przy tym komputerze. */
  let human = 0;
  let state: ParadeState;
  /** To samo co `state`, ale tak, jak ma to wyglądać na tym ekranie. */
  let show: Show;
  const sight = new Sight();
  /** Ostatnio kliknięty rekrut. */
  let aim = NOWHERE;
  /** cast[gracz] to numer generała. */
  let cast: number[] = [];
  let popups: Popup[] = [];
  /** Tick, w którym człowiek wskoczył w nowego rekruta. 0 to miejsce z początku gry. */
  let joined = 0;
  /** Czy człowiek widział już zmyłkę. Podpowiedź o niej pokazuje się raz. */
  let trickHint = 0;
  /** To samo o napisie kredą. */
  let chalkHint = 0;
  let carry = 0;
  let lastFrame = 0;
  let awake = false;
  /** Kiedy skończyła się defilada. */
  let overAt = 0;

  const hud = new Hud(stage.querySelector('#ui')!, choice, portraits(world.art), {
    onPlay: startGame,
    onLeave: () => leave(mode === 'results' ? resultOf(PARADE, state) : null),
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
    round = openRound(PARADE, party, 'parade');
    ({ state, me: human } = round);
    sight.reset(state);
    show = state;
    aim = NOWHERE;
    popups = [];
    joined = trickHint = chalkHint = 0;
    carry = 0;
    voices.reset();
    announcer.reset(human, sound);
    ending.reset();
    world.reset(cast, state.recruits.length, state.kind);
  }

  function openMenu(): void {
    mode = 'menu';
    controls.active = false;
    newGame(ownParty('easy'));
    hud.setPlaying(false);
    hud.cards.showMenu();
    wake();
  }

  function startGame(): void {
    newGame(order?.party ?? ownParty(choice.difficulty));
    sound.unlock(cast, human);
    announcer.say('start', 'parade');
    mode = 'play';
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

  const seatOf = (player: number): number => state.hidden.seats[player] ?? NOWHERE;

  function humanInput(): Input {
    // Przed startem i bez przebrania klawisze nic nie robią. Inaczej nowy rekrut od razu powtórzyłby ruch poprzedniego.
    if (state.phase !== 'march' || seatOf(human) === NOWHERE) {
      controls.clear();
      return IDLE_INPUT;
    }
    const click = controls.click();
    if (click) aim = world.recruitAt(click.x, click.y);
    controls.mayWrite = canWrite(state, human);
    const chalk = controls.writing();
    if (chalk) hud.tell(TEXTS.chalkDone);
    return { pose: controls.held, aim, point: click !== null && aim !== NOWHERE, chalk, write: chalk !== 0 };
  }

  /** Z której strony ekranu słychać rekruta. */
  const pan = (recruit: number) => Math.max(-0.7, Math.min(0.7, (world.middle(recruit).x / innerWidth) * 1.4 - 0.7));

  function advance(now: number): void {
    const before = seatOf(human);
    const best = Math.max(1, ...state.players.map((p) => p.points));
    const led = state.players.map((p) => p.points === best);
    // W menu gra sam bot. Kto otworzył pauzę w partii ze znajomymi, ten stoi bez ruchu.
    const input = mode === 'play' ? humanInput() : null;
    const events = round.advance(input);
    state = round.state;
    if (seatOf(human) !== before) controls.clear();
    if ((before === NOWHERE && seatOf(human) !== NOWHERE) || events.some((e) => e.type === 'next')) joined = state.tick;
    show = sight.follow(state, events, seatOf(human), state.phase === 'march' && mode === 'play' ? controls.held : 0);
    world.onEvents(events, show);
    if (mode === 'menu') {
      if (state.phase === 'over') newGame(ownParty('easy'));
      return;
    }
    sound.onEvents(events, human, state, pan);
    if (state.phase === 'march') {
      announcer.watch(state.players.map((p) => p.points));
    }
    if (state.phase === 'march' && state.tick % BEAT === 0) sound.beat(state.tick % (2 * BEAT) === 0);
    const left = state.phaseEndsAt - state.tick;
    ending.watch(state.phase === 'march' ? { left, whole: RULES.marchTicks, last: state.part === state.kinds.length - 1 } : null);
    if (state.phase === 'countdown' && left > 0 && left <= 3 * TICKS_PER_SECOND && left % TICKS_PER_SECOND === 0) sound.tick(left === TICKS_PER_SECOND);
    for (const event of events) onHumanEvent(event, now, led);
    if (state.phase === 'over') {
      mode = 'results';
      overAt = now;
      controls.active = false;
      popups = [];
      voices.reset();
      const winner = results(state).places.indexOf(1);
      voices.say(cast[winner]!, winnerSeat(), 'win', now);
    }
  }

  /** Między defiladami wszyscy na chwilę zrzucają przebranie. Chwilę później niż koniec marszu, żeby zdążyły dojść ostatnie wieści z serwera. */
  const unveiling = (): boolean => state.phase === 'unveil' && state.phaseEndsAt - state.tick < RULES.unveilTicks - LATE_NEWS && !state.hidden.seats.includes(NOWHERE);

  const winnerSeat = (): number => seatOf(results(state).places.indexOf(1));

  function onHumanEvent(e: GameEvent, now: number, led: readonly boolean[]): void {
    const name = (player: number) => GENERALS[cast[player]!]!.name;
    if (e.type === 'order' && state.order.trick && !trickHint) trickHint = state.tick;
    if (e.type === 'chalk' && !chalkHint) chalkHint = state.tick;
    if (e.type === 'wrong' && e.player === human && e.excused) hud.tell(TEXTS.excused);
    else if (e.type === 'wrong' && e.player === human) {
      hud.tell(TEXTS.wrong);
      popups.push({ text: String(RULES.wrongPoints * timesNow(state)).replace('-', '−'), recruit: e.recruit, since: now, big: false });
    }
    if (e.type !== 'caught') return;
    const mine = e.by.includes(human);
    popups.push({ text: mine ? `${name(e.victim)} +${RULES.catchPoints * timesNow(state)}` : name(e.victim), recruit: e.recruit, since: now, big: mine });
    if (e.victim === human) hud.tell(TEXTS.caught(name(e.by[0]!)));
    voices.caught(cast[e.victim]!, e.recruit, led[e.victim]!, now);
  }

  function updateHud(now: number): void {
    popups = popups.filter((p) => now - p.since < POPUP_MS);
    const left = Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND);
    const gone = RULES.marchTicks / TICKS_PER_SECOND - left;
    if (state.phase === 'countdown') hud.announce(String(left));
    else if (state.phase === 'unveil') hud.announce(state.part === state.kinds.length - 2 ? TEXTS.lastNext : TEXTS.next, true);
    else hud.announce(gone < 1 ? TEXTS.go : '');
    const hint = [...HINTS].reverse().find(([from]) => gone >= from)![1];
    const fresh = (since: number) => since > 0 && state.tick - since < 5 * TICKS_PER_SECOND;
    hud.hint(state.phase === 'unveil' ? TEXTS.hintUnveil : state.phase === 'countdown' ? (state.part ? TEXTS.kinds[state.kind]!.rule : TEXTS.hintYou) : fresh(chalkHint) ? TEXTS.hintChalk : fresh(trickHint) ? TEXTS.hintTrick : (hint === TEXTS.hintMarch && KIND_HINTS[state.kind]) || hint);
    hud.chalk(!canWrite(state, human) || seatOf(human) === NOWHERE ? 'off' : controls.chalk ? 'held' : 'ready');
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
    // Najpierw wszyscy zrzucają przebranie. Wyniki leżą potem na ostatnim obrazku, więc świat już się nie rusza.
    if (mode === 'results' && now - overAt > REVEAL_MS) {
      hud.showResults(state, cast, human);
      awake = false;
      return;
    }
    if (mode === 'play') updateHud(now);
    const playing = mode === 'play' || mode === 'paused';
    const unveiled = unveiling();
    const mine = playing && !unveiled ? seatOf(human) : NOWHERE;
    world.render({
      show,
      alpha: running() ? carry / TICK_MS : 1,
      time: now,
      dt: mode === 'paused' && !round.live ? 0 : elapsed / 1000,
      mine,
      reveal: mode === 'results' || unveiled ? state.hidden.seats : null,
    });
    const aimed = mode === 'play' ? world.recruitAt(controls.cursor.x, controls.cursor.y) : NOWHERE;
    overlay.draw({ world, show, human: playing ? human : NOBODY, mine, joined, aimed, cursor: controls.cursor, popups, time: now, calm: world.calm });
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
