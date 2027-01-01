import * as THREE from 'three';
import { photos } from '../../ui/figure.ts';
import { CHASSIS, PARTS, REAR, ROOF, SIDES } from '../data/parts.ts';
import { bare } from './cars.ts';
import { shown } from './gears.ts';

const [WIDE, HIGH] = [264, 150];
/** Kadr obcina się do samej rzeczy, więc mała mina i wielka ciężarówka zajmują cały kafelek. */
function frame(shoot: Parameters<Parameters<typeof photos>[0]>[0], thing: THREE.Object3D): string {
  const way = new THREE.Vector3(0, 0.3, 1).normalize();
  const right = new THREE.Vector3(1, 0, 0);
  const up = new THREE.Vector3().crossVectors(way, right);
  const [low, high] = [new THREE.Vector2(Infinity, Infinity), new THREE.Vector2(-Infinity, -Infinity)];
  const spot = new THREE.Vector3();
  thing.updateMatrixWorld(true);
  thing.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const spots = (object.geometry as THREE.BufferGeometry).getAttribute('position');
    for (let i = 0; i < spots.count; i++) {
      spot.fromBufferAttribute(spots, i).applyMatrix4(object.matrixWorld);
      const flat = new THREE.Vector2(spot.dot(right), spot.dot(up));
      low.min(flat);
      high.max(flat);
    }
  });
  const at = right.clone().multiplyScalar((low.x + high.x) / 2).addScaledVector(up, (low.y + high.y) / 2);
  const size = Math.max(high.y - low.y, ((high.x - low.x) * HIGH) / WIDE) * 1.08;
  return shoot(thing, WIDE, HIGH, at.clone().addScaledVector(way, size / 2 / Math.tan((10 * Math.PI) / 180)), at);
}

/** Zdjęcia części na kafelki. Podwozia mają kolor tego, kto wybiera, więc zmieniają się z generałem. */
const taken = new Map<string, string[][]>();
export function pictures(paint: string, trim: string): string[][] {
  const key = paint + trim;
  if (!taken.has(key)) {
    taken.set(key, photos((shoot) => PARTS.map((list, slot) => list.map((_, part) => {
      if (slot === CHASSIS) {
        const car = bare(part, paint, trim);
        car.rotation.y = 0.75;
        return frame(shoot, car);
      }
      const root = shown(slot, part);
      root.rotation.y = slot === REAR ? Math.PI + 0.7 : slot === ROOF ? 0.95 : slot === SIDES ? -0.95 : 0.6;
      return frame(shoot, root);
    }))));
  }
  return taken.get(key)!;
}
