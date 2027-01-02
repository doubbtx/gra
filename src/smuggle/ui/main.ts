import type { Difficulty } from '../../data/bots.ts';
import { company, GENERALS, rivals } from '../../data/generals.ts';
import { openRound, resultOf, type MinigameResult, type Minigame, type OpenMinigame, type Party } from '../../game/minigame.ts';
import type { Round } from '../../net/round.ts';
import { portraits } from '../../ui/figure.ts';
import { Announcer } from '../../ui/announcer.ts';
import { Ending } from '../../ui/ending.ts';
import { Voices } from '../../portrait/ui/voices.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { firstRound, RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { canCheck, canKick, canPack, IDLE_INPUT, placesOf, thingOf, turnOf } from '../sim/smuggle.ts';
import { SMUGGLE } from '../sim/online.ts';
import type { SmuggleState, Input } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { Hud } from './hud.ts';
import type { Choice } from '../../ui/cards.ts';
import { Packing } from './packing.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { World } from './world.ts';

const TICK_MS = 1000 / TICKS_PER_SECOND;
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
  /** Do tego ticku widać numer rundy. */
  let titleUntil = 0;

  const hud = new Hud(stage.querySelector('#ui')!, choice, portraits(world.art), {
    onPlay: startGame,
    onLeave: () => leave(mode === 'results' ? resultOf(SMUGGLE, state) : null),
    onMenu: openMenu,
    onResume: resume,
    onChoice: saveChoice,
    onReady: ready,
    onHit: hit,
  });
  const ending = new Ending(stage.querySelector('#ui')!, sound, announcer);
  const packing = new Packing();
  /** Czy w tym ticku gracz wcisnął Spację. */
  let pressed = false;
  const controls = new Controls(canvas, {
    take: (x, y) => {
      if (!canPack(state, human)) return;
      const spot = world.onDesk(x, y);
      if (packing.take(spot.x, spot.y) >= 0) sound.pick();
      canvas.classList.toggle('grab', packing.held !== null);
    },
    move: (x, y) => {
      if (state.phase !== 'pack') return;
      const spot = world.onDesk(x, y, packing.held ? 0.8 : 0.35);
      packing.move(spot.x, spot.y);
      canvas.classList.toggle('hand', packing.hover >= 0);
    },
    drop,
    turn: (steps) => canPack(state, human) && packing.turn(steps) && sound.twist(),
    hit,
    ready,
  });

  function drop(): void {
    canvas.classList.remove('grab');
    const slot = packing.held?.slot;
    const landed = packing.drop();
    if (landed !== null && slot !== undefined) sound.put(landed, thingOf(state, slot).stuff);
  }

  function ready(): void {
    if (mode === 'play' && canPack(state, human)) packing.ready();
  }

  function hit(): void {
    if (mode === 'play' && (canCheck(state, human) || canKick(state, human))) pressed = true;
  }

  /** Rozkaz na ten tick: przy pakowaniu jedna rzecz, a przy prześwietlaniu Spacja. */
  function command(): Input {
    const input = { ...IDLE_INPUT, turn: turnOf(state) };
    if (mode !== 'play') return input;
    if (canPack(state, human)) return { ...input, ...packing.read(state) };
    const hits = pressed;
    pressed = false;
    return state.phase === 'scan' ? { ...input, show: input.turn, hit: hits } : input;
  }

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
    round = openRound(SMUGGLE, party, 'smuggle');
    ({ state, me: human } = round);
    packing.begin(state, human);
    pressed = false;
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
    announcer.say('start', 'smuggle');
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
    const events = round.advance(mode === 'menu' ? null : command());
    state = round.state;
    if (mode === 'menu') {
      if (state.phase === 'over') newGame(ownParty('easy'));
      return;
    }
    sound.onEvents(events, human, state);
    if (events.some((e) => e.type === 'pack' && e.round === RULES.rounds - 1)) announcer.say('smuggleLast');
    sound.watch(state, human);
    const left = state.phaseEndsAt - state.tick;
    ending.watch(state.phase === 'pack' ? { left: left - RULES.settleTicks, whole: RULES.packTicks[0] } : null);
    if (state.phase === 'countdown' && left > 0 && left % TICKS_PER_SECOND === 0) sound.tick(left === TICKS_PER_SECOND);
    for (const e of events) {
      // W chwili, gdy zaczyna się następna walizka, stara Spacja już się nie liczy.
      if (e.type === 'scan') pressed = false;
      if (e.type !== 'pack') continue;
      pressed = false;
      packing.begin(state, human);
      canvas.classList.remove('grab', 'hand');
      titleUntil = state.tick + 1.8 * TICKS_PER_SECOND;
    }
    if (state.phase !== 'pack' && packing.held) drop();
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
    if (state.phase === 'countdown') hud.announce(String(Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND)));
    else if (state.phase === 'pack' && state.tick < titleUntil) hud.announce(TEXTS.round(state.round + 1 - firstRound(state.players.length), RULES.rounds - firstRound(state.players.length)), TEXTS.stakes(RULES.bottle[state.round]!));
    else hud.announce('');
    hud.update(state, cast, human, packing);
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
    const playing = mode === 'play' || mode === 'paused';
    world.render({ state, alpha: running() ? carry / TICK_MS : 1, time: now, dt: mode === 'paused' && !round.live ? 0 : elapsed / 1000, packing: playing && state.phase === 'pack' ? packing : null });
    if (playing) hud.label(state, human, { screen: world.screen, above: (player) => world.above(player) });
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
