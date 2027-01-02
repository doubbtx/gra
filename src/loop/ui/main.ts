import type { Difficulty } from '../../data/bots.ts';
import { company, GENERALS, rivals } from '../../data/generals.ts';
import { openRound, resultOf, type MinigameResult, type Minigame, type OpenMinigame, type Party } from '../../game/minigame.ts';
import type { Round } from '../../net/round.ts';
import { portraits } from '../../ui/figure.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { floorFor } from '../data/floor.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { aimed, canSteal, IDLE_INPUT } from '../sim/loop.ts';
import { LOOP } from '../sim/online.ts';
import type { Floor, GameEvent, Input, LoopState } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { Hud } from './hud.ts';
import type { Choice } from '../../ui/cards.ts';
import { Overlay, POPUP_MS, type Popup } from './overlay.ts';
import { panOf, Sound } from './sound.ts';
import { Announcer } from '../../ui/announcer.ts';
import { Ending } from '../../ui/ending.ts';
import { C } from '../../ui/palette.ts';
import { Voices } from './speech.ts';
import css from './style.css?inline';
import { positionsOf, World, type Positions } from './world.ts';

const NOBODY = -1;
const TICK_MS = 1000 / TICKS_PER_SECOND;
const SAVE_KEY = 'petla:1';
/** Tak długo po starcie zmiany widać podpowiedź. */
const HINT_TICKS = 6 * TICKS_PER_SECOND;
/** Od tylu sekund do końca zmiany widać i słychać odliczanie. */

/** Pętla jako część gry. */
export const openLoop: OpenMinigame = (stage) => {
  stage.innerHTML = `<style>${css}</style><canvas id="store"></canvas><canvas id="above"></canvas><div id="ui"></div>`;
  let floor: Floor = floorFor(RULES.maxPlayers);
  const canvas = stage.querySelector<HTMLCanvasElement>('#store')!;
  const world = openWorld();
  const overlay = new Overlay(stage.querySelector<HTMLCanvasElement>('#above')!);
  const controls = new Controls(canvas);
  const choice = loadChoice();
  const sound = new Sound();
  const voices = new Voices((player, text) => {
    if (mode === 'menu') return;
    sound.say(text, cast[player]!, player === human || state.phase === 'over' ? 0.75 : 0.5, state.phase === 'over' ? 0 : panOf(state.actors[player]!.x), player === human);
  });
  const announcer = new Announcer((line) => sound.announce(line));

  let mode: 'off' | 'menu' | 'play' | 'paused' | 'results' = 'off';
  /** Partia zlecona przez resztę gry i miejsce, w które oddajemy jej wynik. Null, gdy minigra działa sama. */
  let order: { party: Party; done: (result: MinigameResult | null) => void } | null = null;
  let round: Round<LoopState, Input>;
  /** Numer gracza przy tym komputerze. */
  let human = 0;
  let state: LoopState;
  let previous: Positions;
  /** cast[gracz] to numer generała. */
  let cast: number[] = [];
  let popups: Popup[] = [];
  /** Punkty kopii człowieka na początku zmiany. */
  let copiesBefore = 0;
  let carry = 0;
  let lastFrame = 0;
  let awake = false;

  const hud = new Hud(stage.querySelector('#ui')!, choice, portraits(world.art), {
    onPlay: startGame,
    onLeave: () => leave(mode === 'results' ? resultOf(LOOP, state) : null),
    onMenu: openMenu,
    onResume: resume,
    onChoice: saveChoice,
  });
  const ending = new Ending(stage.querySelector('#ui')!, sound, announcer);

  function openWorld(): World {
    try {
      return new World(canvas, floor);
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
    floor = floorFor(cast.length);
    round = openRound(LOOP, party, 'loop');
    ({ state, me: human } = round);
    previous = positionsOf(state);
    popups = [];
    copiesBefore = state.players[human]!.copyPoints;
    carry = 0;
    voices.reset();
    announcer.reset(human, sound);
    ending.reset();
    world.reset(floor, cast, mode === 'menu' ? NOBODY : human);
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
    announcer.say('start', 'loop');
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
    if (state.phase !== 'work') return IDLE_INPUT;
    const move = controls.move();
    return { moveX: move.x, moveY: move.y, shove: controls.shove() };
  }

  function advance(now: number): void {
    const withHuman = mode !== 'menu';
    previous = positionsOf(state);
    const shift = state.round;
    const events = round.advance(mode === 'play' ? humanInput() : null);
    state = round.state;
    world.onEvents(events, state);
    if (!withHuman) {
      if (state.phase === 'over' && mode === 'menu') newGame(ownParty('normal'));
      return;
    }
    sound.onEvents(events, state, human, panOf);
    voices.onEvents(events, state, cast, now);
    if (state.round !== shift) {
      sound.rewind();
      announcer.say('shift');
      copiesBefore = state.players[human]!.copyPoints;
    }
    const left = state.phaseEndsAt - state.tick;
    ending.watch(state.phase === 'work' ? { left, whole: RULES.workTicks } : null);
    if (state.phase === 'countdown' && left > 0 && left <= 3 * TICKS_PER_SECOND && left % TICKS_PER_SECOND === 0) sound.tick(left === TICKS_PER_SECOND);
    if (state.phase === 'work') {
      announcer.watch(state.players.map((p) => p.points));
    }
    for (const event of events) onHumanEvent(event, now);
    if (state.phase === 'over') {
      mode = 'results';
      controls.active = false;
      hud.showResults(state, cast, human);
    }
  }

  function onHumanEvent(e: GameEvent, now: number): void {
    const pop = (text: string, dock: number, color: string) => {
      const busy = popups.filter((p) => p.dock === dock && now - p.since < 350).length;
      popups.push({ text, since: now, shift: busy % 4, dock, color });
    };
    if (e.type === 'deliver' && state.actors[e.actor]!.owner === human) pop(`+${e.points}`, human, C.gold);
    if (e.type === 'steal' && (e.victim === human || state.actors[e.actor]!.owner === human)) pop(`−${e.points}`, e.victim, '#ff6a55');
    if (e.type === 'roundOver' && e.round < RULES.rounds - 1) {
      const me = state.players[human]!;
      hud.tell(TEXTS.roundOver(me.rounds[e.round]!, me.copyPoints - copiesBefore));
    }
  }

  function updateHud(now: number): void {
    popups = popups.filter((p) => now - p.since < POPUP_MS);
    const left = Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND);
    const since = state.phase === 'work' ? state.tick - state.startedAt : 0;
    if (state.phase === 'countdown') hud.announce(String(left));
    else if (state.phase === 'work' && since < TICKS_PER_SECOND * 0.7) hud.announce(TEXTS.go);
    else hud.announce('');
    hud.hint((state.phase === 'countdown' || state.phase === 'work') && since < HINT_TICKS ? (TEXTS.hints[state.round] ?? '') : '');
    hud.update(state, cast, human, state.phase === 'work' ? left : state.phase === 'countdown' ? RULES.workTicks / TICKS_PER_SECOND : 0);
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
    const shown = mode === 'menu' ? NOBODY : human;
    const me = state.actors[shown];
    const ready = me && state.phase === 'work' && state.tick >= me.stunnedUntil;
    const aim = ready && me.crate >= 0 ? aimed(state, me, floor) : null;
    const loot = ready ? state.players.findIndex((p) => canSteal(state, me, p.id, floor)) : NOBODY;
    world.render({
      state,
      previous,
      alpha: running() ? carry / TICK_MS : 1,
      time: now,
      dt: mode === 'paused' && !round.live ? 0 : elapsed / 1000,
      human: shown,
      aim,
    });
    overlay.draw({ world, state, human: shown, popups, loot, time: now, calm: world.calm });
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
