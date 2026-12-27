import * as THREE from 'three';
import { photos } from '../../ui/figure.ts';
import { PARTS } from '../data/parts.ts';
import { loose } from './parts.ts';

let taken: string[] | null = null;
/** Zdjęcia części do listy. Robione raz, z tych samych brył, które leżą w hali. */
export function partIcons(): string[] {
  taken ??= photos((shoot) => PARTS.map(({ key }, type) => {
    const model = loose(type);
    if (key === 'barrel' || key === 'exhaust') model.rotation.set(0.35, 0.9, 0.3);
    else if (key === 'wheel') model.rotation.y = 0.9;
    else if (key === 'track') model.rotation.set(0.2, 1.1, 0);
    else if (key === 'bolt') model.rotation.set(0.2, 0.5, 0.5);
    else if (key === 'steering') model.rotation.x = 1.2;
    else if (key === 'belt') model.rotation.x = 0.7;
    else if (key === 'lid' || key === 'hatch') model.rotation.set(0.45, 0.3, 0);
    else model.rotation.set(0.12, -0.45, 0);
    const box = new THREE.Box3().setFromObject(model);
    const centre = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const far = Math.max(size.x / 1.25, size.y, 0.2) * 3.15 + size.z / 2;
    return shoot(model, 150, 120, centre.clone().add(new THREE.Vector3(0, far * 0.16, far)), centre);
  }));
  return taken;
}
