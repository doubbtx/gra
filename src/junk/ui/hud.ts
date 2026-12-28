import { GENERALS } from '../../data/generals.ts';
import { plain } from '../../ui/plain.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { nameOf, TEXTS } from '../data/texts.ts';
import { KINDS } from '../data/things.ts';
import { footAt, isHidden, modelAt, seekerOf } from '../sim/junk.ts';
import { dist, stashOf } from '../sim/stash.ts';
import type { JunkState } from '../sim/types.ts';
import type { World } from './world.ts';

type Popup = { text: string; kind: string; x: number; y: number; up: number; since: number };
/** Usłyszany hałas: kierunek, a nie miejsce, i jak głośno. */
type Heard = { angle: number; loud: number; since: number };

const NOTE = '<svg viewBox="0 0 24 24"><path d="M9 4.500v10.200A3.600 3.600 0 1 0 11.300 18V8.300l7-1.600v6A3.600 3.600 0 1 0 20.600 16V2z" fill="currentColor"/></svg>';
const EYE = '<svg viewBox="0 0 24 24"><path d="M10 3a7 7 0 1 0 4.200 12.600l5 5 2.100-2.100-5-5A7 7 0 0 0 10 3zm0 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8z" fill="currentColor"/></svg>';
const SHOWN = 1500;

/** Celownik, spis z natury, hałasy, podpisy nad głowami i pasek gwizdu. */
export class Hud {
  private readonly find: (name: string) => HTMLElement;
  private readonly icons: readonly string[];
  private popups: Popup[] = [];
  private heard: Heard[] = [];
  private listed = -1;

  constructor(root: HTMLElement, icons: readonly string[]) {
    this.icons = icons;
    root.innerHTML = `
      <div class="frame"><p>${TEXTS.photo}</p></div>
      <div class="tags"></div>
      <div class="sights"><i></i><i></i><i></i><i></i></div>
      <div class="noises"></div>
      <div class="target"></div>
      <div class="pops"></div>
      <div class="list"><h2>${TEXTS.list}</h2><ul></ul></div>
      <div class="state"><b></b><span></span></div>
      <div class="gear"><p class="self"><small>${TEXTS.self}</small><b></b></p><p class="sing"><kbd>Spacja</kbd><small></small></p></div>`;
    this.find = (name) => root.querySelector<HTMLElement>(name)!;
  }

  reset(): void {
    this.popups = [];
    this.heard = [];
    this.listed = -1;
  }

  /** Napis, który unosi się znad miejsca w magazynie. */
  pop(text: string, x: number, y: number, up: number, kind: string, now: number): void {
    this.popups.push({ text, kind, x, y, up, since: now });
  }

  /** Kwatermistrz słyszy tylko, skąd mniej więcej dobiega hałas. */
  hear(state: JunkState, x: number, y: number, now: number): void {
    const me = state.players[seekerOf(state)]!;
    const far = dist(me.x, me.y, x, y);
    this.heard.push({ angle: Math.atan2(x - me.x, y - me.y) + (Math.random() - 0.5) * 0.4, loud: Math.max(0.35, 1 - far / 16), since: now });
  }

  /** Lupa przy tym, kto teraz szuka. */
  static badge(state: JunkState, player: number): string {
    return player === seekerOf(state) ? `<i class="role">${EYE}</i>` : '';
  }

  update(state: JunkState, human: number, cast: readonly number[], world: World, now: number): void {
    const me = state.players[human]!;
    const seeker = seekerOf(state);
    const seeks = human === seeker;
    const { phase } = state;
    const name = (id: number) => GENERALS[cast[id]!]!.name;
    const photo = seeks && phase === 'hide';
    this.find('.frame').hidden = !photo;
    this.find('.sights').hidden = !(seeks && phase === 'hunt');
    this.write(state, seeks && (phase === 'hide' || phase === 'hunt'), photo);

    const hidden = state.players.filter((_, id) => isHidden(state, id)).length;
    this.put('.state b', TEXTS.round(state.round + 1, state.players.length));
    this.put('.state span', phase === 'hunt' ? TEXTS.hidden(hidden) : '');

    // Kwatermistrz nie widzi podpisów schowanych, a reszta tak: kopać trzeba wiedzieć kogo.
    this.find('.tags').innerHTML = photo ? '' : state.players.map((p, id) => {
      if ((id === seeker && phase === 'hide') || (id === human && seeks && phase === 'hunt')) return '';
      const over = phase === 'show' || phase === 'over';
      const secret = isHidden(state, id) && !over;
      if (seeks && secret) return '';
      if (!over && !world.sees(state, p.x, p.y)) return '';
      const spot = world.spot(p.x, p.y, secret ? KINDS[p.kind]!.h + 0.22 : 2.35);
      if (!spot) return '';
      const kind = `${id === human ? 'me' : ''}${id === seeker ? ' boss' : ''}${secret ? ' secret' : ''}`;
      return `<span class="${kind}" style="--c:${GENERALS[cast[id]!]!.uniform};transform:translate(${spot.x.toFixed(1)}px,${spot.y.toFixed(1)}px) translate(-50%,-100%)"><b>${id === seeker ? EYE : ''}${plain(name(id))}</b>${over ? `<em class="${p.gained ? '' : 'none'}">+${p.gained}</em>` : ''}</span>`;
    }).join('');

    this.aim(state, human, seeks, world);
    this.whistle(state, human, seeks);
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

  /** Ile czego powinno stać w magazynie. Rozstrzelane graty są skreślane, żeby dalej dało się liczyć. */
  private write(state: JunkState, on: boolean, big: boolean): void {
    const list = this.find('.list');
    list.hidden = !on;
    list.classList.toggle('whole', big);
    const key = state.stash + state.gone.length;
    if (!on || key === this.listed) return;
    this.listed = key;
    const { things } = stashOf(state.stash);
    list.querySelector('ul')!.innerHTML = KINDS.map((k, kind) => {
      const left = things.filter((t, i) => t.kind === kind && !state.gone.includes(i)).length;
      return `<li><img src="${this.icons[kind]}" alt="${k.name}" width="40" height="40"><b>${left}</b></li>`;
    }).join('');
  }

  /** Co się stanie po kliknięciu: napis przy obrysowanym gracie. */
  private aim(state: JunkState, human: number, seeks: boolean, world: World): void {
    const me = state.players[human]!;
    const target = this.find('.target');
    let text = '';
    let at: { x: number; y: number; h: number } | null = null;
    if (!seeks && (state.phase === 'hide' || state.phase === 'hunt') && state.tick >= Math.max(me.readyAt, me.stunUntil)) {
      const { things } = stashOf(state.stash);
      if (me.foundAt >= 0) {
        const { thing, whom } = footAt(state, human);
        const it = whom >= 0 ? state.players[whom]! : things[thing];
        if (it) [text, at] = [TEXTS.kick, { x: it.x, y: it.y, h: KINDS[it.kind]!.h }];
      } else {
        const like = modelAt(state, human);
        const it = things[like];
        if (it && it.kind !== me.kind) [text, at] = [TEXTS.turnInto(nameOf(it.kind)), { x: it.x, y: it.y, h: KINDS[it.kind]!.h }];
      }
    }
    const spot = at && world.spot(at.x, at.y, at.h + 0.12);
    target.hidden = !spot;
    if (!spot) return;
    if (target.textContent !== text) target.textContent = text;
    target.style.transform = `translate(${spot.x.toFixed(1)}px,${spot.y.toFixed(1)}px) translate(-50%,-100%)`;
  }

  private whistle(state: JunkState, human: number, seeks: boolean): void {
    const me = state.players[human]!;
    const gear = this.find('.gear');
    gear.hidden = seeks || state.phase !== 'hunt' || me.foundAt >= 0;
    if (gear.hidden) return;
    const seeker = state.players[seekerOf(state)]!;
    const left = Math.max(0, me.nextNoise - state.tick) / TICKS_PER_SECOND;
    this.put('.self b', `${Math.ceil(left)} s`);
    this.find('.self').classList.toggle('soon', left < 2.5);
    const ready = state.tick >= me.noiseAt + RULES.noise.again;
    const near = dist(me.x, me.y, seeker.x, seeker.y) < RULES.noise.near;
    const sing = this.find('.sing');
    sing.classList.toggle('ready', ready);
    sing.classList.toggle('near', ready && near);
    this.put('.sing small', ready && near ? TEXTS.near : TEXTS.whistle);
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
      return `<i class="${side ? (side > 0 ? 'right' : 'left') : ''}" style="transform:translate(${x.toFixed(0)}px,${(height * 0.36).toFixed(0)}px) translate(-50%,-50%) scale(${(0.55 + h.loud * 0.75 + Math.sin(t * 18) * 0.05).toFixed(2)});opacity:${Math.min(1, 2.2 - t * 2.2).toFixed(2)}">${NOTE}</i>`;
    }).join('');
  }
}
