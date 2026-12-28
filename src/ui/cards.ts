import { MINIGAMES, type MinigameKey } from '../campaign/data/minigames.ts';
import { PITCH } from '../campaign/data/texts.ts';
import type { Difficulty } from '../data/bots.ts';
import { GENERALS } from '../data/generals.ts';
import { TEXTS as COMMON } from '../data/texts.ts';
import { photoOf } from '../game/photos.ts';
import type { Portraits } from './figure.ts';
import { lastPhoto } from './film.ts';
import { plain } from './plain.ts';
import { podium, stopPodium } from './podium.ts';
import { Synth } from './synth.ts';

export type Choice = { general: number; difficulty: Difficulty };
export type CardHandlers = { onPlay: () => void; onMenu: () => void; onLeave: () => void; onResume: () => void; onChoice: () => void };

/** Wyniki: miejsca, własne kolumny minigry i ich zawartość dla każdego gracza. Ostatnia kolumna to punkty. */
export type Results = {
  places: readonly number[];
  points: readonly number[];
  columns: readonly string[];
  cells: (player: number) => readonly (string | number)[];
  /** Nazwa ostatniej kolumny, gdy nie są to punkty, i dopisek pod wynikiem. */
  unit?: { column: string; count: (points: number) => string };
  /** Zdanie pod tytułem i HTML pod tabelą. */
  lead?: string;
  more?: string;
};

const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];
/** Pod koniec gry gracz klika i wciska klawisze. Bez tej przerwy nie zobaczyłby wyników. */
const RESULTS_LOCK_MS = 1000;
/** Rozmiar, na który ułożone są karty. Do okna tylko się je skaluje. */
const DESIGN = { width: 1280, height: 720, least: 0.72 };

export const CARDS = {
  chooseGeneral: 'Twój generał',
  chooseRivals: 'Rywale',
  play: 'Graj',
  again: 'Jeszcze raz',
  menu: 'Zmień generała',
  next: 'Dalej',
  giveUp: 'Poddaję się',
  paused: 'Pauza',
  resume: 'Graj dalej',
  exact: 'Dokładne zasady',
  photo: 'Pokaż zdjęcie',
  table: 'Tabela',
  podium: 'Podium',
  soundOff: 'Wyłącz dźwięk',
  soundOn: 'Włącz dźwięk',
  you: 'Ty',
  youWin: 'Wygrywasz!',
  someoneWins: (name: string) => `Wygrywa ${name}`,
  draw: 'Remis na szczycie',
  points: 'Punkty',
} as const;

/** Prawdziwy minus zamiast łącznika. */
export const signed = (points: number): string => String(points).replace('-', '−');
const pointsOf = (n: number): string => {
  const last = Math.abs(n) % 10;
  const teen = Math.abs(n) % 100 > 10 && Math.abs(n) % 100 < 20;
  return `${signed(n)} ${Math.abs(n) === 1 ? 'punkt' : last > 1 && last < 5 && !teen ? 'punkty' : 'punktów'}`;
};

/** Gracze od pierwszego miejsca do ostatniego. */
export const ordered = (places: readonly number[]): number[] => places.map((_, id) => id).sort((a, b) => places[a]! - places[b]! || a - b);

/** Ile zarabia kto w tej partii. Podaje to mapa, a bez niej nikt nic nie zarabia. */
let prize: ((place: number, players: number) => string) | null = null;
export const setPrize = (pay: typeof prize): void => {
  prize = pay;
};

/** Trzy ekrany każdej minigry: karta przed grą, mała pauza i podium z wynikami. Wygląd jest w `cards.css`. */
export class Cards {
  private readonly panel: HTMLElement;
  private readonly inside: HTMLElement;
  private readonly key: MinigameKey;
  private readonly choice: Choice;
  private readonly art: Portraits;
  private readonly sound = new Synth();
  private zoom = 1;
  /** Partia jest częścią kampanii, więc zamiast menu i powtórki jest powrót na mapę. */
  linked = false;

  constructor(root: HTMLElement, key: MinigameKey, choice: Choice, art: Portraits, handlers: CardHandlers) {
    this.key = key;
    this.choice = choice;
    this.art = art;
    this.panel = document.createElement('section');
    this.panel.className = 'panel away';
    this.panel.inert = true;
    this.inside = document.createElement('div');
    this.inside.className = 'inside';
    this.panel.append(this.inside);
    root.append(this.panel);
    addEventListener('resize', () => this.fit());
    this.panel.addEventListener('click', (e) => {
      const button = (e.target as Element).closest<HTMLButtonElement>('button[data-act]');
      const act = button?.dataset.act;
      if (act === 'play') handlers.onPlay();
      if (act === 'menu') handlers.onMenu();
      if (act === 'leave') handlers.onLeave();
      if (act === 'resume') handlers.onResume();
      if(act==='exact')this.sound.effect('card_turn',.7);
      if (act === 'exact') this.turn(button!, '.print', 'turned', CARDS.exact, CARDS.photo);
      if (act === 'table') this.turn(button!, '.end', 'listed', CARDS.table, CARDS.podium);
      if (act === 'sound') {
        this.sound.muted = !this.sound.muted;
        button!.textContent = this.sound.muted ? CARDS.soundOn : CARDS.soundOff;
      }
      if (!button || (act !== 'general' && act !== 'difficulty')) return;
      if (act === 'general') choice.general = Number(button.value);
      else choice.difficulty = button.value as Difficulty;
      for (const other of this.panel.querySelectorAll(`button[data-act="${act}"]`)) other.setAttribute('aria-pressed', String(other === button));
      this.nameGeneral();
      handlers.onChoice();
    });
  }

  private fit(): void {
    this.zoom = Math.max(DESIGN.least, Math.min(innerWidth / DESIGN.width, innerHeight / DESIGN.height));
    this.inside.style.width = `${innerWidth / this.zoom}px`;
    this.inside.style.height = `${innerHeight / this.zoom}px`;
    this.inside.style.transform = `scale(${this.zoom})`;
  }

  private open(kind: 'card' | 'pause' | 'results', html: string): void {
    stopPodium();
    this.fit();
    this.inside.innerHTML = html;
    this.panel.querySelector(':scope > canvas')?.remove();
    this.panel.className = `panel is-${kind}`;
    this.panel.inert = false;
    this.panel.querySelector<HTMLElement>('.press')?.focus({ preventScroll: true });
  }

  close(): void {
    stopPodium();
    this.panel.classList.add('away');
    this.panel.inert = true;
    (document.activeElement as HTMLElement | null)?.blur();
  }

  /** Odwraca zdjęcie na zasady albo podium na tabelę i z powrotem. */
  private turn(button: HTMLElement, what: string, how: string, off: string, on: string): void {
    const turned = this.panel.querySelector(what)!.classList.toggle(how);
    button.setAttribute('aria-pressed', String(turned));
    button.textContent = turned ? on : off;
  }

  private nameGeneral(): void {
    const general = GENERALS[this.choice.general]!;
    const label = this.panel.querySelector('.chosen');
    if (label) label.textContent = `gen. ${general.name}. ${general.role}`;
  }

  /** Karta z zasadami i wyborem generała. Widać ją tylko na stronie samej minigry: w całej grze to samo pokazuje mapa. */
  showMenu(): void {
    const { name, how, controls } = MINIGAMES.find((game) => game.key === this.key)!;
    const generals = GENERALS.map((g, i) => `<button type="button" data-act="general" value="${i}" aria-pressed="${i === this.choice.general}" aria-label="${plain(g.name)}" style="--c:${g.uniform}"><img src="${this.art.heads[i]}" alt="" width="60" height="60"></button>`).join('');
    const levels = DIFFICULTIES.map((d) => `<button type="button" data-act="difficulty" value="${d}" aria-pressed="${d === this.choice.difficulty}">${COMMON.difficulty[d]}</button>`).join('');
    this.open('card', `
      <div class="print"><figure class="front"><img src="${photoOf(this.key)}" alt="" width="728" height="452"></figure><div class="reverse"><h2>${CARDS.exact}</h2><p>${how}</p></div><button type="button" class="link-like" data-act="exact" aria-pressed="false">${CARDS.exact}</button></div>
      <div class="brief"><h1 style="font-size:${Math.min(104, 830 / Math.max(...name.split(' ').map((word) => word.length)))}px">${name}</h1><div class="rest"><p>${PITCH[this.key]}</p>
      <ul class="controls${controls.length > 4 ? ' many' : ''}">${controls.map((c) => `<li><span>${c.keys.map((k) => `<kbd>${k}</kbd>`).join('')}</span>${c.text}</li>`).join('')}</ul></div></div>
      <div class="picks"><div class="generals" role="group" aria-label="${CARDS.chooseGeneral}">${generals}</div><p class="chosen"></p></div>
      <div class="rivals"><h2>${CARDS.chooseRivals}</h2><div class="levels">${levels}</div></div>
      <div class="foot"><button type="button" class="press" data-act="play">${CARDS.play}</button></div>`);
    this.nameGeneral();
  }

  /** `live` mówi, że to partia przez internet, która trwa dalej. `more` to ustawienia samej minigry. */
  showPause(live = false, more = ''): void {
    this.open('pause', `<div class="slate"><h1>${live ? COMMON.live : CARDS.paused}</h1>${live ? `<p>${COMMON.liveLead}</p>` : ''}${more}
      <button type="button" class="press" data-act="resume">${CARDS.resume}</button>
      <div class="row"><button type="button" class="link-like" data-act="sound">${this.sound.muted ? CARDS.soundOn : CARDS.soundOff}</button>
      ${this.linked ? `<button type="button" class="link-like" data-act="leave">${CARDS.giveUp}</button>` : `<button type="button" class="link-like" data-act="menu">${CARDS.menu}</button>`}</div></div>`);
  }

  showResults({ places, points, columns, cells, unit, lead = '', more = '' }: Results, cast: readonly number[], human: number): void {
    const order = ordered(places);
    const winners = order.filter((id) => places[id] === 1);
    const nameOf = (id: number) => plain(GENERALS[cast[id]!]!.name);
    const title = winners.length > 1 ? CARDS.draw : winners[0] === human ? CARDS.youWin : CARDS.someoneWins(nameOf(winners[0]!));
    const count = unit?.count ?? pointsOf;
    const row = (id: number) => `<tr${id === human ? ' class="me"' : ''}><td>${places[id]}</td>
        <td><img src="${this.art.heads[cast[id]!]}" alt="" width="34" height="34">${nameOf(id)}${id === human ? ` (${CARDS.you})` : ''}</td>
        ${cells(id).map((cell) => `<td>${cell}</td>`).join('')}<td><b>${unit ? unit.count(points[id]!) : signed(points[id]!)}</b></td></tr>`;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.open('results', `<div class="end">
      <h1>${title}</h1>${lead ? `<p class="lead">${lead}</p>` : ''}
      <ol class="feet">${order.map((id) => `<li${id === human ? ' class="me"' : ''} style="--c:${GENERALS[cast[id]!]!.uniform}"><b>${places[id]}. ${nameOf(id)}</b><span>${count(points[id]!)}</span>${prize ? `<em>${prize(places[id]!, places.length)}</em>` : ''}</li>`).join('')}</ol>
      <div class="ledger"><table><thead><tr><th></th><th></th>${[...columns, unit?.column ?? CARDS.points].map((name) => `<th>${name}</th>`).join('')}</tr></thead>
      <tbody>${order.map(row).join('')}</tbody></table>${more}</div>
      <div class="more"><button type="button" class="link-like" data-act="table" aria-pressed="false">${CARDS.table}</button>${this.linked ? '' : `<button type="button" class="link-like" data-act="menu">${CARDS.menu}</button>`}</div>
      <div class="foot"><button type="button" class="press" data-act="${this.linked ? 'leave' : 'play'}">${this.linked ? CARDS.next : CARDS.again}</button></div></div>`);
    const photo = lastPhoto();
    if (photo) this.panel.prepend(photo);
    try {
      podium().show(this.panel, order, places, cast, calm, (spots) => {
        this.fit();
        this.panel.querySelectorAll<HTMLElement>('.feet li').forEach((li, i) => {
          li.style.left = `${spots[i]!.x / this.zoom}px`;
          li.style.top = `${spots[i]!.y / this.zoom}px`;
        });
      });
    } catch (error) {
      // Karta graficzna może nie dać kolejnego obrazu 3D. Wtedy zostaje sama tabela.
      console.error(error);
      this.turn(this.panel.querySelector('button[data-act="table"]')!, '.end', 'listed', CARDS.table, CARDS.podium);
    }
    const next = this.panel.querySelector<HTMLButtonElement>('.foot .press')!;
    next.disabled = true;
    setTimeout(() => {
      next.disabled = false;
      if (next.isConnected) next.focus({ preventScroll: true });
    }, RESULTS_LOCK_MS);
  }
}
