import * as T from 'three';
import type { Figure } from '../src/ui/figure.ts';
import { giveMedal, holdProp, suit, trailRibbon, type Hold, type SportKey, type Suit } from '../src/olimpiada/ui/costumes.ts';
import { bikePose, divePose, faceOf, fencePose, fenceWay, hammerPose, hammerSpin, horsePose, liftPose, lostPose, medalPose, ribbonPose, ribbonWay, skiPose, sprintPose, swimPose, vaultPose, walkPose, type Look, type Move } from '../src/olimpiada/ui/poses.ts';

/** Próby Olimpiady: jak długo trwa pokaz i co w nim widać. Liczby czasu są na oko, prawdziwe ma gra. */
type Shot = { move: Move; face?: Look; hold?: Hold; spin?: number; /** Sprzętu nie ma już w rękach. */ gone?: boolean; tangled?: number };
type Trial = { name: string; sport?: SportKey; long: number; at: (t: number, calm: boolean, i: number) => Shot };
const part = (t: number, from: number, long: number) => Math.min(1, Math.max(0, (t - from) / long));

export const TRIALS: Record<string, Trial> = {
  'o-sprint': { name: 'Sprint', sport: 'sprint', long: 0.44, at: (t, calm) => ({ move: sprintPose(t / 0.44, 1, 0, calm), face: faceOf({ sport: 'sprint' }) }) },
  'o-trip': { name: 'Sprint: potknięcie', sport: 'sprint', long: 0.9, at: (t, calm) => { const trip = Math.sin(part(t, 0.15, 0.7) * Math.PI); return { move: sprintPose(t / 0.44, 1, trip, calm), face: faceOf({ sport: 'sprint', force: trip }) }; } },
  'o-walk': { name: 'Chód', sport: 'walk', long: 0.8, at: (t, calm) => ({ move: walkPose(t / 0.8, 0.1, calm), face: faceOf({ sport: 'walk' }) }) },
  'o-strain': { name: 'Chód na granicy', sport: 'walk', long: 0.5, at: (t, calm) => ({ move: walkPose(t / 0.5, 1, calm), face: faceOf({ sport: 'walk', force: 1 }) }) },
  'o-horse': { name: 'Koń: galop', sport: 'horse', long: 0.5, at: (t, calm) => ({ move: horsePose(t / 0.5, -1, 0, calm) }) },
  'o-hurdle': { name: 'Koń: przeszkoda', sport: 'horse', long: 0.9, at: (t, calm) => ({ move: horsePose(0, part(t, 0.05, 0.8) < 1 && t > 0.05 ? part(t, 0.05, 0.8) : -1, 0, calm) }) },
  'o-horsehit': { name: 'Koń: drążek', sport: 'horse', long: 0.9, at: (t, calm) => ({ move: horsePose(0, Math.min(0.99, part(t, 0, 0.9)), part(t, 0.3, 0.12), calm), face: faceOf({ sport: 'horse', force: part(t, 0.3, 0.1) }) }) },
  'o-vault': { name: 'Tyczka', sport: 'vault', long: 4, at: (t, calm) => {
    const [stage, k] = t < 1 ? ['run', t / 1] as const : t < 1.6 ? ['bend', part(t, 1, 0.6)] as const : t < 2.2 ? ['fly', part(t, 1.6, 0.6)] as const : t < 3.3 ? ['fall', part(t, 2.2, 1.1)] as const : ['lie', part(t, 3.3, 0.7)] as const;
    return { move: { ...vaultPose(stage, k, calm), ...(stage === 'run' || stage === 'lie' ? {} : { up: 0.7 }) }, face: faceOf({ sport: 'vault', stage, k }), hold: stage === 'run' ? {} : { bend: Math.sin(part(t, 1, 1) * Math.PI) * 0.8 }, gone: t > 2.1 };
  } },
  'o-fall': { name: 'Tyczka: spadanie', sport: 'vault', long: 1.1, at: (t, calm) => ({ move: vaultPose('fall', t / 1.1, calm), face: faceOf({ sport: 'vault', stage: 'fall', k: t / 1.1 }), gone: true }) },
  'o-hammer': { name: 'Kocioł', sport: 'hammer', long: 4.4, at: (t, calm) => { const speed = part(t, 0, 2.4); const thrown = t - 2.4; return { move: hammerPose(speed, thrown < 0 ? -1 : thrown, calm), face: faceOf({ sport: 'hammer', force: thrown < 0 ? speed : 0 }), spin: thrown < 0 ? 0 : hammerSpin(thrown), gone: thrown >= 0 }; } },
  'o-lift': { name: 'Ciężary', sport: 'lift', long: 3.6, at: (t, calm) => { const h = part(t, 0.2, 2.4); const tilt = Math.sin(part(t, 2.5, 1.1) * Math.PI); return { move: liftPose(h, tilt, Math.min(1, h * 1.3), calm, t), face: faceOf({ sport: 'lift', force: h }) }; } },
  'o-bike': { name: 'Składak', sport: 'bike', long: 0.7, at: (t, calm) => ({ move: bikePose(t / 0.7, 0.8, calm), hold: { turn: t / 0.7 }, face: faceOf({ sport: 'bike' }) }) },
  'o-ski': { name: 'Narty', sport: 'ski', long: 3, at: (t, calm) => { const [stage, k] = t < 0.5 ? ['crouch', t] as const : t < 0.85 ? ['jump', part(t, 0.5, 0.35)] as const : t < 2 ? ['fly', part(t, 0.85, 1.1)] as const : ['land', part(t, 2, 0.9)] as const; return { move: skiPose(stage, k, stage === 'fly' ? Math.sin(t * 5) * 0.6 : 0, calm), face: faceOf({ sport: 'ski', stage, k }) }; } },
  'o-crash': { name: 'Narty: wywrotka', sport: 'ski', long: 1.1, at: (t, calm) => ({ move: skiPose('crash', t / 1.1, 0, calm), face: faceOf({ sport: 'ski', stage: 'crash' }) }) },
  'o-swim': { name: 'Kraul', sport: 'swim', long: 1, at: (t, calm) => ({ move: { ...swimPose(t, 0, calm) } }) },
  'o-choke': { name: 'Kraul nie w porę', sport: 'swim', long: 1, at: (t, calm) => ({ move: swimPose(t, 1, calm), face: faceOf({ sport: 'swim', force: 1 }) }) },
  'o-dive': { name: 'Do wody', sport: 'dive', long: 2.2, at: (t, calm) => { const [stage, k] = t < 0.9 ? ['stand', t / 0.9] as const : t < 1.6 ? ['tuck', part(t, 0.9, 0.18)] as const : ['open', part(t, 1.6, 0.3)] as const; return { move: divePose(stage, k, calm), face: faceOf({ sport: 'dive', stage }) }; } },
  'o-ribbon': { name: 'Wstążka', sport: 'ribbon', long: 1.6, at: (t, calm) => { const side = t < 0.8 ? -1 : 1; const since = t % 0.8; return { move: ribbonPose(side, since, 0, calm), hold: { way: ribbonWay(side, since) }, face: faceOf({ sport: 'ribbon' }) }; } },
  'o-tangled': { name: 'Wstążka: szynka', sport: 'ribbon', long: 1.6, at: (t, calm) => { const tangled = part(t, 0.2, 0.5); return { move: ribbonPose(1, t, tangled, calm), hold: { way: ribbonWay(1, t, tangled) }, tangled, face: faceOf({ sport: 'ribbon', force: tangled }) }; } },
  'o-fence': { name: 'Szermierka', sport: 'fence', long: 2, at: (t, calm) => { const [stage, since] = t < 0.5 ? ['guard', t] as const : t < 1.1 ? ['left', t - 0.5] as const : t < 1.7 ? ['right', t - 1.1] as const : ['guard', t] as const; return { move: fencePose(stage, since, calm), hold: { way: fenceWay(stage, since) }, face: faceOf({ sport: 'fence' }) }; } },
  'o-cut': { name: 'Szermierka: cięcie', sport: 'fence', long: 0.56, at: (t, calm) => ({ move: fencePose('left', t, calm), hold: { way: fenceWay('left', t) }, face: faceOf({ sport: 'fence' }) }) },
  'o-dazed': { name: 'Szermierka: w durszlak', sport: 'fence', long: 1.2, at: (t, calm) => ({ move: fencePose('hit', t, calm), hold: { way: fenceWay('hit', t) }, face: faceOf({ sport: 'fence', stage: 'hit', k: t }) }) },
  ...Object.fromEntries(([1, 2, 3] as const).map((place) => [`o-medal${place}`, { name: ['Złoto', 'Srebro', 'Brąz'][place - 1]!, long: place === 3 ? 0.55 : 3.6, at: (t: number, calm: boolean) => ({ move: medalPose(place, t, calm), face: faceOf({ sport: 'sprint', place }) }) }])),
  'o-lost': { name: 'Bez medalu', long: 4, at: (t, calm) => ({ move: lostPose(t, calm), face: faceOf({ sport: 'sprint', place: 0 }) }) },
};

const CENTRE = 0.95;
type Dressed = { key: string; suit: Suit | null; medal: { off(): void } | null };
const worn = new WeakMap<Figure, Dressed>();
/** Ubiera albo rozbiera postać. `want` to sport albo `none`. */
export function dressFor(person: Figure, general: number, want: SportKey | 'none', mode: string, scene: T.Object3D): void {
  const place = /^o-medal(\d)$/.exec(mode)?.[1];
  const key = `${want}/${place}`;
  const old = worn.get(person);
  if (old?.key === key) return;
  old?.suit?.off();
  old?.suit?.prop?.removeFromParent();
  old?.medal?.off();
  const now: Dressed = { key, suit: want === 'none' ? null : suit(person, general, want, general), medal: place ? giveMedal(person, general, Number(place) as 1 | 2 | 3) : null };
  if (now.suit?.prop) scene.add(now.suit.prop);
  worn.set(person, now);
}
export const propOf = (person: Figure): T.Object3D | null => worn.get(person)?.suit?.prop ?? null;

export function poseTrial(person: Figure, mode: string, t: number, dt: number, calm: boolean, yaw: number, i: number): void {
  const trial = TRIALS[mode]!;
  const { move, face, hold, spin = 0, gone = false, tangled = 0 } = trial.at(Math.max(0, t), calm, i);
  const { root } = person;
  root.rotation.set(move.pitch, yaw + spin, move.roll, 'YXZ');
  const lift = new T.Vector3(0, -CENTRE, 0).applyEuler(root.rotation);
  root.position.set(root.position.x, CENTRE + move.up + lift.y, 0);
  person.pose({ hands: move.hands, body: move.body, legs: move.legs, ...face, speed: 0, sideSpeed: 0, loaded: false, slope: 0, charging: false, stunned: false, stack: [], calm, time: t * 1000, dt });
  const prop = propOf(person);
  if (!prop) return;
  const mine = trial.sport && worn.get(person)!.key.startsWith(trial.sport);
  prop.visible = Boolean(mine) && !gone && root.visible;
  if (!prop.visible) return;
  holdProp(person, trial.sport!, prop, hold);
  prop.updateMatrixWorld(true);
  trailRibbon(prop, dt, root, tangled);
}
