import type { Difficulty } from '../../data/bots.ts';
import { company, GENERALS, rivals } from '../../data/generals.ts';
import { openRound, resultOf, type MinigameResult, type Minigame, type OpenMinigame, type Party } from '../../game/minigame.ts';
import type { Round } from '../../net/round.ts';
import { portraits } from '../../ui/figure.ts';
import { Announcer } from '../../ui/announcer.ts';
import { Ending } from '../../ui/ending.ts';
import { Voices } from '../../portrait/ui/voices.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { canFire, IDLE_INPUT, isAlive, isArmed, isBuilding, placesOf } from '../sim/assembly.ts';
import { ASSEMBLY } from '../sim/online.ts';
import type { AssemblyState, Input } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { Hud } from './hud.ts';
import type { Choice } from '../../ui/cards.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { World } from './world.ts';

const TICK_MS = 1000 / TICKS_PER_SECOND;
const SAVE_KEY = 'assembly:1';

/** Składanie broni jako część gry. */
export const openAssembly: OpenMinigame = (stage) => {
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
  let round: Round<AssemblyState, Input>;
  /** Numer gracza przy tym komputerze. */
  let human = 0;
  let state: AssemblyState;
  /** cast[gracz] to numer generała. */
  let cast: number[] = [];
  let carry = 0;
  let lastFrame = 0;
  let awake = false;

  const hud = new Hud(stage.querySelector('#ui')!, choice, portraits(world.art), {
    onPlay: startGame,
    onLeave: () => leave(mode === 'results' ? resultOf(ASSEMBLY, state) : null),
    onMenu: openMenu,
    onResume: resume,
    onChoice: saveChoice,
  });
  const ending = new Ending(stage.querySelector('#ui')!, sound, announcer);
  const controls = new Controls(world);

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
    round = openRound(ASSEMBLY, party, 'assembly');
    ({ state, me: human } = round);
    controls.clear();
    carry = 0;
    voices.reset();
    announcer.reset(human, sound);
    ending.reset();
    world.reset(cast, human);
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
    announcer.say('start', 'assembly');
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
    controls.active = true;
    hud.cards.close();
  }

  function advance(now: number): void {
    // W menu gra sam bot. Kto otworzył pauzę w partii ze znajomymi, ten tylko patrzy.
    const events = round.advance(mode === 'play' ? controls.read(state, human) : mode === 'paused' ? IDLE_INPUT : null);
    state = round.state;
    world.onEvents(events, state);
    if (mode === 'menu') {
      if (state.phase === 'over') newGame(ownParty('easy'));
      return;
    }
    sound.onEvents(events, human, state);
    if (events.some((e) => e.type === 'show' && e.round === RULES.rounds.length - 1)) announcer.say('assemblyLast');
    sound.hurry(state, human);
    hud.onEvents(events, state, cast, human);
    if (events.some((e) => e.type === 'show')) hud.draw(state, world.drawing(state));
    const left = state.phaseEndsAt - state.tick;
    ending.watch(state.phase === 'build' ? { left, whole: RULES.buildTicks, last: state.round === RULES.rounds.length - 1 } : null);
    if (state.phase === 'countdown' && left > 0 && left % TICKS_PER_SECOND === 0) sound.tick(left === TICKS_PER_SECOND);
    if (state.phase === 'over') {
      mode = 'results';
      controls.active = false;
      hud.showResults(state, cast, human);
      voices.reset();
      voices.win(cast[winner()]!, now);
    }
  }

  const winner = (): number => placesOf(state).indexOf(1);

  function show(alpha: number): void {
    const p = state.players[human]!;
    const { pointer } = controls;
    const building = state.phase === 'build' && isBuilding(p);
    const aiming = state.phase === 'build' && (isArmed(p) || !isAlive(p));
    if (mode === 'play') hud.update(state, cast, human);
    const reading = mode === 'play' && hud.peek(pointer);
    const marked = aiming ? world.targetAt(pointer, state, human) : -1;
    hud.label(state, cast, human, marked, (player, out) => world.tag(player, out));
    hud.measure(state, human, world.workAt(state, human)?.screen ?? null, alpha);
    const reach = building && !reading && !p.bench.work && p.bench.held < 0 && p.down === 0 ? world.partAt(world.benchAt(pointer), state, human) : -1;
    hud.naming(state, mode === 'play' ? reach : -1, pointer);
    hud.aim(aiming && mode === 'play' ? pointer : null, isAlive(p) ? canFire(state, p) : state.tick >= p.flickAt);
    canvas.classList.toggle('hands', mode === 'play' && (aiming || (building && !reading)));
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
    const playing = mode === 'play' || mode === 'paused';
    const alpha = running() ? carry / TICK_MS : 1;
    const { pointer } = controls;
    world.render({ state, human, alpha, time: now, dt: mode === 'paused' && !round.live ? 0 : elapsed / 1000, playing, pointer });
    if (playing) show(alpha);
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
        hud.cards.linked = true;
        startGame();
      }),
  };
  return game;
};
