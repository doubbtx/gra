import { bake, box, ball, put, group, tube } from '../../ui/kit.ts';
import { MILL, TRACK, GATE, gateHeight, trainX, blade } from '../sim/course.ts';

const ink = '#2b2c37',
  red = '#cb332d',
  gold = '#ffb428',
  paper = '#fff0c8';
function train() {
  const train = group();
  for (const x of [-10, 0, 10]) {
    const engine = x === 10;
    train.add(put(box(9.9, 0.65, 3.3, ink), x, 1.14, 0), put(box(9.8, 0.33, 3.45, gold), x, 1.5, 0));
    for (let i = 0; i < 4; i++)
      for (const a of [-1, 1]) {
        train.add(
          put(tube(0.58, 0.58, 0.32, ink), x - 3.5 + i * 2.35, 0.67, 1.38 * a, Math.PI / 2),
          put(tube(0.39, 0.39, 0.39, red), x - 3.5 + i * 2.35, 0.67, 1.38 * a, Math.PI / 2),
        );
      }
    if (!engine) {
      train.add(put(box(9.5, 3.4, 3.22, x ? red : '#285560'), x, 3.25, 0), put(box(9.7, 0.45, 3.5, ink), x, 5.08, 0));
      for (let i = 0; i < 5; i++)
        train.add(put(box(1.33, 1.49, 3.31, paper), x - 3.6 + i * 1.8, 3.62, 0), put(box(1.14, 1.34, 3.36, '#28435c'), x - 3.6 + i * 1.8, 3.62, 0));
    } else {
      train.add(
        put(box(3, 3.7, 3.3, red), 7, 3.35, 0),
        put(box(3.3, 0.4, 3.55, ink), 7, 5.2, 0),
        put(box(1.8, 1.36, 3.42, paper), 7, 3.9, 0),
        put(tube(1.39, 1.39, 6.4, ink), 11.75, 3, 0, 0, 0, Math.PI / 2),
        put(tube(0.7, 0.44, 1.5, ink), 13.3, 4.76, 0),
        put(ball(0.42, gold, 'glow'), 14.95, 3.56, 0),
      );
      for (const x of [9.4, 12.2, 14.4]) train.add(put(tube(1.43, 1.43, 0.2, gold), x, 3, 0, 0, 0, Math.PI / 2));
    }
  }
  return bake(train);
}
function sails() {
  const rotor = group(put(ball(1.05, red), 0, 0, 0.4), put(ball(0.5, gold), 0, 0, 1.24));
  for (let k = 0; k < 4; k++) {
    const sail = group(put(box(0.35, 10, 0.4, '#774127'), 0, 5, 0), put(box(2.15, 7.85, 0.24, paper), 0, 6, 0), put(box(2.25, 1.4, 0.28, red), 0, 9.24, 0));
    for (let j = 2; j < 9; j++) sail.add(put(box(2.25, 0.12, 0.34, '#a46737'), 0, j, 0));
    rotor.add(put(sail, 0, 0, 0, 0, 0, (k * Math.PI) / 2));
  }
  return bake(rotor);
}
function shutter() {
  const gate = group(put(box(11.9, 16, 1.1, '#515644'), 0, -8, 0));
  for (let k = 0; k < 8; k++) gate.add(put(box(12, 0.21, 1.25, ink), 0, -2 * k, 0));
  for (let k = 0; k < 12; k++) gate.add(put(box(0.91, 1.92, 1.31, k % 2 ? gold : ink), k - 5.5, -1, 0));
  for (const side of [-1, 1]) gate.add(put(ball(0.28, red, 'glow'), 5.6 * side, 0.22, 0));
  return bake(gate);
}
export class Mechanisms {
  readonly gate = shutter();
  readonly sails = sails();
  readonly train = train();
  readonly root = group(this.gate, this.sails, this.train);
  move(course: number, tick: number) {
    this.gate.visible = course === 0;
    this.sails.visible = course === 1;
    this.train.visible = course === 2;
    this.gate.position.set(0, gateHeight(tick), -GATE);
    const a = blade(tick);
    put(this.sails, MILL.x, MILL.z, -MILL.y, 0, 0, Math.atan2(a.y, a.x) + (Math.floor(tick / 135) * Math.PI) / 2);
    this.train.position.set(trainX(tick), 0, -TRACK);
  }
}
