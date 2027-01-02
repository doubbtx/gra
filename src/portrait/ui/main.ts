import type { Difficulty } from '../../data/bots.ts';
import { company, GENERALS, rivals } from '../../data/generals.ts';
import { openRound, resultOf, type MinigameResult, type Minigame, type OpenMinigame, type Party } from '../../game/minigame.ts';
import type { Round } from '../../net/round.ts';
import { portraits } from '../../ui/figure.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { PORTRAIT } from '../sim/online.ts';
import { IDLE_INPUT, placesOf } from '../sim/portrait.ts';
import type { GameEvent, Input, PortraitState } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { thumbs } from './dress.ts';
import { Hud } from './hud.ts';
import type { Choice } from '../../ui/cards.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { Announcer } from '../../ui/announcer.ts';
import { Ending } from '../../ui/ending.ts';
import { Voices } from './voices.ts';
import { World } from './world.ts';

const NOBODY = -1;
const TICK_MS = 1000 / TICKS_PER_SECOND;
const SAVE_KEY = 'portret:1';
/** Tyle pikseli zajmują szuflady z prawej. Tyle samo jest w stylach. */
const DESK = 600;

/** Portret pamięciowy jako część gry. */
export const openPortrait: OpenMinigame = (stage) => {
  stage.innerHTML = `<style>${css}</style><canvas id="gate"></canvas><div id="ui"></div>`;
  const canvas = stage.querySelector<HTMLCanvasElement>('#gate')!;
  const world = openWorld();
  const controls = new Controls({ move: (by) => hud.move(by), pick: (index) => hud.pick(index), hand: () => hud.hand() });
  const choice = loadChoice();
  const sound = new Sound();
  const voices = new Voices((text, general) => {
    if (mode !== 'menu') sound.say(text, general, 0.7, 0, general === cast[human]);
  });
  const announcer = new Announcer((line) => sound.announce(line));

  let mode: 'off' | 'menu' | 'play' | 'paused' | 'results' = 'off';
  /** Partia zlecona przez resztę gry i miejsce, w które oddajemy jej wynik. Null, gdy minigra działa sama. */
  let order: { party: Party; done: (result: MinigameResult | null) => void } | null = null;
  let round: Round<PortraitState, Input>;
  /** Numer gracza przy tym komputerze. */
  let human = 0;
  let state: PortraitState;
  /** cast[gracz] to numer generała. */
  let cast: number[] = [];
  let carry = 0;
  let lastFrame = 0;
  let awake = false;

  const hud = new Hud(stage.querySelector('#ui')!, choice, portraits(world.art), thumbs(), {
    onPlay: startGame,
    onLeave: () => leave(mode === 'results' ? resultOf(PORTRAIT, state) : null),
    onMenu: openMenu,
    onResume: resume,
    onChoice: saveChoice,
    onInput: (input) => controls.push(input),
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
    round = openRound(PORTRAIT, party, 'portrait');
    ({ state, me: human } = round);
    controls.clear();
    carry = 0;
    voices.reset();
    announcer.reset(human, sound);
    ending.reset();
    world.reset(cast.length, human);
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
    announcer.say('start', 'portrait');
    mode = 'play';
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

  function advance(now: number): void {
    // W menu gra sam bot. Kto otworzył pauzę w partii ze znajomymi, ten tylko patrzy.
    const before = state.phase;
    const events = round.advance(mode === 'play' ? controls.read() : mode === 'paused' ? IDLE_INPUT : null);
    state = round.state;
    // Kliknięcia z poprzedniej rundy nie mogą zostać na następną.
    if (state.phase !== before) controls.clear();
    if (mode === 'menu') {
      if (state.phase === 'over') newGame(ownParty('easy'));
      return;
    }
    sound.onEvents(events, human, state);
    if (events.some((e) => e.type === 'scored')) announcer.watch(state.players.map((p) => p.points));
    const left = state.phaseEndsAt - state.tick;
    ending.watch(state.phase === 'build' ? { left, whole: RULES.rounds[state.round]!.buildTicks } : null);
    if (state.phase === 'countdown' && left > 0 && left % TICKS_PER_SECOND === 0) sound.tick(left === TICKS_PER_SECOND);
    for (const event of events) onHumanEvent(event);
    if (state.phase === 'over') {
      mode = 'results';
      controls.active = false;
      hud.showResults(state, cast, human);
      voices.reset();
      voices.win(cast[winner()]!, now);
    }
  }

  const winner = (): number => placesOf(state).indexOf(1);

  function onHumanEvent(e: GameEvent): void {
    // Dolny napis zasłaniałby tabliczki pod portretami.
    if (e.type === 'reveal') hud.tell('');
  }

  function updateHud(): void {
    const gone = state.tick - state.phaseAt;
    if (state.phase === 'countdown') hud.announce(String(Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND)));
    else if (state.phase === 'show' && gone < RULES.readyTicks - 12) hud.announce(TEXTS.round(state.round + 1, RULES.rounds.length), state.spies.length > 1 ? TEXTS.twoSpies : TEXTS.watch);
    else hud.announce(state.phase === 'reveal' && gone < TICKS_PER_SECOND && state.players[human]!.doneAt < 0 ? TEXTS.timeUp : '');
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
    if (mode === 'play') updateHud();
    const eye = mode === 'play' || mode === 'paused' ? human : NOBODY;
    const desk = mode === 'play' && state.phase === 'build' ? Math.min(DESK / innerWidth, 0.62) : 0;
    world.render({ state, alpha: running() ? carry / TICK_MS : 1, time: now, dt: mode === 'paused' && !round.live ? 0 : elapsed / 1000, eye, back: hud.onBack, right: desk });
    if (mode !== 'menu') hud.label(state, cast, human, (player) => world.plate(player));
    requestAnimationFrame(frame);
  }

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const applyCalm = () => (world.calm = calm.matches);
  applyCalm();
  calm.addEventListener('change', applyCalm);
  const resize = () => {
    world.resize(innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1));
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
