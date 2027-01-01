import { GENERALS } from '../../data/generals.ts';
import { apart } from '../../ui/apart.ts';
import type { Portraits } from '../../ui/figure.ts';
import { plain } from '../../ui/plain.ts';
import { CANNON, combosOf, FRONT, GUN, HARPOON, KEYS, PARTS, PROD, REAR, ROOF, SLOTS } from '../data/parts.ts';
import { RULES as R } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { MACHINES } from '../data/yards.ts';
import { inZone, machinesOf, phaseOf, works } from '../sim/machines.ts';
import { aloft, fullHp, gap, smokeAt } from '../sim/scrap.ts';
import type { ScrapState } from '../sim/types.ts';
import { pictures } from './pictures.ts';
import type { World } from './world.ts';

type Popup = { text: string; since: number };
type Blow = { x: number; y: number; power: number; since: number };
const CRACKS = 'M0 0L220 96L262 210L398 262M220 96L352 74L470 120M262 210L236 330L292 420M1000 600L842 520L812 420L690 380M842 520L720 556L610 530M1000 0L890 84L868 190L780 236M890 84L770 52L690 92M0 600L96 496L204 470M96 496L120 390';

/** Warsztat ze składaniem auta i wszystko, co w bitwie leży na szybie. */
export class Hud {
  private readonly root: HTMLElement;
  private readonly art: Portraits;
  private readonly find: (name: string) => HTMLElement;
  private popups: Popup[] = [];
  private blows: Blow[] = [];
  private hitAt = -Infinity;
  private keys: Record<string, string> = {};
  private pics: string[][] = [];

  constructor(root: HTMLElement, art: Portraits, onPick: (tile: number) => void, onReady: () => void) {
    this.root = root;
    this.art = art;
    root.innerHTML = `
      <svg class="cracks" viewBox="0 0 1000 600" preserveAspectRatio="none"><path d="${CRACKS}"/></svg>
      <div class="haze"></div><div class="pain"></div><div class="tags"></div><div class="blows"></div>
      <div class="sight"><svg viewBox="-30 -30 60 60"><circle class="load" r="20" pathLength="100" transform="rotate(-90)"/><path class="hit" d="M-10-10l-6-6M10-10l6-6M-10 10l-6 6M10 10l6 6"/></svg></div>
      <div class="nose"><svg viewBox="0 0 24 34"><path d="M5 9l2-7h10l2 7v20l-3 3H8l-3-3z" fill="var(--paper)" stroke="var(--ink)" stroke-width="2.500" stroke-linejoin="round"/><path d="M8 11h8v5H8z" fill="var(--ink)"/></svg></div>
      <div class="goal"><i></i></div>
      <div class="pops"></div>
      <div class="gauges"><p class="armour"><span>${TEXTS.armour}</span><i></i><b></b></p><p class="power"><span>${TEXTS.power}</span><i></i></p></div>
      <ul class="tools"></ul>
      <p class="warn" hidden></p>
      <section class="garage" hidden>
        <div class="shelves"><h2></h2><div class="rows"></div></div>
        <div class="stand"><p class="ribbon"></p><div class="sign"><button class="go" type="button"></button><p class="left"></p></div><div class="lot"></div></div>
      </section>`;
    this.find = (name) => this.root.querySelector<HTMLElement>(name)!;
    const tile = (e: Event) => (e.target as HTMLElement).closest<HTMLElement>('.tile');
    this.find('.rows').addEventListener('click', (e) => {
      const one = tile(e);
      if (one && !one.hasAttribute('disabled')) onPick(Number(one.dataset.tile));
    });
    this.find('.go').addEventListener('click', onReady);
  }

  reset(): void {
    this.popups = [];
    this.blows = [];
    this.keys = {};
    this.hitAt = -Infinity;
  }

  pop(text: string, now: number): void {
    this.popups.push({ text, since: now });
  }

  hit(now: number): void {
    this.hitAt = now;
  }

  /** Skąd dostałeś: łuk na celowniku pokazuje stronę. */
  blow(x: number, y: number, power: number, now: number): void {
    this.blows.push({ x, y, power, since: now });
    if (this.blows.length > 5) this.blows.shift();
  }

  private fill(name: string, html: string): void {
    if (this.keys[name] === html) return;
    this.keys[name] = html;
    this.find(name).innerHTML = html;
  }

  update(state: ScrapState, human: number, cast: readonly number[], world: World, now: number): void {
    const me = state.players[human]!;
    const { root } = this;
    const fighting = state.phase === 'fight' || state.phase === 'rest' || (state.phase === 'ready' && state.phaseEndsAt - state.tick < 110);
    const driving = fighting && me.how === 'drive';
    root.classList.toggle('driving', driving);
    root.classList.toggle('craning', state.phase === 'fight' && me.how === 'crane');
    const { uniform, trim } = GENERALS[cast[human]!]!;
    this.pics = pictures(uniform, trim);
    this.garage(state, human, cast);

    const life = Math.max(0, me.hp / fullHp(me));
    this.find('.cracks').style.opacity = driving && life < 0.5 ? String(Math.min(0.9, (0.5 - life) * 2.4)) : '0';
    this.find('.haze').style.opacity = driving && smokeAt(state, me) ? '0.55' : '0';
    this.blows = this.blows.filter((b) => now - b.since < 900);
    const last = this.blows.at(-1);
    this.find('.pain').style.opacity = last && driving ? String(Math.max(0, Math.min(0.8, last.power / 40) * (1 - (now - last.since) / 420))) : '0';
    this.fill('.blows', driving ? this.blows.map((b) => `<i style="rotate:${world.bearing(b).toFixed(2)}rad;opacity:${(1 - (now - b.since) / 900).toFixed(2)};--w:${Math.min(1.6, 0.6 + b.power / 30).toFixed(2)}"></i>`).join('') : '');

    const sight = this.find('.sight');
    const wait = [CANNON, HARPOON].includes(me.car[ROOF]!) ? { [CANNON]: R.cannon.wait, [HARPOON]: R.harpoon.wait }[me.car[ROOF]!]! : 0;
    const load = me.parts[ROOF]! <= 0 ? 0 : wait ? 1 - Math.max(0, me.waits[ROOF]! - state.tick) / wait : me.energy / R.energy.full;
    sight.querySelector<SVGElement>('.load')!.style.strokeDasharray = `${(100 * Math.max(0, Math.min(1, load))).toFixed(1)} 100`;
    sight.classList.toggle('wide', me.car[ROOF] !== CANNON && me.car[ROOF] !== GUN && me.car[ROOF] !== HARPOON);
    sight.classList.toggle('dead', me.parts[ROOF]! <= 0);
    sight.classList.toggle('good', now - this.hitAt < 130);
    this.find('.nose').style.rotate = `${(-world.gaze.turn).toFixed(3)}rad`;

    const gauges = this.find('.gauges');
    gauges.style.setProperty('--life', `${Math.round(life * 100)}%`);
    gauges.style.setProperty('--power', `${Math.round(me.energy)}%`);
    gauges.classList.toggle('low', life < 0.3);
    gauges.classList.toggle('flat', me.energy < 20);
    this.fill('.armour b', String(Math.ceil(Math.max(0, me.hp))));
    this.tools(state, human);
    this.tags(state, human, cast, world);
    this.crane(state, human, world);

    const text = this.warning(state, human);
    const warn = this.find('.warn');
    warn.hidden = !text;
    if (warn.textContent !== text) warn.textContent = text;

    this.popups = this.popups.filter((p) => now - p.since < 1000);
    this.fill('.pops', this.popups.map((p, i, all) => `<b style="translate:0 ${(-((now - p.since) / 1000) * 40 - (all.length - 1 - i) * 36).toFixed(0)}px;opacity:${Math.min(1, 2.4 - (now - p.since) / 420).toFixed(2)}">${p.text}</b>`).join(''));
  }

  private warning(state: ScrapState, human: number): string {
    const me = state.players[human]!;
    const { tick } = state;
    if (state.phase !== 'fight') return '';
    if (me.how === 'crane') return tick - me.since < 260 ? TEXTS.crane : '';
    if (me.how !== 'drive') return '';
    if (state.junk.some((junk) => junk.by !== human && gap(junk, me) < R.crane.r + 2.6)) return TEXTS.junk;
    if (aloft(state, me)) return TEXTS.aloft;
    const under = machinesOf(state).findIndex((machine, k) => phaseOf(state, k).phase !== 'idle' && works(state, machine) && inZone(machine, me, 1));
    if (under >= 0) return TEXTS.under(MACHINES[machinesOf(state)[under]!.kind]!.name);
    if (tick < me.tipped) return TEXTS.flipped;
    if (tick < me.stun) return TEXTS.stunned;
    if (state.players.some((p) => p.hooked === human)) return TEXTS.hooked;
    if (tick < me.burning) return TEXTS.burning;
    if (tick < me.oily) return TEXTS.oily;
    if (me.energy < 6) return TEXTS.flat;
    if (tick < me.wet) return TEXTS.wet;
    return '';
  }

  // ——— Warsztat ———

  private garage(state: ScrapState, human: number, cast: readonly number[]): void {
    const me = state.players[human]!;
    const garage = this.find('.garage');
    const open = state.phase === 'build';
    garage.hidden = !open;
    if (!open) return;
    const locked = me.done || state.tick >= me.lockAt;
    const swapping = state.battle > 0;
    this.fill('.shelves h2', swapping ? TEXTS.swap(me.swaps) : TEXTS.build);
    const combos = combosOf(me.car);
    this.fill('.rows', SLOTS.map((name, slot) => `<section class="row"><h3>${name}${KEYS[slot] ? `<small>${KEYS[slot]}</small>` : ''}</h3>${state.offer[slot]!.map((part, i) => {
      const { name: title, how, passive } = PARTS[slot]![part]!;
      const on = me.car[slot] === part;
      const pair = combos.some(({ parts }) => parts.some(([at, one]) => at === slot && one === part));
      const fresh = swapping && on && me.base[slot] !== part;
      return `<button type="button" class="tile${on ? ' on' : ''}${on && pair ? ' pair' : ''}${fresh ? ' fresh' : ''}" data-tile="${slot * 3 + i + 1}"${locked ? ' disabled' : ''} aria-pressed="${on}">
        <img src="${this.pics[slot]![part]}" alt=""><strong>${title}${passive ? `<em>${TEXTS.passive}</em>` : ''}</strong><span>${how}</span></button>`;
    }).join('')}</section>`).join(''));
    this.fill('.ribbon', combos.length ? combos.map((c) => `<b>${c.name}</b><span>${c.how}</span>`).join('') : '');
    const go = this.find('.go') as HTMLButtonElement;
    go.disabled = locked;
    const label = !locked ? TEXTS.ready : state.tick >= me.lockAt && !me.done ? TEXTS.locked : TEXTS.waiting;
    if (go.textContent !== label) go.textContent = label;
    this.fill('.left', swapping && !locked ? TEXTS.swapsLeft(me.swaps - me.changed.length) : '');
    this.fill('.lot', state.players.map((p, id) => {
      const general = cast[id]!;
      return `<div class="car${id === human ? ' me' : ''}${p.done || state.tick >= p.lockAt ? ' set' : ''}"><img class="hat" src="${this.art.hats[general]}" alt=""><b>${plain(GENERALS[general]!.name)}</b><span>${p.car.map((part, slot) => `<img src="${this.pics[slot]![part]}" alt="${PARTS[slot]![part]!.name}" title="${PARTS[slot]![part]!.name}">`).join('')}</span></div>`;
    }).join(''));
  }

  // ——— Bitwa ———

  private tools(state: ScrapState, human: number): void {
    const me = state.players[human]!;
    const { tick } = state;
    const waits: Record<number, number> = { [FRONT]: me.car[FRONT] === PROD ? R.prod.wait : 0, [ROOF]: me.car[ROOF] === CANNON ? R.cannon.wait : me.car[ROOF] === HARPOON ? R.harpoon.wait : 0, [REAR]: [R.oil.wait, R.rocket.wait, R.mines.wait, R.smoke.wait, 0][me.car[REAR]!]! };
    this.fill('.tools', [ROOF, FRONT, REAR].map((slot) => {
      const part = PARTS[slot]![me.car[slot]!]!;
      const left = me.parts[slot]! / R.partHp[slot]!;
      const gone = left <= 0;
      const wait = waits[slot]!;
      const full = wait ? 1 - Math.max(0, me.waits[slot]! - tick) / wait : 1;
      const on = !gone && ((slot === ROOF && me.roof) || (slot === FRONT && me.front));
      return `<li class="${gone ? 'gone' : full >= 1 ? 'ready' : ''}${on ? ' on' : ''}${left < 0.4 ? ' weak' : ''}" style="--full:${Math.round(full * 20) * 5}%;--left:${Math.max(0, Math.round(left * 25) * 4)}%"><b><img src="${this.pics[slot]![me.car[slot]!]}" alt=""><u></u></b><kbd>${part.passive ? TEXTS.passive : KEYS[slot]}</kbd><span>${gone ? TEXTS.tornOff : part.name}</span></li>`;
    }).join(''));
  }

  private tags(state: ScrapState, human: number, cast: readonly number[], world: World): void {
    if (state.phase !== 'fight' && state.phase !== 'ready') return this.fill('.tags', '');
    const me = state.players[human]!;
    const spots = state.players.flatMap((p, id) => {
      if (id === human || world.hidden(state, id, human)) return [];
      const spot = world.spot(p, world.over(id));
      return spot.seen ? [{ x: spot.x, y: spot.y, id, scale: me.how === 'drive' ? Math.max(0.66, Math.min(1, 1.15 - gap(me, p) / 90)) : 0.8 }] : [];
    });
    this.fill('.tags', apart(spots).map(({ x, y, id, scale }) => {
      const { uniform, name } = GENERALS[cast[id]!]!;
      const p = state.players[id]!;
      return `<span style="--c:${uniform};--left:${Math.round((100 * p.hp) / fullHp(p))}%;transform:translate(${x.toFixed(0)}px,${y.toFixed(0)}px) translate(-50%,-100%) scale(${scale.toFixed(2)})">${plain(name)}<u></u></span>`;
    }).join(''));
  }

  private crane(state: ScrapState, human: number, world: World): void {
    const me = state.players[human]!;
    const goal = this.find('.goal');
    if (me.how !== 'crane' || state.phase !== 'fight') return;
    const spot = world.spot({ x: world.aim.x * R.yard.half, y: world.aim.y * R.yard.half });
    goal.style.transform = `translate(${spot.x.toFixed(0)}px,${spot.y.toFixed(0)}px)`;
    const full = 1 - Math.max(0, me.waits[ROOF]! - state.tick) / (me.waits[ROOF]! - me.since > R.crane.wait ? R.crane.wait : R.crane.first);
    goal.style.setProperty('--full', `${Math.round(Math.max(0, Math.min(1, full)) * 100)}%`);
    goal.classList.toggle('ready', full >= 1);
  }
}

export const slotName = (car: readonly number[], slot: number): string => PARTS[slot]![car[slot]!]!.name;
