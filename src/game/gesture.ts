import type { Object3D } from 'three';
import { HEAD_TOP } from '../ui/model.ts';

// Ręka obraca się w barku. Czapka wraca na głowę po locie po paraboli.
export function gesture(actor: Object3D, lift: number, toss: number, tilt: number) {
  const arm = actor.getObjectByName('arm')!,
    hat = actor.getObjectByName('hat')!;
  arm.rotation.x = -lift;
  const u = Math.min(1, Math.max(0, toss));
  const jump = 4 * u * (1 - u);
  hat.position.y = HEAD_TOP + jump * 0.66;
  hat.rotation.set(jump * 0.35, 0, tilt + jump * 0.54);
}
