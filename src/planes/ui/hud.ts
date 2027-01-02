import { GENERALS } from '../../data/generals.ts';
import { plain } from '../../ui/plain.ts';
import { CABIN, ENGINE, RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { gap, isBlind, isHidden, leadOf, skyOf } from '../sim/planes.ts';
import type { Player, PlanesState } from '../sim/types.ts';
import { AIM, type World } from './world.ts';

/** Dalej niż tyle nie podpisuje się rywali, a dalej niż tyle nie pokazuje się kółka wyprzedzenia. */
const FAR = 520;
const LEAD = 330;
/** Czapki tych, których nie widać, jadą po takim owalu: część szerokości i wysokości okna. */
const EDGE = { x: 0.4, y: 0.36 };

/** Samolot z góry. Każda część ma własny kształt i kolor. */
const BODY = `<svg viewBox="0 0 120 104">
  <path d="M60 4c6 0 9 4 9 10v8H51v-8c0-6 3-10 9-10z"/>
  <path d="M55 78h10l2 8h17c4 0 6 3 6 6s-2 6-6 6H36c-4 0-6-3-6-6s2-6 6-6h17z"/>
  <path d="M47 30v20H12c-6 0-9-5-9-10s3-10 9-10z"/>
  <path d="M73 30v20h35c6 0 9-5 9-10s-3-10-9-10z"/>
  <path d="M50 25h20v24l-5 26H55l-5-26z"/>
</svg>`;
const ROLL = '<svg viewBox="0 0 24 24"><path d="M19 12a7 7 0 1 1-2.200-5.100M19.500 2.500v5.200h-5.200" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const BAG = '<svg viewBox="0 0 24 24"><path d="M9 6L7.500 2.500h9L15 6c4 3 5.500 7 5.500 10.500S18 21.500 12 21.500 3.500 20 3.500 16.500 5 9 9 6zM9 6h6" fill="currentColor" stroke="currentColor" stroke-width="1.400" stroke-linejoin="round"/></svg>';

type Popup = { text: string; since: number };

/** Celownik, podpisy, czapki za kadrem i stan własnego samolotu. */
export class Hud {
  private readonly root: HTMLElement;
  private readonly hats: readonly string[];
  private readonly find: (name: string) => HTMLElement;
  private popups: Popup[] = [];
  private hitAt = -Infinity;
  private hurtAt = -Infinity;
  private keys: Record<string, string> = {};

  constructor(root: HTMLElement, hats: readonly string[]) {
    this.root = root;
    this.hats = hats;
    root.innerHTML = `
      <div class="mist"></div>
      <div class="flour"></div>
      <div class="pain"></div>
      <div class="tags"></div>
      <div class="edge"></div>
      <i class="lead"></i>
      <div class="sight"><svg viewBox="-34 -34 68 68"><circle class="back" r="27"/><circle class="heat" r="27" pathLength="100" transform="rotate(-90)"/><path d="M-27 0h-7M27 0h7M0 27v7"/><path class="hit" d="M-11-11l-7-7M11-11l7-7M-11 11l-7 7M11 11l7 7"/></svg></div>
      <i class="dot"></i>
      <div class="pops"></div>
      <div class="hull">${BODY}</div>
      <ul class="tools"><li class="roll"><b>${ROLL}</b><kbd>Spacja</kbd><span>${TEXTS.roll}</span></li><li class="bag"><b>${BAG}</b><kbd>F</kbd><span>${TEXTS.drop}</span></li></ul>
      <p class="warn" hidden></p>`;
    this.find = (name) => this.root.querySelector<HTMLElement>(name)!;
  }

  reset(): void {
    this.popups = [];
    this.keys = {};
    this.hitAt = this.hurtAt = -Infinity;
  }

  pop(text: string, now: number): void {
    this.popups.push({ text, since: now });
  }

  hit(now: number): void {
    this.hitAt = now;
  }

  hurt(now: number): void {
    this.hurtAt = now;
  }

  /** Wpisuje HTML tylko wtedy, gdy coś się zmieniło. */
  private fill(name: string, html: string): void {
    if (this.keys[name] === html) return;
    this.keys[name] = html;
    this.find(name).innerHTML = html;
  }

  update(state: PlanesState, human: number, cast: readonly number[], world: World, now: number): void {
    const me = state.players[human]!;
    const flying = me.how === 'fly';
    this.root.classList.toggle('flying', flying);
    const sky = skyOf(state);
    const inside = isHidden(sky, me);
    this.find('.mist').style.opacity = inside && me.how !== 'gone' ? '1' : '0';
    this.find('.flour').style.opacity = me.how === 'gone' ? '0' : String(Math.max(0, Math.min(1, (me.blind - state.tick) / 40)));
    this.find('.pain').style.opacity = String(Math.max(0, 1 - (now - this.hurtAt) / 420));

    // Kropka to mysz, a kółko to lufy. Samolot dociąga kółko do kropki.
    const seen = state.players.map((q, id) => id !== human && q.how === 'fly' && !isHidden(sky, q) && !inside);
    const target = flying ? this.target(state, me, seen, world) : null;
    const reach = target ? gap(me, target.lead) : AIM;
    const nose = world.spot({ x: me.x + me.fx * reach, y: me.y + me.fy * reach, z: me.z + me.fz * reach });
    this.move('.sight', nose.x, nose.y);
    const mouse = world.spot({ x: me.x + world.way.x * AIM, y: me.y + world.way.y * AIM, z: me.z + world.way.z * AIM });
    this.move('.dot', mouse.x, mouse.y);
    const sight = this.find('.sight');
    const jammed = state.tick < me.jammed;
    sight.classList.toggle('jammed', jammed);
    sight.classList.toggle('hot', me.heat > 70);
    sight.classList.toggle('good', now - this.hitAt < 130);
    const heat = jammed ? (100 * (me.jammed - state.tick)) / RULES.gun.jam : me.heat;
    sight.querySelector<SVGElement>('.heat')!.style.strokeDasharray = `${heat.toFixed(1)} 100`;
    const lead = this.find('.lead');
    lead.hidden = !target;
    if (target) this.move('.lead', target.x, target.y);

    this.tags(state, human, cast, world, seen);
    this.edges(state, human, cast, world, seen);
    this.hull(me);
    this.tools(state, me);
    this.warn(state, me);

    this.popups = this.popups.filter((p) => now - p.since < 1000);
    this.find('.pops').innerHTML = this.popups.map((p, i, all) => `<b style="translate:0 ${-((now - p.since) / 1000) * 40 - (all.length - 1 - i) * 36}px;opacity:${Math.min(1, 2.4 - (now - p.since) / 420)}">${p.text}</b>`).join('');
  }

  private move(name: string, x: number, y: number): void {
    this.find(name).style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }

  /** Rywal najbliżej celownika i miejsce, w które trzeba strzelać, żeby go trafić. */
  private target(state: PlanesState, me: Player, seen: readonly boolean[], world: World): { x: number; y: number; lead: { x: number; y: number; z: number } } | null {
    let best = null;
    let least = innerHeight * 0.42;
    for (const [id, q] of state.players.entries()) {
      if (!seen[id] || isBlind(state, me) || gap(me, q) > LEAD) continue;
      const lead = leadOf(me, q);
      const spot = world.spot(lead);
      if (!spot.seen) continue;
      const off = Math.hypot(spot.x - innerWidth / 2, spot.y - innerHeight / 2);
      if (off < least) [best, least] = [{ x: spot.x, y: spot.y, lead }, off];
    }
    return best;
  }

  private tags(state: PlanesState, human: number, cast: readonly number[], world: World, seen: readonly boolean[]): void {
    const me = state.players[human]!;
    this.fill('.tags', state.players.map((p, id) => {
      const wreck = p.how === 'wreck' && !isHidden(skyOf(state), p) && id !== human;
      if (!seen[id] && !wreck) return '';
      const d = gap(me, p);
      const spot = world.spot(p, 11);
      if (!spot.seen || d > FAR) return '';
      const { uniform, name } = GENERALS[cast[id]!]!;
      const left = p.hp.reduce((sum, hp) => sum + hp, 0) / RULES.hp.reduce((sum, hp) => sum + hp, 0);
      return `<span class="${wreck ? 'wreck' : ''}" style="--c:${uniform};--left:${Math.round(left * 100)}%;transform:translate(${spot.x.toFixed(0)}px,${spot.y.toFixed(0)}px) translate(-50%,-100%) scale(${Math.max(0.72, Math.min(1, 1.2 - d / 700)).toFixed(2)})">${plain(name)}${wreck ? '' : '<u></u>'}</span>`;
    }).join(''));
  }

  /** Czapki tych, których nie widać w kadrze. Czerwona obwódka: właśnie celuje w Ciebie. */
  private edges(state: PlanesState, human: number, cast: readonly number[], world: World, seen: readonly boolean[]): void {
    const me = state.players[human]!;
    if (me.how === 'gone') return this.fill('.edge', '');
    const near = state.players
      .map((p, id) => ({ p, id, d: gap(me, p) }))
      .filter(({ p, id, d }) => seen[id] && d < 340 && !world.spot(p).seen)
      .sort((a, b) => a.d - b.d)
      .slice(0, 3);
    this.fill('.edge', near.map(({ p, id, d }) => {
      const a = world.bearing(p);
      const aims = d < 260 && (p.fx * (me.x - p.x) + p.fy * (me.y - p.y) + p.fz * (me.z - p.z)) / d > 0.96;
      const x = innerWidth * (0.5 + Math.sin(a) * EDGE.x);
      const y = innerHeight * (0.52 - Math.cos(a) * EDGE.y);
      return `<span class="${aims ? 'bad' : ''}" style="transform:translate(${x.toFixed(0)}px,${y.toFixed(0)}px)"><i style="rotate:${a.toFixed(2)}rad"></i><img src="${this.hats[cast[id]!]}" alt=""></span>`;
    }).join(''));
  }

  private hull(me: Player): void {
    const key = `${me.how}${me.hp}`;
    if (this.keys.hull === key) return;
    this.keys.hull = key;
    this.root.querySelectorAll<SVGPathElement>('.hull path').forEach((path, part) => {
      const left = me.hp[part]! / RULES.hp[part]!;
      path.setAttribute('class', left <= 0 ? 'off' : left < 0.5 ? 'bad' : left < 1 ? 'hurt' : '');
    });
  }

  private tools(state: PlanesState, me: Player): void {
    const roll = this.find('.roll');
    const wait = Math.max(0, Math.min(1, (state.tick - me.rolled) / RULES.roll.every));
    roll.classList.toggle('ready', wait >= 1);
    roll.style.setProperty('--full', `${Math.round(wait * 100)}%`);
    this.find('.bag').classList.toggle('ready', me.bag);
  }

  private warn(state: PlanesState, me: Player): void {
    const { field } = RULES;
    const low = me.how === 'fly' && me.z < 55 && me.fz < -0.22 && me.z + me.fz * me.v * 42 < field.ground + 8;
    const text = me.how === 'wreck' ? TEXTS.wreck
      : me.how === 'gone' ? TEXTS.gone(Math.max(1, Math.ceil((RULES.goneTicks - (state.tick - me.since)) / 60)))
      : low ? TEXTS.pullUp
      : state.tick < me.jammed ? TEXTS.jammed
      : Math.sqrt(me.x * me.x + me.y * me.y) > skyOf(state).radius ? TEXTS.wind
      : !me.hp[ENGINE] && me.hp[CABIN] ? TEXTS.engine
      : '';
    const warn = this.find('.warn');
    warn.hidden = !text;
    if (warn.textContent !== text) warn.textContent = text;
    warn.classList.toggle('bad', low || me.how === 'wreck');
  }
}

