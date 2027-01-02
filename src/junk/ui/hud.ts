import { GENERALS } from '../../data/generals.ts';
import { plain } from '../../ui/plain.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { nameOf, TEXTS } from '../data/texts.ts';
import { KINDS } from '../data/things.ts';
import { exitBy, isHidden, isOut, modelAt, palAt, roomOf, roundsOf, seekersOf, seeks as seeksNow } from '../sim/junk.ts';
import { countsOf, dist, placeOf, roomOfStash, stashOf } from '../sim/stash.ts';
import type { JunkState } from '../sim/types.ts';
import type { World } from './world.ts';

type Popup = { text: string; kind: string; x: number; y: number; up: number; since: number };
/** Usłyszany hałas: kierunek, a nie miejsce, i jak głośno. */
type Heard = { angle: number; loud: number; since: number };

const NOTE = '<svg viewBox="0 0 24 24"><path d="M9 4.500v10.200A3.600 3.600 0 1 0 11.300 18V8.300l7-1.600v6A3.600 3.600 0 1 0 20.600 16V2z" fill="currentColor"/></svg>';
const EYE = '<svg viewBox="0 0 24 24"><path d="M10 3a7 7 0 1 0 4.200 12.600l5 5 2.100-2.100-5-5A7 7 0 0 0 10 3zm0 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8z" fill="currentColor"/></svg>';
const WAY = '<svg viewBox="0 0 24 24"><path d="M3 3h11v5h-2.500V5.500h-6v13h6V16H14v5H3zM13 10.500h4V7l5 5-5 5v-3.500h-4z" fill="currentColor"/></svg>';
const SHOWN = 1500;
/** Kółko przy skali 1, w pikselach. */
const EDGE = 54;

/** Celownik, spis z natury, hałasy, podpisy nad głowami, łup pod spodem i droga do okna. */
export class Hud {
  private readonly find: (name: string) => HTMLElement;
  private readonly icons: readonly string[];
  private readonly prizes: readonly string[];
  private popups: Popup[] = [];
  private heard: Heard[] = [];
  private listed = -1;
  private pockets = '';
  private marked = '';

  constructor(root: HTMLElement, icons: readonly string[], prizes: readonly string[]) {
    this.icons = icons;
    this.prizes = prizes;
    root.innerHTML = `
      <div class="frame"><p><b></b>${TEXTS.remember}<em></em></p></div>
      <div class="prizes"></div>
      <div class="ways"></div>
      <div class="tags"></div>
      <div class="sights"><i></i><i></i><i></i><i></i></div>
      <div class="noises"></div>
      <div class="target"></div>
      <div class="pops"></div>
      <div class="list"><h2>${TEXTS.list}</h2><ul></ul></div>
      <div class="state"><b></b><span></span></div>
      <div class="gear"><p class="self"><small>${TEXTS.still}</small><b></b></p><p class="sing"><kbd>Spacja</kbd><small></small></p><p class="loot"><small>${TEXTS.pockets}</small><span></span></p></div>`;
    this.find = (name) => root.querySelector<HTMLElement>(name)!;
  }

  reset(): void {
    this.popups = [];
    this.heard = [];
    this.listed = -1;
  }

  /** Napis, który unosi się znad miejsca w sali. */
  pop(text: string, x: number, y: number, up: number, kind: string, now: number): void {
    this.popups.push({ text, kind, x, y, up, since: now });
  }

  /** Kwatermistrz słyszy tylko, skąd mniej więcej dobiega hałas. Brzęk łupu jest cichszy i słychać go tylko z bliska. */
  hear(state: JunkState, human: number, x: number, y: number, now: number, reach = 16): void {
    const me = state.players[human]!;
    const far = dist(me.x, me.y, x, y);
    if (far > reach + 4) return;
    this.heard.push({ angle: Math.atan2(x - me.x, y - me.y) + (Math.random() - 0.5) * 0.4, loud: Math.max(reach < 16 ? 0.15 : 0.35, 1 - far / reach), since: now });
  }

  /** Lupa przy tych, którzy teraz pilnują. */
  static badge(state: JunkState, player: number): string {
    return seeksNow(state, player) ? `<i class="role">${EYE}</i>` : '';
  }

  update(state: JunkState, human: number, cast: readonly number[], world: World, now: number): void {
    const me = state.players[human]!;
    const seeks = seeksNow(state, human);
    const { phase } = state;
    const over = phase === 'show' || phase === 'over';
    const name = (id: number) => GENERALS[cast[id]!]!.name;
    const photo = seeks && phase === 'hide';
    this.find('.frame').hidden = !photo;
    this.put('.frame b', TEXTS.photo[placeOf(state.stash)]!);
    const mates = seekersOf(state).filter((id) => id !== human);
    this.put('.frame em', photo && mates.length ? TEXTS.withYou(mates.map(name)) : '');
    this.find('.sights').hidden = !(seeks && phase === 'hunt');
    this.write(state, seeks && (phase === 'hide' || phase === 'hunt'), photo);
    this.put('.state b', TEXTS.round(state.round + 1, roundsOf(state.players.length)));
    this.put('.state span', phase === 'hunt' ? TEXTS.gained(me.gained) : TEXTS.places[placeOf(state.stash)]!);

    // Kwatermistrz nie widzi podpisów schowanych, a reszta tak: kopać trzeba wiedzieć kogo.
    const { innerWidth: width } = window;
    this.find('.tags').innerHTML = photo ? '' : state.players.map((p, id) => {
      const boss = seeksNow(state, id);
      if ((boss && phase === 'hide') || (id === human && seeks && phase === 'hunt') || isOut(state, id)) return '';
      const secret = isHidden(state, id) && !over;
      if (seeks && secret) return '';
      if (!over && !world.sees(state, p.x, p.y)) return '';
      const spot = world.spot(p.x, p.y, secret ? KINDS[p.kind]!.h + 0.22 : 2.35);
      // Podpis, który wystawałby za krawędź, pokazywałby kawałek cudzego nazwiska.
      if (!spot || spot.x < EDGE || spot.x > width - EDGE) return '';
      const kind = `${id === human ? 'me' : ''}${boss ? ' boss' : ''}${secret ? ' secret' : ''}`;
      return `<span class="${kind}" style="--c:${GENERALS[cast[id]!]!.uniform};transform:translate(${spot.x.toFixed(1)}px,${spot.y.toFixed(1)}px) translate(-50%,-100%)"><b>${boss ? EYE : ''}${plain(name(id))}</b>${over ? `<em class="${p.gained ? '' : 'none'}">+${p.gained}</em>` : ''}</span>`;
    }).join('');

    const thief = !seeks && !over && me.foundAt < 0;
    this.marks(state, human, world, thief);
    this.find('.ways').innerHTML = thief && me.loot.length ? this.ways(state, human, world) : '';
    this.aim(state, human, seeks, world);
    this.gear(state, human, seeks);
    this.noises(world, now);

    this.popups = this.popups.filter((p) => now - p.since < 1100);
    this.find('.pops').innerHTML = this.popups.map((p) => {
      const t = (now - p.since) / 1100;
      const spot = world.spot(p.x, p.y, p.up + t * 0.7);
      return spot ? `<b class="${p.kind}" style="transform:translate(${spot.x.toFixed(1)}px,${spot.y.toFixed(1)}px) translate(-50%,-50%);opacity:${Math.min(1, 2.4 - t * 2.4).toFixed(2)}">${p.text}</b>` : '';
    }).join('');
    this.find('.sights').classList.toggle('wait', state.tick < me.readyAt);
  }

  private put(name: string, text: string): void {
    const element = this.find(name);
    if (element.textContent !== text) element.textContent = text;
  }

  /** Ile czego powinno tu stać. Rozstrzelane graty są skreślane, żeby dalej dało się liczyć. */
  private write(state: JunkState, on: boolean, big: boolean): void {
    const list = this.find('.list');
    list.hidden = !on;
    list.classList.toggle('whole', big);
    const key = state.stash + state.gone.length;
    if (!on || key === this.listed) return;
    this.listed = key;
    const { things } = stashOf(state.stash);
    const counts = countsOf(state.stash);
    list.querySelector('ul')!.innerHTML = KINDS.flatMap((k, kind) => {
      if (!counts[kind]![1]) return [];
      const left = things.filter((t, i) => t.kind === kind && !state.gone.includes(i)).length;
      return [`<li><img src="${this.icons[kind]}" alt="${k.name}" width="40" height="40"><b>${left}</b></li>`];
    }).join('');
  }

  /** Łup, którego zza gratów nie widać: znaczek nad podłogą, tym większy, im bliżej. Obrazki tworzą się raz, bo nowe w każdej klatce migają. */
  private marks(state: JunkState, human: number, world: World, on: boolean): void {
    const me = state.players[human]!;
    const box = this.find('.prizes');
    const loot = on && me.loot.length < roomOf(me) ? state.loot : [];
    const key = loot.map((l) => l.kind).join('');
    if (key !== this.marked) {
      this.marked = key;
      box.innerHTML = loot.map((l) => `<i class="${l.kind === 2 ? 'big' : ''}"><img src="${this.prizes[l.kind]}" alt=""></i>`).join('');
    }
    loot.forEach((l, i) => {
      const mark = box.children[i] as HTMLElement | undefined;
      const spot = state.tick < l.at ? null : world.spot(l.x, l.y, 0.62);
      if (!mark) return;
      mark.hidden = !spot;
      if (spot) mark.style.transform = `translate(${spot.x.toFixed(1)}px,${spot.y.toFixed(1)}px) translate(-50%,-100%) scale(${Math.max(0.5, Math.min(1, 3.4 / Math.max(1, dist(me.x, me.y, l.x, l.y)))).toFixed(2)})`;
    });
  }

  /** Drogowskazy do okien. Najbliższe jest złote, a te za plecami przyklejają się do krawędzi ekranu. */
  private ways(state: JunkState, human: number, world: World): string {
    const me = state.players[human]!;
    const { innerWidth: w, innerHeight: h } = window;
    const near = exitBy(state, me.x, me.y).exit;
    return roomOfStash(state.stash).exits.map((e, i) => {
      const spot = world.spot(e.x, e.y, 2.35);
      const inside = spot && spot.x > EDGE && spot.x < w - EDGE;
      if (!inside && i !== near) return '';
      const off = Math.atan2(Math.sin(world.yaw - Math.atan2(e.x - me.x, e.y - me.y)), Math.cos(world.yaw - Math.atan2(e.x - me.x, e.y - me.y)));
      const x = inside ? spot.x : off > 0 ? w - EDGE : EDGE;
      const y = inside ? Math.max(118, Math.min(h * 0.72, spot.y)) : h * 0.42;
      return `<span class="${i === near ? 'near' : ''}" style="transform:translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)">${WAY}<b>${Math.max(0, Math.round(dist(me.x, me.y, e.x, e.y) - RULES.exit.reach))} m</b></span>`;
    }).join('');
  }

  /** Co się stanie po kliknięciu: napis przy obrysowanym gracie. */
  private aim(state: JunkState, human: number, seeks: boolean, world: World): void {
    const me = state.players[human]!;
    const target = this.find('.target');
    let text = '';
    let at: { x: number; y: number; h: number } | null = null;
    if (!seeks && me.foundAt < 0 && (state.phase === 'hide' || state.phase === 'hunt') && state.tick >= Math.max(me.readyAt, me.stunUntil)) {
      const pal = palAt(state, human);
      const it = pal >= 0 ? state.players[pal]! : stashOf(state.stash).things[modelAt(state, human)];
      if (it && (pal >= 0 || it.kind !== me.kind)) [text, at] = [pal >= 0 ? TEXTS.kick : TEXTS.turnInto(nameOf(it.kind)), { x: it.x, y: it.y, h: KINDS[it.kind]!.h }];
    }
    const spot = at && world.spot(at.x, at.y, at.h + 0.12);
    target.hidden = !spot;
    if (!spot) return;
    if (target.textContent !== text) target.textContent = text;
    target.style.transform = `translate(${spot.x.toFixed(1)}px,${spot.y.toFixed(1)}px) translate(-50%,-100%)`;
  }

  /** Co się niesie, gwizd i ostrzeżenie, gdy za długo się stoi. */
  private gear(state: JunkState, human: number, seeks: boolean): void {
    const me = state.players[human]!;
    const gear = this.find('.gear');
    gear.hidden = seeks || state.phase !== 'hunt' || me.foundAt >= 0;
    if (gear.hidden) return;
    const left = Math.max(0, me.nextNoise - state.tick) / TICKS_PER_SECOND;
    this.put('.self b', `${Math.ceil(left)} s`);
    this.find('.self').classList.toggle('soon', left < 3);
    const ready = state.tick >= me.noiseAt + RULES.noise.again;
    const near = seekersOf(state).some((boss) => dist(me.x, me.y, state.players[boss]!.x, state.players[boss]!.y) < RULES.noise.near);
    const sing = this.find('.sing');
    sing.classList.toggle('ready', ready);
    sing.classList.toggle('near', ready && near);
    this.put('.sing small', ready && near ? TEXTS.near : TEXTS.whistle);
    const pockets = Array.from({ length: roomOf(me) }, (_, i) => (me.loot[i] === undefined ? '<i></i>' : `<i class="on"><img src="${this.prizes[me.loot[i]!]}" alt=""></i>`)).join('');
    if (pockets === this.pockets) return;
    this.pockets = pockets;
    this.find('.loot span').innerHTML = pockets;
  }

  private noises(world: World, now: number): void {
    this.heard = this.heard.filter((h) => now - h.since < SHOWN);
    this.find('.noises').innerHTML = this.heard.map((h) => {
      const t = (now - h.since) / SHOWN;
      const { innerWidth: w, innerHeight: height } = window;
      let off = Math.atan2(Math.sin(world.yaw - h.angle), Math.cos(world.yaw - h.angle));
      const half = Math.atan(Math.tan((33 * Math.PI) / 180) * (w / height)) - 0.12;
      const side = off > half ? 1 : off < -half ? -1 : 0;
      off = Math.max(-half, Math.min(half, off));
      const x = w / 2 + (Math.tan(off) / Math.tan(half + 0.12)) * (w / 2);
      return `<i class="${side ? (side > 0 ? 'right' : 'left') : ''}" style="transform:translate(${x.toFixed(0)}px,${(height * 0.36).toFixed(0)}px) translate(-50%,-50%) scale(${(0.4 + h.loud * 0.9 + Math.sin(t * 18) * 0.05).toFixed(2)});opacity:${(Math.min(1, 2.2 - t * 2.2) * Math.min(1, 0.45 + h.loud)).toFixed(2)}">${NOTE}</i>`;
    }).join('');
  }
}
