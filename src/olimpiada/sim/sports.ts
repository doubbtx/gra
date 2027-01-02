import { nextRandom } from '../../sim/rng.ts';
import { BIKE, DIVE, FENCE, HAMMER, HORSE, LIFT, QUICKEST, RIBBON, type Running, RULES, SKI, type SportKey, SPRINT, SWIM, VAULT, WALK, WAY } from '../data/rules.ts';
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
/** Najkrótszą drogą po kole: od -0,5 do 0,5 obrotu. */
export const around = (x: number): number => x - Math.round(x);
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
/** Spacja albo kliknięcie. Fałsz także wtedy, gdy klawisze akurat nic nie robią. */
function acted({ keys, body, t, id, emit }: Turn): boolean {
  if (!keys.act) return false;
  emit({ type: 'press', player: id, side: 0 });
  return t >= body.lock;
}
/** Która noga albo ręka teraz weszła. Obie naraz to zero razem z `both`. */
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

/** Za ile ticków sędzia spojrzy i ile wcześniej zaczyna opuszczać gazetę. Gdy patrzy, `left` to zero. W `course` trójki: od, do i to wyprzedzenie. */
export const judgeOf = (course: readonly number[], t: number): { left: number; warn: number } => {
  for (let i = 0; i < course.length; i += 3) if (t < course[i + 1]!) return { left: Math.max(0, course[i]! - t), warn: course[i + 2]! };
  return { left: Infinity, warn: 1 };
};
/** Trzymany klawisz to bieg, puszczony to przepisowy chód. `n` to kartki. */
const walk: Sport = {
  limit: WALK.limit,
  lay(dice) {
    const looks: number[] = [];
    for (let t = span(dice, 110, 170); t < WALK.limit; t += span(dice, WALK.away.from, WALK.away.to)) {
      const from = Math.round(t);
      t += span(dice, WALK.look.from, WALK.look.to);
      looks.push(from, Math.round(t), Math.round(span(dice, WALK.warn.from, WALK.warn.to)));
    }
    return looks;
  },
  step(turn) {
    const { body, t, course, keys } = turn;
    acted(turn);
    if (t >= body.lock) body.v += keys.hold ? (WALK.run - body.v) * WALK.push : (WALK.stroll - body.v) * WALK.fade;
    body.x += body.v;
    if (!judgeOf(course, t).left && body.v > WALK.legal) {
      body.v = 0;
      body.n++;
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
    const { body, t, keys, course, gear } = turn;
    const key = acted(turn);
    if (key && !body.stage) {
      body.pressAt = t;
      go(turn, 1);
    }
    // Przytrzymany klawisz w pierwszej chwili lotu zamienia krótki skok w długi.
    if (body.stage === 1 && t - body.since === HORSE.swap && keys.hold) body.stage = 2;
    if (!body.v) body.v = HORSE.pace * 0.6;
    body.v += (HORSE.pace * (body.stage === 2 ? HORSE.heavy : 1) - body.v) * HORSE.back;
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

/** Etapy: 0 rozbieg, 1 tyczka się gnie, póki się trzyma (`a` to postęp), 2 lot, 3 spadanie, 4 leżenie. `b` to wysokość tej próby. */
const vault: Sport = {
  limit: VAULT.limit,
  lay: none,
  step(turn) {
    const { body, t, keys, gear } = turn;
    const since = t - body.since;
    if (body.stage === 0) {
      run(turn, VAULT.run);
      if (body.v < VAULT.crawl) body.x += VAULT.crawl - body.v;
      const plant = acted(turn);
      const near = 1 - (VAULT.runway - body.x) / VAULT.zone;
      const missed = body.x >= VAULT.runway;
      if (plant && near < 0) {
        // Wbita za wcześnie: tyczka ryje w bieżni.
        body.v *= 0.5;
        slip(turn, 'dig', VAULT.run.trip);
      } else if (plant || missed) {
        // Im bliżej dołka, tym więcej rozpędu idzie w tyczkę.
        body.q = missed ? 0 : near;
        body.v *= missed ? VAULT.blunt : VAULT.soon + (1 - VAULT.soon) * near;
        if (missed) slip(turn, 'blunt');
        body.a = 0;
        body.lock = 0;
        go(turn, 1);
      }
    } else if (body.stage === 1) {
      body.a = since / VAULT.bend;
      if (!keys.hold || body.a >= VAULT.late) {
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

/** `a` to obroty kotła razem z kierunkiem, `v` prędkość, `x` ostatni kąt myszy (-1, gdy nie trzyma), `n` obroty. Etapy: 0 kręci, 1 kocioł leci, 2 przerwa. `b` to odległość. */
const hammer: Sport = {
  limit: HAMMER.limit,
  lay: none,
  step(turn) {
    const { body, t, keys, id, gear, emit } = turn;
    const since = t - body.since;
    const ease = gear ? RULES.gear.ease : 1;
    if (body.stage === 0) {
      const dizzy = since >= HAMMER.dizzy;
      if (keys.hold && !dizzy) {
        const fresh = body.x < 0 || since <= 1;
        const turned = fresh ? 0 : around(keys.aim - body.x);
        if (fresh) body.a = keys.aim;
        const was = Math.floor(body.a);
        body.x = keys.aim;
        body.a += turned;
        body.v += (clamp(turned, -HAMMER.most, HAMMER.most) - body.v) * HAMMER.catch;
        body.side = body.v < 0 ? -1 : 1;
        if (Math.floor(body.a) !== was && Math.abs(body.v) > HAMMER.slow) {
          body.n++;
          emit({ type: 'press', player: id, side: body.side });
        }
      } else if (body.x >= 0 && !dizzy && Math.abs(body.v) < HAMMER.slow) {
        // Puszczony bez rozpędu po prostu zostaje w rękach.
        Object.assign(body, { x: -1, v: 0 });
      } else if (body.x >= 0 || dizzy) {
        // Kocioł leci prosto, gdy puści się go, gdy jest z przodu.
        const off = Math.abs(around(body.a)) / (HAMMER.cage * ease);
        const speed = Math.min(1, Math.abs(body.v) / HAMMER.fast);
        const caged = dizzy || off >= 1;
        body.b = caged ? HAMMER.net : HAMMER.near + HAMMER.far * speed * speed * (1 - off * off);
        body.pressAt = t;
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
      Object.assign(body, { a: 0, v: 0, x: -1, n: 0 });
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
      if (acted(turn) && t - body.pressAt >= QUICKEST) {
        body.pressAt = t;
        body.x += LIFT.up;
        good(turn, body.x);
      }
      body.x = Math.max(0, body.x - LIFT.sag);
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
      if (since % LIFT.every === LIFT.every - 1) body.b += course[Math.floor(since / LIFT.every) % course.length]! * LIFT.gust * (1 + since * LIFT.rough) * (turn.gear ? 0.75 : 1);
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

/** Jaki teren jest w tym miejscu: od 0, stromo pod górę, przez 2, płasko, do 4, stromo z górki. */
export const landAt = (course: readonly number[], x: number): number => course[Math.max(0, Math.min(course.length - 1, Math.floor(x / BIKE.part)))]!;
/** `n` to bieg od 1 do 5, a `a`, od 0 do 1, jak bardzo napięty jest łańcuch. */
const bike: Sport = {
  limit: BIKE.limit,
  lay(dice) {
    const lands = [2];
    while (lands.length * BIKE.part < BIKE.length) {
      const last = lands.at(-1)!;
      const next = Math.min(BIKE.gears - 2, Math.floor(nextRandom(dice) * (BIKE.gears - 1)));
      lands.push(next >= last ? next + 1 : next);
    }
    return lands;
  },
  step(turn) {
    const { body, t, keys, course, gear, id, emit } = turn;
    body.n ||= 3;
    const land = landAt(course, body.x);
    const way = Number(keys.higher) - Number(keys.lower);
    if (way && t >= body.lock) {
      const next = clamp(body.n + way, 1, BIKE.gears);
      if (next !== body.n) {
        body.n = next;
        body.side = way as Side;
        body.pressAt = t;
        emit({ type: 'press', player: id, side: body.side });
        if (next - 1 === land) good(turn, 1);
      }
    }
    const off = Math.abs(body.n - 1 - land);
    const riding = keys.holdUp && t >= body.lock;
    if (riding) body.v += (BIKE.paces[land]! * BIKE.fits[off]! - body.v) * BIKE.grip;
    else body.v *= BIKE.fade;
    body.a = clamp(body.a + (riding && off > 1 ? 1 : -2.5) / (BIKE.strain * (gear ? RULES.gear.ease : 1)));
    if (body.a >= 1) {
      body.v *= 0.55;
      body.a = 0;
      slip(turn, 'chain', BIKE.off);
    }
    body.x += body.v;
    if (body.x >= BIKE.length) finish(turn);
  },
  mark: race(BIKE.length),
};

/** Etapy: 0 rozbieg, 1 lot, 2 odjazd, 3 leży. `a` to przechył, `b` wiatr, `x` suma przechyłów, `v` jakość wybicia, `q` ostatni ruch. */
const ski: Sport = {
  limit: SKI.limit,
  lay: (dice) => Array.from({ length: 12 }, () => span(dice, 0.35, 1) * (nextRandom(dice) < 0.5 ? -1 : 1)),
  step(turn) {
    const { body, t, keys, course, gear } = turn;
    const since = t - body.since;
    const ease = gear ? RULES.gear.ease : 1;
    const key = acted(turn);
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
      if (left > SKI.land) {
        // Wiatr pcha, mysz odpycha. Przy ziemi już się tylko ląduje.
        const wind = course[(body.tries.length * 6 + Math.floor(since / SKI.every)) % course.length]! * SKI.wind * (gear ? 0.85 : 1);
        body.b += (wind - body.b) * SKI.turn;
        body.a += (body.b + clamp(keys.aim, -1, 1) * SKI.reach - body.a) * SKI.lean;
      }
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

/**
 * Trafianie w nuty: `n` to numer następnej, a w `course` są pary: tick i kierunek z `WAY`. Oddaje jakość od 0 do 1, -1 za pomyłkę,
 * -2, gdy nuta uciekła, a null, gdy nic się nie stało. Z `loose` ruch między nutami nic nie znaczy.
 */
function beat({ body, t, course }: Turn, key: number | null, window: number, free: number, loose = false): number | null {
  const [at, way] = [course[body.n * 2], course[body.n * 2 + 1]];
  const off = at === undefined ? Infinity : Math.abs(t - at);
  if (key !== null && (off <= window || !loose)) {
    body.pressAt = t;
    if (off <= window) body.n++;
    return off <= window && key === way ? clamp(1 - Math.max(0, off - free) / (window - free + 4)) : -1;
  }
  if (at === undefined || t <= at + window) return null;
  body.n++;
  return -2;
}
/** Ręce na zmianę, a co kilka ruchów oddech. `b` liczy ruchy rąk, więc wiadomo, która jest teraz z przodu. */
const swim: Sport = {
  limit: SWIM.limit,
  lay(dice) {
    const notes: number[] = [];
    const wait = () => Math.round(span(dice, SWIM.breath.from, SWIM.breath.to));
    let [arm, left]: [number, number] = [WAY.left, wait()];
    for (let t = 30, gap: number = SWIM.beat; t < SWIM.limit; t += Math.round(gap), gap = Math.max(SWIM.end, gap - SWIM.shrink)) {
      if (left-- > 0) {
        notes.push(t, arm);
        arm = arm === WAY.left ? WAY.right : WAY.left;
      } else {
        notes.push(t, WAY.up);
        left = wait();
      }
    }
    return notes;
  },
  step(turn) {
    const { body, keys, course, gear } = turn;
    const key = pressed(turn);
    const breath = !key && keys.up;
    if (breath) turn.emit({ type: 'press', player: turn.id, side: 0 });
    const way = course[body.n * 2 + 1];
    const before = body.n;
    const hit = key ? (key.both ? 0 : key.side < 0 ? WAY.left : WAY.right) : breath && turn.t >= body.lock ? WAY.up : null;
    const q = beat(turn, hit, SWIM.window * (gear ? RULES.gear.ease : 1), 3);
    if (key) body.side = key.side;
    if (body.n > before && way !== WAY.up) body.b++;
    if (q !== null && q >= 0) {
      body.v += SWIM.pull * (0.35 + 0.65 * q);
      good(turn, q);
    } else if (q === -1) {
      body.v *= SWIM.choke;
      slip(turn, 'splash');
    } else if (q === -2 && way === WAY.up) {
      body.v *= SWIM.gulp;
      slip(turn, 'gulp');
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
    if (body.stage === 0 && since >= DIVE.stand) {
      Object.assign(body, { a: 0, v: DIVE.open });
      go(turn, 1);
    } else if (body.stage === 1) {
      const tuck = keys.holdDown;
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

/** W `course` pary jak w pływaniu. `x` to suma punktów za nuty, a `b` ostatnie machnięcie. Układ nie wychodzi poza kartkę, więc ręka zawsze wraca tam, skąd zaczęła. */
const ribbon: Sport = {
  limit: RIBBON.limit,
  lay(dice) {
    const notes: number[] = [];
    let [x, y, last]: [number, number, number] = [0, 0, 0];
    for (let t: number = RIBBON.lead; t < RIBBON.limit - 90; ) {
      const ways = [WAY.left, WAY.right, WAY.up, WAY.down].filter((way) => way !== last && (way === WAY.left ? x > -1 : way === WAY.right ? x < 1 : way === WAY.up ? y < 1 : y > -1));
      const way = ways[Math.min(ways.length - 1, Math.floor(nextRandom(dice) * ways.length))]!;
      x += Number(way === WAY.right) - Number(way === WAY.left);
      y += Number(way === WAY.up) - Number(way === WAY.down);
      last = way;
      notes.push(Math.round(t), way);
      t += (t < RIBBON.limit * 0.5 ? RIBBON.beat : RIBBON.quick) * (nextRandom(dice) < 0.2 ? 2 : 1);
    }
    return notes;
  },
  step(turn) {
    const { body, t, keys, id, course, gear, emit } = turn;
    const swung = keys.act && keys.spot > 0;
    if (swung) emit({ type: 'press', player: id, side: keys.spot === WAY.left ? -1 : keys.spot === WAY.right ? 1 : 0 });
    const q = beat(turn, swung && t >= body.lock ? keys.spot : null, RIBBON.window * (gear ? RULES.gear.ease : 1), RIBBON.free, true);
    if (q !== null && q > -2) {
      body.b = keys.spot;
      body.side = keys.spot === WAY.left ? -1 : keys.spot === WAY.right ? 1 : 0;
    }
    if (q !== null && q >= 0) {
      body.x += q;
      good(turn, q);
    } else if (q === -1) {
      body.x = Math.max(0, body.x - RIBBON.wrong);
      slip(turn, 'tangle', 8);
    }
    body.a = (10 * body.x) / (course.length / 2);
    if (body.n * 2 >= course.length && t > course.at(-2)! + 30) finish(turn);
  },
  mark: (body) => ({ rank: body.a, value: body.a, ok: true }),
};

/** W `course` trójki: tick, miejsce kukły i miejsce szeregowego, a -1 to nikogo. `n` to następny sygnał, `x` punkty, `a` najszybsze cięcia. */
const fence: Sport = {
  limit: FENCE.limit,
  lay(dice) {
    const many = FENCE.spots.length;
    const kinds: number[] = Array.from({ length: FENCE.bouts + FENCE.fakes }, (_, i) => (i < FENCE.fakes ? 0 : i < FENCE.fakes + FENCE.mixed ? 2 : 1));
    for (let i = kinds.length - 1; i > 0; i--) {
      const j = Math.min(i, Math.floor(nextRandom(dice) * (i + 1)));
      [kinds[i], kinds[j]] = [kinds[j]!, kinds[i]!];
    }
    let [t, last] = [20, -1];
    return kinds.flatMap((kind) => {
      // Nigdy dwa razy z rzędu w tym samym miejscu, a szeregowy staje gdzie indziej niż kukła.
      const spot = (last + 1 + Math.min(many - 2, Math.floor(nextRandom(dice) * (many - 1)))) % many;
      const other = (spot + 1 + Math.min(many - 2, Math.floor(nextRandom(dice) * (many - 1)))) % many;
      last = spot;
      return [Math.round((t += span(dice, FENCE.gap.from, FENCE.gap.to))), kind ? spot : -1, kind === 1 ? -1 : kind ? other : spot];
    });
  },
  step(turn) {
    const { body, t, keys, course } = turn;
    const [at, dummy, white] = [course[body.n * 3], course[body.n * 3 + 1], course[body.n * 3 + 2]];
    if (acted(turn)) {
      const { spot } = keys;
      const quick = at === undefined ? -1 : t - at;
      body.pressAt = t;
      body.side = ((FENCE.spots[spot]?.[0] ?? 1) < 0 ? -1 : 1) as Side;
      if (quick < 0 || spot < 0 || (spot !== dummy && spot !== white)) {
        // Cięcie w powietrze: chwilę się zbiera.
        body.x -= 1;
        slip(turn, 'miss', FENCE.lock);
      } else {
        body.n++;
        if (spot === dummy) {
          const q = clamp(1 - Math.max(0, quick - FENCE.human) / (FENCE.window - FENCE.human));
          body.x += 1 + 9 * q;
          body.b = quick;
          good(turn, q);
        } else {
          body.x -= FENCE.wrong;
          slip(turn, 'white');
        }
      }
    } else if (at !== undefined && t > at + FENCE.window) {
      body.n++;
      if (dummy! >= 0) slip(turn, 'hit');
    }
    if (body.n * 3 >= course.length && t > course.at(-3)! + FENCE.window + 20) finish(turn);
  },
  mark: (body) => ({ rank: body.x + body.a * FENCE.touch, value: Math.max(0, body.x + body.a * FENCE.touch), ok: true }),
};

export const PLAY: Record<SportKey, Sport> = { sprint, walk, horse, vault, hammer, lift, bike, ski, swim, dive, ribbon, fence };
