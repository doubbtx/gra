import { common, idle, click, createBot, random, type Mind, type Input } from '../../net/board.ts';
import type { Rules } from '../../net/rules.ts';
export const titles = ['Kable', 'Pokrętło', 'Guziki', 'Dzwonek', 'Wajchy', 'Korba'];
export const signs = ['★', '◆', '●', '▲'];
export function create(n: number, seed: number) {
  const rng = { seed },
    bag = [0, 1, 2, 3, 4, 5];
  const modules = Array.from({ length: 4 }, () => ({
    kind: bag.splice(random(rng, bag.length), 1)[0]!,
    a: random(rng, 4),
    b: random(rng, 4),
    code: 1 + random(rng, 8),
    wires: Array.from({ length: 4 }, () => random(rng, 3)),
  }));
  const players = Array.from({ length: n }, () => ({
    points: 0,
    hits: 0,
    falls: 0,
    time: 6000,
    fast: 0,
    immune: 0,
    coffee: 0,
    used: false,
    charge: 0,
    manual: false,
    progress: 0,
    wait: 0,
    boom: false,
    done: false,
    shield: false,
  }));
  return { modules, players, tick: 0, phase: 'play', phaseEndsAt: 7200, finished: 0, events: [] as { type: string; player: number }[] };
}
type Game = ReturnType<typeof create>;
type Part = Game['modules'][number];
export function answerOf(m: Part, k: number) {
  const { kind, a, b, code, wires: w } = m;
  switch (kind) {
    case 0:
      return w.filter((v) => !v).length === 2 ? w.lastIndexOf(0) : !w.includes(1) ? 1 : a;
    case 1:
      return code % 2 ? a : b;
    case 2:
      return (a + (b % 2 ? 3 : 1) * k) % 4;
    case 3:
      return code;
    case 4:
      return (k === a || k === b ? 1 : 0) ^ (code % 2);
    default:
      return k < 1 + a + (code % 2) ? 0 : 1;
  }
}
export function allowed(s: Game, j: number) {
  const p = s.players[j]!;
  return (
    !p.done &&
    !p.boom &&
    !p.immune &&
    s.players.some((q) => (!q.done && q.hits < p.hits) || (!q.done && q.hits === p.hits && q.progress < p.progress))
  );
}
export const BOMB: Rules<Game, Input, Mind> = {
  ...common,
  create,
  createBot,
  view: (a) => a,
  outfit(s, i) {
    const p = s.players[i]!;
    p.shield = true;
    p.time -= 300;
  },
  step(s, inputs) {
    if (s.phase === 'over') return;
    s.tick++;
    s.events = [];
    s.players.forEach((p, i) => {
      if (p.done) return;
      for (const key of ['wait', 'fast', 'immune', 'coffee'] as const) if (p[key]) p[key]--;
      if (!p.boom) p.time -= p.fast ? 2 : 1;
      if (p.wait && (p.time > 0 || p.boom)) return;
      if (p.time <= 0 && !p.boom) {
        p.boom = true;
        p.wait = 360;
        p.time = 0;
        s.events.push({ type: 'hit', player: i });
        return;
      }
      const u = inputs[i] ?? idle;
      if (!u.press) return;
      const a = u.action,
        m = s.modules[p.hits]!;
      if (a === 9) {
        p.manual = !p.manual;
        return;
      }
      if (a >= 10) {
        const j = a % 10,
          q = s.players[j];
        if (!q || i === j || q.done) return;
        if (a < 20 && p.charge && allowed(s, j)) {
          p.charge--;
          q.fast = 360;
          q.immune = 720;
        }
        if (a >= 20 && a < 30 && !p.used && !q.coffee) {
          p.used = true;
          q.coffee = 360;
        }
        return;
      }
      if (p.manual || a < 1 || a > 4) return;
      const correct = m.kind === 3 ? Math.ceil(p.time / 60) % 10 === m.code || p.boom : a === answerOf(m, p.progress) + 1;
      if (!correct) {
        p.progress = 0;
        p.falls++;
        p.wait = 90;
        if (p.shield) p.shield = false;
        else p.time -= 480;
        s.events.push({ type: 'bad', player: i });
        return;
      }
      p.progress++;
      if (p.progress < [1, 1, 4, 1, 4, 2 + m.a + (m.code % 2)][m.kind]!) return;
      p.hits++;
      p.progress = 0;
      p.points += p.boom ? 1.5 : 3;
      p.charge++;
      p.wait = 35;
      s.events.push({ type: 'ok', player: i });
      if (p.hits === 4) {
        p.done = true;
        p.points += (p.boom ? 0.5 : 1) * (s.players.length - s.finished++ + Math.floor(p.time / 600));
      }
    });
    if (s.tick >= s.phaseEndsAt || s.players.every((p) => p.done)) s.phase = 'over';
  },
  think(m, s, i) {
    const p = s.players[i]!,
      part = s.modules[p.hits];
    if (s.tick < 500 || !part || p.wait || m.skill === 'idle') return idle;
    if (s.tick % 91 === 0 && m.skill !== 'peaceful') {
      const j = s.players.findIndex((q, j) => i !== j && allowed(s, j) && q.hits >= p.hits);
      if (j >= 0 && (p.charge || !p.used)) return click((p.charge ? 10 : 20) + j);
    }
    const hard = m.skill === 'hard';
    if (part.kind === 3 && s.tick > 700 && (p.boom || Math.ceil(p.time / 60) % 10 === part.code)) return click(1);
    if (s.tick % (p.progress ? 42 : (m.skill === 'slow' ? 1700 : hard ? 530 : 1050) + (m.seed % 200))) return idle;
    if (p.coffee || m.skill === 'rush' || random(m, 100) < (hard ? 3 : m.skill === 'skim' ? 35 : 9)) return click(1 + random(m, 4));
    if (part.kind === 3 && !p.boom && Math.ceil(p.time / 60) % 10 !== part.code) {
      return idle;
    }
    return click(1 + (part.kind === 3 ? 0 : answerOf(part, p.progress)));
  },
};
