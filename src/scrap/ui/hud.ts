import { GENERALS } from '../../data/generals.ts';
import { apart } from '../../ui/apart.ts';
import { chase, Duel } from '../../ui/duel.ts';
import type { Portraits } from '../../ui/figure.ts';
import { plain } from '../../ui/plain.ts';
import { CANNON, CHASSIS, CLAWS, COIL, combosOf, ENGINE, FIST, FRONT, GUN, HARPOON, KEYS, MORTAR, ORDER, PARTS, PROD, REAR, ROOF, SIDES, SLOTS, SOUP } from '../data/parts.ts';
import { RULES as R } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { MACHINES } from '../data/yards.ts';
import { inZone, machinesOf, phaseOf, works } from '../sim/machines.ts';
import { aloft, bare, fullEnergy, fullHp, gap, isIn, offBeat, placesOf, smokeAt, wholeOf } from '../sim/scrap.ts';
import type { Player, ScrapState } from '../sim/types.ts';
import { pictures } from './pictures.ts';
import type { World } from './world.ts';

type Popup = { text: string; since: number };
type Blow = { x: number; y: number; power: number; since: number };
const CRACKS = 'M0 0L220 96L262 210L398 262M220 96L352 74L470 120M262 210L236 330L292 420M1000 600L842 520L812 420L690 380M842 520L720 556L610 530M1000 0L890 84L868 190L780 236M890 84L770 52L690 92M0 600L96 496L204 470M96 496L120 390';

/** Ile ticków ładuje się broń z tego miejsca. Zero to broń na prąd albo taka, która działa sama. */
const WAITS: Record<number, Record<number, number>> = {
  [FRONT]: { [PROD]: R.prod.wait, [FIST]: R.fist.wait, [CLAWS]: R.claws.wait },
  [ROOF]: { [CANNON]: R.cannon.wait, [HARPOON]: R.harpoon.wait, [MORTAR]: R.mortar.wait, [COIL]: R.coil.wait, [SOUP]: R.soup.wait },
  [REAR]: Object.fromEntries([R.oil.wait, R.rocket.wait, R.mines.wait, R.smoke.wait, 0, R.spring.wait, 0, R.tools.wait].entries()),
};
const waitOf = (p: Player, slot: number): number => WAITS[slot]?.[p.car[slot]!] ?? 0;
/** Broń na dachu, która trafia w jeden punkt. Reszta łapie szerszy pas i ma większe kółko. */
const NARROW = [CANNON, GUN, HARPOON, SOUP];
/** Kto jest „na celowniku”: jak daleko i jak szeroko. Dalej niż `near` zostaje sam pasek życia. */
const AIMS = { far: 50, wide: 0.5, near: 24 };

/** Zielony kawałek koła korby: tyle stopni w obie strony od góry. */
const GREEN = (R.stall.good / R.stall.beat) * 360;
const around = (angle: number): string => `${(44 * Math.sin((angle * Math.PI) / 180)).toFixed(1)} ${(-44 * Math.cos((angle * Math.PI) / 180)).toFixed(1)}`;

/** Grochówka na szybie: kleksy, groch i plasterki kiełbasy. Zawsze tak samo rozchlapana, a od środka widać przez dziury. */
const SOUPY = (() => {
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const blot = (x: number, y: number, size: number, fill: string) => {
    const spots = Array.from({ length: 11 }, (_, i) => {
      const [a, far] = [(i / 11) * Math.PI * 2, size * (0.74 + random() * 0.42)];
      return [x + Math.cos(a) * far * 1.15, y + Math.sin(a) * far] as const;
    });
    const middle = spots.map(([ax, ay], i) => [(ax + spots[(i + 1) % 11]![0]) / 2, (ay + spots[(i + 1) % 11]![1]) / 2] as const);
    return `<path fill="${fill}" d="M${middle[10]!.map((n) => n.toFixed(0)).join(' ')}${spots.map(([ax, ay], i) => `Q${ax.toFixed(0)} ${ay.toFixed(0)} ${middle[i]!.map((n) => n.toFixed(0)).join(' ')}`).join('')}Z"/>`;
  };
  const blots = [[500, 236, 138], [262, 160, 122], [760, 150, 130], [368, 418, 108], [676, 398, 124], [110, 360, 92], [908, 372, 100], [520, 60, 66]] as const;
  const drips = blots.map(([x, y, size], i) => `<path stroke="#b0913a" d="M${x + (i % 2 ? 40 : -50)} ${y + size * 0.5}v${(size * (0.7 + random() * 0.6)).toFixed(0)}"/>`);
  const peas = Array.from({ length: 46 }, (_, i) => {
    const [x, y, size] = blots[i % blots.length]!;
    const [a, far] = [random() * 6.3, Math.sqrt(random()) * size * 0.8];
    return `<circle cx="${(x + Math.cos(a) * far).toFixed(0)}" cy="${(y + Math.sin(a) * far).toFixed(0)}" r="${i % 7 ? 11 : 21}" fill="${i % 7 ? '#8fa03c' : '#a8503a'}"/>`;
  });
  return `<g stroke-width="30" stroke-linecap="round">${drips.join('')}</g><g>${blots.map(([x, y, size]) => blot(x, y, size, '#b0913a')).join('')}</g><g>${blots.map(([x, y, size]) => blot(x - 6, y - 8, size * 0.86, '#c9a640')).join('')}</g><g stroke="#17131c" stroke-opacity="0.35" stroke-width="3">${peas.join('')}</g>`;
})();

/** Warsztat ze składaniem auta i wszystko, co w bitwie leży na szybie. */
export class Hud {
  private readonly root: HTMLElement;
  private readonly art: Portraits;
  private readonly find: (name: string) => HTMLElement;
  private popups: Popup[] = [];
  private blows: Blow[] = [];
  private hitAt = -Infinity;
  private readonly duel = new Duel();
  private keys: Record<string, string> = {};
  private pics: string[][] = [];
  /** Numer kafelka, który opisuje napis pod półkami. Zero to jeszcze żaden. */
  private look = 0;

  constructor(root: HTMLElement, art: Portraits, onPick: (tile: number) => void, onReady: () => void) {
    this.root = root;
    this.art = art;
    root.innerHTML = `
      <svg class="cracks" viewBox="0 0 1000 600" preserveAspectRatio="none"><path d="${CRACKS}"/></svg>
      <div class="haze"></div><div class="tags"></div><svg class="soup" viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid slice">${SOUPY}</svg><div class="pain"></div><div class="blows"></div>
      <div class="sight"><svg viewBox="-30 -30 60 60"><circle class="load" r="20" pathLength="100" transform="rotate(-90)"/><path class="hit" d="M-10-10l-6-6M10-10l6-6M-10 10l-6 6M10 10l6 6"/></svg></div>
      <div class="nose"><svg viewBox="0 0 24 34"><path d="M5 9l2-7h10l2 7v20l-3 3H8l-3-3z" fill="var(--paper)" stroke="var(--ink)" stroke-width="2.500" stroke-linejoin="round"/><path d="M8 11h8v5H8z" fill="var(--ink)"/></svg></div>
      <div class="goal"><i></i></div>
      <div class="pops"></div>
      <div class="losses"></div><p class="chase"></p>
      <div class="gauges"><p class="armour"><span>${TEXTS.armour}</span><i></i><b></b></p><p class="power"><span>${TEXTS.power}</span><i></i></p></div>
      <ul class="tools"></ul>
      <p class="warn" hidden></p>
      <div class="stall" hidden><svg viewBox="-60 -60 120 120"><circle r="44" class="ring"/><path d="M${around(-GREEN)}A44 44 0 0 1 ${around(GREEN)}" class="green"/><g class="crank"><path d="M0 0V-44"/><circle cy="-44" r="12"/></g><circle r="9" class="hub"/></svg><p><strong>${TEXTS.stalled}</strong><span>${TEXTS.crank}</span><i></i><i></i><i></i></p></div>
      <section class="garage" hidden>
        <div class="shelves"><h2></h2><div class="rows"></div><p class="about"></p></div>
        <div class="stand"><p class="ribbon"></p><div class="sign"><button class="go" type="button"></button><p class="left"></p></div><div class="lot"></div></div>
      </section>`;
    this.find = (name) => this.root.querySelector<HTMLElement>(name)!;
    const tile = (e: Event) => (e.target as HTMLElement).closest<HTMLElement>('.tile');
    this.find('.rows').addEventListener('click', (e) => {
      const one = tile(e);
      if (one && !one.hasAttribute('disabled')) onPick(Number(one.dataset.tile));
    });
    // Opis jest jeden, pod półkami, i zmienia się razem z tym, na co ktoś patrzy.
    for (const kind of ['pointerover', 'focusin']) {
      this.find('.rows').addEventListener(kind, (e) => {
        const one = tile(e);
        if (one) this.look = Number(one.dataset.tile);
      });
    }
    this.find('.go').addEventListener('click', onReady);
  }

  reset(): void {
    this.popups = [];
    this.blows = [];
    this.keys = {};
    this.hitAt = -Infinity;
    this.look = 0;
    this.duel.reset();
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

    this.duel.watch(state.players, human, state.tick, now);
    this.fill('.losses', state.phase === 'fight' ? this.duel.losses(cast) : '');
    const over = state.phase === 'rest' ? chase(placesOf(state), state.players.map((p) => p.points), cast, human) : '';
    if (this.find('.chase').textContent !== over) this.find('.chase').textContent = over;

    const life = Math.max(0, me.hp / fullHp(me));
    this.find('.cracks').style.opacity = driving && life < 0.5 ? String(Math.min(0.9, (0.5 - life) * 2.4)) : '0';
    this.find('.soup').style.opacity = driving ? String(Math.max(0, Math.min(1, (me.blind - state.tick) / 90))) : '0';
    this.find('.soup').style.translate = `0 ${driving ? Math.max(0, 6 - (me.blind - state.tick) / 45).toFixed(2) : 0}%`;
    this.find('.haze').style.opacity = driving && smokeAt(state, me) ? '0.55' : '0';
    this.blows = this.blows.filter((b) => now - b.since < 900);
    const last = this.blows.at(-1);
    this.find('.pain').style.opacity = last && driving ? String(Math.max(0, Math.min(0.8, last.power / 40) * (1 - (now - last.since) / 420))) : '0';
    this.fill('.blows', driving ? this.blows.map((b) => `<i style="rotate:${world.bearing(b).toFixed(2)}rad;opacity:${(1 - (now - b.since) / 900).toFixed(2)};--w:${Math.min(1.6, 0.6 + b.power / 30).toFixed(2)}"></i>`).join('') : '');

    const sight = this.find('.sight');
    const wait = waitOf(me, ROOF);
    const power = me.energy / fullEnergy(me);
    const load = me.parts[ROOF]! <= 0 ? 0 : wait ? 1 - Math.max(0, me.waits[ROOF]! - state.tick) / wait : power;
    sight.querySelector<SVGElement>('.load')!.style.strokeDasharray = `${(100 * Math.max(0, Math.min(1, load))).toFixed(1)} 100`;
    sight.classList.toggle('wide', !NARROW.includes(me.car[ROOF]!));
    sight.classList.toggle('dead', me.parts[ROOF]! <= 0);
    sight.classList.toggle('good', now - this.hitAt < 130);
    this.find('.nose').style.rotate = `${(-world.gaze.turn).toFixed(3)}rad`;

    const gauges = this.find('.gauges');
    gauges.style.setProperty('--life', `${Math.round(life * 100)}%`);
    gauges.style.setProperty('--power', `${Math.round(power * 100)}%`);
    gauges.classList.toggle('low', life < 0.3);
    gauges.classList.toggle('flat', me.energy < 20);
    this.fill('.armour b', String(Math.ceil(Math.max(0, me.hp))));
    this.tools(state, human);
    this.tags(state, human, cast, world, now);
    this.crane(state, human, world);

    const danger = this.danger(state, human);
    const text = danger || this.trouble(state, human);
    const stalled = driving && state.phase === 'fight' && me.stall > 0;
    this.crank(me, state.tick, stalled);
    const warn = this.find('.warn');
    warn.hidden = !text || (stalled && !danger);
    warn.classList.toggle('high', stalled);
    warn.classList.toggle('bad', !!danger);
    if (warn.textContent !== text) warn.textContent = text;

    this.popups = this.popups.filter((p) => now - p.since < 1000);
    this.fill('.pops', this.popups.map((p, i, all) => `<b style="translate:0 ${(-((now - p.since) / 1000) * 40 - (all.length - 1 - i) * 36).toFixed(0)}px;opacity:${Math.min(1, 2.4 - (now - p.since) / 420).toFixed(2)}">${p.text}</b>`).join(''));
  }

  /** Korba: kręci się sama, a wciska się ją u góry, na zielonym. Zapalone kropki to równe ruchy. */
  private crank(me: Player, tick: number, on: boolean): void {
    const box = this.find('.stall');
    box.hidden = !on;
    if (!on) return;
    const kicked = tick < me.crankAt;
    const turn = kicked ? -24 * ((me.crankAt - tick) / R.stall.kick) : Math.min(400, ((tick - me.crankAt) / R.stall.beat) * 360);
    box.querySelector<SVGElement>('.crank')!.setAttribute('transform', `rotate(${turn.toFixed(1)})`);
    box.classList.toggle('kick', kicked);
    box.classList.toggle('now', Math.abs(offBeat(me, tick)) <= R.stall.good);
    box.querySelectorAll('i').forEach((pip, i) => pip.classList.toggle('on', i < me.cranked));
  }

  /** Przed czym trzeba uciec albo z czego się wyrwać w tej chwili. Ma czerwony pasek. */
  private danger(state: ScrapState, human: number): string {
    const me = state.players[human]!;
    const { tick } = state;
    if (state.phase !== 'fight' || me.how !== 'drive') return '';
    const falling = state.junk.find((junk) => junk.by !== human && gap(junk, me) < (junk.look < 0 ? R.mortar.r : R.crane.r) + 2.4);
    if (falling) return falling.look < 0 ? TEXTS.bomb : TEXTS.junk;
    if (aloft(state, me)) return '';
    const under = machinesOf(state).findIndex((machine, k) => phaseOf(state, k).phase !== 'idle' && works(state, machine) && inZone(machine, me, 1));
    if (under >= 0) return TEXTS.under(MACHINES[machinesOf(state)[under]!.kind]!.name);
    if (tick < me.gripped) return TEXTS.gripped;
    if (state.players.some((p) => p.hooked === human)) return TEXTS.hooked;
    return tick < me.burning ? TEXTS.burning : '';
  }

  /** Co się z autem dzieje, gdy nic pilnego. */
  private trouble(state: ScrapState, human: number): string {
    const me = state.players[human]!;
    const { tick } = state;
    if (state.phase !== 'fight') return '';
    if (me.how === 'crane') return tick - me.since < 260 ? TEXTS.crane : '';
    if (me.how !== 'drive') return '';
    if (aloft(state, me)) return me.hop ? '' : TEXTS.aloft;
    if (tick < me.tipped) return TEXTS.flipped;
    if (tick < me.stun) return TEXTS.stunned;
    if (tick < me.oily) return TEXTS.oily;
    if (me.energy < 6) return TEXTS.flat;
    if (tick < me.wet) return TEXTS.wet;
    if (tick < me.blind) return TEXTS.blind;
    if (me.parts[ENGINE]! <= 0) return TEXTS.choked;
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
    this.fill('.rows', ORDER.map((slot) => `<section class="row"><h3>${SLOTS[slot]}${KEYS[slot] ? `<small>${KEYS[slot]}</small>` : ''}</h3>${state.offer[slot]!.map((part, i) => {
      const on = me.car[slot] === part;
      const pair = combos.some(({ parts }) => parts.some(([at, one]) => at === slot && one === part));
      const fresh = swapping && on && me.base[slot] !== part;
      const hint = !on && Boolean(this.completes(me.car, slot, part));
      return `<button type="button" class="tile${on ? ' on' : ''}${on && pair ? ' pair' : ''}${fresh ? ' fresh' : ''}${hint ? ' hint' : ''}" data-tile="${slot * 3 + i + 1}"${locked ? ' disabled' : ''} aria-pressed="${on}"><img src="${this.pics[slot]![part]}" alt=""><strong>${PARTS[slot]![part]!.name}</strong></button>`;
    }).join('')}</section>`).join(''));
    const at = this.look ? Math.floor((this.look - 1) / 3) : CHASSIS;
    const seen = this.look ? state.offer[at]![(this.look - 1) % 3]! : me.car[CHASSIS]!;
    const { name, how, passive } = PARTS[at]![seen]!;
    const combo = me.car[at] === seen ? undefined : this.completes(me.car, at, seen);
    this.fill('.about', `<b>${name}</b><span>${how}</span>${combo ? `<em>${TEXTS.completes(combo)}</em>` : passive && KEYS[at] ? `<em>${TEXTS.passive}</em>` : ''}`);
    this.fill('.ribbon', combos.length ? combos.map((c) => `<b>${c.name}</b><span>${c.how}</span>`).join('') : '');
    const go = this.find('.go') as HTMLButtonElement;
    go.disabled = locked;
    const label = !locked ? TEXTS.ready : state.tick >= me.lockAt && !me.done ? TEXTS.locked : TEXTS.waiting;
    if (go.textContent !== label) go.textContent = label;
    this.fill('.left', swapping && !locked ? TEXTS.swapsLeft(me.swaps - me.changed.length) : '');
    this.fill('.lot', state.players.map((p, id) => {
      const general = cast[id]!;
      return `<div class="car${id === human ? ' me' : ''}${p.done || state.tick >= p.lockAt ? ' set' : ''}"><img class="hat" src="${this.art.hats[general]}" alt=""><b>${plain(GENERALS[general]!.name)}</b><span>${ORDER.map((slot) => [slot, p.car[slot]!] as const).map(([slot, part]) => `<img src="${this.pics[slot]![part]}" alt="${PARTS[slot]![part]!.name}" title="${PARTS[slot]![part]!.name}">`).join('')}</span></div>`;
    }).join(''));
  }

  /** Połączenie, które złożyłoby się po wzięciu tej części. */
  private completes(car: readonly number[], slot: number, part: number): string | undefined {
    const had = combosOf(car);
    return combosOf(car.map((one, at) => (at === slot ? part : one))).find((combo) => !had.includes(combo))?.name;
  }

  // ——— Bitwa ———

  private tools(state: ScrapState, human: number): void {
    const me = state.players[human]!;
    const { tick } = state;
    const strip = (slot: number) => `--left:${Math.max(0, Math.round((me.parts[slot]! / R.partHp[slot]!) * 25) * 4)}%`;
    const look = (slot: number) => (me.parts[slot]! <= 0 ? 'gone' : me.parts[slot]! < R.partHp[slot]! * 0.4 ? 'weak' : '');
    const icon = (slot: number) => `<b><img src="${this.pics[slot]![me.car[slot]!]}" alt="${PARTS[slot]![me.car[slot]!]!.name}"><u></u></b>`;
    const own = [ENGINE, SIDES].map((slot) => `<div class="${look(slot)}" style="--full:100%;${strip(slot)}">${icon(slot)}</div>`).join('');
    this.fill('.tools', `<li class="built">${own}</li>${[ROOF, FRONT, REAR].map((slot) => {
      const part = PARTS[slot]![me.car[slot]!]!;
      const gone = me.parts[slot]! <= 0;
      const wait = waitOf(me, slot);
      const full = wait ? 1 - Math.max(0, me.waits[slot]! - tick) / wait : 1;
      const on = !gone && ((slot === ROOF && me.roof) || (slot === FRONT && me.front));
      return `<li class="${look(slot)}${!gone && full >= 1 ? ' ready' : ''}${on ? ' on' : ''}" style="--full:${Math.round(full * 20) * 5}%;${strip(slot)}">${icon(slot)}<kbd>${part.passive ? TEXTS.passive : KEYS[slot]}</kbd><span>${gone ? (slot === REAR ? TEXTS.bare : TEXTS.tornOff) : part.name}</span></li>`;
    }).join('')}`);
  }

  /** Wyraźnie podpisany jest ten, kogo masz na celowniku, z kim się bijesz i na kim masz odwet. Dalecy to tylko paski życia. */
  private tags(state: ScrapState, human: number, cast: readonly number[], world: World, now: number): void {
    if (state.phase !== 'fight' && state.phase !== 'ready') return this.fill('.tags', '');
    const me = state.players[human]!;
    const driving = me.how === 'drive';
    const spots = state.players.flatMap((p, id) => {
      if (id === human || !isIn(p) || world.hidden(state, id, human)) return [];
      const spot = world.spot(p, world.over(id));
      if (!spot.seen) return [];
      const d = gap(me, p);
      const aimed = driving && d < AIMS.far && ((p.x - me.x) * me.ax + (p.y - me.y) * me.ay) / (d || 1) > 1 - AIMS.wide / (d + 8);
      const bad = this.duel.strikes(id, now);
      const foe = me.foe === id;
      const main = aimed || bad || foe || this.duel.fights(id, now);
      const kind = [main ? '' : driving && d > AIMS.near ? 'far' : 'dim', aimed && !bad ? 'aim' : '', bad ? 'bad' : '', foe ? 'foe' : ''].filter(Boolean).join(' ');
      return [{ x: spot.x, y: spot.y, id, kind, scale: main ? Math.max(0.9, Math.min(1.1, 1.25 - d / 90)) : driving ? Math.max(0.72, Math.min(1, 1.15 - d / 90)) : 0.8 }];
    });
    this.fill('.tags', apart(spots).map(({ x, y, id, kind, scale }) => {
      const { uniform, name } = GENERALS[cast[id]!]!;
      const p = state.players[id]!;
      return `<span class="${kind}" style="--c:${uniform};--left:${Math.round((100 * p.hp) / fullHp(p))}%;transform:translate(${x.toFixed(0)}px,${y.toFixed(0)}px) translate(-50%,-100%) scale(${scale.toFixed(2)})">${kind.includes('far') ? '' : plain(name)}${bare(p) ? `<em>${TEXTS.bare}</em>` : ''}<u></u></span>`;
    }).join(''));
  }

  private crane(state: ScrapState, human: number, world: World): void {
    const me = state.players[human]!;
    const goal = this.find('.goal');
    if (me.how !== 'crane' || state.phase !== 'fight') return;
    const spot = world.spot({ x: world.aim.x * wholeOf(state), y: world.aim.y * wholeOf(state) });
    goal.style.transform = `translate(${spot.x.toFixed(0)}px,${spot.y.toFixed(0)}px)`;
    const full = 1 - Math.max(0, me.waits[ROOF]! - state.tick) / (me.waits[ROOF]! - me.since > R.crane.wait ? R.crane.wait : R.crane.first);
    goal.style.setProperty('--full', `${Math.round(Math.max(0, Math.min(1, full)) * 100)}%`);
    goal.classList.toggle('ready', full >= 1);
  }
}

export const slotName = (car: readonly number[], slot: number): string => PARTS[slot]![car[slot]!]!.name;
