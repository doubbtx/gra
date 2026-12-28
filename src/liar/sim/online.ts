import { common, idle, click, createBot, random, type Mind, type Input } from '../../net/board.ts';
import type { Rules } from '../../net/rules.ts';
function create(n: number, seed: number) {
  const rng = { seed };
  const players = Array.from({ length: n }, () => ({
    hand: Array.from({ length: 5 }, () => random(rng, 4)),
    chosen: [] as number[],
    pile: [] as number[],
    points: 0,
    hits: 0,
    falls: 0,
    bullet: 1 + random(rng, 6),
    pulls: 0,
    used: false,
    plant: -1,
    accuse: -1,
    peek: -1,
    send: -1,
    lie: false,
    caught: 0,
    dead: false,
  }));
  return {
    players,
    rank: random(rng, 3),
    seed: rng.seed,
    tick: 0,
    phase: 'play',
    phaseEndsAt: 540,
    round: 1,
    events: [] as { type: string; player: number }[],
  };
}
type Game = ReturnType<typeof create>;
export const falseCard = (s: Game, v: number) => v !== 3 && v !== s.rank;
function reveal(s: Game, i: number) {
  const p = s.players[i]!,
    votes = s.players.filter((q) => q.accuse === i);
  const fake = p.pile.filter((v) => falseCard(s, v)).length;
  p.points += p.pile.length - fake + (votes.length ? 0 : 2 * fake);
  if (fake && votes.length) p.caught++;
  for (const q of votes)
    if (fake) {
      q.points += 2;
      q.hits++;
    }
  for (const q of votes.length && fake ? [p] : votes) {
    q.falls++;
    if (++q.pulls === q.bullet) {
      q.dead = true;
      s.events.push({ type: 'hit', player: -1 });
    } else s.events.push({ type: 'bad', player: s.players.indexOf(q) });
  }
}
export const LIAR: Rules<Game, Input, Mind> = {
  ...common,
  create,
  createBot,
  view: (a) => a,
  outfit(s, i) {
    const p = s.players[i]!;
    p.hand[0] = 3;
    p.used = true;
  },
  step(s, inputs) {
    if (s.phase === 'over') return;
    s.tick++;
    s.events = [];
    const ps = s.players;
    ps.forEach((p, i) => {
      const input = inputs[i] ?? idle;
      if (!input.press || s.phase === 'show') return;
      const a = input.action,
        j = a - 10,
        target = ps[j];
      if (p.dead) {
        if (s.phase === 'vote' && target && !target.dead) {
          if (p.peek < 0 && target.pile.length) p.peek = j;
          else if (p.peek >= 0 && j !== p.peek) p.send = j;
        }
        if (a === 6 || a === 7) p.lie = a === 7;
      } else if (s.phase === 'play') {
        if (a >= 1 && a <= 5) {
          if (p.chosen.includes(a - 1)) p.chosen = p.chosen.filter((v) => v !== a - 1);
          else if (p.chosen.length < 3) p.chosen.push(a - 1);
          if (!p.chosen.length) p.plant = -1;
        } else if (target && !target.dead && i !== j && !p.used && p.chosen.length) p.plant = p.plant === j ? -1 : j;
      } else if (target && i !== j && target.pile.length) p.accuse = p.accuse === j ? -1 : j;
      s.events.push({ player: i, type: 'card' });
    });
    if (s.phase === 'show') {
      const index = s.tick - (s.phaseEndsAt - 300) - 1;
      if (index % 30 === 0 && ps[index / 30]) reveal(s, index / 30);
    }
    if (s.tick < s.phaseEndsAt) return;
    if (s.phase === 'play') {
      for (const p of ps) {
        for (const k of p.chosen) {
          const dest = k === p.chosen.at(-1) && p.plant >= 0 ? ps[p.plant]! : p;
          dest.pile.push(p.hand[k]!);
          p.hand[k] = random(s, 4);
          if (dest !== p) p.used = true;
        }
      }
      s.phase = 'vote';
      s.phaseEndsAt += 420;
    } else if (s.phase === 'vote') {
      for (const p of ps) if (p.send >= 0 && (ps[p.send]!.accuse === p.peek) === p.lie) p.points++;
      s.phase = 'show';
      s.phaseEndsAt += 300;
    } else if (s.round === 6) {
      for (const p of ps) if (!p.dead) p.points += 3;
      s.phase = 'over';
    } else {
      s.round++;
      s.rank = (s.rank + 1 + random(s, 2)) % 3;
      s.phase = 'play';
      s.phaseEndsAt += 540;
      for (const p of ps) Object.assign(p, { chosen: [], pile: [], plant: -1, accuse: -1, send: -1, peek: -1, lie: false });
    }
  },
  think(m, s, i) {
    const t = s.phaseEndsAt - s.tick,
      p = s.players[i]!,
      hard = m.skill === 'hard';
    if (m.skill === 'idle' || t % 45 || t > 360 || s.phase === 'show') return idle;
    const rivals = s.players.map((_, j) => j).filter((j) => j !== i && !s.players[j]!.dead);
    if (!rivals.length) return idle;
    const pick = () => rivals[random(m, rivals.length)]!;
    if (p.dead) {
      if (s.phase !== 'vote') return idle;
      if (p.peek < 0) return click(10 + pick());
      if (t === 225) return click(falseCard(s, s.players[p.peek]!.pile[0]!) ? 7 : 6);
      return p.send < 0 ? click(10 + pick()) : idle;
    }
    if (s.phase === 'play') {
      if (t === 135 && !p.used && p.chosen.length && falseCard(s, p.hand[p.chosen.at(-1)!]!) && (hard || random(m, 4) === 0))
        return click(10 + pick());
      if (t < 225 || p.chosen.length === 3) return idle;
      const k = p.hand.findIndex((v, j) => !p.chosen.includes(j) && !falseCard(s, v));
      // Ostrożny gracz nie chce się wyróżniać trzema kartami.
      if (p.chosen.length >= 2 && (m.skill === 'normal' || m.skill === 'easy') && m.seed % 4 !== 0) return idle;
      if (k >= 0 && m.skill !== 'liar') return click(k + 1);
      if (hard && p.chosen.length >= 2 && p.used) return idle;
      if (m.skill === 'honest' || (p.chosen.length && m.skill !== 'liar' && random(m, 100) < (hard ? 0 : 90))) return idle;
      return click(1 + p.hand.findIndex((_, j) => !p.chosen.includes(j)));
    }
    if (t !== 90) return idle;
    if (hard && p.plant >= 0) return click(10 + p.plant);
    rivals.push(...rivals.splice(0, random(m, rivals.length)));
    if (m.skill === 'blind' || (!hard && random(m, 100) < 8)) return click(10 + pick());
    const whisper = s.players.find((q) => q.send === i);
    if (whisper?.lie) return click(10 + whisper.peek);
    const risk = (j: number) => s.players[j]!.pile.length + 0.25 * s.players[j]!.caught;
    const j = rivals.sort((a, b) => risk(b) - risk(a))[0]!;
    return risk(j) >= (m.skill === 'paranoid' ? 0 : hard ? (p.hand.filter((v) => !falseCard(s, v)).length >= 4 ? 2 : 2.5) : 3)
      ? click(10 + j)
      : idle;
  },
};
