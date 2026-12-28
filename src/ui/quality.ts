import type * as THREE from 'three';
import { expose } from './film.ts';

/** Co wolno zabrać obrazowi. Każdy następny stopień jest szybszy i trochę brzydszy. */
type Step = {
  /** Jaka część pełnej rozdzielczości. */
  scale: number;
  /** Bok mapy cieni. Zero to brak cieni. */
  shadow: 0 | 1024 | 2048;
  /** Co którą klatkę cienie rysują się od nowa. */
  every: number;
};
export const STEPS: readonly Step[] = [
  { scale: 1, shadow: 2048, every: 1 },
  { scale: 1, shadow: 1024, every: 2 },
  { scale: 0.8, shadow: 1024, every: 2 },
  { scale: 0.65, shadow: 1024, every: 2 },
  { scale: 0.65, shadow: 0, every: 1 },
  { scale: 0.5, shadow: 0, every: 1 },
  // Tylko dla ekranów o dużej gęstości. Na zwykłym zatrzyma nas SHARP.
  { scale: 0.35, shadow: 0, every: 1 },
];
/** Mniej pikseli obrazu na piksel strony już nie dajemy. */
const SHARP = 0.5;
const LAST = STEPS.length - 1;

/** Klatka dłuższa od tej to zacięcie. Trochę więcej niż przy monitorze 50 Hz. */
const SLOW = 0.0215;
/** Przy takich klatkach komputer ma zapas. */
const FAST = 0.0178;
/** Tyle sekund zacięć (każda dobra klatka je odlicza) obniża jakość, a tyle spokoju pozwala spróbować wyżej. */
const PATIENCE = 0.9;
const CALM = 25;
const LONGEST = 0.3;
/** Po każdej zmianie i po wejściu do minigry obraz przez chwilę szarpie sam z siebie. */
const SETTLE = 0.6;
const WARM_UP = 1.5;

/** Pilnuje tempa: z długości klatek wybiera stopień jakości. Nie zna przeglądarki. */
export class Pace {
  level: number;
  private slow = 0;
  private calm = 0;
  private wait = WARM_UP;
  private average = 1 / 60;
  /** Skąd zaczęliśmy schodzić i ile trwała wtedy klatka. */
  private from: { level: number; average: number } | null = null;
  /** Najładniejszy stopień, na który wolno wrócić, i ten, na który ostatnio wróciliśmy. Gdy powrót się nie uda, drugi raz nie próbujemy, żeby obraz nie skakał w kółko. */
  private best = 0;
  private raised = -1;
  /** Obniżanie nic nie daje, bo to nie karta graficzna zwalnia, tylko na przykład oszczędzanie baterii. */
  private useless = false;

  constructor(level = 0) {
    this.level = Number.isInteger(level) && level >= 0 && level <= LAST ? level : 0;
  }

  /** Nowy widok: pierwsze klatki się nie liczą, a obniżanie znowu może pomóc. */
  enter(): void {
    this.from = null;
    this.useless = false;
    this.settle(WARM_UP);
  }

  private settle(seconds: number): void {
    this.wait = seconds;
    this.slow = this.calm = 0;
  }

  /** Długość ostatniej klatki w sekundach. */
  frame(seconds: number): void {
    // Jedna bardzo długa klatka to przełączona karta albo wczytywanie, a nie słaby komputer.
    const dt = Math.min(LONGEST, seconds);
    if (dt <= 0) return;
    if (this.wait > 0) {
      this.wait -= dt;
      this.average = dt;
      return;
    }
    this.average += (dt - this.average) * Math.min(1, dt * 3);
    this.slow = Math.max(0, this.slow + (dt > SLOW ? dt : -dt));
    this.calm = this.average < FAST ? this.calm + dt : 0;
    if (this.slow > PATIENCE) this.lower();
    else if (this.calm > CALM && this.level > this.best) this.raise();
  }

  private lower(): void {
    this.slow = 0;
    if (this.useless) return;
    this.from ??= { level: this.level, average: this.average };
    if (this.level < LAST) {
      if (this.level === this.raised) this.best = this.level + 1;
      // Przy bardzo wolnym obrazie nie ma na co czekać.
      this.level = Math.min(LAST, this.level + (this.average > 0.045 ? 2 : 1));
      this.settle(SETTLE);
      return;
    }
    if (this.average < this.from.average * 0.88) return;
    // Najniższa jakość jest tak samo wolna jak najwyższa, więc oddajemy ładny obraz.
    this.level = this.from.level;
    this.useless = true;
  }

  private raise(): void {
    this.raised = --this.level;
    this.from = null;
    this.settle(SETTLE);
  }
}

const SAVE_KEY = 'gra-jakosc:1';
function saved(): number {
  try {
    return Number(localStorage.getItem(SAVE_KEY) ?? 0);
  } catch {
    return 0;
  }
}

/** Jeden stopień na całą grę: komputer jest ten sam, więc następna minigra zaczyna od tego, co już działało. */
let shared: Pace | null = null;
const all: Quality[] = [];
/** Po takim czasie bez klatki widok zasypia. */
const ASLEEP_MS = 2000;

/** Jakość jednego widoku. Przejmuje rozmiar obrazu i odświeżanie cieni. */
export class Quality {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly lights: readonly THREE.DirectionalLight[];
  private readonly every: number;
  private readonly sharp: number;
  private readonly pace: Pace;
  private size = { width: 1, height: 1, ratio: 1 };
  private level = -1;
  private seen = -Infinity;
  private frames = 0;
  private asleep = false;
  /** Ile pikseli obrazu przypada na piksel strony. */
  ratio = 1;

  /** `lights` to światła, które rzucają cień, a `every` mówi, co którą klatkę odświeżać cienie przy pełnej jakości. Zero: widok robi to sam. `sharp` to najniższa ostrość. */
  constructor(renderer: THREE.WebGLRenderer, lights: readonly THREE.DirectionalLight[], every = 1, sharp = SHARP) {
    this.renderer = renderer;
    this.lights = lights;
    this.every = every;
    this.sharp = sharp;
    this.pace = shared ??= new Pace(saved());
    renderer.shadowMap.autoUpdate = false;
    all.push(this);
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height, ratio };
    // Uśpiony widok dostanie nowy rozmiar przy pierwszej klatce.
    if (!this.asleep) this.apply();
  }

  /** Przywraca rozmiar obrazu, gdy widok użył tej samej karty do czegoś innego, na przykład do zdjęć. */
  restore(): void {
    this.apply();
  }

  /** Wołać przed każdym rysowaniem. Czas klatki mierzy sama, bo minigry w pauzie i mapa podają go przycięty. Zwraca prawdę, gdy zmieniła się rozdzielczość. */
  frame(): boolean {
    const now = performance.now();
    if (now - this.seen > ASLEEP_MS) this.pace.enter();
    else {
      const before = this.pace.level;
      this.pace.frame((now - this.seen) / 1000);
      if (this.pace.level !== before) save(this.pace.level);
    }
    for (const other of all) if (other !== this && now - other.seen > ASLEEP_MS) other.sleep();
    this.seen = now;
    expose(this.renderer.domElement, now);
    const changed = this.asleep || this.level !== this.pace.level;
    if (changed) this.apply();
    const every = Math.max(this.every, STEPS[this.level]!.every);
    if (this.every && this.frames++ % every === 0) this.renderer.shadowMap.needsUpdate = true;
    return changed;
  }

  private apply(): void {
    const { width, height, ratio } = this.size;
    this.asleep = false;
    this.ratio = Math.max(Math.min(ratio, this.sharp), ratio * STEPS[this.pace.level]!.scale);
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(width, height, false);
    if (this.level === this.pace.level) return;
    this.level = this.pace.level;
    const { shadow } = STEPS[this.level]!;
    for (const light of this.lights) {
      light.castShadow = shadow > 0;
      if (light.shadow.mapSize.x === shadow) continue;
      if (shadow) light.shadow.mapSize.set(shadow, shadow);
      this.forget(light);
    }
    this.renderer.shadowMap.needsUpdate = true;
  }

  private forget(light: THREE.DirectionalLight): void {
    light.shadow.map?.dispose();
    light.shadow.map = null;
  }

  /** Oddaje pamięć karty graficznej. Widok wraca sam przy pierwszej klatce. */
  private sleep(): void {
    if (this.asleep) return;
    this.asleep = true;
    this.level = -1;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(1, 1, false);
    for (const light of this.lights) this.forget(light);
  }
}

function save(level: number): void {
  try {
    localStorage.setItem(SAVE_KEY, String(level));
  } catch {
    // Bez pamięci przeglądarki jakość dobierze się od nowa przy następnym uruchomieniu.
  }
}
