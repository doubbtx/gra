import type { Difficulty } from '../../data/bots.ts';
import { GENERALS, OWN, rivals } from '../../data/generals.ts';
import { openRound, type Minigame, type OpenMinigame, type Party } from '../../game/minigame.ts';
import type { Round } from '../../net/round.ts';
import { portraits } from '../../ui/figure.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { BALLROOM } from '../data/hall.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { IDLE_INPUT, results } from '../sim/brawl.ts';
import { SWAP } from '../sim/online.ts';
import type { GameEvent, Input, SwapState } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { Hud, type Choice } from './hud.ts';
import { Overlay, POPUP_MS, SHOUT_MS, type Popup, type Shout } from './overlay.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { Voices } from './voices.ts';
import { positionsOf, World, type Positions } from './world.ts';

const NOBODY = -1;
const TICK_MS = 1000 / TICKS_PER_SECOND;
const SAVE_KEY = 'zamiana:1';
/** Tak długo na początku tury widać podpowiedź. Każda z pierwszych trzech tur uczy jednej rzeczy. */
const HINT_TICKS = 8 * TICKS_PER_SECOND;
/** Najwięcej komiksowych napisów naraz. */
const MAX_SHOUTS = 4;

/** Zamiana jako część gry. */
export const openSwap: OpenMinigame = (stage) => {
  stage.innerHTML = `<style>${css}</style><canvas id="hall"></canvas><canvas id="above"></canvas><div id="ui"></div>`;
  const canvas = stage.querySelector<HTMLCanvasElement>('#hall')!;
  const world = openWorld();
  const overlay = new Overlay(stage.querySelector<HTMLCanvasElement>('#above')!);
  const controls = new Controls(canvas);
  const choice = loadChoice();
  const sound = new Sound();
  const voices = new Voices(({ player, text }, general) => {
    if (mode === 'menu') return;
    // Jedyne miejsce, w którym dymek wywołuje głos.
    sound.say(text, general, player === human ? 0.75 : 0.45, pan(state.players[player]!.body), player === human);
  });

  let mode: 'off' | 'menu' | 'play' | 'paused' | 'results' = 'off';
  /** Partia zlecona przez resztę gry i miejsce, w które oddajemy jej wynik. Null, gdy minigra działa sama. */
  let order: { party: Party; done: (places: number[] | null) => void } | null = null;
  let round: Round<SwapState, Input>;
  /** Numer gracza przy tym komputerze. */
  let human = 0;
  let state: SwapState;
  let previous: Positions;
  /** cast[gracz] to numer generała, czyli czapki. */
  let cast: number[] = [];
  let popups: Popup[] = [];
  let shouts: Shout[] = [];
  let alarm = -Infinity;
  let carry = 0;
  let lastFrame = 0;
  let awake = false;

  const hats = portraits(world.art).hats;
  const icons = hats.map((src) => Object.assign(new Image(), { src }));
  const hud = new Hud(stage.querySelector('#ui')!, choice, hats, {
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

  function newGame(party: Party): void {
    cast = [...party.cast];
    round = openRound(SWAP, party);
    ({ state, me: human } = round);
    previous = positionsOf(state);
    popups = [];
    shouts = [];
    alarm = -Infinity;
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
    hud.showPause(round.live);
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
    const me = state.bodies[state.players[human]!.body]!;
    const target = world.pointAt(controls.cursor.x, controls.cursor.y);
    const look = target ? { x: target.x - me.x, y: target.y - me.y } : { x: 0, y: 0 };
    const far = Math.hypot(look.x, look.y) || 1;
    const mashing = me.heldBy >= 0;
    return {
      moveX: move.x,
      moveY: move.y,
      lookX: look.x / far,
      lookY: look.y / far,
      hit: controls.button('hit', mashing),
      grab: controls.button('grab', mashing),
      dash: controls.dash(mashing),
    };
  }

  /** Z której strony sali słychać dane ciało. */
  const pan = (body: number) => (state.bodies[body]!.x / BALLROOM.width) * 1.4 - 0.7;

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
    if (state.phase !== 'swap' && left > 0 && left <= RULES.warningTicks && left % TICKS_PER_SECOND === 0) sound.tick(left === TICKS_PER_SECOND);
    for (const event of events) onHumanEvent(event, now);
    if (state.phase === 'over') {
      mode = 'results';
      controls.active = false;
      hud.showResults(state, cast, human);
      voices.reset();
      voices.say(results(state).places.indexOf(1), 'win', cast, now);
    }
  }

  function onHumanEvent(e: GameEvent, now: number): void {
    const name = (player: number) => GENERALS[cast[player]!]!.name;
    const mine = state.players[human]!;
    if (e.type === 'hit') {
      const word = TEXTS.words[e.how];
      const own = e.player === human || e.victim === human;
      if (word) {
        const { x, y } = state.bodies[e.body]!;
        // Przy kręglach w jednym miejscu wystarczy jeden napis.
        const crowd = shouts.some((s) => now - s.since < 350 && Math.abs(s.x - x) + Math.abs(s.y - y) < 90);
        if (own || !crowd) shouts.push({ text: word[Math.floor(Math.random() * word.length)]!, x, y, since: now, size: own ? 42 : 24, turn: (Math.random() - 0.5) * 0.4 });
        // Własny napis zostaje, a znikają najstarsze cudze.
        if (shouts.length > MAX_SHOUTS) shouts.splice(Math.max(0, shouts.findIndex((s) => s.size < 42)), 1);
      }
      if (e.body === mine.next) alarm = now;
    }
    if (e.type === 'self' && e.player === human) popups.push({ text: `${e.lost ? `−${e.lost} ` : ''}${TEXTS.notHim}`, body: e.body, since: now, bad: true });
    if (e.type === 'swap') {
      const points = e.points[human]!;
      const by = e.framed[human]!;
      hud.tell(by >= 0 ? TEXTS.framedYou(name(by)) : TEXTS.hearts(points));
      // Punkty wyskakują dopiero, gdy czapki wylądują. Widać je nad każdym, żeby było jasne, skąd się biorą.
      const since = now + (RULES.swapTicks / TICKS_PER_SECOND) * 850;
      for (const p of state.players) {
        const small = p.id !== human;
        if (e.framed[p.id]! >= 0) popups.push({ text: TEXTS.framed, body: p.body, since, small, bad: true });
        else if (e.points[p.id]) popups.push({ text: `+${e.points[p.id]}`, body: p.body, since, small });
      }
      const caught = e.framed.filter((who) => who === human).length;
      if (caught) popups.push({ text: `+${caught * RULES.frameUpPoints}`, body: mine.body, since: since + 350 });
    }
    if (e.type !== 'knockout' && e.type !== 'out') return;
    if (e.victim === human) hud.tell(e.player < 0 || e.player === human ? TEXTS.ownFault : e.type === 'out' ? TEXTS.thrownOut(name(e.player)) : TEXTS.knockedOut(name(e.player)));
    else if (e.player === human && e.body !== mine.next) popups.push({ text: `+${RULES.knockoutPoints}`, body: e.body, since: now });
  }

  /** Podpowiedź na początku pierwszych trzech tur. */
  function hint(sinceTurn: number): string {
    if (state.phase === 'countdown') return TEXTS.hintYou;
    if (state.phase !== 'play' || sinceTurn > HINT_TICKS) return '';
    if (state.turn === 0) return TEXTS.hintNext;
    if (state.turn === 1) return TEXTS.hintThrow;
    const lead = results(state).places.indexOf(1);
    return state.turn === 2 && lead !== human ? TEXTS.hintLeader(GENERALS[cast[lead]!]!.name) : '';
  }

  function updateHud(now: number): void {
    popups = popups.filter((p) => now - p.since < POPUP_MS);
    shouts = shouts.filter((p) => now - p.since < SHOUT_MS);
    const left = Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND);
    const sinceTurn = RULES.turnTicks - (state.phaseEndsAt - state.tick);
    const first = state.turn === 0;
    if (state.phase === 'countdown') hud.announce(String(left));
    else if (state.phase === 'play' && first && sinceTurn < TICKS_PER_SECOND * 0.7) hud.announce(TEXTS.go);
    else hud.announce(state.phase === 'play' && left <= 3 ? String(left) : '', true);
    hud.hint(hint(sinceTurn));
    hud.update(state, cast, human, state.phase === 'play' ? left : state.phase === 'swap' ? 0 : RULES.turnTicks / TICKS_PER_SECOND);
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
    if (mode === 'play') updateHud(now);
    const shown = mode === 'menu' ? NOBODY : human;
    world.render({
      state,
      previous,
      alpha: running() ? carry / TICK_MS : 1,
      time: now,
      dt: mode === 'paused' && !round.live ? 0 : elapsed / 1000,
      cast,
      human: shown,
      winner: mode === 'results' ? state.players[results(state).places.indexOf(1)]!.body : NOBODY,
      covered: mode !== 'play' && innerWidth > 900 ? 540 / innerWidth : 0,
    });
    overlay.draw({ world, state, human: shown, speeches: mode === 'menu' ? [] : voices.speeches, popups, shouts, alarm, hats: cast.map((general) => icons[general]!), time: now, calm: world.calm });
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
