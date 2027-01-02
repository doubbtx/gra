import { GENERALS } from '../../data/generals.ts';
import { plain } from '../../ui/plain.ts';
import { RULES } from '../data/rules.ts';
import { cells, fieldOf, TEXTS } from '../data/texts.ts';
import { far, isUp, placesOf, pointsAt, replayAt } from '../sim/fog.ts';
import type { FogState, GameEvent } from '../sim/types.ts';
import { Chart } from './chart.ts';
import type { Ears, Mark } from './ears.ts';
import type { World } from './world.ts';

/** To, co teraz najpilniejsze. Złoty każe coś zrobić, czerwony ostrzega. */
export type Sign = { text: string; tone: 'gold' | 'hot' };
export function signOf(state: FogState, human: number): Sign | null {
  const p = state.players[human]!;
  const { tick } = state;
  if (state.phase === 'ready') return { text: TEXTS.here(fieldOf(p)), tone: 'gold' };
  if (state.phase !== 'fight') return null;
  if (!isUp(p)) return { text: TEXTS.down(Math.ceil((p.backAt - tick) / 60)), tone: 'hot' };
  const shell = state.flights.some((f) => f.what === 'shell' && f.by !== human && f.land - tick < RULES.shell.whistle && far({ x: f.toX, y: f.toY }, p) < RULES.blast.hear);
  if (shell) return { text: p.load || p.to >= 0 ? TEXTS.shellLoad : TEXTS.shell, tone: 'hot' };
  if (p.sneezeAt - tick < RULES.sneeze.warn && p.sneezeAt > tick) return { text: TEXTS.sneeze(Math.ceil((p.sneezeAt - tick) / 60)), tone: 'gold' };
  return null;
}

/** Jak długo na liście stoi ten, kto nie odbiera. */
const CALL = 6 * 60;
type Row = { html: string; at: number };

/** Celownik, liczniki błysków na horyzoncie, mapa, telefon i odtajnione akta. */
export class Hud {
  private readonly heads: readonly string[];
  private readonly find: (name: string) => HTMLElement;
  private readonly map: Chart;
  private readonly big: Chart;
  private keys: Record<string, string> = {};
  private calls: { who: number; at: number }[] = [];
  private faces: HTMLImageElement[] = [];
  /** Zdarzenia z powtórki, w których gracz brał udział. */
  private news: Row[] = [];
  private from = 0;

  constructor(root: HTMLElement, heads: readonly string[]) {
    this.heads = heads;
    root.innerHTML = `
      <div class="night">
        <div class="horizon"></div>
        <div class="sight"><i class="ring"></i><i class="bore"></i><b class="reach"></b></div>
        <p class="sign" hidden></p>
        <ul class="calls"></ul>
        <div class="gun"></div>
        <figure class="map"><figcaption>${TEXTS.map}</figcaption><canvas></canvas></figure>
        <div class="blink"></div>
      </div>
      <section class="files" hidden>
        <header><h2>${TEXTS.files.title}</h2><b class="hour"></b></header>
        <canvas></canvas>
        <aside><ol class="table"></ol><ul class="news"></ul><div class="sum" hidden></div></aside>
      </section>`;
    this.find = (name) => root.querySelector<HTMLElement>(name)!;
    this.map = new Chart(root.querySelector<HTMLCanvasElement>('.map canvas')!);
    this.big = new Chart(root.querySelector<HTMLCanvasElement>('.files canvas')!);
  }

  reset(): void {
    Object.assign(this, { keys: {}, calls: [], news: [], from: 0, faces: [] });
    this.find('.files').hidden = true;
  }

  private fill(name: string, html: string): void {
    if (this.keys[name] === html) return;
    this.keys[name] = html;
    this.find(name).innerHTML = html;
  }

  onEvents(events: readonly GameEvent[], state: FogState): void {
    for (const e of events) if (e.type === 'silent') this.calls.push({ who: e.on, at: state.tick });
    this.calls = this.calls.filter((call) => state.tick - call.at < CALL).slice(-4);
  }

  update(state: FogState, human: number, cast: readonly number[], world: World, ears: Ears, want: { x: number; y: number; reach: number }, alpha: number, time: number): void {
    const files = state.phase === 'files' || state.phase === 'over';
    this.find('.night').hidden = files;
    this.find('.files').hidden = !files;
    if (files) return this.replay(state, human, cast, alpha);
    const me = state.players[human]!;
    const up = isUp(me);
    const fight = state.phase === 'fight';
    this.horizon(state, world, ears.shown);

    // Środek to miejsce, które wskazuje mysz. Kropka to lufa: goni środek i na nim siada.
    const sight = this.find('.sight');
    sight.hidden = !up || state.phase === 'calm';
    const aim = world.bearing({ x: me.dx, y: me.dy });
    const off = { x: aim.side ? aim.side * 260 : Math.max(-260, Math.min(260, aim.x - innerWidth / 2)), y: Math.max(-120, Math.min(120, (want.reach - me.reach) * 46)) };
    const set = Math.abs(off.x) < 9 && Math.abs(off.y) < 5;
    sight.style.top = `${Math.round(aim.y)}px`;
    sight.className = `sight ${set && !me.load && me.to < 0 ? 'set' : ''}`;
    this.find('.bore').style.translate = `calc(${Math.round(off.x)}px - 50%) calc(${Math.round(off.y)}px - 50%)`;
    this.fill('.reach', `${cells(want.reach)}<small>${TEXTS.cellsShort}</small>`);

    const sign = signOf(state, human);
    const box = this.find('.sign');
    box.hidden = !sign;
    if (sign) {
      box.className = `sign ${sign.tone}`;
      this.fill('.sign', sign.text);
    }
    this.fill('.calls', this.calls.map(({ who }) => `<li><img src="${this.heads[cast[who]!]}" alt=""><span><b>${plain(GENERALS[cast[who]!]!.name)}</b><small>${TEXTS.silent}</small></span></li>`).join(''));
    const gun = this.find('.gun');
    gun.hidden = !up || state.phase === 'calm';
    if (!gun.hidden) this.fill('.gun', this.actions(me, fight));
    // Chwila ciemności, zanim stanie się przy nowym dziale.
    this.find('.blink').style.opacity = String(up ? 0 : Math.max(0, 1 - (me.backAt - state.tick - alpha) / 24));
    this.map.live(state, human, ears, { x: want.x * want.reach, y: want.y * want.reach }, this.width(state), time);
  }

  /** Mapa jest duża, bo patrzy się na nią cały czas, ale nie większa niż dwie piąte ekranu. */
  private width(state: FogState): number {
    return Math.round(Math.min(innerWidth * 0.37, innerHeight * 0.52 * (state.w / state.h)));
  }

  private horizon({ tick }: FogState, world: World, marks: readonly Mark[]): void {
    // Te spoza kadru stoją na brzegu jeden pod drugim, a w kadrze liczniki, które by się zasłoniły, idą piętro wyżej.
    const count = { '-1': 0, '1': 0 };
    const taken: { x: number; y: number }[] = [];
    const rows = marks.map((mark) => {
      const { x, y, side } = world.bearing(mark.way);
      const heard = mark.heard > 0;
      const text = mark.kind === 'sneeze' ? `${TEXTS.apsik} ${cells(mark.d)}` : cells(heard ? mark.d : (tick - mark.at) / 60);
      const fresh = heard && tick - mark.heard < 24;
      const row = side ? count[side as -1 | 1]++ : 0;
      const place = { x, y: side ? y + 8 + row * 38 : y - 74 };
      if (!side) while (taken.some((other) => Math.abs(other.x - x) < (mark.kind === 'sneeze' ? 110 : 68) && Math.abs(other.y - place.y) < 34)) place.y -= 36;
      if (!side) taken.push(place);
      return { ...place, side, html: `<b class="${heard ? 'heard' : ''} ${fresh ? 'fresh' : ''} ${side < 0 ? 'left' : side ? 'right' : ''}">${side < 0 ? '◀ ' : ''}${text}${side > 0 ? ' ▶' : ''}</b>`, show: row < 4, fade: heard ? 1 - ((tick - mark.heard) / 300) * 0.55 : 1 };
    }).filter((row) => row.show);
    this.fill('.horizon', rows.map((row) => row.html).join(''));
    const all = this.find('.horizon').children;
    rows.forEach(({ x, y, side, fade }, i) => {
      const el = all[i] as HTMLElement;
      el.style.translate = side ? `calc(${side < 0 ? '12px' : `${innerWidth - 12}px - 100%`}) ${Math.round(y)}px` : `calc(${Math.round(x)}px - 50%) ${Math.round(y)}px`;
      el.style.opacity = String(fade);
    });
  }

  private actions(me: FogState['players'][number], fight: boolean): string {
    const loading = me.load > 0;
    const busy = me.to >= 0;
    const done = Math.round((1 - me.load / RULES.shell.load) * 50) * 2;
    const act = (on: boolean, key: string, text: string, bar = '') => `<p class="act ${on ? 'on' : 'off'}"${bar}><kbd>${key}</kbd><span>${text}</span></p>`;
    return act(fight && !loading && !busy, 'LPM', busy ? TEXTS.pushing : loading ? TEXTS.load : TEXTS.ready, loading ? ` style="--done:${done}%"` : '')
      + act(fight && !loading && !busy, 'WSAD', TEXTS.push)
      + act(fight && me.crackers > 0, 'PPM', me.crackers ? `${TEXTS.cracker}${me.crackers > 1 ? ` ×${me.crackers}` : ''}` : TEXTS.noCracker);
  }

  /** Odtajnione akta: cała walka jeszcze raz, teraz z nazwiskami. */
  private replay(state: FogState, human: number, cast: readonly number[], alpha: number): void {
    const name = (id: number) => plain(GENERALS[cast[id]!]!.name);
    const at = replayAt(state, state.phase === 'over' ? 0 : alpha);
    if (!this.faces.length) {
      this.from = replayAt({ ...state, tick: state.phaseAt });
      this.faces = cast.map((general) => Object.assign(new Image(), { src: this.heads[general]! }));
    }
    const room = Math.min(innerWidth * 0.69, (innerHeight - 150) * (state.w / state.h));
    this.big.files(state, human, at, cast.map((general) => GENERALS[general]!.uniform), this.faces, Math.round(room));
    this.fill('.hour', TEXTS.files.clock(Math.max(0, Math.round((at - state.fightAt) / 60))));
    const points = pointsAt(state, at);
    const order = points.map((_, id) => id).sort((a, b) => points[b]! - points[a]! || a - b);
    this.fill('.table', order.map((id) => `<li class="${id === human ? 'me' : ''}" style="--c:${GENERALS[cast[id]!]!.uniform}"><img src="${this.heads[cast[id]!]}" alt=""><span>${name(id)}</span><b>${String(points[id]).replace('-', '−')}</b></li>`).join(''));
    this.find('.table').classList.toggle('tight', cast.length > 9);

    const { files } = TEXTS;
    for (const shot of state.shots) {
      if (shot.land > this.from && shot.land <= at && shot.on >= 0) {
        if (shot.on === human) this.news.push({ at: shot.land, html: `<li class="bad">${shot.by === human ? files.self : files.hitMe(name(shot.by))}</li>` });
        else if (shot.by === human) this.news.push({ at: shot.land, html: `<li class="good">${files.hit(name(shot.on))} <b>+${RULES.points.kill}</b></li>` });
      }
      if (shot.at > this.from && shot.at <= at && shot.lure >= 0) {
        if (shot.lure === human) this.news.push({ at: shot.at, html: `<li class="good">${files.fooled(name(shot.by))} <b>+${RULES.points.fooled}</b></li>` });
        else if (shot.by === human) this.news.push({ at: shot.at, html: `<li>${files.fell(name(shot.lure))}</li>` });
      }
    }
    this.from = at;
    const end = state.phase === 'over' || state.tick - state.phaseAt >= RULES.replay;
    const sum = this.find('.sum');
    sum.hidden = !end;
    this.find('.news').hidden = end;
    if (end) this.fill('.sum', this.verdict(state, human, name));
    else this.fill('.news', this.news.slice(-4).map((row) => row.html).join(''));
  }

  /** Puenta: kogo się trafiało, kto trafiał i ile pocisków poszło w trawę. */
  private verdict(state: FogState, human: number, name: (id: number) => string): string {
    const { files } = TEXTS;
    const tally = (list: readonly number[]) => {
      const count = new Map<number, number>();
      for (const id of list) count.set(id, (count.get(id) ?? 0) + 1);
      return [...count].sort((a, b) => b[1] - a[1]).map(([id, n]) => [name(id), n] as const);
    };
    const got = tally(state.shots.filter((s) => s.by === human && s.on >= 0 && s.on !== human).map((s) => s.on));
    const by = tally(state.shots.filter((s) => s.on === human && s.by !== human).map((s) => s.by));
    const waste = state.shots.filter((s) => s.by === human && s.on < 0).length;
    const top = placesOf(state).indexOf(1);
    const best = state.players.reduce((a, p, id) => (p.kills > state.players[a]!.kills ? id : a), top);
    return `<dl><dt class="good">${files.got}</dt><dd>${got.length ? files.list(got) : files.nobody}</dd><dt class="bad">${files.gotBy}</dt><dd>${by.length ? files.list(by) : files.nobodyBy}</dd></dl><p>${files.shots(waste)}</p><p>${files.best(name(best))}</p>`;
  }
}
