import { GENERALS } from '../../data/generals.ts';
import { apart } from '../../ui/apart.ts';
import { plain } from '../../ui/plain.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { aliveOf, far, isClear } from '../sim/fog.ts';
import type { FogState, GameEvent, Player } from '../sim/types.ts';
import type { World } from './world.ts';

/** Napis nad własnym działem: to, co teraz najpilniejsze. Złoty każe coś zrobić, czerwony ostrzega. */
export type Sign = { text: string; tone: 'gold' | 'hot' };
export function signOf(state: FogState, human: number): Sign | null {
  const p = state.players[human]!;
  const { tick } = state;
  if (state.phase === 'ready') return { text: TEXTS.here, tone: 'gold' };
  if (state.phase !== 'fight' || p.out) return null;
  const shell = state.flights.some((f) => f.what === 'shell' && f.by !== human && f.land - tick < RULES.shell.seen && far({ x: f.toX, y: f.toY }, p) < RULES.blast.graze * (f.big ? RULES.blast.big : 1) + 0.6);
  if (shell) return { text: TEXTS.shell, tone: 'hot' };
  if (p.stun > tick) return { text: TEXTS.stun, tone: 'hot' };
  if (p.sneezeAt - tick < RULES.sneeze.warn && p.sneezeAt > tick && !isClear(state)) return { text: TEXTS.sneeze(Math.ceil((p.sneezeAt - tick) / 60)), tone: 'gold' };
  return null;
}

type Gap = { x: number; y: number; text: string; at: number };
/** Jak długo stoi napis, o ile metrów się chybiło. */
const GAP_MS = 2200;

/** Działo na dole, napis nad własnym działem, nazwiska tych, których widać, i metry po chybionym strzale. */
export class Hud {
  private readonly root: HTMLElement;
  private readonly find: (name: string) => HTMLElement;
  private keys: Record<string, string> = {};
  private gaps: Gap[] = [];
  /** Ile kto miał na początku rundy, żeby na końcu powiedzieć, za co są punkty. */
  private before = { kills: 0, grazes: 0, flares: 0 };
  /** Gdzie spadł ostatni własny pocisk. */
  private last = { x: 0, y: 0 };

  constructor(root: HTMLElement) {
    this.root = root;
    root.innerHTML = `
      <div class="plates"></div>
      <div class="gaps"></div>
      <p class="sign" hidden></p>
      <p class="left"></p>
      <div class="gun"></div>
      <div class="verdict" hidden></div>`;
    this.find = (name) => root.querySelector<HTMLElement>(name)!;
  }

  reset(): void {
    this.keys = {};
    this.gaps = [];
  }

  private fill(name: string, html: string): void {
    if (this.keys[name] === html) return;
    this.keys[name] = html;
    this.find(name).innerHTML = html;
  }

  onEvents(events: readonly GameEvent[], me: Player, human: number): void {
    let hurt = false;
    for (const e of events) {
      if (e.type === 'ready') {
        this.gaps = [];
        this.before = { kills: me.kills, grazes: me.grazes, flares: me.flares };
      }
      if ((e.type === 'kill' || e.type === 'graze') && e.by === human && e.on !== human) hurt = true;
      if (e.type === 'blast' && e.by === human) this.last = { x: e.x, y: e.y };
      if (e.type === 'near' && e.by === human && !hurt) this.gaps.push({ ...this.last, at: performance.now(), text: e.gap < 9 ? TEXTS.gap(Math.max(1, Math.round(e.gap))) : TEXTS.miss });
    }
  }

  update(state: FogState, human: number, cast: readonly number[], world: World): void {
    const name = (id: number) => plain(GENERALS[cast[id]!]!.name);
    const me = state.players[human]!;
    const fight = state.phase === 'fight';
    this.root.classList.toggle('flying', me.out);
    this.names(state, human, cast, world, name);

    const sign = signOf(state, human);
    const box = this.find('.sign');
    box.hidden = !sign;
    if (sign) {
      const spot = world.spot(me.x, me.y, 4.3);
      box.className = `sign ${sign.tone}`;
      box.style.translate = `calc(${Math.round(spot.x)}px - 50%) calc(${Math.round(spot.y)}px - 100%)`;
      this.fill('.sign', sign.text);
    }
    const now = performance.now();
    this.gaps = this.gaps.filter((gap) => now - gap.at < GAP_MS);
    this.fill('.gaps', this.gaps.map((gap) => `<b>${gap.text}</b>`).join(''));
    [...this.find('.gaps').children].forEach((el, i) => {
      const gap = this.gaps[i]!;
      const spot = world.spot(gap.x, gap.y, 2);
      (el as HTMLElement).style.translate = `calc(${Math.round(spot.x)}px - 50%) calc(${Math.round(spot.y - ((now - gap.at) / GAP_MS) * 26)}px - 50%)`;
    });

    const left = this.find('.left');
    left.hidden = !fight;
    if (fight) this.fill('.left', TEXTS.left(aliveOf(state).length, state.players.length));
    const gun = this.find('.gun');
    gun.hidden = state.phase !== 'fight' && state.phase !== 'ready';
    if (!gun.hidden) this.fill('.gun', me.out ? this.balloon(state, me) : this.cannon(state, me));

    const verdict = this.find('.verdict');
    verdict.hidden = state.phase !== 'rest';
    if (!verdict.hidden) this.fill('.verdict', this.verdict(me));
  }

  private names(state: FogState, human: number, cast: readonly number[], world: World, name: (id: number) => string): void {
    const me = state.players[human]!;
    const seen = state.players.flatMap((p, id) => {
      // Kto jeszcze strzela, temu nazwiska na balonach tylko zasłaniają pole.
      if (p.out ? !me.out : id === human) return [];
      const spot = world.crown(state, id);
      return spot.on ? [{ id, out: p.out, ...spot }] : [];
    });
    this.fill('.plates', seen.map(({ id, out }) => `<b class="${out ? 'up' : ''} ${id === human ? 'me' : ''}" style="--c:${GENERALS[cast[id]!]!.uniform}">${name(id)}</b>`).join(''));
    const plates = [...this.find('.plates').children] as HTMLElement[];
    const spots = seen.map((spot, i) => ({ ...spot, el: plates[i]! }));
    for (const { el, x, y } of apart(spots, 96, 24)) el.style.translate = `calc(${Math.round(x)}px - 50%) calc(${Math.round(Math.max(88, y))}px - 100%)`;
  }

  private cannon(state: FogState, me: Player): string {
    const wait = Math.max(0, me.loadAt - state.tick);
    const ready = state.phase === 'fight' && !wait;
    const done = Math.round((1 - Math.min(1, wait / RULES.shell.load)) * 50) * 2;
    const oil = me.oilUntil > state.tick;
    const loot = me.loot ? `<p class="chip good"><b>${TEXTS.loot[me.loot]}</b><small>${TEXTS.lootUse[me.loot]}</small></p>` : '';
    return `<p class="act ${ready ? 'on' : 'off'}" style="--done:${done}%"><kbd>LPM</kbd><span>${ready ? TEXTS.ready : TEXTS.load}</span></p>
      <p class="act ${me.crackers && !isClear(state) ? 'on' : 'off'}"><kbd>PPM</kbd><span>${me.crackers ? `${TEXTS.cracker} ×${me.crackers}` : TEXTS.noCracker}</span></p>
      ${loot}${oil ? `<p class="chip good"><b>${TEXTS.loot.oil}</b><small>${TEXTS.lootUse.oil}</small></p>` : ''}${me.hp < RULES.gun.hp ? `<p class="chip bad"><b>${TEXTS.broken}</b><small>${TEXTS.brokenHow}</small></p>` : ''}`;
  }

  private balloon(state: FogState, me: Player): string {
    const wait = Math.max(0, me.loadAt - state.tick);
    const done = Math.round((1 - Math.min(1, wait / RULES.balloon.again)) * 50) * 2;
    const clear = isClear(state);
    const button = (key: string, text: string, how: string, off = false) => `<p class="act ${wait || off ? 'off' : 'on'}" style="--done:${wait ? done : 0}%"><kbd>${key}</kbd><span>${text}<small>${wait && !off ? TEXTS.balloon.wait(Math.ceil(wait / 60)) : how}</small></span></p>`;
    return button('LPM', TEXTS.balloon.flare, clear ? TEXTS.balloon.clear : TEXTS.balloon.flareHow, clear) + button('PPM', TEXTS.balloon.sack, TEXTS.balloon.sackHow);
  }

  private verdict(me: Player): string {
    const { points } = RULES;
    const alive = me.out ? 0 : points.alive;
    const [kills, grazes, flares] = [me.kills - this.before.kills, me.grazes - this.before.grazes, me.flares - this.before.flares];
    const rows = ([['kills', kills * points.kill], ['grazes', grazes * points.graze], ['flares', flares * points.flare], ['alive', alive]] as const).filter(([, n]) => n).map(([key, n]) => `+${n} ${TEXTS.rows[key]}`);
    return `<strong>${me.out ? TEXTS.lost : TEXTS.alive}</strong><p>${rows.join('<br>') || TEXTS.nothing}</p><em>+${me.gain}</em>`;
  }
}
