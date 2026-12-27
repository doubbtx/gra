import * as THREE from 'three';
import type { General } from '../../data/generals.ts';
import { Figure, hatPhoto, photos, type Models } from '../../ui/figure.ts';
import { generalModel, hatMesh } from '../../ui/model.ts';
import { BLANK } from '../data/look.ts';
import { PARTS, THINGS, type Part } from '../data/rules.ts';
import type { Look, PortraitState } from '../sim/types.ts';

/** Rzeczy na manekinie. Czego brakuje, tego jeszcze nie wybrano. */
export type Things = Partial<Record<Part, string>>;

export const thingsOf = (look: Look): Things => Object.fromEntries(PARTS.map((part, i) => [part, THINGS[part][look[i]!]!]));

/** Portret gracza. To, o co runda nie pyta, wisi na nim od początku. */
export function portraitOf(state: PortraitState, player: number): Things {
  const things = thingsOf(state.spies[state.target]!);
  state.parts.forEach((index, slot) => {
    const part = PARTS[index]!;
    const pick = state.players[player]!.picks[slot]!;
    if (pick < 0) delete things[part];
    else things[part] = THINGS[part][state.drawers[slot]![pick]!]!;
  });
  return things;
}

const generalOf = (things: Things): General => ({
  name: '', nameAcc: '', country: '', role: '', girth: 1, ...BLANK,
  hat: 'sidecap', moustache: 'none', nose: 'bulb', face: 'none', front: 'plain', back: 'none', feet: 'boots',
  ...(things as Partial<General>),
});

function drop(models: Models): void {
  for (const root of [...models.generals.map((g) => g.root), ...models.hats]) root.traverse((o) => o instanceof THREE.Mesh && (o.geometry as THREE.BufferGeometry).dispose());
}

/** Generał, którego można przebrać. Bryły powstają od nowa tylko wtedy, gdy coś się zmieniło. */
export class Dummy {
  readonly root = new THREE.Group();
  private models: Models | null = null;
  private figure: Figure | null = null;
  private key = '';
  private bare = false;

  /** Prawda, gdy trzeba było coś uszyć. To trwa kilka milisekund, więc najwyżej jeden na klatkę. */
  wear(things: Things): boolean {
    const key = PARTS.map((part) => things[part] ?? '').join();
    if (key === this.key) return false;
    this.clear();
    this.key = key;
    const general = generalOf(things);
    this.bare = !things.hat;
    this.models = { generals: [generalModel(general)], hats: [hatMesh(general)] };
    this.figure = new Figure(this.models, 0, false);
    this.root.add(this.figure.root);
    return true;
  }

  clear(): void {
    if (this.figure) this.root.remove(this.figure.root);
    if (this.models) drop(this.models);
    this.figure = this.models = null;
    this.key = '';
  }

  pose(time: number, dt: number, speed = 0, stunned = false): void {
    this.figure?.pose({ loaded: false, speed, sideSpeed: 0, slope: 0, charging: false, stunned, bare: this.bare, stack: [], time, dt });
  }
}

export type Thumbs = Readonly<Record<Part, readonly string[]>>;
let taken: Thumbs | null = null;

/** Skąd fotografujemy każdą rzecz: aparat, punkt, na który patrzy, i obrót manekina. */
const SHOTS: Readonly<Record<Exclude<Part, 'hat' | 'uniform'>, { from: [number, number, number]; at: [number, number, number]; turn: number }>> = {
  moustache: { from: [0, 1.7, 2.75], at: [0, 1.63, 0], turn: 0.25 },
  nose: { from: [0, 1.72, 2.5], at: [0, 1.68, 0], turn: 0.62 },
  face: { from: [0, 1.75, 2.75], at: [0, 1.7, 0], turn: 0.18 },
  front: { from: [0, 1.15, 4.4], at: [0, 1, 0], turn: 0.1 },
  back: { from: [0, 1.5, 5.4], at: [0, 1.24, 0], turn: Math.PI + 0.5 },
  feet: { from: [0, 0.75, 2.9], at: [0, 0.2, 0], turn: 0.45 },
};

/** Zdjęcia wszystkiego, co leży w szufladach. Kolory munduru zdjęć nie potrzebują. Robione raz na całą grę. */
export function thumbs(): Thumbs {
  return (taken ??= photos((shoot) => {
    const shot = (part: Exclude<Part, 'hat' | 'uniform'>, thing: string): string => {
      const dummy = new Dummy();
      dummy.wear({ [part]: thing });
      dummy.pose(0, 0);
      const { from, at, turn } = SHOTS[part];
      dummy.root.rotation.y = turn;
      const url = shoot(dummy.root, 144, 108, new THREE.Vector3(...from), new THREE.Vector3(...at));
      dummy.clear();
      return url;
    };
    return Object.fromEntries(PARTS.map((part) => [part, THINGS[part].map((thing) => {
      if (part === 'uniform') return '';
      if (part !== 'hat') return shot(part, thing);
      const hat = hatMesh(generalOf({ hat: thing }));
      const url = hatPhoto(shoot, hat);
      hat.geometry.dispose();
      return url;
    })])) as unknown as Thumbs;
  }));
}
