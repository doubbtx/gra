import { GENERALS } from '../../data/generals.ts';
import { apart } from '../../ui/apart.ts';
import { plain } from '../../ui/plain.ts';
import type { Portraits } from '../../ui/figure.ts';
import { ARMS, BALL, GHOST, GIANT, KINDS, LASER, POWERS, REGROW, SPEED, TWINS } from '../data/powers.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { isFinishing, isWeak } from '../sim/grapple.ts';
import { canDash, dashWait, facing, gap, has, isBig, isDashing, isGhost, powerOf, twinAt } from '../sim/heroes.ts';
import type { HeroesState } from '../sim/types.ts';
import { ICONS } from './icons.ts';
import type { World } from './world.ts';

/** Po tylu tickach zapowiedź urywa się w połowie zdania i wjeżdża tytuł. */
const CUT = 88;
/** Ile trwa każda moc, która działa przez jakiś czas. */
const LASTS: Record<number, number> = { [GHOST]: RULES.ghost.ticks, [SPEED]: RULES.speed.ticks, [BALL]: RULES.ball.ticks, [ARMS]: RULES.arms.ticks, [GIANT]: RULES.giant.ticks, [TWINS]: RULES.twins.ticks, [REGROW]: RULES.regrow.ticks };
const EDGE = { x: 0.42, y: 0.38 };
const GUST = '<svg viewBox="0 0 24 24"><path d="M3 8h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 18h7" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round"/></svg>';
const HAND = '<svg viewBox="0 0 24 24"><path d="M7 12V6.500a1.500 1.500 0 0 1 3 0V11V4.500a1.500 1.500 0 0 1 3 0V11V5.500a1.500 1.500 0 0 1 3 0V12V8.500a1.500 1.500 0 0 1 3 0V15c0 4-3 6.500-6.500 6.500S8 20 6.500 17.500L3.600 13.200c-.9-1.500 1-2.800 2.100-1.600L7 13z" fill="currentColor"/></svg>';

type Popup = { text: string; since: number };

/** Okładki mocy, tytuł i wszystko, co w walce leży na obrazie. */
export class Hud {
  private readonly root: HTMLElement;
  private readonly art: Portraits;
  private readonly find: (name: string) => HTMLElement;
  private readonly onPick: (choice: number) => void;
  private popups: Popup[] = [];
  private hurtAt = -Infinity;
  private hitAt = -Infinity;
  private keys: Record<string, string> = {};

  constructor(root: HTMLElement, art: Portraits, onPick: (choice: number) => void) {
    this.root = root;
    this.art = art;
    this.onPick = onPick;
    root.innerHTML = `
      <div class="lines"></div><div class="glare"></div><div class="pain"></div>
      <div class="tags"></div><div class="edge"></div>
      <div class="sight"><svg viewBox="-30 -30 60 60"><circle class="load" r="22" pathLength="100" transform="rotate(-90)"/><path class="hit" d="M-10-10l-6-6M10-10l6-6M-10 10l-6 6M10 10l6 6"/></svg></div>
      <div class="pops"></div>
      <div class="health"><b></b><i><u></u></i></div>
      <ul class="tools"><li class="gust"><b>${GUST}</b><kbd>Spacja</kbd><span>${TEXTS.dash}</span></li><li class="grab"><b>${HAND}</b><kbd>F</kbd><span>${TEXTS.grab}</span></li><li class="power"><b></b><kbd>E</kbd><span></span></li></ul>
      <p class="warn" hidden></p>
      <section class="shelf" hidden><h2></h2><div class="covers"></div><div class="left"><u></u></div></section>
      <div class="splash" hidden><p></p><h1></h1></div>`;
    this.find = (name) => this.root.querySelector<HTMLElement>(name)!;
    this.find('.covers').addEventListener('click', (e) => {
      const cover = (e.target as HTMLElement).closest<HTMLElement>('.cover');
      if (cover) this.onPick(Number(cover.dataset.choice));
    });
  }

  reset(): void {
    this.popups = [];
    this.keys = {};
    this.hurtAt = this.hitAt = -Infinity;
  }

  pop(text: string, now: number): void {
    this.popups.push({ text, since: now });
  }

  hurt(now: number): void {
    this.hurtAt = now;
  }

  hit(now: number): void {
    this.hitAt = now;
  }

  private fill(name: string, html: string): void {
    if (this.keys[name] === html) return;
    this.keys[name] = html;
    this.find(name).innerHTML = html;
  }

  update(state: HeroesState, human: number, cast: readonly number[], world: World, now: number): void {
    const me = state.players[human]!;
    const { root } = this;
    root.classList.toggle('fighting', state.phase === 'play' && me.how !== 'gone' && me.how !== 'drop');
    this.shelf(state, human, cast);
    this.splash(state);

    const speed = Math.sqrt(me.vx * me.vx + me.vy * me.vy + me.vz * me.vz);
    const rush = state.phase === 'play' && me.how !== 'gone' ? Math.min(0.8, Math.max(0, speed - 0.7) * 0.9) : 0;
    this.find('.lines').style.opacity = world.calm ? '0' : rush.toFixed(2);
    const power = powerOf(state, me);
    this.find('.glare').style.opacity = power === LASER && state.tick - me.on < 2 && state.phase === 'play' ? '1' : '0';
    this.find('.pain').style.opacity = String(Math.max(0, 1 - (now - this.hurtAt) / 420));

    const sight = this.find('.sight');
    sight.querySelector<SVGElement>('.load')!.style.strokeDasharray = `${((100 * me.charge) / RULES.heavy.most).toFixed(1)} 100`;
    sight.classList.toggle('ripe', me.charge >= RULES.heavy.least);
    sight.classList.toggle('full', me.charge >= RULES.heavy.most);
    sight.classList.toggle('good', now - this.hitAt < 130);

    const health = this.find('.health');
    health.style.setProperty('--left', `${Math.round((100 * me.hp) / RULES.hp)}%`);
    health.classList.toggle('low', me.hp < RULES.hp * 0.3);
    this.fill('.health b', String(Math.ceil(me.hp)));
    this.tools(state, human);
    this.tags(state, human, cast, world);
    this.edges(state, human, cast, world);

    const text = state.phase !== 'play' ? ''
      : me.how === 'gone' ? TEXTS.gone
      : me.how === 'drop' ? TEXTS.drop
      : me.how === 'held' && !isFinishing(state.players[me.tow] ?? me) && canDash(state, me) ? TEXTS.held
      : me.how === 'flung' && canDash(state, me) ? TEXTS.flung
      : state.tick < me.robbed ? TEXTS.robbed(Math.ceil((me.robbed - state.tick) / 60))
      : '';
    const warn = this.find('.warn');
    warn.hidden = !text;
    if (warn.textContent !== text) warn.textContent = text;

    this.popups = this.popups.filter((p) => now - p.since < 1000);
    this.fill('.pops', this.popups.map((p, i, all) => `<b style="translate:0 ${(-((now - p.since) / 1000) * 40 - (all.length - 1 - i) * 36).toFixed(0)}px;opacity:${Math.min(1, 2.4 - (now - p.since) / 420).toFixed(2)}">${p.text}</b>`).join(''));
  }

  /** Trzy zeszyty na ladzie: na każdej okładce ten sam generał z inną mocą. */
  private shelf(state: HeroesState, human: number, cast: readonly number[]): void {
    const me = state.players[human]!;
    const shelf = this.find('.shelf');
    const open = state.phase === 'pick';
    shelf.hidden = !open;
    if (!open) return;
    this.find('.left').style.setProperty('--left', `${Math.max(0, (100 * (state.phaseEndsAt - state.tick)) / RULES.pickTicks).toFixed(1)}%`);
    this.fill('.shelf h2', me.picked ? TEXTS.waiting : state.half ? TEXTS.pickNext : TEXTS.pick);
    this.fill('.covers', me.offer.map((power, i) => {
      const { key, name, how, but, paint, group } = POWERS[power]!;
      const chosen = me.picked ? (me.power === power ? 'mine' : 'gone') : '';
      return `<button class="cover ${chosen}" data-choice="${i + 1}" style="--p:${paint}"${me.picked ? ' disabled' : ''}>
        <strong>${name}</strong>
        <span class="art"><i>${ICONS[key]}</i><img src="${this.art.generals[cast[human]!]}" alt=""></span>
        <em>${KINDS[group].name}<small>${KINDS[group].gift}</small></em><kbd>${i + 1}</kbd>
        <span class="blurb">${how}<small>${but}</small></span>
      </button>`;
    }).join(''));
  }

  private splash(state: HeroesState): void {
    const splash = this.find('.splash');
    const open = state.phase === 'ready';
    splash.hidden = !open;
    if (!open) return;
    const t = RULES.readyTicks - (state.phaseEndsAt - state.tick);
    const { line, title } = TEXTS.intro[state.half % TEXTS.intro.length]!;
    splash.classList.toggle('title', t >= CUT);
    splash.classList.toggle('worse', state.half > 0);
    // Zdanie pisze się po słowie, a ostatnie słowo to już tytuł.
    const words = line.split(' ');
    this.fill('.splash p', words.slice(0, Math.ceil((t / (CUT - 14)) * words.length)).join(' '));
    const letters = [...title].map((letter, i) => `<span style="--i:${i}">${letter}</span>`).join('');
    this.fill('.splash h1', `<b aria-hidden="true">${letters}</b><b>${letters}</b>`);
  }

  private tools(state: HeroesState, human: number): void {
    const me = state.players[human]!;
    const gust = this.find('.gust');
    const wait = Math.max(0, Math.min(1, (state.tick - me.dashed) / dashWait(me)));
    gust.classList.toggle('ready', wait >= 1);
    gust.style.setProperty('--full', `${Math.round(wait * 100)}%`);
    const grab = this.find('.grab');
    const rest = Math.max(0, Math.min(1, 1 - (me.grab - state.tick) / RULES.grab.every));
    grab.classList.toggle('ready', rest >= 1);
    grab.style.setProperty('--full', `${Math.round(rest * 100)}%`);
    const box = this.find('.power');
    const power = powerOf(state, me);
    const kind = POWERS[power];
    const borrowed = state.tick < me.lentUntil;
    this.fill('.power b', kind ? ICONS[kind.key] : ICONS.thief);
    this.fill('.power span', !kind ? '' : has(state, me, ARMS) ? TEXTS.release : borrowed ? TEXTS.lent(Math.ceil((me.lentUntil - state.tick) / 60)) : kind.name);
    const full = !kind ? 0 : power === LASER ? me.energy / RULES.laser.energy : state.tick < me.until ? (me.until - state.tick) / (LASTS[power] ?? 1) : 1 - Math.max(0, me.ready - state.tick) / kind.wait;
    box.classList.toggle('ready', full >= 1 || (power === LASER && me.energy > 12));
    box.style.setProperty('--p', kind?.paint ?? '#8d8394');
    box.style.setProperty('--full', `${Math.round(Math.max(0, full) * 100)}%`);
  }

  private tags(state: HeroesState, human: number, cast: readonly number[], world: World): void {
    if (state.phase !== 'play') return this.fill('.tags', '');
    const me = state.players[human]!;
    const spots = state.players.flatMap((p, id) => {
      if (id === human || p.how === 'gone' || isGhost(state, p)) return [];
      // Kopie mają taki sam podpis, bo inaczej od razu byłoby widać, kto jest prawdziwy.
      return [p, twinAt(state, p, 1), twinAt(state, p, 2)].flatMap((body) => {
        if (!body) return [];
        const d = gap(me, body);
        const spot = world.spot(body, isBig(state, p) ? 5.6 : 2.9);
        return spot.seen && d < 95 ? [{ x: spot.x, y: spot.y, id, scale: Math.max(0.62, Math.min(1, 1.15 - d / 120)) }] : [];
      });
    });
    this.fill('.tags', apart(spots).map(({ x, y, id, scale }) => {
      const { uniform, name } = GENERALS[cast[id]!]!;
      return `<span class="${isWeak(state.players[id]!) ? 'weak' : ''}" style="--c:${uniform};--left:${Math.round((100 * state.players[id]!.hp) / RULES.hp)}%;transform:translate(${x.toFixed(0)}px,${y.toFixed(0)}px) translate(-50%,-100%) scale(${scale.toFixed(2)})">${plain(name)}<u></u></span>`;
    }).join(''));
  }

  /** Czapki najbliższych, których nie widać w kadrze. Czerwona strzałka: ktoś właśnie ładuje na Ciebie cios. */
  private edges(state: HeroesState, human: number, cast: readonly number[], world: World): void {
    const me = state.players[human]!;
    if (state.phase !== 'play' || me.how === 'gone') return this.fill('.edge', '');
    const near = state.players
      .map((p, id) => ({ p, id, d: gap(me, p) }))
      .filter(({ p, id, d }) => id !== human && p.how !== 'gone' && !isGhost(state, p) && !isDashing(state, p) && d < 30 && !world.spot(p).seen)
      .sort((a, b) => a.d - b.d)
      .slice(0, 2);
    this.fill('.edge', near.map(({ p, id, d }) => {
      const a = world.bearing(p);
      const aims = facing(p, me, d) > 0.9 && (p.charge > 0 || (state.tick < p.lunge && p.blow > 0));
      const x = innerWidth * (0.5 + Math.sin(a) * EDGE.x);
      const y = innerHeight * (0.5 - Math.cos(a) * EDGE.y);
      return `<span class="${aims ? 'bad' : ''}" style="transform:translate(${x.toFixed(0)}px,${y.toFixed(0)}px)"><i style="rotate:${a.toFixed(2)}rad"></i><img src="${this.art.hats[cast[id]!]}" alt=""></span>`;
    }).join(''));
  }
}
