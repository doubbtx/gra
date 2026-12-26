import * as THREE from 'three';
import type { Difficulty } from '../../data/bots.ts';
import { GENERALS, OWN, rivals } from '../../data/generals.ts';
import { openRound, type Minigame, type OpenMinigame, type Party } from '../../game/minigame.ts';
import type { Round } from '../../net/round.ts';
import { photos, portraits } from '../../ui/figure.ts';
import { BOT_SKILLS } from '../data/bots.ts';
import { FIELD, RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { SURVIVORS } from '../sim/online.ts';
import type { GameEvent, Input, SurvivorsState } from '../sim/types.ts';
import { IDLE_INPUT, isBeast, placesOf } from '../sim/watch.ts';
import { Controls } from './controls.ts';
import { Hud, type Choice } from './hud.ts';
import { iconModels } from './models.ts';
import { Overlay, POPUP_MS, type Popup } from './overlay.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { Voices } from './voices.ts';
import { beforeOf, World, type Before } from './world.ts';

const NOBODY = -1;
const TICK_MS = 1000 / TICKS_PER_SECOND;
const SAVE_KEY = 'nocna-warta:1';
/** Tyle sekund wisi każda podpowiedź na początku gry. */
const HINT_SECONDS = 6;
/** Od tylu sekund przed końcem słychać i widać odliczanie. */
const LAST_SECONDS = 5;

/** Obrazki na karty, robione raz. */
let icons: string[] | null = null;
const cardIcons = (): string[] => (icons ??= photos((shoot) => iconModels().map((model) => shoot(model, 144, 108, new THREE.Vector3(0, 0.4, 3.05), new THREE.Vector3(0, 0.06, 0)))));

/** Nocna warta jako część gry. */
export const openSurvivors: OpenMinigame = (stage) => {
  stage.innerHTML = `<style>${css}</style><canvas id="field"></canvas><canvas id="above"></canvas><div id="ui"></div>`;
  const canvas = stage.querySelector<HTMLCanvasElement>('#field')!;
  const world = openWorld();
  const overlay = new Overlay(stage.querySelector<HTMLCanvasElement>('#above')!);
  const controls = new Controls();
  const choice = loadChoice();
  const sound = new Sound();
  const voices = new Voices(({ player, text }, general) => {
    if (mode === 'menu') return;
    // Jedyne miejsce, w którym dymek wywołuje głos.
    sound.say(text, general, player === human ? 0.75 : 0.45, (state.players[player]!.x / FIELD.width) * 1.4 - 0.7, player === human);
  });

  let mode: 'off' | 'menu' | 'play' | 'paused' | 'results' = 'off';
  /** Partia zlecona przez resztę gry i miejsce, w które oddajemy jej wynik. Null, gdy minigra działa sama. */
  let order: { party: Party; done: (places: number[] | null) => void } | null = null;
  let round: Round<SurvivorsState, Input>;
  /** Numer gracza przy tym komputerze. */
  let human = 0;
  let state: SurvivorsState;
  let before: Before;
  /** cast[gracz] to numer generała, czyli czapki. */
  let cast: number[] = [];
  let popups: Popup[] = [];
  let hurtAt = -Infinity;
  let carry = 0;
  let lastFrame = 0;
  let awake = false;

  const hud = new Hud(stage.querySelector('#ui')!, choice, portraits(world.art).hats, cardIcons(), {
    onCard: (card) => controls.choose(card),
    onPlay: startGame,
    onLeave: () => leave(mode === 'results' ? placesOf(state) : null),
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

  function newGame(party: Party): void {
    cast = [...party.cast];
    round = openRound(SURVIVORS, party);
    ({ state, me: human } = round);
    before = beforeOf(state);
    popups = [];
    hurtAt = -Infinity;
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
    const card = controls.takeCard();
    if (state.phase !== 'play') return IDLE_INPUT;
    const move = controls.move();
    // Bez awansu na ekranie klawisz karty nic nie znaczy.
    const pick = state.players[human]!.offer.length ? card : 0;
    return { moveX: move.x, moveY: move.y, pick1: pick === 1, pick2: pick === 2, pick3: pick === 3 };
  }

  function advance(now: number): void {
    const withHuman = mode !== 'menu';
    before = beforeOf(state);
    const events = round.advance(mode === 'play' ? humanInput() : null);
    state = round.state;
    world.onEvents(events, state, withHuman ? human : NOBODY, now);
    voices.onEvents(events, state, cast, now);
    if (!withHuman) {
      if (state.phase === 'over' && mode === 'menu') newGame(ownParty('normal'));
      return;
    }
    sound.onEvents(events, state, human, now);
    const left = state.phaseEndsAt - state.tick;
    if (left > 0 && left <= LAST_SECONDS * TICKS_PER_SECOND && left % TICKS_PER_SECOND === 0) sound.tick(left === TICKS_PER_SECOND);
    for (const event of events) onHumanEvent(event, now);
    if (state.phase === 'over') {
      mode = 'results';
      controls.active = false;
      hud.showResults(state, cast, human);
      voices.reset();
      voices.say(placesOf(state).indexOf(1), 'win', cast, now);
    }
  }

  const nameOf = (player: number) => GENERALS[cast[player]!]!.name;

  function onHumanEvent(e: GameEvent, now: number): void {
    if (e.type === 'moose') hud.tell(TEXTS.moose);
    if (e.type === 'report') {
      if (e.victim === human) hud.tell(TEXTS.reported(nameOf(e.player)));
      if (e.player === human) popups.push({ text: `+${RULES.reportReward}`, player: human, since: now });
      popups.push({ text: TEXTS.reportTag, player: e.victim, since: now, bad: true });
    }
    if (e.type === 'ram' && e.player === human && e.stolen) popups.push({ text: `+${e.stolen}`, player: human, since: now });
    if (e.type === 'ram' && e.victim === human) hud.tell(TEXTS.rammed(nameOf(e.player)));
    if (!('player' in e) || e.player !== human) return;
    if (e.type === 'hurt') hurtAt = now;
    if (e.type === 'fall') hud.tell(TEXTS.fell(e.lost));
    if (e.type === 'back') hud.tell(TEXTS.back);
    // Pojedyncze konserwy słychać i widać w pasku, wyskakują tylko większe.
    if (e.type === 'take' && e.value > 2) popups.push({ text: `+${e.value}`, player: human, since: now });
  }

  function updateHud(now: number): void {
    popups = popups.filter((p) => now - p.since < POPUP_MS);
    const left = Math.ceil((state.phaseEndsAt - state.tick) / TICKS_PER_SECOND);
    const since = state.phase === 'play' ? (state.tick - state.phaseEndsAt + RULES.playTicks) / TICKS_PER_SECOND : 0;
    if (state.phase === 'countdown') hud.announce(String(left));
    else if (state.phase === 'play' && since < 0.7) hud.announce(TEXTS.go);
    else hud.announce(state.phase === 'play' && left <= LAST_SECONDS ? String(left) : '', true);
    const me = state.players[human]!;
    const learning = me.offer.length > 0 && me.spent === 0;
    hud.hint(isBeast(state, me) ? TEXTS.hintBeast : learning ? TEXTS.hintPick : since < HINT_SECONDS ? TEXTS.hintMove : since < HINT_SECONDS * 2 ? TEXTS.hintTins : '');
    hud.update(state, cast, human);
    hud.updateFoot(state, cast, human);
  }

  /** Wysokość dolnego paska. Na niskim ekranie jest węższy, żeby zostało miejsce na polanę. */
  const foot = () => (innerHeight <= 540 ? 66 : 92);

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
      before,
      alpha: running() ? carry / TICK_MS : 1,
      time: now,
      dt: mode === 'paused' && !round.live ? 0 : elapsed / 1000,
      cast,
      human: shown,
      winner: mode === 'results' ? placesOf(state).indexOf(1) : NOBODY,
      covered: mode !== 'play' && innerWidth > (mode === 'results' ? 760 : 900) ? 540 / innerWidth : 0,
      foot: mode === 'play' || mode === 'paused' ? foot() : 0,
    });
    overlay.draw({ world, state, human: shown, speeches: mode === 'menu' ? [] : voices.speeches, popups, hurtAt, time: now, calm: world.calm });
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
    stage.style.setProperty('--foot', `${foot()}px`);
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
