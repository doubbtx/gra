import type { Difficulty } from '../../data/bots.ts';
import { GENERALS, OWN, rivals } from '../../data/generals.ts';
import { openRound, resultOf, type MinigameResult, type Minigame, type OpenMinigame, type Party } from '../../game/minigame.ts';
import type { Round } from '../../net/round.ts';
import * as THREE from 'three';
import { photos, portraits } from '../../ui/figure.ts';
import { Announcer } from '../../ui/announcer.ts';
import { Voices } from '../../portrait/ui/voices.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { IDLE_INPUT, placesOf, turnOf } from '../sim/smuggle.ts';
import { SMUGGLE } from '../sim/online.ts';
import type { SmuggleState, Input } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { Hud, type Choice, type Icons } from './hud.ts';
import { boozeModel, socksModel, trapModel } from './models.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { World } from './world.ts';

const TICK_MS = 1000 / TICKS_PER_SECOND;
/** Zdjęcia tego, co wozi się w walizkach. Robione raz na całą grę. */
let icons: Icons | null = null;
const iconsOf = (): Icons =>
  (icons ??= photos((shoot) => {
    const at = new THREE.Vector3(0, 0.3, 0);
    const [socks, booze, trap] = [socksModel(), boozeModel(), trapModel()].map((model, i) => shoot(model, 180, 132, new THREE.Vector3(0, 0.9, i === 2 ? 3.6 : 2.5), i === 2 ? new THREE.Vector3(0, 0.48, 0) : at));
    return { socks: socks!, booze: booze!, trap: trap! };
  }));
const SAVE_KEY = 'przemyt:1';

/** Przemyt jako część gry. */
export const openSmuggle: OpenMinigame = (stage) => {
  stage.innerHTML = `<style>${css}</style><canvas id="hall"></canvas><div id="ui"></div>`;
  const canvas = stage.querySelector<HTMLCanvasElement>('#hall')!;
  const world = openWorld();
  const choice = loadChoice();
  const sound = new Sound();
  const voices = new Voices((text, general) => {
    if (mode !== 'menu') sound.say(text, general, 0.7, 0, general === cast[human]);
  });
  const announcer = new Announcer((line) => sound.announce(line));

  let mode: 'off' | 'menu' | 'play' | 'paused' | 'results' = 'off';
  /** Partia zlecona przez resztę gry i miejsce, w które oddajemy jej wynik. Null, gdy minigra działa sama. */
  let order: { party: Party; done: (result: MinigameResult | null) => void } | null = null;
  let round: Round<SmuggleState, Input>;
  /** Numer gracza przy tym komputerze. */
  let human = 0;
  let state: SmuggleState;
  /** cast[gracz] to numer generała. */
  let cast: number[] = [];
  let carry = 0;
  let lastFrame = 0;
  let awake = false;

  const hud = new Hud(stage.querySelector('#ui')!, choice, portraits(world.art).hats, iconsOf(), {
    onPlay: startGame,
    onLeave: () => leave(mode === 'results' ? resultOf(SMUGGLE, state) : null),
    onMenu: openMenu,
    onResume: resume,
    onChoice: saveChoice,
    onInput: (input) => controls.push(input),
  });
  const controls = new Controls(hud);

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

  function newGame(party: Party): void {
    cast = [...party.cast];
    round = openRound(SMUGGLE, party);
    ({ state, me: human } = round);
    controls.clear();
    carry = 0;
    voices.reset();
    announcer.reset();
    world.reset(cast);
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
    announcer.say('start');
    mode = 'play';
    controls.active = true;
    hud.closePanel();
    hud.setPlaying(true);
    wake();
  }

  function leave(result: MinigameResult | null): void {
    mode = 'off';
    controls.active = false;
    const done = order?.done;
    order = null;
    hud.linked = false;
    done?.(result);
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
    controls.active = true;
    hud.closePanel();
  }

  function advance(now: number): void {
    // W menu gra sam bot. Kto otworzył pauzę w partii ze znajomymi, ten tylko patrzy.
    const events = round.advance(mode === 'play' ? { ...controls.read(), turn: turnOf(state) } : mode === 'paused' ? { ...IDLE_INPUT, turn: turnOf(state) } : null);
    state = round.state;
    if (mode === 'menu') {
      if (state.phase === 'over') newGame(ownParty('easy'));
      return;
    }
    sound.onEvents(events, human, state);
    sound.hurry(state);
    sound.rattle(state);
    const left = state.phaseEndsAt - state.tick;
    if (state.phase === 'countdown' && left > 0 && left % TICKS_PER_SECOND === 0) sound.tick(left === TICKS_PER_SECOND);
    if (events.some((e) => e.type === 'order')) controls.clear();
    if (state.phase === 'over') {
      mode = 'results';
      controls.active = false;
      hud.showResults(state, cast, human);
      voices.reset();
      voices.win(cast[winner()]!, now);
    }
  }

  const winner = (): number => placesOf(state).indexOf(1);

  function updateHud(): void {
    hud.announce(state.phase === 'countdown' ? String(Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND)) : '');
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
    if (mode === 'play') updateHud();
    const playing = mode === 'play' || mode === 'paused';
    // Wyniki i menu są z lewej. W wąskim oknie panel i tak zasłania wszystko.
    const panel = !playing && innerWidth > (mode === 'results' ? 760 : 900) ? 540 / innerWidth : 0;
    world.render({ state, alpha: running() ? carry / TICK_MS : 1, time: now, dt: mode === 'paused' && !round.live ? 0 : elapsed / 1000, left: panel });
    if (playing) hud.label(state, cast, human, world.gap, (player) => world.plate(player));
    requestAnimationFrame(frame);
  }

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const applyCalm = () => (world.calm = calm.matches);
  applyCalm();
  calm.addEventListener('change', applyCalm);
  const resize = () => {
    world.resize(innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1));
  };
  addEventListener('resize', () => mode !== 'off' && resize());
  addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => document.hidden && pause());
  addEventListener('keydown', (e) => {
    if (e.code === 'Escape') mode === 'paused' ? resume() : pause();
    if (e.code === 'KeyM' && mode !== 'off') {
      sound.muted = !sound.muted;
      if (mode === 'play') hud.tell(sound.muted ? TEXTS.soundOff : TEXTS.soundOn);
    }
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
