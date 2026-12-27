import { nextRandom } from '../../sim/rng.ts';
import { LAYOUT, RANGE, SECTION_COLS, type Section } from '../data/track.ts';
import type { Block, Gap, RunState, Site, Stone, Track } from './types.ts';

/** Gdzie leżą odcinki na gotowym torze. */
type Laid = { section: Section; col: number; end: number };
type Parts = { walls: Block[]; gaps: Gap[]; snow: Block[]; shortcuts: Block[]; traps: Site[] };
type Dice = {
  /** Liczba całkowita od 0 do `n - 1`. */
  roll: (n: number) => number;
};

/** Skacze się tu nad przepaścią, więc potrzebne są rozbieg i chorągiewka. */
const isJump = (s: Section) => s === 'stones' || s === 'hops' || s === 'beams' || s === 'bridge';

/** Pojedynczy klocek na środku pola. */
const single = (col: number, row: number): Stone => {
  const { stone } = LAYOUT;
  return { col: col + (1 - stone) / 2, row: row + (1 - stone) / 2, cols: stone, rows: stone };
};

/** Układa jeden odcinek od kolumny `col`. */
const LAY: Record<Section, (col: number, parts: Parts, dice: Dice) => void> = {
  mine: (col, { traps }) => void traps.push({ kind: 'mine', col, row: 0 }),
  // Tuż przed rowem, więc kto się poślizgnie, ten do niego wjedzie.
  ice: (col, { traps, gaps }) => {
    traps.push({ kind: 'ice', col, row: 0 });
    gaps.push({ col: col + 3, cols: 1, stones: [], hop: false });
  },
  logs: (col, { traps }) => void traps.push({ kind: 'logs', col, row: 0 }),
  balls: (col, { traps }) => void traps.push({ kind: 'ball', col, row: 0 }, { kind: 'ball', col: col + 3, row: 0 }),
  doors: (col, { walls, snow, shortcuts, traps }, { roll }) => {
    // Odśnieżona droga jest raz u góry, raz u dołu.
    const low = roll(2) === 1;
    const row = low ? 4 : 0;
    walls.push({ col, row: low ? 3 : 4, cols: 8, rows: 1 });
    snow.push({ col, row: low ? 0 : 5, cols: 8, rows: 3 });
    shortcuts.push({ col, row, cols: 8, rows: 4 });
    traps.push({ kind: 'trapdoor', col: col + 1, row }, { kind: 'trapdoor', col: col + 5, row });
  },
  bridge: (col, { gaps, traps }, { roll }) => {
    const low = roll(2) === 1;
    gaps.push({ col, cols: 3, stones: [single(col + 1, (low ? 1 : 5) + roll(2))], hop: true });
    traps.push({ kind: 'bridge', col, row: low ? 4 : 1 });
  },
  stones: (col, { gaps, traps }, { roll }) => {
    // Trzy drogi obok siebie. Jedna z nich jest z szerokich palet, które wieża zrzuca, a dwie z pojedynczych klocków.
    const wide = roll(3);
    const stones: Stone[] = [];
    [0, 1, 2].forEach((lane) => {
      const top = [0, 3, 6][lane]!;
      let shift = roll(2);
      for (let step = 0; step < 3; step++) {
        const at = col + 1 + step * 2;
        if (lane === wide) stones.push({ col: at, row: top, cols: 1, rows: 2, loose: true });
        else stones.push(single(at, top + shift));
        // Czasem trzeba skoczyć na ukos.
        shift = roll(3) ? 1 - shift : shift;
      }
    });
    gaps.push({ col, cols: SECTION_COLS.stones, stones, hop: true });
    traps.push({ kind: 'stones', col, row: 0 });
  },
  hops: (col, { gaps, traps }) => {
    const strip = (at: number): Stone => ({ col: at, row: 0, cols: 1, rows: RANGE.rows });
    gaps.push({ col, cols: SECTION_COLS.hops, stones: [strip(col + 1), strip(col + 3)], hop: true });
    traps.push({ kind: 'ball', col: col + 2, row: 0 });
  },
  beams: (col, { gaps, traps }, { roll }) => {
    const { beam } = LAYOUT;
    const inset = (1 - beam) / 2;
    const stones: Stone[] = [];
    const paths: [number, number][][] = [];
    for (const half of [0, 4]) {
      // Belka biegnie prosto, skręca w poprzek toru i znów biegnie prosto.
      const outer = half + (half ? 3 : 0);
      const inner = half + (half ? roll(2) : 2 + roll(2));
      const [a, b] = roll(2) ? [outer, inner] : [inner, outer];
      stones.push(
        { col, row: a + inset, cols: 3 - inset, rows: beam },
        { col: col + 2 + inset, row: Math.min(a, b) + inset, cols: beam, rows: Math.abs(a - b) + beam },
        { col: col + 2 + inset, row: b + inset, cols: 4 - inset, rows: beam },
      );
      paths.push([[col - 1, a + 0.5], [col + 2.5, a + 0.5], [col + 2.5, b + 0.5], [col + 7, b + 0.5]]);
    }
    gaps.push({ col, cols: SECTION_COLS.beams, stones, hop: false, paths });
    traps.push({ kind: 'ball', col: col + 2, row: 0 });
  },
};

/** Nabój na każdym ze skaczących odcinków, zawsze trochę nie po drodze. Na belkach leży na końcu ślepej, którą trzeba dopiero dobudować. */
function hideBullet({ section, col }: Laid, parts: Parts, { roll }: Dice): { x: number; y: number } | null {
  const at = parts.gaps.findIndex((g) => g.col === col);
  const gap = parts.gaps[at]!;
  const { cell, rows } = RANGE;
  if (section === 'stones') {
    // Na środkowym klocku skrajnej drogi. Tej z palet nie bierze, bo tam i tak wszyscy biegną.
    const middle = gap.stones.filter((s) => !s.loose && Math.floor(s.col) === col + 3 && (s.row < 2 || s.row > 6));
    const stone = middle[roll(middle.length)]!;
    return { x: (stone.col + stone.cols / 2) * cell, y: (stone.row + stone.rows / 2) * cell };
  }
  // Za drugim rowem, przy samym brzegu toru.
  if (section === 'hops') return { x: (col + 3.5) * cell, y: roll(2) ? 40 : rows * cell - 40 };
  if (section !== 'beams') return null;
  const { beam } = LAYOUT;
  const inset = (1 - beam) / 2;
  const [, corner] = gap.paths![roll(2)]!;
  const [x, y] = corner!;
  const row = y - 0.5;
  parts.gaps[at] = { ...gap, stones: [...gap.stones, { col: x + 0.5 - inset, row: row + inset, cols: 1.5 + inset, rows: beam }] };
  return { x: (x + 1.7) * cell, y: y * cell };
}

/** Karabin stoi na skraju równego toru zaraz za odcinkiem: za połową, i to tak, żeby przed nim były najlepiej dwa naboje. */
function placeGun(laid: readonly Laid[], bullets: readonly { x: number }[], { roll }: Dice): { x: number; y: number } {
  const spots = laid.map(({ end }) => (end + 0.9) * RANGE.cell).filter((x) => x <= LAYOUT.gun[1]);
  const before = (x: number) => bullets.filter((b) => b.x < x).length;
  const x = spots.find((x) => x >= LAYOUT.gun[0] && before(x) >= 2) ?? spots.filter((x) => before(x) >= 1).at(-1)!;
  return { x, y: roll(2) ? 30 : RANGE.rows * RANGE.cell - 30 };
}

function shuffle<T>(list: readonly T[], { roll }: Dice): T[] {
  const mixed = [...list];
  for (let i = mixed.length - 1; i > 0; i--) {
    const j = roll(i + 1);
    [mixed[i], mixed[j]] = [mixed[j]!, mixed[i]!];
  }
  return mixed;
}

/** Każdy tor ma być podobnie trudny, bo w jednej partii każdy bieg jest gdzie indziej i ktoś inny siedzi wtedy w wieży. */
function isFair(order: readonly Section[]): boolean {
  const sum = order.reduce((all, s) => all + LAYOUT.hard[s], 0);
  return sum >= LAYOUT.hardness[0] && sum <= LAYOUT.hardness[1];
}

/** Które odcinki i w jakiej kolejności. Skakanie nigdy nie stoi obok skakania ani na samym starcie, a takie same odcinki nie stoją obok siebie. */
function choose(dice: Dice): Section[] {
  const room = LAYOUT.to - LAYOUT.from;
  for (;;) {
    const picked: Section[] = [...LAYOUT.always];
    const size = () => picked.reduce((sum, s) => sum + SECTION_COLS[s], 0);
    const jumps = () => picked.filter(isJump).length;
    for (const next of shuffle<Section>(LAYOUT.pool, dice)) {
      if (isJump(next) && picked.length - jumps() <= jumps()) continue;
      if (size() + SECTION_COLS[next] + LAYOUT.rest * picked.length <= room) picked.push(next);
    }
    const plain = shuffle(picked.filter((s) => !isJump(s)), dice);
    const slots = shuffle(plain.map((_, i) => i), dice);
    const jump = shuffle(picked.filter(isJump), dice);
    if (jump.length > plain.length) continue;
    const order = plain.flatMap((s, i) => {
      const n = slots.indexOf(i);
      return n < jump.length ? [s, jump[n]!] : [s];
    });
    if (!isFair(order) || order.some((s, i) => s === order[i + 1])) continue;
    return order;
  }
}

/** Układa tor z ziarna. To samo ziarno daje ten sam tor na każdym komputerze. */
export function buildTrack(seed: number): Track {
  // Z tego samego ziarna losuje też gra, więc tor bierze własny ciąg liczb.
  const holder = { rng: seed ^ 0x3c6ef372 };
  const dice: Dice = { roll: (n) => Math.floor(nextRandom(holder) * n) };
  const order = choose(dice);
  const rests = order.map((_, i) => (i ? LAYOUT.rest : 0));
  let spare = LAYOUT.to - LAYOUT.from - order.reduce((sum, s, i) => sum + SECTION_COLS[s] + rests[i]!, 0);
  for (; spare > 0; spare--) rests[dice.roll(rests.length)]!++;

  const parts: Parts = { walls: [], gaps: [], snow: [], shortcuts: [], traps: [] };
  const flags: number[] = [RANGE.startX];
  const laid: Laid[] = [];
  let col: number = LAYOUT.from;
  order.forEach((section, i) => {
    col += rests[i]!;
    if (isJump(section)) flags.push((col - 1) * RANGE.cell);
    LAY[section](col, parts, dice);
    laid.push({ section, col, end: col + SECTION_COLS[section] });
    col += SECTION_COLS[section];
  });
  // Naboje losuje na końcu, żeby nie zmieniały samego toru.
  const bullets = laid.flatMap((l) => hideBullet(l, parts, dice) ?? []);
  return { ...RANGE, ...parts, flags, bullets, gun: placeGun(laid, bullets, dice) };
}

/** Ostatnio używane tory. Serwer prowadzi wiele pokojów naraz, a każda partia ma ich do czterech. */
const known = new Map<number, Track>();
const KEPT = 96;

/** Tor z ziarna. Drugi raz nie układa go od nowa. */
export function trackOf(seed: number): Track {
  let track = known.get(seed);
  if (track) known.delete(seed);
  else track = buildTrack(seed);
  known.set(seed, track);
  if (known.size > KEPT) known.delete(known.keys().next().value!);
  return track;
}

/** Ziarno każdego następnego toru w partii różni się o tyle. */
const NEXT = 0x2545f491;

/** Zapisuje w stanie tor na bieżący bieg i go oddaje. */
export function nextTrack(state: RunState): Track {
  state.track = (state.seed + state.round * NEXT) | 0;
  return trackOf(state.track);
}
