import { GENERALS } from '../../data/generals.ts';
import { plain } from '../../ui/plain.ts';
import { PRANKS } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { bombAt, canPrank, isBusy, partsOf, secondsOf, solvedOf } from '../sim/bomb.ts';
import { manualOf } from '../sim/make.ts';
import type { BombState } from '../sim/types.ts';
import type { Controls } from './controls.ts';
import { pageHtml } from './manual.ts';
import { frame, type World } from './world.ts';

const ARROW = '<svg viewBox="0 0 24 24"><path d="M15 3L6 12l9 9" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** Instrukcja, psikusy, tabliczki rywali i strzałki do obracania bomby. */
export class Hud {
  private readonly root: HTMLElement;
  private readonly controls: Controls;
  private readonly find: (name: string) => HTMLElement;
  private keys: Record<string, string> = {};
  private stamped = 0;

  constructor(root: HTMLElement, controls: Controls) {
    this.root = root;
    this.controls = controls;
    root.innerHTML = `
      <div class="plates"></div>
      <button class="spin back" type="button" data-spin="-1">${ARROW}<kbd>A</kbd></button>
      <button class="spin" type="button" data-spin="1">${ARROW}<kbd>D</kbd></button>
      <p class="stamp" hidden></p>
      <p class="loss" hidden>${TEXTS.loss}</p>
      <div class="pranks"></div>
      <div class="book">
        <button class="home" type="button">${TEXTS.contents}</button>
        <article></article>
        <button class="leaf back" type="button" data-leaf="-1">${ARROW}<kbd>Q</kbd></button>
        <button class="leaf" type="button" data-leaf="1">${ARROW}<kbd>E</kbd></button>
      </div>
      <div class="dark"></div>
      <div class="soot"></div>`;
    this.find = (name) => this.root.querySelector<HTMLElement>(name)!;
    root.addEventListener('pointerdown', (e) => {
      const it = (e.target as HTMLElement).closest<HTMLElement>('button');
      if (!it || !controls.active) return;
      const { spin, leaf, page, prank } = it.dataset;
      if (spin) controls.turn(Number(spin));
      if (leaf) controls.leaf(Number(leaf));
      if (page) controls.open(Number(page));
      if (prank) controls.what = Number(prank);
      if (it.classList.contains('home')) controls.open(0);
    });
  }

  reset(): void {
    this.keys = {};
    this.stamped = 0;
    this.find('.stamp').hidden = this.find('.loss').hidden = true;
  }

  stamp(text: string, kind: 'good' | 'bad', now: number): void {
    const stamp = this.find('.stamp');
    stamp.hidden = false;
    stamp.className = `stamp ${kind}`;
    stamp.textContent = text;
    this.stamped = now + 1500;
  }

  /** Zabrany czas ucieka z budzika. */
  lose(): void {
    const loss = this.find('.loss');
    loss.hidden = true;
    void loss.offsetWidth;
    loss.hidden = false;
  }

  private fill(name: string, html: string): boolean {
    if (this.keys[name] === html) return false;
    this.keys[name] = html;
    this.find(name).innerHTML = html;
    return true;
  }

  update(state: BombState, human: number, cast: readonly number[], world: World, now: number): void {
    const name = (id: number) => plain(GENERALS[cast[id]!]!.name);
    const me = state.players[human]!;
    const size = `${innerWidth} ${innerHeight}`;
    if (this.keys.size !== size) {
      this.keys.size = size;
      const { left, right, crowd } = frame(innerWidth, innerHeight);
      for (const [key, value] of Object.entries({ left, right, crowd })) this.root.parentElement!.style.setProperty(`--${key}`, `${value}px`);
    }
    if (now > this.stamped) this.find('.stamp').hidden = true;
    const busy = isBusy(state, human);
    this.root.classList.toggle('idle', !busy);

    this.plates(state, human, cast, world, name);
    this.book(state, human, world, name);
    const { what } = this.controls;
    this.fill('.pranks', `<h3>${TEXTS.pranks}<span>${me.charges}</span></h3>${PRANKS.map((_, i) => `<button type="button" data-prank="${i}" class="${i === what ? 'on' : ''}"><kbd>${i + 1}</kbd>${TEXTS.prankNames[i]}</button>`).join('')}<p>${me.charges ? TEXTS.prankHow : TEXTS.prankNone}</p>`);
    this.find('.pranks').classList.toggle('none', !me.charges);

    const dark = this.find('.dark');
    dark.classList.toggle('on', state.tick < me.darkUntil && state.phase === 'play');
    dark.style.setProperty('--x', `${world.pointer.x}px`);
    dark.style.setProperty('--y', `${world.pointer.y}px`);
    this.find('.soot').classList.toggle('on', me.sooty);
  }

  private book(state: BombState, human: number, world: World, name: (id: number) => string): void {
    const me = state.players[human]!;
    const manual = manualOf(state.seed);
    const { page } = world.grip;
    const torn = me.torn === page;
    const thief = this.thief;
    const html = torn
      ? `<div class="torn"><b>${thief >= 0 ? TEXTS.torn(name(thief)) : ''}</b><span>${TEXTS.tornBack(Math.ceil((me.tornUntil - state.tick) / 60))}</span></div>`
      : pageHtml(manual[page]!, page, state.seed);
    const book = this.find('.book');
    const before = this.keys.page;
    this.keys.page = String(page);
    if (this.fill('.book article', html) && before !== undefined && before !== String(page)) {
      // Kartka przewraca się w tę stronę, w którą się idzie.
      const article = this.find('.book article');
      article.classList.remove('next', 'prev');
      void article.offsetWidth;
      article.classList.add(page > Number(before) ? 'next' : 'prev');
    }
    book.classList.toggle('ripped', torn);
    book.classList.toggle('mended', !torn && this.mended === page);
    this.find('.leaf.back').classList.toggle('off', page === 0);
    this.find('.leaf:not(.back)').classList.toggle('off', page === manual.length - 1);
    this.find('.home').classList.toggle('off', page === 0);
  }
  /** Kto wyrwał stronę i która wróciła sklejona taśmą. */
  thief = -1;
  mended = -1;

  private plates(state: BombState, human: number, cast: readonly number[], world: World, name: (id: number) => string): void {
    const { x, y } = world.pointer;
    const hover = world.whoAt(x, y);
    this.fill('.plates', state.players.map((p, id) => {
      if (id === human) return '';
      const parts = partsOf(bombAt(state, id));
      const seconds = secondsOf(p.fuse);
      const lamps = Array.from({ length: parts }, (_, i) => `<i class="${i < solvedOf(p) ? 'on' : ''}"></i>`).join('');
      const aim = id === hover && state.players[human]!.charges > 0;
      const can = aim && canPrank(state, human, id);
      let line = `<span class="lamps">${lamps}</span><strong class="${seconds <= 10 ? 'late' : ''}">${clock(seconds)}</strong>`;
      if (p.sooty) line = TEXTS.sooty;
      else if (p.wait) line = p.solved ? TEXTS.defused : TEXTS.waiting;
      else if (state.tick < p.darkUntil) line = TEXTS.dark;
      else if (p.torn >= 0 && p.torn === p.page) line = TEXTS.search;
      if (aim && !p.wait) line = can ? TEXTS.prankShort[this.controls.what]! : TEXTS.safe;
      const classes = [p.sooty ? 'sooty' : '', p.wait && p.solved && !p.sooty ? 'done' : '', can ? 'aim' : ''].filter(Boolean).join(' ');
      return `<div data-id="${id}" class="${classes}" style="--c:${GENERALS[cast[id]!]!.uniform}"><b>${name(id)}</b><p>${line}</p></div>`;
    }).join(''));
    for (const plate of this.find('.plates').children as unknown as HTMLElement[]) {
      const at = world.plate(Number(plate.dataset.id));
      // Tabliczki przy brzegu nie wychodzą za ekran.
      const half = plate.offsetWidth / 2 + 6;
      plate.style.translate = `calc(${Math.max(half, Math.min(innerWidth - half, at.x)).toFixed(1)}px - 50%) ${at.y.toFixed(1)}px`;
    }
  }
}
