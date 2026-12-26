import type { Difficulty } from '../../data/bots.ts';
import { GENERALS } from '../../data/generals.ts';
import type { Minigame, OpenMinigame, Party } from '../../game/minigame.ts';
import { portraits } from '../../ui/figure.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { BALLROOM } from '../data/hall.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { botInput, createBot, type BotMind } from '../sim/bots.ts';
import { createBrawl, IDLE_INPUT, playerIn, results, step } from '../sim/brawl.ts';
import type { GameEvent, Input, SwapState } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { Hud, type Choice } from './hud.ts';
import { Overlay, POPUP_MS, type Popup } from './overlay.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { Voices } from './voices.ts';
import { positionsOf, World, type Positions } from './world.ts';

const HUMAN = 0;
const NOBODY = -1;
const TICK_MS = 1000 / TICKS_PER_SECOND;
const SAVE_KEY = 'zamiana:1';
/** Tak długo na początku gry widać podpowiedź o białej obwódce. */
const HINT_TICKS = 9 * TICKS_PER_SECOND;

/** Zamiana jako część gry. */
export const openSwap: OpenMinigame = (stage) => {
  stage.innerHTML = `<style>${css}</style><canvas id="hall"></canvas><canvas id="above"></canvas><div id="ui"></div>`;
  const canvas = stage.querySelector<HTMLCanvasElement>('#hall')!;
  const world = openWorld();
  const overlay = new Overlay(stage.querySelector<HTMLCanvasElement>('#above')!);
  const controls = new Controls(canvas);
  const choice = loadChoice();
  const sound = new Sound();
  sound.muted = choice.muted;
  const voices = new Voices(({ player, text }, general) => {
    if (mode === 'menu') return;
    sound.mumble(text, general, player === HUMAN ? 0.8 : 0.4, pan(state.players[player]!.body));
  });

  let mode: 'off' | 'menu' | 'play' | 'paused' | 'results' = 'off';
  /** Partia zlecona przez resztę gry i miejsce, w które oddajemy jej wynik. Null, gdy minigra działa sama. */
  let order: { party: Party; done: (places: number[] | null) => void } | null = null;
  let state: SwapState;
  let previous: Positions;
  let minds: BotMind[] = [];
  /** cast[gracz] to numer generała, czyli czapki. Człowiek jest zawsze graczem 0. */
  let cast: number[] = [];
  let popups: Popup[] = [];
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
      return new World(canvas, BALLROOM);
    } catch (error) {
      const message = document.createElement('p');
      message.className = 'broken';
      message.textContent = TEXTS.no3d;
      stage.append(message);
      throw error;
    }
  }

  function loadChoice(): Choice {
    const choice: Choice = { general: 0, difficulty: 'normal', muted: false };
    try {
      const raw = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null') as Record<string, unknown> | null;
      if (raw && Number.isInteger(raw.general) && Number(raw.general) in GENERALS) choice.general = Number(raw.general);
      if (raw && Object.hasOwn(BOT_SKILLS, String(raw.difficulty))) choice.difficulty = raw.difficulty as Difficulty;
      choice.muted = raw?.muted === true;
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
    const others = GENERALS.map((_, i) => i).filter((i) => i !== choice.general);
    return { cast: [choice.general, ...others], seed: Math.floor(Math.random() * 2 ** 31), difficulty };
  }

  function newGame({ cast: generals, seed, difficulty }: Party): void {
    cast = [...generals];
    state = createBrawl(BALLROOM, cast.length, seed);
    previous = positionsOf(state);
    minds = state.players.map((p) => createBot(BOT_SKILLS[difficulty], seed + 31 * (p.id + 1)));
    popups = [];
    carry = 0;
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
    sound.unlock();
    newGame(order?.party ?? ownParty(choice.difficulty));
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

  function humanInput(): Input {
    if (state.phase !== 'play') return IDLE_INPUT;
    const move = controls.move();
    const me = state.bodies[state.players[HUMAN]!.body]!;
    const target = world.pointAt(controls.cursor.x, controls.cursor.y);
    return {
      moveX: move.x,
      moveY: move.y,
      lookX: target ? target.x - me.x : 0,
      lookY: target ? target.y - me.y : 0,
      hit: controls.hit(),
      dash: controls.dash(),
    };
  }

  /** Z której strony sali słychać dane ciało. */
  const pan = (body: number) => (state.bodies[body]!.x / BALLROOM.width) * 1.4 - 0.7;

  function advance(now: number): void {
    const withHuman = mode === 'play';
    previous = positionsOf(state);
    step(state, minds.map((mind, id) => (withHuman && id === HUMAN ? humanInput() : botInput(mind, state, id, BALLROOM))), BALLROOM);
    world.onEvents(state.events, state);
    voices.onEvents(state.events, (body) => playerIn(state, body), cast, withHuman ? HUMAN : NOBODY, now);
    if (!withHuman) {
      if (state.phase === 'over' && mode === 'menu') newGame(ownParty('normal'));
      return;
    }
    sound.onEvents(state.events, HUMAN, state.players[HUMAN]!.body, pan);
    const left = state.phaseEndsAt - state.tick;
    if (state.phase !== 'swap' && left > 0 && left <= RULES.warningTicks && left % TICKS_PER_SECOND === 0) sound.tick(left === TICKS_PER_SECOND);
    for (const event of state.events) onHumanEvent(event, now);
    if (state.phase === 'over') {
      mode = 'results';
      controls.active = false;
      hud.showResults(state, cast, HUMAN);
      voices.reset();
      voices.say(results(state).places.indexOf(1), 'win', cast, now);
    }
  }

  function onHumanEvent(e: GameEvent, now: number): void {
    if (e.type === 'swap') {
      const points = e.points[HUMAN]!;
      hud.tell(TEXTS.hearts(points));
      // Punkty wyskakują dopiero, gdy czapka wyląduje.
      if (points) popups.push({ text: `+${points}`, body: state.players[HUMAN]!.body, since: now + (RULES.swapTicks / TICKS_PER_SECOND) * 850 });
    }
    if (e.type !== 'knockout') return;
    if (e.victim === HUMAN) hud.tell(e.player === HUMAN ? TEXTS.ownChair : TEXTS.knockedOut(GENERALS[cast[e.player]!]!.name));
    else if (e.player === HUMAN) popups.push({ text: `+${RULES.knockoutPoints}`, body: e.body, since: now });
  }

  function updateHud(now: number): void {
    popups = popups.filter((p) => now - p.since < POPUP_MS);
    const left = Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND);
    const sinceTurn = RULES.turnTicks - (state.phaseEndsAt - state.tick);
    const first = state.turn === 0;
    if (state.phase === 'countdown') hud.announce(String(left));
    else if (state.phase === 'play' && first && sinceTurn < TICKS_PER_SECOND * 0.7) hud.announce(TEXTS.go);
    else hud.announce(state.phase === 'play' && left <= 3 ? String(left) : '', true);
    hud.hint(!first ? '' : state.phase === 'countdown' ? TEXTS.hintYou : state.phase === 'play' && sinceTurn < HINT_TICKS ? TEXTS.hintNext : '');
    hud.update(state, cast, HUMAN, state.phase === 'play' ? left : state.phase === 'swap' ? 0 : RULES.turnTicks / TICKS_PER_SECOND);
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
    const human = mode === 'menu' ? NOBODY : HUMAN;
    world.render({
      state,
      previous,
      alpha: running() ? carry / TICK_MS : 1,
      time: now,
      dt: mode === 'paused' ? 0 : elapsed / 1000,
      cast,
      human,
      winner: mode === 'results' ? state.players[results(state).places.indexOf(1)]!.body : NOBODY,
      covered: mode !== 'play' && innerWidth > 900 ? 540 / innerWidth : 0,
    });
    overlay.draw({ world, state, human, speeches: mode === 'menu' ? [] : voices.speeches, popups, time: now, calm: world.calm });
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
    sound.muted = choice.muted = !choice.muted;
    hud.tell(choice.muted ? TEXTS.soundOff : TEXTS.soundOn);
    saveChoice();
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
