import type { Difficulty } from '../../data/bots.ts';
import { company, GENERALS, rivals } from '../../data/generals.ts';
import { openRound, resultOf, type MinigameResult, type Minigame, type OpenMinigame, type Party } from '../../game/minigame.ts';
import type { Round } from '../../net/round.ts';
import { portraits } from '../../ui/figure.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { HALLS } from '../data/hall.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { hatReady, IDLE_INPUT, results } from '../sim/brawl.ts';
import { SWAP } from '../sim/online.ts';
import type { GameEvent, Hall, Input, SwapState } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { Hud } from './hud.ts';
import type { Choice } from '../../ui/cards.ts';
import { Overlay } from './overlay.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { Announcer } from '../../ui/announcer.ts';
import { Ending } from '../../ui/ending.ts';
import { Voices } from './voices.ts';
import { weaponPhotos } from './weapons.ts';
import { positionsOf, World, type Positions } from './world.ts';

const NOBODY = -1;
const TICK_MS = 1000 / TICKS_PER_SECOND;
const SAVE_KEY = 'zamiana:1';
/** Tyle na początku walki widać podpowiedź o czapce, a podpowiedź o ostatnim sercu pokazuje się najwyżej tyle razy. */
/** Tyle na początku wisi przypomnienie, że dach nie ma ścian. */
const ROOF_TICKS = 5 * TICKS_PER_SECOND;
const HINT_TICKS = 9 * TICKS_PER_SECOND;
const LAST_HINTS = 3;
/** Narratorka mówi o zamianie najwyżej raz na tyle ticków. */
const SWAP_CALL_TICKS = 25 * TICKS_PER_SECOND;

/** Zamiana jako część gry. */
export const openSwap: OpenMinigame = (stage) => {
  stage.innerHTML = `<style>${css}</style><canvas id="hall"></canvas><canvas id="above"></canvas><div id="ui"></div>`;
  const canvas = stage.querySelector<HTMLCanvasElement>('#hall')!;
  const world = openWorld();
  const overlay = new Overlay(stage.querySelector<HTMLCanvasElement>('#above')!);
  const controls = new Controls(canvas);
  const choice = loadChoice();
  const sound = new Sound();
  const voices = new Voices((player, text) => {
    if (mode === 'menu') return;
    sound.say(text, cast[player]!, player === human ? 0.75 : 0.45, pan(state.players[player]!.body), player === human);
  });
  const announcer = new Announcer((line) => sound.announce(line));

  let mode: 'off' | 'menu' | 'play' | 'paused' | 'results' = 'off';
  /** Partia zlecona przez resztę gry i miejsce, w które oddajemy jej wynik. Null, gdy minigra działa sama. */
  let order: { party: Party; done: (result: MinigameResult | null) => void } | null = null;
  let round: Round<SwapState, Input>;
  /** Numer gracza przy tym komputerze. */
  let human = 0;
  let state: SwapState;
  let previous: Positions;
  /** cast[gracz] to numer generała, czyli czapki. */
  let cast: number[] = [];
  /** Wybrana broń albo -1. */
  let pick = -1;
  /** Kiedy gracz przy tym komputerze ostatnio zmienił ciało i kiedy narratorka o tym mówiła. */
  let swappedAt = -Infinity;
  let calledAt = -Infinity;
  /** Ile razy gracz został już z ostatnim sercem i czy właśnie ma tylko jedno. */
  let lastHearts = 0;
  let onLast = false;
  let carry = 0;
  let lastFrame = 0;
  let awake = false;

  const portrait = portraits(world.art);
  const icons = portrait.hats.map((src) => Object.assign(new Image(), { src }));
  const hud = new Hud(stage.querySelector('#ui')!, choice, portrait, weaponPhotos(), {
    onPlay: startGame,
    onLeave: () => leave(mode === 'results' ? resultOf(SWAP, state) : null),
    onMenu: openMenu,
    onResume: resume,
    onChoice: saveChoice,
    onPick: (weapon) => {
      if (state.phase !== 'choose' || pick === weapon) return;
      pick = weapon;
      sound.pick();
    },
  });
  const ending = new Ending(stage.querySelector('#ui')!, sound, announcer);

  /** Sala, w której trwa ta partia. */
  function hall(): Hall {
    return HALLS[state.hall]!;
  }

  function openWorld(): World {
    try {
      return new World(canvas, HALLS[0]!);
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
    round = openRound(SWAP, party, 'swap');
    ({ state, me: human } = round);
    pick = -1;
    swappedAt = calledAt = -Infinity;
    lastHearts = 0;
    onLast = false;
    // W menu widać od razu bijatykę, a nie wybór broni.
    if (mode === 'menu') while (state.phase !== 'play') {
      round.advance(null);
      state = round.state;
    }
    previous = positionsOf(state);
    carry = 0;
    voices.reset();
    announcer.reset(human, sound);
    ending.reset();
    world.reset(cast, hall());
    hud.place(hall());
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
    sound.place(hall());
    // O balu mówi tylko w sali balowej.
    if (hall().open) announcer.say('start');
    else announcer.say('start', 'ball');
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

  function humanInput(): Input {
    if (state.phase === 'choose') return { ...IDLE_INPUT, pick };
    if (state.phase !== 'play') return IDLE_INPUT;
    const move = controls.move();
    const me = state.bodies[state.players[human]!.body]!;
    const target = world.pointAt(controls.cursor.x, controls.cursor.y);
    const look = target ? { x: target.x - me.x, y: target.y - me.y } : { x: 0, y: 0 };
    const far = Math.hypot(look.x, look.y) || 1;
    return {
      moveX: move.x,
      moveY: move.y,
      lookX: look.x / far,
      lookY: look.y / far,
      hit: controls.button('hit'),
      hat: controls.button('hat'),
      dash: controls.dash(),
      pick,
    };
  }

  /** Z której strony sali słychać dane ciało. */
  const pan = (body: number) => (state.bodies[body]!.x / hall().width) * 1.4 - 0.7;

  function advance(now: number): void {
    const withHuman = mode !== 'menu';
    previous = positionsOf(state);
    const events = round.advance(mode === 'play' ? humanInput() : null);
    state = round.state;
    world.onEvents(events, state, withHuman ? state.players[human]!.body : NOBODY);
    voices.onEvents(events, state, cast, withHuman ? human : NOBODY, now);
    if (!withHuman) {
      if (state.phase === 'over' && mode === 'menu') newGame(ownParty('normal'));
      return;
    }
    sound.onEvents(events, state, human, pan);
    const left = state.phaseEndsAt - state.tick;
    ending.watch(state.phase === 'play' ? { left, whole: RULES.playTicks, last: true } : state.phase === 'choose' ? { left, whole: RULES.chooseTicks } : null);
    if (events.some((e) => e.type === 'swap' && (e.player === human || e.victim === human))) swappedAt = state.tick;
    if (events.some((e) => e.type === 'ready')) controls.clear();
    const last = state.bodies[state.players[human]!.body]!.health === 1;
    if (last && !onLast) lastHearts++;
    onLast = last;
    report(events);
    if (state.phase === 'over') {
      mode = 'results';
      controls.active = false;
      hud.showResults(state, cast, human);
      voices.reset();
      voices.say(results(state).places.indexOf(1), 'win', cast, now);
    }
  }

  /** Komunikaty narratorki. */
  function report(events: readonly GameEvent[]): void {
    for (const e of events) {
      if (e.type === 'swap' && (e.player === human || e.victim === human) && state.tick - calledAt > SWAP_CALL_TICKS) {
        calledAt = state.tick;
        announcer.say('swap');
      }
      if ((e.type === 'knockout' || e.type === 'out') && announcer.leads(e.victim)) announcer.say('leadDown');
    }
    if (state.phase !== 'over') announcer.watch(state.players.map((p) => p.points));
  }

  function hint(since: number): string {
    if (state.phase === 'countdown') return TEXTS.hintYou;
    if (state.phase !== 'play') return '';
    if (onLast && lastHearts <= LAST_HINTS && hatReady(state, human)) return TEXTS.hintLast;
    if (hall().open && since < ROOF_TICKS) return TEXTS.hintRoof;
    return since < HINT_TICKS && !state.players[human]!.swaps ? TEXTS.hintHat : '';
  }

  function updateHud(): void {
    const left = Math.max(0, Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND));
    const since = state.phase === 'play' ? state.tick - state.startedAt : 0;
    hud.updateArmoury(state, cast, human, pick, left);
    if (state.phase === 'countdown') hud.announce(String(left));
    else if (state.phase === 'play' && since < TICKS_PER_SECOND * 0.7) hud.announce(TEXTS.places[hall().key].go);
    else hud.announce(state.phase === 'play' && left <= 3 ? String(left) : '', true);
    hud.hint(hint(since));
    hud.update(state, cast, human, state.phase === 'play' || state.phase === 'over' ? left : RULES.playTicks / TICKS_PER_SECOND);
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
    const shown = mode === 'menu' ? NOBODY : human;
    world.render({
      state,
      previous,
      alpha: running() ? carry / TICK_MS : 1,
      time: now,
      dt: mode === 'paused' && !round.live ? 0 : elapsed / 1000,
      cast,
      human: shown,
    });
    overlay.draw({ world, state, human: shown, sinceSwap: state.tick - swappedAt, hats: cast.map((general) => icons[general]!), time: now, calm: world.calm });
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
