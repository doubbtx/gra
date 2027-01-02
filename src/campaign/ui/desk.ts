import type { Reactions } from '../../online/reactions.ts';
import { Glances } from '../../ui/gaze.ts';
import { Performer } from '../../ui/gesture.ts';
import * as THREE from 'three';
import { photoOf } from '../../game/photos.ts';
import { GENERALS } from '../../data/generals.ts';
import { Figure, type Art } from '../../ui/figure.ts';
import { bake, ball, box, group, limb, path, put, tube } from '../../ui/kit.ts';
import type { MinigameKey } from '../data/minigames.ts';
import { pedestalMesh } from './props.ts';

/** To, co na stole da się kliknąć. */
export type Thing = 'hero' | 'phone' | 'photos';
/** Miejsce w szeregu: numer generała i to, czy siedzi tam człowiek, czy bot. */
export type Seat = { general: number; human: boolean };

const FELT = -0.22;
/** Zdjęcia w wachlarzu przy „Same minigry”. */
const FAN: readonly MinigameKey[] = ['corporal', 'vip', 'swap', 'rally'];
const PRINT = { w: 2.7, h: 1.68 };
/** Gdzie na suknie stoi szereg z poczekalni i jak daleko od siebie stoją generałowie. */
export const LINE = { x: 17, z: 19, gap: 2.35, crowd: 18.6 };
const HERO = { x: -6.1, z: 9.2, size: 1.95, stand: 3.4 };
const SOLDIER = { size: 1.42, stand: 2.35 };
const SHADE = new THREE.MeshLambertMaterial({ color: '#3f5c4e' });

const POSE = { sideSpeed: 0, slope: 0, charging: false, stunned: false, speed: 0, stack: [] };

/** Rzeczy na suknie dookoła mapy: generał gracza, telefon i zdjęcia w menu oraz szereg w poczekalni. */
export class Desk {
  /** Menu i szereg osobno, bo widać zawsze najwyżej jedno. */
  readonly menu = new THREE.Group();
  readonly line = new THREE.Group();
  private readonly art: Art;
  private readonly things: Readonly<Record<Thing, THREE.Group>>;
  private hero: Figure | null = null;
  private heroIs = -1;
  private reactions?: Reactions;
  private figures: { figure: Figure; human: boolean; performer: Performer }[] = [];
  private seated = '';
  private readonly glances = new Glances();
  /** Kiedy generał wskoczył na cokół. */
  private hopAt = -1;
  private time = 0;

  constructor(art: Art) {
    this.art = art;
    const phone = bake(group(
      put(tube(0.42, 0.75, 0.42, '#c32633', 'shiny', 4), 0, 0.22, 0, 0, Math.PI / 4),
      put(tube(0.27, 0.27, 0.05, '#f1e7d2', 'matte', 16), 0, 0.42, 0.2, 0.55),
      put(tube(0.11, 0.11, 0.06, '#c32633', 'matte', 12), 0, 0.43, 0.21, 0.55),
      limb([-0.62, 0.66, -0.1], [0.62, 0.66, -0.1], 0.1, '#a81e2a', 'shiny'),
      ...[-1, 1].map((s) => put(ball(0.2, '#a81e2a', 'shiny'), s * 0.62, 0.56, -0.1)),
      path([[-0.5, 0.1, -0.1], [-0.95, 0.03, 0.2], [-1.1, 0.03, -0.4], [-1.5, 0.03, -0.1]], 0.05, '#241f2b', 'matte', 14),
    ));
    phone.scale.setScalar(1.7);
    phone.position.set(6.2, FELT, 9);
    phone.rotation.y = -0.45;

    const photos = group();
    const loader = new THREE.TextureLoader();
    const paper = bake(put(box(PRINT.w + 0.16, 0.03, PRINT.h + 0.16, '#f7eedf'), 0, 0, 0));
    FAN.forEach((key, i) => {
      const photo = loader.load(photoOf(key));
      photo.colorSpace = THREE.SRGBColorSpace;
      photo.anisotropy = 8;
      const face = new THREE.Mesh(new THREE.PlaneGeometry(PRINT.w, PRINT.h).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: photo, toneMapped: false, color: '#e8e2da' }));
      face.position.y = 0.02;
      const print = group(paper.clone(), face);
      print.position.set(-0.9 + i * 0.85, FELT + 0.03 + i * 0.035, 8.75 + Math.abs(i - 1.5) * 0.12 + i * 0.12);
      print.rotation.y = 0.32 - i * 0.2;
      photos.add(print);
    });
    this.things = { hero: new THREE.Group(), phone, photos };
    this.things.hero.position.set(HERO.x, FELT, HERO.z);
    this.menu.add(...Object.values(this.things));
    this.line.position.set(LINE.x, FELT, LINE.z);
  }

  private readonly stands = new Map<string, THREE.Group>();
  private stand(general: number, size: number): THREE.Group {
    const { trim, uniform } = GENERALS[general]!;
    const key = trim + uniform;
    if (!this.stands.has(key)) this.stands.set(key, pedestalMesh(trim, uniform));
    const stand = this.stands.get(key)!.clone();
    stand.scale.setScalar(size);
    return stand;
  }

  /** Stawia na cokole generała gracza. Oddaje, czy coś się zmieniło. */
  setHero(general: number, calm: boolean): boolean {
    if (general === this.heroIs) return false;
    if (this.heroIs >= 0 && !calm) this.hopAt = this.time;
    this.heroIs = general;
    this.hero = new Figure(this.art, general);
    this.hero.root.scale.setScalar(HERO.size);
    this.hero.root.rotation.y = 0.3;
    this.things.hero.clear();
    this.things.hero.add(this.stand(general, HERO.stand), this.hero.root);
    return true;
  }

  /** Ustawia szereg: ludzie w kolorze, a wolne miejsca to cienie botów, które na nich staną. */
  setLine(seats: readonly Seat[], reactions?: Reactions): boolean {
    this.reactions = reactions;
    const now = JSON.stringify(seats);
    if (now === this.seated) return false;
    this.seated = now;
    for (const f of this.figures) f.performer.dispose();
    this.line.clear();
    this.glances.reset();
    this.figures = seats.map(({ general, human }, i) => {
      const figure = new Figure(this.art, general, false);
      const stand = this.stand(general, SOLDIER.stand);
      const { x, z, size } = lineSpot(i, seats.length);
      figure.root.scale.setScalar(SOLDIER.size * size);
      figure.root.position.set(x, 0.45 * size, z);
      stand.scale.multiplyScalar(size);
      stand.position.set(x, 0, z);
      if (!human) for (const part of [figure.root, stand]) part.traverse((one) => one instanceof THREE.Mesh && (one.material = SHADE));
      figure.pose({ ...POSE, loaded: false, time: 0, dt: 0 });
      this.line.add(stand, figure.root);
      return { figure, human, performer: new Performer(figure.root, general) };
    });
    return true;
  }

  /** Ktoś się przebrał albo weszli goście: przy następnym ustawieniu wszystko powstaje od nowa. */
  forget(): void {
    this.heroIs = -1;
    this.seated = '';
  }

  /** Ruch generałów. Oddaje, czy trzeba przeliczyć cienie. */
  update(dt: number, calm: boolean, eye?: THREE.Vector3): boolean {
    this.time += dt;
    const time = calm ? 0 : this.time * 1000;
    if (this.menu.visible && this.hero) {
      const since = this.hopAt < 0 ? 1 : (this.time - this.hopAt) / 0.38;
      this.hero.look = eye ?? null;
      this.hero.pose({ ...POSE, mood: since < 1 ? { kind: 'joy' } : undefined, loaded: true, time, dt });
      this.hero.root.position.y = 0.62 + (since < 1 ? Math.sin(since * Math.PI) * 0.9 : 0);
      if (since < 1.2 && this.hopAt >= 0) return true;
      this.hopAt = -1;
    }
    if (this.line.visible) {
      const now = performance.now();
      let changed = false;
      // Czekają w szeregu: patrzą na tego, kto się wygłupia, a bez niego na sąsiada i w kamerę. Cienie botów nie mają twarzy.
      const star = this.figures.findIndex((_, i) => this.reactions?.current(i, now));
      this.glances.update(this.figures.map((one) => (one.human ? one.figure : null)), dt, {
        range: 30, also: eye ? [eye] : [], focus: (i) => (star >= 0 && star !== i ? star : eye && (this.time + i * 1.7) % 5.2 > 1.9 ? this.figures.length : -1),
      });
      this.figures.forEach(({ figure, human, performer }, i) => {
        if (!human) return;
        figure.pose({ ...POSE, mood: star >= 0 && star !== i ? { kind: 'joy', power: 0.8 } : undefined, loaded: false, time: time + i * 430, dt });
        if (performer.update(this.reactions?.current(i, now), now, calm)) changed = true;
      });
      return changed;
    }
    return false;
  }

  pick(ray: THREE.Raycaster): Thing | null {
    let best: Thing | null = null;
    let least = Infinity;
    for (const [name, thing] of Object.entries(this.things) as [Thing, THREE.Group][]) {
      const hit = ray.intersectObject(thing, true)[0];
      if (hit && hit.distance < least) [best, least] = [name, hit.distance];
    }
    return best;
  }
}

/** Miejsce w szeregu, licząc od jego środka. Duża grupa stoi gęściej, co drugi krok dalej, a jego podpis wisi niżej. */
export function lineSpot(i: number, count: number): { x: number; z: number; size: number; low: boolean } {
  const crowd = count > 8;
  const gap = crowd ? Math.max(LINE.crowd / count, LINE.gap * 0.5) : LINE.gap;
  const low = crowd && i % 2 === 1;
  return { x: (i - (count - 1) / 2) * gap, z: low ? -1.3 : 0, size: crowd ? 0.82 : 1, low };
}
