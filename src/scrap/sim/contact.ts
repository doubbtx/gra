import { BALL, BLADES, CHASSIS, REAR, ROLLER, SIDES } from '../data/parts.ts';
import { RULES as R } from '../data/rules.ts';
import { BARREL } from '../data/yards.ts';
import { light } from './machines.ts';
import { ends, gap, halfOf, has, hurt, isIn, open, pilesOf, shove, standing, touching } from './scrap.ts';
import type { ScrapState } from './types.ts';

/** Części, które boleśnie dotykają: walec z przodu i kosy po bokach. */
export function roll(state: ScrapState, id: number): void {
  const p = state.players[id]!;
  if (!open(state, p) || state.tick < p.tipped) return;
  const { tick } = state;
  if (p.car[CHASSIS] === ROLLER && p.vx * p.hx + p.vy * p.hy > 0.03) for (const other of touching(state, id, R.roller.reach)) {
    const q = state.players[other]!;
    hurt(state, other, id, R.roller.damage * (tick < q.tipped ? R.roller.flat : 1), 'roller', p.x + p.hx * R.car.nose, p.y + p.hy * R.car.nose);
    if (tick < q.flatAt || !isIn(q)) continue;
    q.flatAt = tick + R.roller.again;
    q.stun = Math.max(q.stun, tick + R.roller.stun);
    state.events.push({ type: 'crush', player: other, by: id });
  }
  if (!has(p, SIDES, BLADES)) return;
  const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
  state.players.forEach((q, other) => {
    if (other === id || !open(state, q) || gap(p, q) > 6) return;
    for (const s of ends(p)) for (const t of ends(q)) {
      const d = gap(s, t);
      if (d > 2 * R.car.r + R.blades.reach || Math.abs((t.x - s.x) * p.hx + (t.y - s.y) * p.hy) / (d || 1) > 0.7) continue;
      hurt(state, other, id, R.blades.damage + speed * R.blades.speed, 'blades', s.x, s.y);
      return;
    }
  });
}

/** Kula na łańcuchu: wlecze się za autem, a w ostrym zakręcie zatacza koło. */
export function swing(state: ScrapState, id: number): void {
  const p = state.players[id]!;
  const { ball } = p;
  if (!isIn(p) || !has(p, REAR, BALL)) return;
  const hook = { x: p.x - p.hx * 2.4, y: p.y - p.hy * 2.4 };
  // Łańcuch jest gruby i sztywny, więc zarzuca kulą za tyłem auta jak ramieniem.
  ball.vx = ball.vx * R.ball.slow + (hook.x - p.hx * R.ball.chain - ball.x) * R.ball.arm;
  ball.vy = ball.vy * R.ball.slow + (hook.y - p.hy * R.ball.chain - ball.y) * R.ball.arm;
  const was = { x: ball.x, y: ball.y };
  ball.x += ball.vx;
  ball.y += ball.vy;
  const d = gap(ball, hook);
  if (d > R.ball.chain) {
    ball.x = hook.x + ((ball.x - hook.x) / d) * R.ball.chain;
    ball.y = hook.y + ((ball.y - hook.y) / d) * R.ball.chain;
    ball.vx = ball.x - was.x;
    ball.vy = ball.y - was.y;
  }
  const half = halfOf(state) - R.ball.r;
  const back = (nx: number, ny: number) => {
    const into = ball.vx * nx + ball.vy * ny;
    if (into < 0) {
      ball.vx -= nx * into * 1.4;
      ball.vy -= ny * into * 1.4;
    }
  };
  if (Math.abs(ball.x) > half) {
    back(ball.x > 0 ? -1 : 1, 0);
    ball.x = Math.max(-half, Math.min(half, ball.x));
  }
  if (Math.abs(ball.y) > half) {
    back(0, ball.y > 0 ? -1 : 1);
    ball.y = Math.max(-half, Math.min(half, ball.y));
  }
  for (const pile of pilesOf(state)) {
    const far = gap(ball, pile);
    if (!standing(pile, halfOf(state)) || far >= pile.r + R.ball.r) continue;
    const [nx, ny] = [(ball.x - pile.x) / (far || 1), (ball.y - pile.y) / (far || 1)];
    back(nx, ny);
    ball.x = pile.x + nx * (pile.r + R.ball.r);
    ball.y = pile.y + ny * (pile.r + R.ball.r);
  }
  if (!open(state, p)) return;
  const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
  state.barrels.forEach((barrel, k) => speed > BARREL.speed && gap(ball, barrel) < R.ball.r + BARREL.r && light(state, k, id));
  state.players.forEach((q, other) => {
    if (other === id || !open(state, q)) return;
    for (const end of ends(q)) {
      const far = gap(ball, end);
      if (far > R.ball.r + R.car.r) continue;
      const [nx, ny] = [(end.x - ball.x) / (far || 1), (end.y - ball.y) / (far || 1)];
      const into = (ball.vx - q.vx) * nx + (ball.vy - q.vy) * ny;
      if (into > R.ball.least && state.tick >= ball.at) {
        ball.at = state.tick + R.ball.again;
        state.events.push({ type: 'clang', player: other, x: ball.x + nx * R.ball.r, y: ball.y + ny * R.ball.r, power: into });
        shove(q, nx, ny, into * R.ball.knock);
        hurt(state, other, id, Math.min(R.ball.most, into * R.ball.power), 'ball', ball.x, ball.y);
      }
      back(-nx, -ny);
      ball.x = end.x - nx * (R.ball.r + R.car.r);
      ball.y = end.y - ny * (R.ball.r + R.car.r);
    }
  });
}
