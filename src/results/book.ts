import type { State } from '../net/rules.ts';

export type Unit = 's' | 'ms' | 'zł' | 'pkt' | '%' | 'm' | '';
export type Value = number | string | null;
export type Column = {
  label: string;
  title?: string;
  unit: Unit;
  // Minimum próbek dotyczy tylko orderu. Wynik w tabeli widać od pierwszej próby.
  eligible?: (row: Row) => boolean;
  low?: boolean;
  live?: boolean;
};
export const col = (label: string, title?: string, unit: Unit = '', options?: Partial<Column>): Column => ({ label, title, unit, ...options });
export const fastest = (label: string, title: string, eligible?: Column['eligible']): Column => col(label, title, 's', { low: true, eligible });
export const percent = (hits: number, tries: number): number | null => (tries ? Math.round((hits * 100) / tries) : null);
export const seconds = (ticks: number): number => Math.round((ticks * 100) / 60) / 100;

/** Liczniki jednej osoby. Żaden z nich nie trafia do punktacji meczu. */
export class Row {
  private readonly values = new Map<string, number>();
  get(key: string): number {
    return this.values.get(key) ?? 0;
  }
  set(key: string, value: number): void {
    this.values.set(key, value);
  }
  add(key: string, value = 1): void {
    this.set(key, this.get(key) + value);
  }
  max(key: string, value: number): void {
    this.set(key, Math.max(value, this.get(key)));
  }
  min(key: string, value: number): void {
    if (value > 0) this.set(key, Math.min(value, this.get(key) || Infinity));
  }
  streak(key: string, success: boolean): void {
    const current = success ? this.get(key + 'Now') + 1 : 0;
    this.set(key + 'Now', current);
    this.max(key, current);
  }
  sample(key: string, ticks: number): void {
    if (ticks <= 0) return;
    this.add(key, ticks);
    this.add(key + 'Count');
  }
  average(key: string): number | null {
    const n = this.get(key + 'Count');
    return n ? seconds(this.get(key) / n) : null;
  }
  time(key: string): number | null {
    return this.get(key) ? seconds(this.get(key)) : null;
  }
}

export type Sheet = {
  columns: Column[];
  record: (state: State, rows: Row[]) => void;
  cells: (state: State, player: number, row: Row) => Value[];
};

/** Typ stanu przy każdym arkuszu jest konkretnym typem z jego minigry. */
export function sheet<S extends State>(
  columns: Column[],
  record: (state: S, rows: Row[]) => void,
  cells: (state: S, player: number, row: Row) => Value[],
): Sheet {
  return { columns, record: (s, rows) => record(s as S, rows), cells: (s, i, r) => cells(s as S, i, r) };
}
export type Award = { index: number; winners: number[]; value: number; column: Column };
export type Report = { columns: Column[]; values: Value[][]; awards: Award[] };

export function best(column: Column, index: number, rows: Row[], values: Value[][]): Award | null {
  if (!column.title) return null;
  let value = column.low ? Infinity : 0;
  let winners: number[] = [];
  for (const [id, row] of rows.entries()) {
    const n = values[id]![index];
    if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0 || (column.eligible && !column.eligible(row))) continue;
    if (column.low ? n < value : n > value) {
      value = n;
      winners = [id];
    } else if (n === value) winners.push(id);
  }
  return winners.length ? { index, winners, value, column } : null;
}

/** Do trzech kategorii. Pierwszeństwo mają samodzielne rekordy i różni laureaci.
 * Kolejność w arkuszu rozstrzyga remis między równie ciekawymi kategoriami. */
export function selectAwards(columns: Column[], rows: Row[], values: Value[][]): Award[] {
  const available = columns.flatMap((c, i) => best(c, i, rows, values) ?? []);
  const chosen: Award[] = [];
  const seen = new Set<number>();
  const weight = (a: Award) => (a.winners.some((id) => !seen.has(id)) ? 0 : 4) + a.winners.length;
  while (available.length && chosen.length < 3) {
    available.sort((a, b) => weight(a) - weight(b) || a.index - b.index);
    const award = available.shift()!;
    if (award.winners.length === rows.length) continue;
    chosen.push(award);
    award.winners.forEach((id) => seen.add(id));
  }
  return chosen;
}

const numbers = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 2 });
export function format(value: Value, unit: Unit): string {
  if (value === null) return '–';
  if (typeof value === 'string') return value;
  return numbers.format(value) + (unit === '%' ? '%' : unit ? ' ' + unit : '');
}
