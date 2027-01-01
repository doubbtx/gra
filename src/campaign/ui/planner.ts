import { CAMPAIGN } from '../data/rules.ts';
import { addOrder, aims, attackOf, defenceOf, draftOf, fight, isCapital, reach, unitsOf, type Draft } from '../sim/campaign.ts';
import { sees } from '../sim/fog.ts';
import type { Army, Building, CampaignState, Order, Unit } from '../sim/types.ts';

/** Na co patrzy gracz: na nic, na swoją prowincję, na pobór, na marsz, na cel ostrzału, na cudze państwo, do którego pójdzie szpieg, albo na miejsce, do którego nie da się dojść. */
export type Desk =
  | { kind: 'none' }
  | { kind: 'home'; at: number; moving: boolean; aiming?: boolean }
  | { kind: 'recruit'; at: number; unit: Unit; n: number; most: number }
  | { kind: 'march'; from: number; to: number; most: Army; army: Army }
  | { kind: 'shell'; from: number; at: number }
  | { kind: 'country'; player: number }
  | { kind: 'closed'; at: number; why: 'capital' | 'tooFar' | 'noTroops' };

const has = (army: Army): boolean => unitsOf(army) > 0;

/** Rozkazy, które człowiek właśnie układa. Pilnuje tych samych zasad co symulacja, więc nie da się ułożyć nic niedozwolonego. */
export class Planner {
  readonly state: CampaignState;
  readonly me: number;
  orders: readonly Order[] = [];
  desk: Desk = { kind: 'none' };
  draft: Draft;
  /** Które prowincje widać. Reszta jest pod mgłą. */
  readonly seen: readonly boolean[];

  constructor(state: CampaignState, me: number) {
    this.state = state;
    this.me = me;
    this.seen = sees(state, me);
    this.draft = draftOf(state, me, []);
  }

  get full(): boolean {
    return this.orders.length >= CAMPAIGN.orders;
  }

  private set(orders: readonly Order[]): void {
    this.draft = draftOf(this.state, this.me, orders);
    this.orders = this.draft.orders;
  }

  private owns(id: number): boolean {
    return this.draft.land[id]!.owner === this.me;
  }

  /** Prowincja, na którą teraz patrzymy, albo -1. */
  get selected(): number {
    const { desk } = this;
    return desk.kind === 'home' || desk.kind === 'recruit' ? desk.at : desk.kind === 'march' || desk.kind === 'shell' ? desk.from : -1;
  }

  /** Prowincje, które można teraz kliknąć i coś się stanie. */
  targets(): number[] {
    if (this.full) return [];
    const { desk, draft, state } = this;
    if (desk.kind === 'home' && desk.moving) return reach(state, draft, desk.at);
    if (desk.kind === 'shell' || (desk.kind === 'home' && desk.aiming)) return aims(state, draft, this.selected);
    const from = this.selected;
    if (from >= 0 && has(draft.land[from]!)) return reach(state, draft, from).filter((id) => !this.owns(id));
    return draft.land.flatMap((l, id) => (l.owner === this.me ? [id] : []));
  }

  /** Skąd najlepiej zaatakować: z wybranej prowincji, a jak się nie da, to z tej, na której stoi najwięcej wojska. */
  private source(to: number): number {
    const { draft, state } = this;
    const able = draft.land.flatMap((l, id) => (l.owner === this.me && has(l) && reach(state, draft, id).includes(to) ? [id] : []));
    if (able.includes(this.selected)) return this.selected;
    return able.sort((a, b) => attackOf(draft.land[b]!) - attackOf(draft.land[a]!))[0] ?? -1;
  }

  private march(from: number, to: number): void {
    const { soldiers, tanks } = this.draft.land[from]!;
    this.desk = { kind: 'march', from, to, most: { soldiers, tanks }, army: { soldiers, tanks } };
  }

  /** Klik w mapę. Oddaje prawdę, gdy coś się zmieniło. */
  click(id: number): boolean {
    if (id < 0) return false;
    const { desk, state, draft } = this;
    if (desk.kind === 'home' && desk.moving && !this.full && reach(state, draft, desk.at).includes(id)) {
      this.march(desk.at, id);
      return true;
    }
    if (!this.full && (desk.kind === 'shell' || (desk.kind === 'home' && desk.aiming)) && aims(state, draft, this.selected).includes(id)) {
      this.desk = { kind: 'shell', from: this.selected, at: id };
      return true;
    }
    if (this.owns(id)) {
      this.desk = { kind: 'home', at: id, moving: false };
      return true;
    }
    if (this.full) return false;
    const from = this.source(id);
    if (from >= 0) this.march(from, id);
    else {
      const near = draft.land.some((l, at) => l.owner === this.me && reach(state, draft, at).includes(id));
      this.desk = { kind: 'closed', at: id, why: isCapital(state, id) ? 'capital' : near ? 'noTroops' : 'tooFar' };
    }
    return true;
  }

  private give(order: Order): boolean {
    const draft = draftOf(this.state, this.me, this.orders);
    if (!addOrder(this.state, draft, order)) return false;
    this.set([...this.orders, order]);
    return true;
  }

  build(what: Building | 'fort'): boolean {
    return this.desk.kind === 'home' && this.give({ act: 'build', what, at: this.desk.at });
  }

  /** Otwiera pobór: od razu tylu, na ilu starczy pieniędzy. */
  recruit(unit: Unit): void {
    const at = this.selected;
    const most = Math.floor(this.draft.money / CAMPAIGN.units[unit].price);
    if (at >= 0 && most) this.desk = { kind: 'recruit', at, unit, n: most, most };
  }

  move(): void {
    if (this.desk.kind === 'home') this.desk = { ...this.desk, moving: !this.desk.moving, aiming: false };
  }

  /** Czy stąd można w tej rundzie strzelić. */
  armed(at: number): boolean {
    return aims(this.state, this.draft, at).length > 0;
  }

  /** Celowanie z baterii: teraz kliknij, w co. */
  aim(): void {
    if (this.desk.kind === 'home') this.desk = { ...this.desk, aiming: !this.desk.aiming, moving: false };
  }

  /** Patrzy na cudze państwo, żeby posłać tam szpiega. */
  look(player: number): void {
    if (player !== this.me && this.state.players[player]) this.desk = { kind: 'country', player };
  }

  /** Czy szpieg już dziś wychodzi. */
  get spying(): boolean {
    return this.orders.some((o) => o.act === 'spy');
  }

  /** Więcej albo mniej rekrutów czy wojska w marszu. */
  step(unit: Unit, by: number): void {
    const { desk } = this;
    if (desk.kind === 'recruit') desk.n = Math.min(desk.most, Math.max(1, desk.n + by));
    if (desk.kind !== 'march') return;
    const key = unit === 'tank' ? 'tanks' : 'soldiers';
    const army = { ...desk.army, [key]: Math.min(desk.most[key], Math.max(0, desk.army[key] + by)) };
    if (has(army)) desk.army = army;
  }

  /** Zatwierdza pobór, marsz, ostrzał albo szpiega. */
  confirm(): boolean {
    const { desk } = this;
    if (desk.kind === 'shell' || desk.kind === 'country') {
      if (!this.give(desk.kind === 'shell' ? { act: 'shell', from: desk.from, at: desk.at } : { act: 'spy', player: desk.player })) return false;
      this.desk = { kind: 'none' };
      return true;
    }
    if (desk.kind === 'recruit') {
      if (!this.give({ act: 'recruit', unit: desk.unit, n: desk.n, at: desk.at })) return false;
      this.desk = { kind: 'home', at: desk.at, moving: false };
      return true;
    }
    if (desk.kind !== 'march' || !this.give({ act: 'march', from: desk.from, to: desk.to, ...desk.army })) return false;
    this.desk = { kind: 'none' };
    return true;
  }

  /** Krok wstecz: najpierw zamyka to, co otwarte. Fałsz, gdy nie było czego. */
  cancel(): boolean {
    const { desk } = this;
    if (desk.kind === 'none') return false;
    this.desk = desk.kind === 'shell' ? { kind: 'home', at: desk.from, moving: false, aiming: true } : desk.kind === 'recruit' ? { kind: 'home', at: desk.at, moving: false } : { kind: 'none' };
    return true;
  }

  /** Wycofuje jeden rozkaz. Te, które bez niego nie mają sensu, też przepadają. */
  drop(index: number): void {
    this.set(this.orders.filter((_, i) => i !== index));
    this.desk = { kind: 'none' };
  }

  /** Co wyjdzie z ataku, jeśli obrońca nic nie zmieni. Null, gdy to przerzut na swoje. */
  odds(): ReturnType<typeof fight> | null {
    const { desk } = this;
    if (desk.kind !== 'march' || this.owns(desk.to)) return null;
    // Drugi oddział na to samo miejsce bije się razem z pierwszym.
    const army = this.draft.marches.filter((m) => m.to === desk.to).reduce((sum, m) => ({ soldiers: sum.soldiers + m.soldiers, tanks: sum.tanks + m.tanks }), desk.army);
    // Mój ostrzał spadnie przed bitwą, więc muru już nie będzie albo zginie kilku obrońców.
    const shots = this.orders.filter((o) => o.act === 'shell' && o.at === desk.to).length;
    const goal = { ...this.draft.land[desk.to]! };
    for (let i = 0; i < shots; i++) {
      if (!goal.fort) goal.soldiers = Math.max(0, goal.soldiers - CAMPAIGN.shell.kills);
      goal.fort = false;
    }
    return fight(army, goal);
  }

  defence(id: number): number {
    return defenceOf(this.draft.land[id]!);
  }
}
