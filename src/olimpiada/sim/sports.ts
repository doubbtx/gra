import { nextRandom } from '../../sim/rng.ts';
import { BIKE, DIVE, FENCE, HAMMER, HORSE, LIFT, QUICKEST, RIBBON, type Running, RULES, SKI, type SportKey, SPRINT, SWIM, VAULT, WALK } from '../data/rules.ts';
import type { Body, GameEvent, Input, Mark, Side, Slip } from './types.ts';

/** Jeden zawodnik w jednym ticku. `t` liczy się od strzału. Nikt nikomu nie wchodzi w drogę, więc reszty tu nie ma. */
export type Turn = { body: Body; keys: Input; t: number; id: number; gear: boolean; course: readonly number[]; emit: (e: GameEvent) => void };
export type Dice = { rng: number };
export type Sport = {
  limit: number;
  /** Falstart karze się tylko tam, gdzie jest strzał. */
  gun?: boolean;
  lay(dice: Dice): number[];
  step(turn: Turn): void;
  mark(body: Body): Mark;
};

export const newBody = (): Body => ({ stage: 0, since: 0, x: 0, v: 0, a: 0, b: 0, side: 0, pressAt: -99, goodAt: -99, slipAt: -99, lock: 0, q: 0, n: 0, tries: [], done: 0 });

const span = (dice: Dice, from: number, to: number): number => from + nextRandom(dice) * (to - from);
const clamp = (x: number, low = 0, high = 1): number => Math.max(low, Math.min(high, x));
const frac = (x: number): number => x - Math.floor(x);
const none = (): number[] => [];

const good = ({ body, t, id, emit }: Turn, q: number): void => {
  body.q = q;
  body.goodAt = t;
  emit({ type: 'good', player: id, q });
};
const slip = ({ body, t, id, gear, emit }: Turn, why: Slip, lock = 0): void => {
  body.q = 0;
  body.slipAt = t;
  body.lock = t + Math.round(lock * (gear ? RULES.gear.lock : 1));
  emit({ type: 'slip', player: id, why });
};
const go = ({ body, t, id, emit }: Turn, stage: number): void => {
  body.stage = stage;
  body.since = t;
  emit({ type: 'stage', player: id, stage });
};
const finish = ({ body, t, id, emit }: Turn): void => {
  body.done = Math.max(1, t);
  emit({ type: 'done', player: id });
};
const record = ({ body, id, emit }: Turn, value: number): void => {
  body.tries.push(value);
  emit({ type: 'try', player: id, value });
};
/** Który klawisz teraz wszedł. Oba naraz to zero razem z `both`. */
function pressed({ keys, body, t, id, emit }: Turn): { side: Side; both: boolean } | null {
  if (!keys.left && !keys.right) return null;
  const both = keys.left && keys.right;
  const side = both ? 0 : keys.left ? -1 : 1;
  emit({ type: 'press', player: id, side });
  if (t < body.lock) return null;
  return { side, both };
}

/** Kroki na zmianę. Oddaje, czy ten był dobry: -1 to pomylona noga, 0 nic, a 1 dobry. */
function stride(turn: Turn, trip: number): -1 | 0 | 1 {
  const { body, t } = turn;
  const key = pressed(turn);
  if (!key) return 0;
  const bad = key.both || key.side === body.side || t - body.pressAt < QUICKEST;
  // Po potknięciu można zacząć od dowolnej nogi.
  body.side = bad ? 0 : key.side;
  body.pressAt = t;
  if (bad) slip(turn, 'trip', trip);
  return bad ? -1 : 1;
}
function run(turn: Turn, { top, push, fade, trip }: Running): void {
  const { body } = turn;
  const step = stride(turn, trip);
  if (step > 0) {
    body.v += (top - body.v) * push;
    good(turn, 1);
  }
  if (step < 0) body.v *= 0.5;
  body.v *= fade;
  body.x += body.v;
}
/** Kto był pierwszy na mecie. Czas liczy się z częścią ticku, więc remisy są rzadkie. */
const race = (length: number) => (body: Body): Mark => {
  if (!body.done) return { rank: body.x, value: body.x, ok: false };
  const time = body.done - clamp((body.x - length) / Math.max(body.v, 0.001));
  return { rank: 100_000 - time, value: time / 60, ok: true };
};
const best = (body: Body): Mark => {
  const value = Math.max(0, ...body.tries);
  return { rank: value, value, ok: body.tries.length > 0 };
};
const total = (body: Body): Mark => {
  const value = body.tries.reduce((sum, x) => sum + x, 0);
  return { rank: value, value, ok: body.tries.length > 0 };
};

/** x: metry, v: metry na tick. */
const sprint: Sport = {
  limit: SPRINT.limit,
  gun: true,
  lay: none,
  step(turn) {
    run(turn, SPRINT.run);
    if (turn.body.x >= SPRINT.length) finish(turn);
  },
  mark: race(SPRINT.length),
};

/** Kiedy sędzia patrzy: pary tików od i do. */
export const judgeLooks = (course: readonly number[], t: number): boolean => course.some((from, i) => i % 2 === 0 && t >= from && t < course[i + 1]!);
/** Za ile ticków spojrzy. Gdy patrzy, to zero. */
export const judgeIn = (course: readonly number[], t: number): number => {
  for (let i = 0; i < course.length; i += 2) if (t < course[i + 1]!) return Math.max(0, course[i]! - t);
  return Infinity;
};
/** Jak sprint, a `n` to kartki. */
const walk: Sport = {
  limit: WALK.limit,
  lay(dice) {
    const looks: number[] = [];
    for (let t = span(dice, 100, 160); t < WALK.limit; t += span(dice, WALK.away.from, WALK.away.to)) {
      looks.push(Math.round(t));
      t += span(dice, WALK.look.from, WALK.look.to);
      looks.push(Math.round(t));
    }
    return looks;
  },
  step(turn) {
    const { body, t, course } = turn;
    run(turn, WALK.run);
    if (judgeLooks(course, t) && body.v > WALK.legal) {
      body.v = 0;
      body.n++;
      body.side = 0;
      slip(turn, 'card', WALK.card);
    }
    if (body.x >= WALK.length) finish(turn);
  },
  mark: race(WALK.length),
};

/** x, v jak wyżej, `stage` 1 i 2 to krótki i długi skok, `n` to następny drążek, a `b` strącone. W `course` pary: gdzie i czy szeroki. */
const horse: Sport = {
  limit: HORSE.limit,
  lay(dice) {
    const rails: number[] = [];
    let x: number = HORSE.first;
    for (let i = 0; i < HORSE.rails; i++) {
      const wide = nextRandom(dice) < 0.45 ? 1 : 0;
      rails.push(x, wide);
      x += span(dice, HORSE.gap.from, HORSE.gap.to) + wide * HORSE.wide;
    }
    return rails;
  },
  step(turn) {
    const { body, t, course, gear } = turn;
    const key = pressed(turn);
    if (key && !body.stage) {
      body.side = key.side || 1;
      body.pressAt = t;
      go(turn, body.side < 0 ? 1 : 2);
    }
    if (!body.v) body.v = HORSE.pace * 0.6;
    body.v += (HORSE.pace - body.v) * HORSE.back;
    body.x += body.v;
    const length = HORSE.hops[body.stage - 1] ?? 1;
    const part = body.stage ? (t - body.since) / length : 0;
    const [at, wide] = [course[body.n * 2], course[body.n * 2 + 1]];
    if (at !== undefined && body.x >= at) {
      const width = wide ? HORSE.wide : 0;
      const clear = HORSE.clear / (gear ? RULES.gear.ease : 1);
      // Krótki skok nad rowem jest zawsze za krótki, nawet trafiony w sam środek.
      if (!body.stage || (wide && body.stage === 1) || part < clear || part > 1 - clear) {
        body.n++;
        body.b++;
        body.v = HORSE.pace * HORSE.hit;
        if (body.stage) go(turn, 0);
        slip(turn, 'rail', 12);
      } else if (body.x >= at + width) {
        const middle = part - (body.x - at - width / 2) / body.v / length;
        const off = Math.abs(middle - 0.5);
        body.n++;
        if (off < HORSE.neat * (gear ? RULES.gear.ease : 1)) body.v = HORSE.pace * HORSE.boost;
        good(turn, clamp(1 - off * 2.2));
      }
    }
    if (body.stage && part >= 1) go(turn, 0);
    if (body.x >= HORSE.length) finish(turn);
  },
  mark: race(HORSE.length),
};

/** Etapy: 0 rozbieg, 1 tyczka się gnie (`a` to postęp), 2 lot, 3 spadanie, 4 leżenie. `b` to wysokość tej próby. */
const vault: Sport = {
  limit: VAULT.limit,
  lay: none,
  step(turn) {
    const { body, t, gear } = turn;
    const since = t - body.since;
    if (body.stage === 0) {
      run(turn, VAULT.run);
      if (body.v < VAULT.crawl) {
        body.x += VAULT.crawl - body.v;
      }
      if (body.x >= VAULT.runway) {
        body.a = 0;
        body.lock = 0;
        go(turn, 1);
      }
    } else if (body.stage === 1) {
      body.a = since / VAULT.bend;
      const key = pressed(turn);
      if ((key && body.a >= VAULT.deaf) || body.a >= VAULT.late) {
        const q = clamp(1 - Math.abs(body.a - VAULT.best) / (VAULT.miss * (gear ? RULES.gear.ease : 1)));
        body.b = VAULT.low + VAULT.gain * Math.min(1.25, Math.max(body.v, VAULT.crawl) / VAULT.fast) * (VAULT.share + (1 - VAULT.share) * q);
        body.pressAt = t;
        if (q > 0.35) good(turn, q);
        else slip(turn, 'bad');
        go(turn, 2);
      }
    } else if (body.stage === 2 && since >= VAULT.fly) {
      record(turn, body.b);
      go(turn, 3);
    } else if (body.stage === 3 && since >= VAULT.fall) go(turn, 4);
    else if (body.stage === 4 && since >= VAULT.lie) {
      if (body.tries.length >= VAULT.tries) return finish(turn);
      Object.assign(body, { x: 0, v: 0, a: 0, side: 0 });
      go(turn, 0);
    }
  },
  mark: best,
};

/** `a` to obroty kotła, `v` prędkość, `n` ostatni zaliczony obrót. Etapy: 0 kręci, 1 kocioł leci, 2 przerwa. `b` to odległość. */
const hammer: Sport = {
  limit: HAMMER.limit,
  lay: none,
  step(turn) {
    const { body, t, gear } = turn;
    const since = t - body.since;
    const ease = gear ? RULES.gear.ease : 1;
    if (body.stage === 0) {
      if (!body.v) body.v = HAMMER.slow;
      body.a += body.v;
      const key = pressed(turn);
      if (key) {
        body.side = key.side;
        body.pressAt = t;
      }
      if (key?.side === -1) {
        const off = Math.abs(frac(body.a) - HAMMER.tap);
        const lap = Math.floor(body.a) + 1;
        if (off > HAMMER.fine * ease || lap === body.n) {
          body.v = Math.max(HAMMER.slow, body.v - HAMMER.less);
          slip(turn, 'bad');
        } else {
          body.v = Math.min(HAMMER.fast, body.v + (off < HAMMER.perfect * ease ? HAMMER.more : HAMMER.some));
          body.n = lap;
          good(turn, 1 - off / (HAMMER.fine * ease));
        }
      }
      const dizzy = since >= HAMMER.dizzy;
      if (key?.side === 1 || dizzy) {
        // Kocioł leci prosto, gdy puści się go, gdy jest z przodu.
        const off = Math.abs(body.a - Math.round(body.a)) / (HAMMER.cage * ease);
        const speed = body.v / HAMMER.fast;
        const caged = dizzy || off >= 1;
        body.b = caged ? HAMMER.net : HAMMER.near + HAMMER.far * speed * speed * (1 - off * off);
        if (caged) slip(turn, 'cage');
        else good(turn, 1 - off);
        go(turn, 1);
      }
    } else if (body.stage === 1 && since >= HAMMER.flight) {
      // W siatce się nie mierzy.
      record(turn, body.b > HAMMER.net ? body.b : 0);
      go(turn, 2);
    } else if (body.stage === 2 && since >= HAMMER.rest) {
      if (body.tries.length >= HAMMER.tries) return finish(turn);
      Object.assign(body, { a: 0, v: 0, n: 0 });
      go(turn, 0);
    }
  },
  mark: best,
};

/** `x` to wysokość sztangi od 0 do 1, `a` przechył, `b` jego prędkość. Etapy: 0 w górę, 1 trzyma, 2 upuścił. `v` to kilogramy. */
const lift: Sport = {
  limit: LIFT.limit,
  lay: (dice) => Array.from({ length: 40 }, () => span(dice, 0.4, 1) * (nextRandom(dice) < 0.5 ? -1 : 1)),
  step(turn) {
    const { body, t, course } = turn;
    const since = t - body.since;
    if (body.stage === 0) {
      const step = stride(turn, LIFT.trip);
      if (step > 0) {
        body.x += LIFT.up;
        good(turn, body.x);
      }
      body.x = Math.max(0, body.x - LIFT.sag - (step < 0 ? 0.06 : 0));
      if (body.x >= 1) {
        Object.assign(body, { x: 1, a: 0, b: 0, v: LIFT.base });
        go(turn, 1);
      }
    } else if (body.stage === 1) {
      const key = pressed(turn);
      if (key) {
        body.side = key.side;
        body.pressAt = t;
        // Klawisz popycha sztangę w swoją stronę.
        body.b += key.side * LIFT.tap;
      }
      if (since % LIFT.every === LIFT.every - 1) body.b += course[Math.floor(since / LIFT.every) % course.length]! * LIFT.gust * (turn.gear ? 0.75 : 1);
      body.b = (body.b + body.a * (LIFT.wobble + LIFT.harder * since)) * LIFT.damp;
      body.a += body.b;
      body.v += LIFT.more;
      if (Math.abs(body.a) >= 1) {
        record(turn, Math.floor(body.v));
        slip(turn, 'drop');
        go(turn, 2);
      }
    } else if (since >= LIFT.drop) {
      Object.assign(body, { x: 0, a: 0, b: 0, v: 0, side: 0 });
      go(turn, 0);
    }
  },
  /** Kto w chwili gwizdka jeszcze trzyma, temu też się liczy. */
  mark(body) {
    const value = Math.max(0, ...body.tries, body.stage === 1 ? Math.floor(body.v) : 0);
    return { rank: value || body.x, value, ok: value > 0 };
  },
};

/** Jaki teren jest w tym miejscu: 0 płasko, 1 pod górę, 2 z górki. */
export const landAt = (course: readonly number[], x: number): number => course[Math.max(0, Math.min(course.length - 1, Math.floor(x / BIKE.part)))]!;
/** `a` to ostatnie tempo względem dobrego: 1 jest w sam raz, mniej to za szybko. `b` to obrót korby. */
const bike: Sport = {
  limit: BIKE.limit,
  lay(dice) {
    const lands = [0];
    while (lands.length * BIKE.part < BIKE.length) {
      const last = lands.at(-1)!;
      lands.push((last + (nextRandom(dice) < 0.5 ? 1 : 2)) % 3);
    }
    return lands;
  },
  step(turn) {
    const { body, t, course, gear } = turn;
    const land = BIKE.lands[landAt(course, body.x)]!;
    const key = pressed(turn);
    if (key) {
      // Pierwsze depnięcie, na starcie i po założeniu łańcucha, nie ma z czym się mierzyć.
      const fresh = !body.side;
      const ratio = fresh ? 1.25 : (t - body.pressAt) / land.beat;
      const wrong = key.both || (!fresh && key.side === body.side);
      body.side = key.side;
      body.pressAt = t;
      if (wrong || ratio < BIKE.chain) {
        body.v *= 0.55;
        body.a = ratio;
        body.side = 0;
        slip(turn, 'chain', BIKE.off);
      } else {
        const q = clamp(1 - Math.abs(ratio - 1) / (BIKE.spread * (gear ? RULES.gear.ease : 1)));
        body.a = Math.min(2, ratio);
        body.v += (land.pace * (BIKE.worst + (1 - BIKE.worst) * q) - body.v) * BIKE.grip;
        good(turn, q);
      }
    }
    body.v *= BIKE.fade;
    body.x += body.v;
    body.b += body.v * 0.16;
    if (body.x >= BIKE.length) finish(turn);
  },
  mark: race(BIKE.length),
};

/** Etapy: 0 rozbieg, 1 lot, 2 odjazd, 3 leży. `a` to przechył, `b` jego prędkość, `x` suma przechyłów, `v` jakość wybicia, `q` ostatni ruch. */
const ski: Sport = {
  limit: SKI.limit,
  lay: (dice) => Array.from({ length: 12 }, () => span(dice, 0.45, 1) * (nextRandom(dice) < 0.5 ? -1 : 1)),
  step(turn) {
    const { body, t, keys, course, gear } = turn;
    const since = t - body.since;
    const ease = gear ? RULES.gear.ease : 1;
    const key = pressed(turn);
    if (key) body.pressAt = t;
    if (body.stage === 0) {
      const off = since - SKI.inrun;
      if ((key && off > -SKI.jump * 2) || off >= SKI.late) {
        body.v = key ? clamp(1 - Math.abs(off) / (SKI.jump * ease)) : 0;
        Object.assign(body, { a: 0, b: 0, x: 0 });
        if (body.v > 0.3) good(turn, body.v);
        else slip(turn, 'bad');
        go(turn, 1);
      }
    } else if (body.stage === 1) {
      const left = SKI.flight - since;
      if (since % SKI.every === SKI.every - 1 && left > SKI.land) body.b += course[(body.tries.length * 6 + Math.floor(since / SKI.every)) % course.length]! * SKI.gust;
      const push = left > SKI.land ? (Number(keys.holdRight) - Number(keys.holdLeft)) * SKI.push : 0;
      body.b = (body.b + body.a * SKI.wobble + push) * SKI.damp;
      if (left > SKI.land) body.a += body.b;
      body.x += Math.abs(body.a);
      const metres = (style: number) => SKI.low + SKI.kick * body.v + SKI.calm * (1 - clamp(body.x / since)) + style;
      if (Math.abs(body.a) >= 1) {
        record(turn, metres(0) * SKI.crash);
        slip(turn, 'crash');
        go(turn, 3);
      } else if (left <= SKI.land && key) {
        // Telemark liczy się od razu, a ląduje się i tak na końcu lotu.
        if (!body.n) {
          body.n = 1;
          body.q = clamp(1 - Math.abs(left - SKI.ideal) / (SKI.telemark * ease));
          good(turn, body.q);
        }
      }
      if (body.stage === 1 && left <= 0) {
        if (!body.n) {
          record(turn, metres(0) * SKI.crash);
          slip(turn, 'crash');
          go(turn, 3);
        } else {
          record(turn, metres(SKI.style * body.q));
          go(turn, 2);
        }
      }
    } else if (since >= SKI.out) {
      if (body.tries.length >= SKI.tries) return finish(turn);
      Object.assign(body, { a: 0, b: 0, x: 0, v: 0, n: 0, q: 0 });
      go(turn, 0);
    }
  },
  mark: total,
};

/** Trafianie w nuty: `n` to numer następnej. Oddaje jakość od 0 do 1, -1 za pomyłkę, a null, gdy nic się nie stało. */
function beat(turn: Turn, at: number | undefined, side: Side, window: number, free: number): number | null {
  const { body, t } = turn;
  const key = pressed(turn);
  if (key) {
    body.side = key.side;
    body.pressAt = t;
    const off = at === undefined ? Infinity : Math.abs(t - at);
    if (off > window || key.both || key.side !== side) {
      if (off <= window) body.n++;
      return -1;
    }
    body.n++;
    return clamp(1 - Math.max(0, off - free) / (window - free + 4));
  }
  if (at !== undefined && t > at + window) body.n++;
  return null;
}
/** Kolejne ruchy rąk: parzyste w lewo, nieparzyste w prawo. W `course` ich ticki. */
const swim: Sport = {
  limit: SWIM.limit,
  lay() {
    const beats: number[] = [];
    for (let t = 30, gap: number = SWIM.beat; t < SWIM.limit; t += Math.round(gap), gap = Math.max(SWIM.end, gap - SWIM.shrink)) beats.push(t);
    return beats;
  },
  step(turn) {
    const { body, course, gear } = turn;
    const q = beat(turn, course[body.n], body.n % 2 ? 1 : -1, SWIM.window * (gear ? RULES.gear.ease : 1), 3);
    if (q !== null && q >= 0) {
      body.v += SWIM.pull * (0.35 + 0.65 * q);
      good(turn, q);
    } else if (q !== null) {
      body.v *= SWIM.choke;
      slip(turn, 'splash');
    }
    body.v *= SWIM.fade;
    body.x += body.v;
    if (body.x >= SWIM.length) finish(turn);
  },
  mark: race(SWIM.length),
};

/** `a` to obrót w saltach, `v` prędkość obrotu. Etapy: 0 stoi, 1 leci, 2 w wodzie. */
const dive: Sport = {
  limit: DIVE.limit,
  lay: none,
  step(turn) {
    const { body, t, keys, gear } = turn;
    const since = t - body.since;
    if (pressed(turn)) body.pressAt = t;
    if (body.stage === 0 && since >= DIVE.stand) {
      Object.assign(body, { a: 0, v: DIVE.open });
      go(turn, 1);
    } else if (body.stage === 1) {
      const tuck = keys.holdLeft || keys.holdRight;
      body.v += ((tuck ? DIVE.tuck : DIVE.open) - body.v) * DIVE.turn;
      body.a += body.v;
      if (since >= DIVE.fall) {
        const q = clamp(1 - Math.abs(frac(body.a) - 0.5) / (DIVE.miss * (gear ? RULES.gear.ease : 1)));
        record(turn, q * (DIVE.base + DIVE.each * Math.floor(body.a)));
        if (q > 0) good(turn, q);
        else slip(turn, 'flop');
        go(turn, 2);
      }
    } else if (body.stage === 2 && since >= DIVE.out) {
      if (body.tries.length >= DIVE.tries) return finish(turn);
      go(turn, 0);
    }
  },
  mark: total,
};

/** W `course` pary: tick i strona. `x` to suma punktów za nuty. */
const ribbon: Sport = {
  limit: RIBBON.limit,
  lay(dice) {
    const notes: number[] = [];
    let side: Side = nextRandom(dice) < 0.5 ? -1 : 1;
    for (let t: number = RIBBON.lead; t < RIBBON.limit - 90; ) {
      const gap = t < RIBBON.limit * 0.5 ? RIBBON.beat : RIBBON.quick;
      const roll = nextRandom(dice);
      // Takt to cztery nuty: równo, z przerwą albo z dwoma szybkimi na środku.
      const steps = roll < 0.45 ? [1, 1, 1, 1] : roll < 0.7 ? [1, 2, 1, 1] : [1, 0.5, 0.5, 2];
      for (const step of steps) {
        notes.push(Math.round(t), side);
        t += step * gap;
        // Szybkie nuty idą na zmianę, bo jednym palcem nikt nie zdąży.
        if (step < 1 || nextRandom(dice) < 0.62) side = side < 0 ? 1 : -1;
      }
    }
    return notes;
  },
  step(turn) {
    const { body, t, course, gear } = turn;
    const q = beat(turn, course[body.n * 2], (course[body.n * 2 + 1] ?? 0) as Side, RIBBON.window * (gear ? RULES.gear.ease : 1), RIBBON.free);
    if (q !== null && q >= 0) {
      body.x += q;
      good(turn, q);
    } else if (q !== null) {
      body.x = Math.max(0, body.x - RIBBON.wrong);
      slip(turn, 'tangle', 8);
    }
    body.a = (10 * body.x) / (course.length / 2);
    if (body.n * 2 >= course.length && t > course.at(-2)! + 30) finish(turn);
  },
  mark: (body) => ({ rank: body.a, value: body.a, ok: true }),
};

/** W `course` pary: tick sygnału i strona, a zero to zmyłka. `n` to następny sygnał, `x` punkty, `a` najszybsze pchnięcia. */
const fence: Sport = {
  limit: FENCE.limit,
  lay(dice) {
    const kinds: Side[] = Array.from({ length: FENCE.bouts + FENCE.fakes }, (_, i) => (i < FENCE.fakes ? 0 : nextRandom(dice) < 0.5 ? -1 : 1));
    for (let i = kinds.length - 1; i > 0; i--) {
      const j = Math.min(i, Math.floor(nextRandom(dice) * (i + 1)));
      [kinds[i], kinds[j]] = [kinds[j]!, kinds[i]!];
    }
    let t = 20;
    return kinds.flatMap((kind) => [Math.round((t += span(dice, FENCE.gap.from, FENCE.gap.to) * 0.85)), kind]);
  },
  step(turn) {
    const { body, t, course } = turn;
    const [at, side] = [course[body.n * 2], course[body.n * 2 + 1]];
    const key = pressed(turn);
    if (key) {
      body.side = key.side;
      body.pressAt = t;
      const quick = at === undefined ? -1 : t - at;
      if (quick < 0) {
        // Machanie przed sygnałem: kłuje powietrze i chwilę się zbiera.
        body.x -= 1;
        slip(turn, 'early', FENCE.lock);
      } else {
        body.n++;
        if (key.side === side) {
          const q = clamp(1 - Math.max(0, quick - FENCE.human) / (FENCE.window - FENCE.human));
          body.x += 1 + 9 * q;
          body.b = quick;
          good(turn, q);
        } else {
          body.x -= FENCE.wrong;
          slip(turn, 'hit');
        }
      }
    } else if (at !== undefined && t > at + FENCE.window) {
      body.n++;
      if (side) slip(turn, 'hit');
    }
    if (body.n * 2 >= course.length && t > course.at(-2)! + FENCE.window + 20) finish(turn);
  },
  mark: (body) => ({ rank: body.x + body.a * FENCE.touch, value: Math.max(0, body.x + body.a * FENCE.touch), ok: true }),
};

export const PLAY: Record<SportKey, Sport> = { sprint, walk, horse, vault, hammer, lift, bike, ski, swim, dive, ribbon, fence };
