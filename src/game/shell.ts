import type { Difficulty } from '../data/bots.ts';
import { company, GENERALS, rivals } from '../data/generals.ts';
import type { Announcement } from '../data/narrator.ts';
import type { Round } from '../net/round.ts';
import type { EventOf, Rules, State } from '../net/rules.ts';
import { Voices } from '../portrait/ui/voices.ts';
import { Announcer } from '../ui/announcer.ts';
import { portraits, type Art } from '../ui/figure.ts';
import type { MinigameKey } from '../campaign/data/minigames.ts';
import type { Choice, Results } from '../ui/cards.ts';
import { Ending, type Clock } from '../ui/ending.ts';
import { PANEL, Panel } from '../ui/panel.ts';
import type { Synth } from '../ui/synth.ts';
import { openRound, resultOf, type Minigame, type MinigameResult, type Party } from './minigame.ts';

export const NOBODY = -1;
const TICK_MS = 1000 / 60;

export type Look<S> = {
  state: S;
  /** Jaka część następnego ticku już minęła. */
  alpha: number;
  time: number;
  dt: number;
  /** Gracz, z którym jedzie kamera, albo -1 w menu. */
  eye: number;
};

/** To, co minigra dokłada do wspólnej ramy: świat, sterowanie, dźwięk i napisy. */
export type Act<S extends State, I> = {
  world: {
    readonly art: Art;
    calm: boolean;
    resize(width: number, height: number, ratio: number): void;
    reset(cast: readonly number[], state: S, human: number): void;
    onEvents(events: readonly EventOf<S>[], state: S, human: number, now: number): void;
    render(look: Look<S>): void;
  };
  controls: { active: boolean; onRelease: () => void; capture(): void; release(): void; clear(): void; reset(): void };
  sound: Synth & { onEvents(events: readonly EventOf<S>[], human: number, state: S): void };
  /** Co mówi pani Halinka na początku. */
  opening: Announcement[];
  /** Rozkaz człowieka na ten tick. */
  input(state: S, human: number): I;
  /** Nowa partia, także ta w menu. */
  reset?(): void;
  /** Po każdym ticku, w którym gra człowiek. */
  onTick(events: readonly EventOf<S>[], state: S, human: number, cast: readonly number[], now: number): void;
  /** Co się właśnie kończy. Z tego rama robi ostrzeżenie i odliczanie. */
  clock?(state: S, human: number): Clock | null;
  /** Przed każdym rysowaniem, gdy gra człowiek. */
  update(state: S, human: number, cast: readonly number[], now: number): void;
  results(state: S): Omit<Results, 'places'>;
};

/** Czym minigra może pisać i mówić. Działa dopiero, gdy trwa gra. */
export type Desk = { panel: () => Panel; say: (...moments: Announcement[]) => void; announcer: Announcer };

/**
 * Wspólna rama minigry: menu, pauza, wyniki, pętla ticków i klatek, zapis wyboru.
 * Na niej stoją Przetarg, Kapral patrzy i wszystkie nowsze. Starsze minigry mają własne kopie tego samego w `ui/main.ts`.
 */
export function openShell<S extends State, I extends Record<string, number | boolean>>(
  stage: HTMLElement,
  { css, save, key, rules, act }: { css: string; save: string; key: MinigameKey; rules: Rules<S, I, any>; act: (canvas: HTMLCanvasElement, desk: Desk) => Act<S, I> },
): Minigame {
  stage.innerHTML = `<style>${css}</style><canvas id="world"></canvas><div id="ui"></div>`;
  let panel: Panel;
  const announcer = new Announcer((line) => sound.announce(line));
  const parts = open();
  const { world, controls, sound } = parts;
  const choice = loadChoice();
  const voices = new Voices((text, general) => {
    if (mode !== 'menu') sound.say(text, general, 0.7, 0, general === cast[human]);
  });
  controls.onRelease = pause;

  let mode: 'off' | 'menu' | 'play' | 'paused' | 'results' = 'off';
  /** Partia zlecona przez resztę gry i miejsce, w które oddajemy jej wynik. Null, gdy minigra działa sama. */
  let order: { party: Party; done: (result: MinigameResult | null) => void } | null = null;
  let round: Round<S, I>;
  /** Numer gracza przy tym komputerze. */
  let human = 0;
  let state: S;
  /** cast[gracz] to numer generała. */
  let cast: number[] = [];
  let carry = 0;
  let lastFrame = 0;
  let awake = false;

  panel = new Panel(stage.querySelector('#ui')!, key, choice, portraits(world.art), {
    onPlay: startGame,
    onLeave: () => leave(mode === 'results' ? resultOf(rules, state) : null),
    onMenu: openMenu,
    onResume: resume,
    onChoice: saveChoice,
  });
  const ending = new Ending(stage.querySelector('#ui')!, sound, announcer);

  function open(): Act<S, I> {
    try {
      return act(stage.querySelector<HTMLCanvasElement>('#world')!, { panel: () => panel, say: (...moments) => announcer.say(...moments), announcer });
    } catch (error) {
      const message = document.createElement('p');
      message.className = 'broken';
      message.textContent = PANEL.no3d;
      stage.append(message);
      throw error;
    }
  }

  function loadChoice(): Choice {
    const choice: Choice = { general: 0, difficulty: 'normal' };
    try {
      const raw = JSON.parse(localStorage.getItem(save) ?? 'null') as Record<string, unknown> | null;
      if (raw && Number.isInteger(raw.general) && Number(raw.general) in GENERALS) choice.general = Number(raw.general);
      if (raw && ['easy', 'normal', 'hard'].includes(String(raw.difficulty))) choice.difficulty = raw.difficulty as Difficulty;
    } catch {
      // Uszkodzony zapis: zostaje wybór domyślny.
    }
    return choice;
  }

  function saveChoice(): void {
    try {
      localStorage.setItem(save, JSON.stringify(choice));
    } catch {
      // Bez pamięci przeglądarki gra działa tak samo, tylko nie pamięta wyboru.
    }
  }

  function ownParty(difficulty: Difficulty): Party {
    return { cast: [choice.general, ...rivals(choice.general, company.rivals)], seed: Math.floor(Math.random() * 2 ** 31), difficulty };
  }

  function newGame(party: Party): void {
    cast = [...party.cast];
    round = openRound(rules, party, key);
    ({ state, me: human } = round);
    controls.reset();
    carry = 0;
    voices.reset();
    announcer.reset(human, sound);
    ending.reset();
    parts.reset?.();
    world.reset(cast, state, human);
  }

  function openMenu(): void {
    mode = 'menu';
    controls.release();
    newGame(ownParty('easy'));
    panel.setPlaying(false);
    panel.cards.showMenu();
    wake();
  }

  function startGame(): void {
    newGame(order?.party ?? ownParty(choice.difficulty));
    sound.unlock(cast, human);
    announcer.say(...parts.opening);
    mode = 'play';
    controls.active = true;
    controls.capture();
    panel.cards.close();
    panel.setPlaying(true);
    wake();
  }

  function leave(result: MinigameResult | null): void {
    mode = 'off';
    controls.release();
    const done = order?.done;
    order = null;
    panel.cards.linked = false;
    done?.(result);
  }

  function pause(): void {
    if (mode !== 'play') return;
    mode = 'paused';
    controls.release();
    panel.cards.showPause(round.live);
  }

  function resume(): void {
    if (mode !== 'paused') return;
    mode = 'play';
    controls.clear();
    controls.active = true;
    controls.capture();
    panel.cards.close();
  }

  const winner = (): number => rules.places(state).indexOf(1);

  function advance(now: number): void {
    // W menu gra sam bot. Kto otworzył pauzę w partii ze znajomymi, ten nic nie robi.
    const events = round.advance(mode === 'play' ? parts.input(state, human) : mode === 'paused' ? rules.idle : null);
    state = round.state;
    world.onEvents(events, state, mode === 'menu' ? NOBODY : human, now);
    if (mode === 'menu') {
      if (state.phase === 'over') newGame(ownParty('easy'));
      return;
    }
    sound.onEvents(events, human, state);
    parts.onTick(events, state, human, cast, now);
    ending.watch(parts.clock?.(state, human) ?? null);
    if (state.phase !== 'over') return;
    mode = 'results';
    controls.release();
    panel.setPlaying(false);
    panel.cards.showResults({ places: rules.places(state), ...parts.results(state) }, cast, human);
    voices.reset();
    voices.win(cast[winner()]!, now);
  }

  /** Błąd psuje najwyżej jedną klatkę. Bez tego zatrzymałby całą partię. */
  function frame(now: number): void {
    try {
      if (!draw(now)) return;
    } catch (error) {
      reportError(error);
    }
    requestAnimationFrame(frame);
  }

  /** Jedna klatka. Oddaje `false`, gdy nie ma już czego rysować. */
  function draw(now: number): boolean {
    if (mode === 'off') {
      awake = false;
      return false;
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
      return false;
    }
    if (mode === 'play') parts.update(state, human, cast, now);
    world.render({
      state,
      alpha: running() ? carry / TICK_MS : 1,
      time: now,
      dt: mode === 'paused' && !round.live ? 0 : elapsed / 1000,
      eye: mode === 'play' || mode === 'paused' ? human : NOBODY,
    });
    return true;
  }

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const applyCalm = () => (world.calm = calm.matches);
  applyCalm();
  calm.addEventListener('change', applyCalm);
  const resize = () => world.resize(innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1));
  addEventListener('resize', () => mode !== 'off' && mode !== 'results' && resize());
  addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => document.hidden && pause());
  addEventListener('keydown', (e) => {
    if (e.code === 'Escape') mode === 'paused' ? resume() : pause();
    if (e.code !== 'KeyM' || e.repeat || mode !== 'play') return;
    sound.muted = !sound.muted;
    panel.tell(sound.muted ? PANEL.soundOff : PANEL.soundOn);
  });

  /** Włącza rysowanie, jeśli stało. */
  function wake(): void {
    resize();
    if (awake) return;
    awake = true;
    lastFrame = performance.now();
    requestAnimationFrame(frame);
  }

  return {
    menu: openMenu,
    stop: () => order && leave(null),
    play: (party) =>
      new Promise((done) => {
        order = { party, done };
        panel.cards.linked = true;
        startGame();
      }),
  };
}
