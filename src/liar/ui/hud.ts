import { GENERALS } from '../../data/generals.ts';
import { plain } from '../../ui/plain.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { canCall, canDoubt, canKick, canLay, judgeOf, claimed, fits, isHere, isShowing, lastLay } from '../sim/liar.ts';
import type { Seen } from '../sim/types.ts';
import type { Controls } from './controls.ts';
import type { World } from './world.ts';

const BOOT = '<svg viewBox="0 0 24 24"><path d="M7 2h8v8l5 3.500c2 1.400 2 6 0 6H7zM5 21.500h16" fill="currentColor" stroke="currentColor" stroke-width="1.600" stroke-linejoin="round" stroke-linecap="round"/></svg>';

/** Bęben od tyłu: ile komór już kliknęło. */
function drum(pulls: number, out: boolean): string {
  const holes = Array.from({ length: RULES.chambers }, (_, i) => {
    const a = (i * Math.PI) / 3 - Math.PI / 2;
    const [x, y] = [20 + Math.cos(a) * 10.5, 20 + Math.sin(a) * 10.5].map((v) => v.toFixed(1));
    return `<circle cx="${x}" cy="${y}" r="4.300" class="${i < pulls ? (out && i === pulls - 1 ? 'shot' : 'used') : ''}"/>`;
  });
  return `<svg class="drum" viewBox="0 0 40 40"><circle class="steel" cx="20" cy="20" r="18"/>${holes.join('')}<circle class="pin" cx="20" cy="20" r="2.400"/></svg>`;
}

/** Karty na ręce, wywołany stopień, tabliczki rywali i wyrok. */
export class Hud {
  private readonly root: HTMLElement;
  private readonly pictures: readonly string[];
  private readonly controls: Controls;
  private readonly find: (name: string) => HTMLElement;
  private keys: Record<string, string> = {};
  private seats = '';

  constructor(root: HTMLElement, pictures: readonly string[], controls: Controls) {
    this.root = root;
    this.pictures = pictures;
    this.controls = controls;
    root.innerHTML = `
      <div class="claim"></div>
      <div class="plates"></div>
      <p class="stamp" hidden></p>
      <div class="left"><div class="barrel"></div><button class="call" type="button"></button></div>
      <div class="hand"></div>
      <button class="lay" type="button"></button>
      <i class="fuse" hidden><i></i></i>
      <i class="curtain"></i>`;
    this.find = (name) => this.root.querySelector<HTMLElement>(name)!;
    const slotOf = (e: Event) => Number((e.target as HTMLElement).closest<HTMLElement>('[data-slot]')?.dataset.slot ?? -1);
    this.find('.hand').addEventListener('pointerdown', (e) => {
      const slot = slotOf(e);
      if (slot >= 0) controls.toggle(slot);
    });
    this.find('.hand').addEventListener('pointerover', (e) => (controls.over = slotOf(e) + 1));
    this.find('.hand').addEventListener('pointerleave', () => (controls.over = 0));
    this.find('.lay').addEventListener('pointerdown', () => controls.lay());
    this.find('.call').addEventListener('pointerdown', () => controls.call());
  }

  reset(): void {
    this.keys = {};
    this.seats = '';
  }

  private fill(name: string, html: string): void {
    if (this.keys[name] === html) return;
    this.keys[name] = html;
    this.find(name).innerHTML = html;
  }

  update(state: Seen, human: number, cast: readonly number[], world: World): void {
    const name = (id: number) => plain(GENERALS[cast[id]!]!.name);
    const me = state.players[human]!;
    const here = isHere(me);
    const { controls } = this;
    const at = state.tick - state.phaseAt;
    const showing = isShowing(state);
    // Przesiadka: na chwilę robi się ciemno i siedzi się już z kim innym.
    const seats = state.seats.join();
    if (this.seats !== seats && this.seats) this.find('.curtain').animate([{ opacity: 1 }, { opacity: 1, offset: 0.2 }, { opacity: 0 }], 650);
    this.seats = seats;
    this.claim(state, showing, human);
    this.plates(state, human, cast, world, name, showing);
    this.stamp(state, at);
    this.root.classList.toggle('night', state.phase === 'check' && at >= RULES.check.dark && at < RULES.check.shot + 24);

    // Własne karty. Te, które pasują, mają złoty róg, a leżące odkryte widzą wszyscy.
    const dealing = state.phase === 'deal' && at < (state.past ? RULES.showTicks : 0) + 46;
    const { mask } = controls;
    const hand = this.find('.hand');
    this.fill('.hand', !here ? `<p>${me.out ? TEXTS.out : TEXTS.awayMe}</p>` : me.hand.map((card, slot) => (card < 0 ? '<span class="gone"></span>' : `<button type="button" data-slot="${slot}"><img src="${this.pictures[card]}" alt="${TEXTS.cards[card]}"><kbd>${slot + 1}</kbd></button>`)).join(''));
    hand.classList.toggle('low', here && (dealing || state.phase === 'check' || state.phase === 'done' || state.phase === 'over'));
    for (const button of hand.querySelectorAll<HTMLElement>('button')) {
      const slot = Number(button.dataset.slot);
      button.classList.toggle('on', !!(mask & (1 << slot)));
      button.classList.toggle('fits', fits(state, me.hand[slot]!));
      button.classList.toggle('bare', me.bare.some((b) => b.slot === slot));
    }

    const count = [0, 1, 2, 3, 4].filter((slot) => mask & (1 << slot)).length;
    const mine = state.turn === human && state.phase === 'turn';
    const lay = this.find('.lay');
    lay.hidden = !here;
    lay.classList.toggle('ready', mine && count > 0 && canLay(state, human));
    lay.classList.toggle('mine', mine);
    this.fill('.lay', `<b>${TEXTS.lay(count, count === 1 ? TEXTS.one[state.rank]! : TEXTS.many[state.rank]!)}</b><kbd>Enter</kbd>`);

    const last = lastLay(state);
    const call = this.find('.call');
    const can = canCall(state, human);
    const judge = judgeOf(state);
    call.hidden = !here;
    call.classList.toggle('ready', can);
    call.classList.toggle('may', canDoubt(state, human));
    call.classList.toggle('on', me.doubt && !can);
    // Kto ma kolej, ten sprawdza na własne ryzyko. Reszta może tylko zgłosić, że to ściema.
    const shout = canDoubt(state, human);
    this.fill('.call', `<b>${shout ? TEXTS.doubt : TEXTS.call}</b><span>${can ? TEXTS.callWhom(name(last!.player), last!.cards.length) : shout ? (me.doubt ? TEXTS.doubtOn : TEXTS.doubtHow) : judge >= 0 ? TEXTS.checks(name(judge)) : TEXTS.nobody}</span><kbd>Spacja</kbd>`);

    this.fill('.barrel', !here ? '' : `${drum(me.pulls, me.out)}<p><b>${TEXTS.drum}</b><span>${TEXTS.odds(RULES.chambers - me.pulls)}</span></p><p class="boot${me.kicks ? '' : ' none'}">${BOOT}<b>${TEXTS.kick}</b><span>${me.kicks ? TEXTS.kickHow : TEXTS.kickNone}</span></p>`);

    const fuse = this.find('.fuse');
    fuse.hidden = !(mine || (state.phase === 'turn' && state.turn < 0));
    const whole = state.turn < 0 ? RULES.lastTicks : state.pile.length ? RULES.turnTicks : RULES.firstTicks;
    const left = Math.max(0, Math.min(1, (state.phaseEndsAt - state.tick) / whole));
    (fuse.firstElementChild as HTMLElement).style.width = `${left * 100}%`;
    fuse.classList.toggle('late', left < 0.35);
  }

  /** Wywołany stopień i ile takich kart może naprawdę być. */
  private claim(state: Seen, showing: boolean, human: number): void {
    const laid = claimed(state);
    const cells = Array.from({ length: Math.max(state.good, laid) }, (_, i) => `<i class="${i < laid ? (i < state.good ? 'in' : 'over') : ''}"></i>`).join('');
    const many = laid > state.good;
    this.find('.claim').classList.toggle('many', many);
    this.find('.claim').hidden = showing || state.phase === 'check' || state.phase === 'done' || state.phase === 'over';
    this.fill('.claim', `<img src="${this.pictures[state.rank]}" alt=""><p>${TEXTS.claim} <b>${TEXTS.many[state.rank]}</b></p><div>${cells}</div><span>${many ? TEXTS.tooMany : state.phase === 'turn' && state.turn < 0 ? (state.closing ? TEXTS.rung : TEXTS.noCards) : TEXTS.onTable(laid, state.good)}</span>${state.phase === 'turn' && state.turn === human ? `<em>${state.phaseEndsAt - state.tick <= 300 ? TEXTS.turnEnds(Math.max(1, Math.ceil((state.phaseEndsAt - state.tick) / 60))) : TEXTS.turn}</em>` : ''}`);
  }

  private plates(state: Seen, human: number, cast: readonly number[], world: World, name: (id: number) => string, showing: boolean): void {
    const hover = world.whoAt(this.controls.pointer.x, this.controls.pointer.y);
    const last = lastLay(state);
    const { past } = state;
    this.fill('.plates', state.seats.map((id) => {
      const p = state.players[id]!;
      const mine = state.phase === 'turn' && state.turn === id;
      const boot = id === hover && canKick(state, human, id);
      let line = '';
      let kind = '';
      if (showing && past && past.pile.some((lay) => lay.player === id)) {
        const lies = past.pile.filter((lay) => lay.player === id).flatMap((lay) => lay.cards).filter((card) => !fits(past, card)).length;
        const gain = past.gains[id]!;
        line = `<strong>${gain ? `+${gain}` : '0'}</strong> ${lies ? (lies > 4 ? TEXTS.passedMany(lies) : TEXTS.passed(lies)) : TEXTS.clean}`;
        kind = lies ? 'lied' : 'pure';
      } else if (p.out || p.away) line = p.out ? TEXTS.dead : TEXTS.away;
      else if (state.tick - p.napped < RULES.napTicks) line = `<strong>−2</strong> ${TEXTS.nap}`;
      else if (last?.player === id && (state.phase === 'turn' || state.phase === 'check')) {
        line = TEXTS.laid(last.cards.length);
        kind = 'laid';
      } else if (id !== human) line = `<span class="mini">${p.hand.filter((card) => card >= 0).map(() => '<i></i>').join('')}</span>`;
      if (boot) line = TEXTS.kickThem;
      const cry = p.doubt && (state.phase === 'turn' || state.phase === 'check') ? `<u>${TEXTS.doubt}</u>` : '';
      if (id === human && !showing) return '';
      const fuse = mine ? `<em style="width:${Math.max(0, ((state.phaseEndsAt - state.tick) / (state.pile.length ? RULES.turnTicks : RULES.firstTicks)) * 100).toFixed(0)}%"></em>` : '';
      const classes = [id === human ? 'me' : '', mine ? 'now' : '', isHere(p) ? '' : 'out', kind, boot ? 'kick' : ''].filter(Boolean).join(' ');
      return `<div data-id="${id}" class="${classes}" style="--c:${GENERALS[cast[id]!]!.uniform}">${id === human || showing ? '' : drum(p.pulls, p.out)}<b>${name(id)}</b><p>${line}</p>${fuse}${cry}</div>`;
    }).join(''));
    for (const plate of this.find('.plates').children as unknown as HTMLElement[]) {
      const id = Number(plate.dataset.id);
      const { x, y } = id === human ? { x: innerWidth / 2, y: innerHeight * 0.72 } : world.plate(id, showing);
      plate.style.translate = `calc(${x.toFixed(1)}px - 50%) ${y.toFixed(1)}px`;
    }
  }

  private stamp(state: Seen, at: number): void {
    const stamp = this.find('.stamp');
    const { verdict, gun } = RULES.check;
    stamp.hidden = !(state.phase === 'check' && at >= verdict && at < gun + 6);
    if (stamp.hidden || !state.check) return;
    stamp.className = `stamp ${state.check.lie ? 'lie' : 'truth'}`;
    stamp.textContent = state.check.lie ? TEXTS.lie : TEXTS.truth;
  }
}
