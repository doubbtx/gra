import { COURSES, RULES as R } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import type { Preview } from '../sim/flight.ts';
import { type Event, type Golf, distance, exposed, missOf, safe } from '../sim/golf.ts';
import { guardView } from './world.ts';
import type { Controls } from './controls.ts';

const range = (n: number, fn: (i: number) => string) => Array.from({ length: n }, (_, i) => fn(i)).join('');
function instrument(wind: boolean) {
  const id = wind ? 'vane' : 'pressure';
  const ticks = wind ? 72 : 50;
  const angle = (i: number) => (wind ? i * 5 : -130 + i * 5.2);
  const marks = range(ticks + Number(!wind), (i) => {
    const long = wind ? i % 9 === 0 : i % 5 === 0;
    return `<path transform="rotate(${angle(i)})" d="M0 -72V${long ? -58 : -66}" stroke="#37332b" stroke-width="${long ? 3 : 1.6}"/>`;
  });
  const labels = wind ? ['N', 'E', 'S', 'W'] : ['0', '20', '40', '60', '80', '100'];
  return `<svg viewBox="-101 -101 202 202" aria-hidden="true">
 <defs>
 <linearGradient id="${id}-rim" x2="0.35" y2="1"><stop stop-color="#f8db95"/><stop offset=".2" stop-color="#b98745"/><stop offset=".48" stop-color="#6f513b"/><stop offset=".72" stop-color="#ce9751"/><stop offset="1" stop-color="#765133"/></linearGradient>
 <radialGradient id="${id}-paper"><stop stop-color="#fff7d9"/><stop offset=".82" stop-color="#f9edca"/><stop offset="1" stop-color="#c5a77d"/></radialGradient>
 </defs>
 <circle r="97" fill="url(#${id}-rim)" stroke="#251f24" stroke-width="5"/>
 <circle r="83" fill="#534132" stroke="#f8d98b" stroke-width="2"/>
 <circle r="78" fill="url(#${id}-paper)" stroke="#28222a" stroke-width="4"/>
 ${range(4, (i) => `<g transform="rotate(${45 + 90 * i}) translate(0 -89)"><circle r="4.3" fill="#f3ce85" stroke="#462f20" stroke-width="1.7"/><path d="M-3 0H3" stroke="#513d32" stroke-width="1.7"/></g>`)}
 ${wind ? '<circle r="37" fill="none" stroke="#998568"/>' + range(8, (i) => `<path transform="rotate(${45 * i})" d="M-6 0L0 -36L6 0" fill="#bcaa87"/>`) : '<g class="notch"><path d="M0 -60L-9 -82H9Z" fill="#d32e34" stroke="#3a1a1a" stroke-width="2.5"/></g>'}
 ${marks}
 ${labels
   .map((t, i) => {
     const a = ((wind ? i * 90 : angle(10 * i)) * Math.PI) / 180;
     return `<text x="${Math.sin(a) * 48}" y="${5 - Math.cos(a) * 48}" text-anchor="middle" fill="#362b2a" font-size="${wind ? 16 : 13}" font-weight="850">${t}</text>`;
   })
   .join('')}
 <g class="needle">
 ${wind ? '<path d="M-8 9L0 44L8 9" fill="#284c55"/>' : ''}
 <path d="${wind ? 'M-8 6L-5 -25H-13L0 -48L13 -25H5L8 6Z' : 'M-4 17L-1 -69L1 -69L4 17Z'}" fill="#d63423" stroke="#84261b" stroke-width="1.3"/>
 </g>
 <circle r="10" fill="#302832"/><circle r="6" fill="#dfa451"/><circle cx="-2" cy="-2" r="2" fill="#ffedb9"/>
 ${wind ? '' : '<text y="36" text-anchor="middle" font-size="13" font-weight="900" fill="#362b2a">metry</text>'}
 </svg>`;
}
const markup = `<div class="golf-pin"></div>
 <div class="golf-kit">
 <div class="golf-map"><b></b><span></span><small>Q: całe pole</small></div>
 <div class="golf-dial wind">${instrument(true)}<strong></strong></div>
 <div class="golf-dial power">${instrument(false)}<strong></strong></div>
 <div class="golf-miss" hidden><b></b><span></span></div>
 </div>
 <div class="golf-guard" hidden>
 <div class="golf-command"></div><div class="golf-status"></div>
 <div class="golf-reticle"></div>
 ${range(8, () => '<i class="golf-target" hidden></i><i class="golf-shell" hidden></i>')}
 </div>`;
/** Kąt wskazówki na tarczy z metrami. */
const turn = (metres: number) => -130 + 2.6 * Math.max(0, Math.min(100, metres));
export class Instruments {
  readonly marker: HTMLElement;
  private kit: HTMLElement;
  private guard: HTMLElement;
  private targets: NodeListOf<HTMLElement>;
  private shells: NodeListOf<HTMLElement>;
  private aim: HTMLElement;
  private status: HTMLElement;
  private command: HTMLElement;
  private wind: HTMLElement;
  private power: HTMLElement;
  private compass: SVGElement;
  private needle: SVGElement;
  private notch: SVGElement;
  private miss: HTMLElement;
  private map: HTMLElement;
  constructor(own: HTMLElement) {
    own.innerHTML = markup;
    const get = (name: string) => own.querySelector<HTMLElement>(name)!;
    this.kit = get('.golf-kit');
    this.guard = get('.golf-guard');
    this.marker = get('.golf-pin');
    this.map = get('.golf-map');
    this.wind = get('.wind strong');
    this.power = get('.power strong');
    this.compass = own.querySelector('.wind svg')!;
    this.needle = own.querySelector('.power .needle')!;
    this.notch = own.querySelector('.power .notch')!;
    this.miss = get('.golf-miss');
    this.aim = get('.golf-reticle');
    this.targets = own.querySelectorAll('.golf-target');
    this.shells = own.querySelectorAll('.golf-shell');
    this.command = get('.golf-command');
    this.status = get('.golf-status');
  }
  /** Kartka z ostatnim strzałem wisi, dopóki nie padnie następny. */
  onEvents(events: readonly Event[], s: Golf, human: number) {
    for (const e of events) {
      if (e.player !== human) continue;
      if (e.type === 'fire' || e.type === 'cup') this.miss.hidden = true;
      if ((e.type !== 'land' && e.type !== 'mud' && e.type !== 'out') || !s.players[human]!.shots) continue;
      const { along, side, wind } = missOf(s, s.players[human]!, { x: e.x!, y: e.y! });
      const [how, why] = TEXTS.miss(along, side, wind);
      this.miss.children[0]!.textContent = how;
      this.miss.children[1]!.textContent = why;
      this.miss.hidden = false;
    }
  }
  update(s: Golf, human: number, c: Controls, ahead: Preview | null) {
    const p = s.players[human]!;
    this.kit.hidden = !!p.place;
    this.guard.hidden = !p.place;
    if (s.phase === 'ready') this.miss.hidden = true;
    if (!p.place) {
      const far = distance(p, s.cup);
      this.marker.textContent = Math.round(far) + ' m';
      this.map.children[0]!.textContent = COURSES[s.plan[s.hole]!]!;
      this.map.children[1]!.textContent = TEXTS.hole(s.hole + 1, R.holes);
      const strength = Math.abs(s.wind) < 0.7 ? 0 : Math.abs(s.wind) < 1.05 ? 1 : 2;
      this.wind.textContent = TEXTS.wind[strength]!;
      this.compass.style.transform = 'rotate(' + -Math.atan2(p.dx, p.dy) + 'rad)';
      this.compass.querySelector('.needle')!.setAttribute('transform', 'rotate(' + (s.wind < 0 ? -90 : 90) + ')');
      const reach = ahead && !p.flying ? distance(p, ahead) : 0;
      this.notch.setAttribute('transform', 'rotate(' + turn(far) + ')');
      this.notch.style.display = far > 100 ? 'none' : '';
      this.needle.setAttribute('transform', 'rotate(' + turn(reach) + ')');
      this.power.textContent = reach ? Math.round(reach) + ' m' : TEXTS.to(far);
      this.power.classList.toggle('bad', !!reach && !ahead!.ok);
      return;
    }
    const { mid, height } = guardView(s);
    const position = (item: HTMLElement, x: number, y: number) => {
      item.style.left = 'calc(50% + ' + (x * 100) / height + 'vh)';
      item.style.top = 50 + ((mid - y) * 100) / height + '%';
    };
    const late = safe(s);
    const wait = Math.max(0, p.reload - s.tick);
    this.command.textContent = TEXTS.guard.place(p.place) + '. ' + (late ? TEXTS.guard.safe : TEXTS.guard.aim);
    this.status.textContent = late ? '' : (wait ? TEXTS.guard.load((wait / 60).toFixed(1).replace('.', ',')) : TEXTS.guard.shoot) + (p.moved ? '' : ', ' + TEXTS.guard.flag);
    this.status.hidden = late;
    const wide = (2 * R.flak.radius * 100) / height + 'vh';
    this.aim.style.width = wide;
    this.aim.hidden = late;
    this.aim.classList.toggle('wait', wait > 0);
    position(this.aim, c.ax, c.ay);
    this.targets.forEach((item, i) => {
      const q = s.players[i];
      item.hidden = !q || !exposed(s, q);
      if (q && !item.hidden) position(item, q.x, q.y);
    });
    this.shells.forEach((item, i) => {
      const shell = s.shells[i];
      item.hidden = !shell;
      if (!shell) return;
      item.style.width = wide;
      item.style.setProperty('--left', String((shell.at - s.tick) / R.flak.delay));
      position(item, shell.x, shell.y);
    });
  }
}
