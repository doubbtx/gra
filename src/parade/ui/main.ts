import type { Difficulty } from '../../data/bots.ts';
import { GENERALS, OWN, rivals } from '../../data/generals.ts';
import type { Minigame, OpenMinigame, Party } from '../../game/minigame.ts';
import { portraits } from '../../ui/figure.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { botInput, createBot, type BotMind } from '../sim/bots.ts';
import { createParade, NOWHERE, results, step } from '../sim/parade.ts';
import type { GameEvent, Input, ParadeState } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { BEAT } from './crowd.ts';
import { Hud, type Choice } from './hud.ts';
import { Overlay, POPUP_MS, type Popup } from './overlay.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { Voices } from './voices.ts';
import { World } from './world.ts';

const HUMAN = 0;
const NOBODY = -1;
const TICK_MS = 1000 / TICKS_PER_SECOND;
const SAVE_KEY = 'defilada:1';
/** Podpowiedzi zmieniają się o tych sekundach marszu. Potem znikają. */
const HINTS = [[0, TEXTS.hintMarch], [8, TEXTS.hintFind], [16, '']] as const;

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
    // Jedyne miejsce, w którym dymek wywołuje głos.
    if (mode !== 'menu') sound.say(text, general, 0.7, pan(recruit), general === cast[HUMAN]);
  });

  let mode: 'off' | 'menu' | 'play' | 'paused' | 'results' = 'off';
  /** Partia zlecona przez resztę gry i miejsce, w które oddajemy jej wynik. Null, gdy minigra działa sama. */
  let order: { party: Party; done: (places: number[] | null) => void } | null = null;
  let state: ParadeState;
  let minds: BotMind[] = [];
  /** cast[gracz] to numer generała. Człowiek jest zawsze graczem 0. */
  let cast: number[] = [];
  let popups: Popup[] = [];
  /** Tick, w którym człowiek wskoczył w nowego rekruta. 0 to miejsce z początku gry. */
  let joined = 0;
  /** Czy człowiek widział już zmyłkę. Podpowiedź o niej pokazuje się raz. */
  let trickHint = 0;
  let carry = 0;
  let lastFrame = 0;
  let awake = false;

  const hud = new Hud(stage.querySelector('#ui')!, choice, portraits(world.art).hats, {
    onPlay: startGame,
    onLeave: () => leave(mode === 'results' ? results(state).places : null),
    onMenu: openMenu,
    onResume: resume,
    onChoice: saveChoice,
  });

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
    return { cast: [choice.general, ...rivals(choice.general, OWN - 1)], seed: Math.floor(Math.random() * 2 ** 31), difficulty };
  }

  function newGame({ cast: generals, seed, difficulty }: Party): void {
    cast = [...generals];
    state = createParade(cast.length, seed);
    minds = cast.map((_, id) => createBot(BOT_SKILLS[difficulty], seed + 31 * (id + 1)));
    popups = [];
    joined = trickHint = 0;
    carry = 0;
    voices.reset();
    world.reset(cast, state.recruits.length);
  }

  function openMenu(): void {
    mode = 'menu';
    controls.active = false;
    newGame(ownParty('easy'));
    hud.showMenu();
    wake();
  }

  function startGame(): void {
    newGame(order?.party ?? ownParty(choice.difficulty));
    sound.unlock(cast);
    mode = 'play';
    controls.clear();
    controls.active = true;
    hud.closePanel();
    hud.setPlaying(true);
    wake();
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
    hud.showPause();
  }

  function resume(): void {
    if (mode !== 'paused') return;
    mode = 'play';
    controls.clear();
    controls.active = true;
    hud.closePanel();
  }

  const seatOf = (player: number): number => state.hidden.seats[player] ?? NOWHERE;

  function humanInput(): Input {
    const click = controls.click();
    return { pose: controls.pose(), accuse: click ? world.recruitAt(click.x, click.y) : NOWHERE };
  }

  /** Z której strony ekranu słychać rekruta. */
  const pan = (recruit: number) => Math.max(-0.7, Math.min(0.7, (world.middle(recruit).x / innerWidth) * 1.4 - 0.7));

  function advance(now: number): void {
    const withHuman = mode === 'play';
    const before = seatOf(HUMAN);
    const best = Math.max(1, ...state.players.map((p) => p.points));
    const led = state.players.map((p) => p.points === best);
    step(state, minds.map((mind, id) => (withHuman && id === HUMAN ? humanInput() : botInput(mind, state, { player: id, seat: seatOf(id) }))));
    if (before === NOWHERE && seatOf(HUMAN) !== NOWHERE) joined = state.tick;
    world.onEvents(state.events, state);
    if (!withHuman) {
      if (state.phase === 'over' && mode === 'menu') newGame(ownParty('easy'));
      return;
    }
    sound.onEvents(state.events, HUMAN, state.order, pan);
    if (state.phase === 'march' && state.tick % BEAT === 0) sound.beat(state.tick % (2 * BEAT) === 0);
    const left = state.endsAt - state.tick;
    if (left > 0 && left <= 3 * TICKS_PER_SECOND && left % TICKS_PER_SECOND === 0) sound.tick(left === TICKS_PER_SECOND);
    for (const event of state.events) onHumanEvent(event, now, led);
    if (state.phase === 'over') {
      mode = 'results';
      controls.active = false;
      hud.showResults(state, cast, HUMAN);
      popups = [];
      voices.reset();
      const winner = results(state).places.indexOf(1);
      voices.say(cast[winner]!, winnerSeat(), 'win', now);
    }
  }

  const winnerSeat = (): number => seatOf(results(state).places.indexOf(1));

  function onHumanEvent(e: GameEvent, now: number, led: readonly boolean[]): void {
    const name = (player: number) => GENERALS[cast[player]!]!.name;
    if (e.type === 'order' && state.order.trick && !trickHint) trickHint = state.tick;
    if (e.type === 'wrong' && e.player === HUMAN) {
      hud.tell(TEXTS.wrong);
      popups.push({ text: String(RULES.wrongPoints).replace('-', '−'), recruit: e.recruit, since: now, big: false });
    }
    if (e.type !== 'caught') return;
    const mine = e.by.includes(HUMAN);
    popups.push({ text: mine ? `${name(e.victim)} +${RULES.catchPoints}` : name(e.victim), recruit: e.recruit, since: now, big: mine });
    if (e.victim === HUMAN) hud.tell(TEXTS.caught(name(e.by[0]!)));
    voices.caught(cast[e.victim]!, e.recruit, led[e.victim]!, now);
  }

  function updateHud(now: number): void {
    popups = popups.filter((p) => now - p.since < POPUP_MS);
    const left = Math.ceil((state.endsAt - state.tick) / TICKS_PER_SECOND);
    const gone = RULES.marchTicks / TICKS_PER_SECOND - left;
    if (state.phase === 'countdown') hud.announce(String(left));
    else hud.announce(gone < 1 ? TEXTS.go : '');
    const hint = [...HINTS].reverse().find(([from]) => gone >= from)![1];
    const trick = trickHint > 0 && state.tick - trickHint < 5 * TICKS_PER_SECOND;
    hud.hint(state.phase === 'countdown' ? TEXTS.hintYou : trick ? TEXTS.hintTrick : hint);
    hud.update(state, cast, HUMAN);
  }

  function frame(now: number): void {
    if (mode === 'off') {
      awake = false;
      return;
    }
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
    if (mode === 'play') updateHud(now);
    const playing = mode === 'play' || mode === 'paused';
    const mine = playing ? seatOf(HUMAN) : NOWHERE;
    world.render({
      show: state,
      alpha: running() ? carry / TICK_MS : 1,
      time: now,
      dt: mode === 'paused' ? 0 : elapsed / 1000,
      mine,
      reveal: mode === 'results' ? state.hidden.seats : null,
      winner: mode === 'results' ? winnerSeat() : NOBODY,
      covered: mode !== 'play' && innerWidth > 900 ? 540 / innerWidth : 0,
    });
    const aimed = mode === 'play' ? world.recruitAt(controls.cursor.x, controls.cursor.y) : NOWHERE;
    overlay.draw({ world, show: state, human: playing ? HUMAN : NOBODY, mine, joined, aimed, cursor: controls.cursor, speeches: mode === 'menu' ? [] : voices.speeches, popups, time: now, calm: world.calm });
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
    play: (party) =>
      new Promise((done) => {
        order = { party, done };
        hud.linked = true;
        startGame();
      }),
  };
  return game;
};
