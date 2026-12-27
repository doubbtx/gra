import { GENERALS } from '../../data/generals.ts';
import { plain } from '../../ui/plain.ts';
import { isGold, MEDALS, type Medal } from '../data/medals.ts';
import { CAMPAIGN } from '../data/rules.ts';
import { APEL, TEXTS } from '../data/texts.ts';
import { ranking } from '../sim/campaign.ts';
import type { Award, CampaignState } from '../sim/types.ts';
import type { Portraits } from './hud.ts';

/** Znaki na medalach, w kwadracie 24 na 24. */
const SIGNS: Readonly<Record<Medal, string>> = {
  minigames: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><g class="hole"><circle cx="8.5" cy="8.5" r="1.7"/><circle cx="15.5" cy="8.5" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="8.5" cy="15.5" r="1.7"/><circle cx="15.5" cy="15.5" r="1.7"/></g>',
  conquest: '<path d="M6 3h2.4v18H6zM9 4l11 3.6L9 12z"/>',
  damage: '<path d="M12 1.5l2.4 5.8 5.8-2.6-2.2 5.6 5 2.2-5 2.3 1.9 5.5-5.4-2.4L12 23l-2.5-5.1-5.4 2.4L6 14.8l-5-2.3 5-2.2-2.2-5.6 5.8 2.6z"/>',
  losses: '<path d="M5 22V10a7 7 0 0 1 14 0v12zM2 22h20v1.500H2z"/><path class="hole" d="M11 7h2v3h3v2h-3v6h-2v-6H8v-2h3z"/>',
  hats: '<path d="M2.5 8.5C5 5 8.400 4 12 4s7 1 9.500 4.500L18.500 14h-13zM5 15h14c1.500 1.800 1 3.600-.8 4.200C14.500 17.700 9.500 17.700 5.800 19.200 4 18.600 3.500 16.800 5 15z"/>',
  saver: '<path d="M7 10V7.500a5 5 0 0 1 10 0V10h1.500v10.500h-13V10zm2.400 0h5.200V7.500a2.600 2.600 0 0 0-5.200 0z"/>',
  second: '<text x="12" y="19.500" text-anchor="middle">2</text>',
  hospital: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
  generous: '<path d="M3 8h8v4H3zM13 8h8v4h-8zM4 13.500h7V21H4zM13 13.500h7V21h-7zM11.500 7C8 7 6 5.500 6.500 3.800S10.500 3 12 6c1.500-3 5-3.900 5.500-2.200S16 7 12.500 7z"/>',
  last: '<path d="M2 20c0-1.500 1-2.500 3-2.500h12.500V11l-1.800-4 1.700-.7L19 9.600l1.600-3.300 1.700.7-1.800 4v5.500c0 2-1 3.500-3 3.500z"/><circle cx="9.500" cy="12" r="5.700"/><circle class="hole" cx="9.500" cy="12" r="2.200"/>',
  fence: '<path d="M3 8l2.500-4L8 8v13H3zM9.500 8L12 4l2.500 4v13h-5zM16 8l2.500-4L21 8v13h-5zM2 11h20v2.500H2z"/>',
  presence: '<path d="M3 12.500l3-3 4 4L18.500 5l3 3L10 19.500z"/>',
};

const TEETH = 18;
/** Złoty krążek albo kapsel od piwa, z ząbkami dookoła. */
const RIM = Array.from({ length: TEETH * 2 }, (_, i) => {
  const a = (i / (TEETH * 2)) * Math.PI * 2;
  const r = i % 2 ? 19.6 : 22.5;
  return `${(24 + Math.sin(a) * r).toFixed(1)},${(42 - Math.cos(a) * r).toFixed(1)}`;
}).join(' ');

/** Rysunek medalu: biało-czerwona wstążka i krążek ze znakiem. */
export const medalPicture = (medal: Medal): string => `<svg class="medal ${isGold(medal) ? 'gold' : 'cap'}" viewBox="0 0 48 66" role="img" aria-label="${MEDALS[medal].name}">
  <path class="white" d="M13 0h22l-6 26H19z"/><path class="red" d="M20.500 0h7l-1.500 26h-4z"/>
  <polygon class="rim" points="${RIM}"/><circle class="face" cx="24" cy="42" r="16.500"/>
  <g class="sign" transform="translate(12.500 30.500) scale(.96)">${SIGNS[medal]}</g></svg>`;

type Stage = {
  /** Czeka tyle sekund, a przy przyspieszeniu krócej. */
  wait: (seconds: number) => Promise<void>;
  /** Za tyle sekund będzie wiadomo, kto dostaje złoty medal. */
  onDrum: (seconds: number) => void;
  onMedal: (gold: boolean) => void;
  onWinner: (player: number) => void;
};

/** Ile sekund światło stoi na kolejnych osobach, zanim wskaże tę właściwą. Coraz dłużej, tak jak werbel. */
const HOPS = { medal: [0.26, 0.26, 0.3, 0.34, 0.42, 0.54, 0.78], winner: [0.4, 0.4, 0.5, 0.6, 0.8, 1.1] };
/** Z czego jest potęga, od dołu stosu. */
const PARTS = ['land', 'factories', 'battles', 'tasks', 'minigames'] as const;
const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0);

/**
 * Apel na koniec wojny. Każdy stoi na stosie tak wysokim jak jego potęga: osobna płyta za ziemię, fabryki, bitwy, zadania i minigry,
 * a złoty medal dokłada następną.
 * Przy złotym gaśnie światło, a reflektor szuka tego, kto go dostał. Zwycięzcę widać dopiero na samym końcu.
 */
export class Ceremony {
  private readonly root: HTMLElement;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');
  private section: HTMLElement | null = null;

  constructor(root: HTMLElement) {
    this.root = root;
  }

  stop(): void {
    this.section?.remove();
    this.section = null;
  }

  /** Oddaje fałsz, gdy ktoś przerwał apel. */
  async play(state: CampaignState, cast: readonly number[], me: number, art: Portraits, awards: readonly Award[], fast: boolean, { wait, onDrum, onMedal, onWinner }: Stage): Promise<boolean> {
    this.stop();
    const table = ranking(state, awards);
    const name = (player: number) => plain(GENERALS[cast[player]!]!.name);
    const paint = (player: number) => [GENERALS[cast[player]!]!.uniform, GENERALS[cast[player]!]!.trim];
    const tallest = Math.max(...table.map((row) => row.total));
    const section = document.createElement('section');
    section.className = 'apel';
    section.style.setProperty('--tallest', String(tallest));
    section.innerHTML = `
      <div class="award" aria-live="polite"><div class="words"><h2>${APEL.title}</h2><p>${APEL.lead}</p></div></div>
      <ol class="line">${state.players.map(({ id }) => {
        const row = table.find((one) => one.player === id)!;
        const slabs = PARTS.filter((key) => row[key]);
        const [uniform, trim] = paint(id);
        return `<li class="${id === me ? 'me' : ''}" style="--uniform:${uniform};--trim:${trim};--n:${id}">
          <div class="figure"><img src="${art.generals[cast[id]!]}" alt="" width="85" height="116"><div class="chest"></div></div>
          <div class="stack">${slabs.map((key, i) => `<i style="--i:${i};--high:${row[key]}">${row[key] > 2 ? `<small>${APEL.columns[key]}</small>` : ''}</i>`).join('')}</div>
          <p><b>${row.total - row.gold}</b><span>${name(id)}</span></p></li>`;
      }).join('')}</ol>
      <div class="light"></div>
      <div class="drape"></div><div class="drape right"></div>
      <button type="button" class="second" data-act="faster" aria-pressed="${fast}">${TEXTS.faster}</button>`;
    this.root.append(section);
    this.section = section;
    const running = () => this.section === section;
    const board = section.querySelector<HTMLElement>('.award')!;
    const light = section.querySelector<HTMLElement>('.light')!;
    const people = [...section.querySelectorAll<HTMLElement>('.line li')];
    const show = (html: string) => (board.innerHTML = html);
    const totals = state.players.map(({ id }) => table.find((row) => row.player === id)!).map((row) => row.total - row.gold);
    const point = (player: number) => {
      const box = people[player]!.querySelector('.figure')!.getBoundingClientRect();
      const wall = section.getBoundingClientRect();
      light.style.transform = `translate(${box.left + box.width / 2 - wall.left}px, ${box.top + box.height * 0.5 - wall.top}px)`;
    };
    /** Światło skacze po ludziach i staje na tym, na kogo padło. Oddaje fałsz, gdy ktoś przerwał apel. */
    const search = async (among: readonly number[], found: number, hops: readonly number[]) => {
      section.classList.add('dark');
      onDrum(sum(hops));
      let last = -1;
      for (const [i, seconds] of hops.entries()) {
        // Przedostatni przystanek to zawsze ktoś inny, żeby do końca nie było pewne.
        const others = among.filter((id) => id !== last && (i < hops.length - 1 || id !== found));
        last = others[Math.floor(Math.random() * others.length)] ?? found;
        point(last);
        await wait(seconds);
        if (!running()) return false;
      }
      point(found);
      return true;
    };

    // Szereg wchodzi po kolei, a pod każdym rosną płyty.
    await wait(3.4 + people.length * 0.12);
    for (const { medal, player, n } of awards) {
      if (!running()) return false;
      const gold = isGold(medal);
      for (const other of people) other.classList.remove('now');
      show(`<div class="hung ${gold ? 'rays' : ''}">${medalPicture(medal)}</div>
        <div class="words"><p>${gold ? APEL.gold : APEL.comfort}</p><h2>${MEDALS[medal].name}</h2><p class="given">${APEL.goesTo}</p></div>`);
      // Najpierw wiadomo tylko, za co jest medal.
      await wait(gold ? 1.1 : 0.9);
      if (!running() || (gold && !(await search(state.players.map((p) => p.id), player, HOPS.medal)))) return false;
      board.querySelector('.given')!.innerHTML = `<b>${name(player)}</b> ${MEDALS[medal].why(n)}`;
      const person = people[player]!;
      person.classList.add('now');
      this.pin(board.querySelector<HTMLElement>('.medal')!, person.querySelector<HTMLElement>('.chest')!, medal);
      onMedal(gold);
      await wait(0.6);
      if (!running()) return false;
      section.classList.remove('dark');
      if (gold) {
        person.querySelector('.stack')!.insertAdjacentHTML('beforeend', `<i class="gold" style="--high:${CAMPAIGN.power.medal}"></i>`);
        totals[player]! += CAMPAIGN.power.medal;
        const count = person.querySelector<HTMLElement>('p b')!;
        count.textContent = String(totals[player]);
        count.classList.add('grown');
        setTimeout(() => count.classList.remove('grown'), 700);
        this.confetti(section, person, [...paint(player), '#ffbf3a'], 46);
      }
      await wait(gold ? 2.7 : 2.1);
    }
    if (!running()) return false;
    const winner = table[0]!.player;
    for (const person of people) person.classList.remove('now');
    show(`<div class="words"><h2>${APEL.finale}</h2></div>`);
    if (!(await search(table.slice(0, 3).map((row) => row.player), winner, HOPS.winner))) return false;
    await wait(0.5);
    if (!running()) return false;
    section.classList.remove('dark');
    people.forEach((person, id) => person.classList.add(id === winner ? 'won' : 'beaten'));
    show(`<div class="words"><h2>${winner === me ? APEL.youWin : APEL.wins(name(winner))}</h2><p>${APEL.score(table[0]!.total)}</p></div>`);
    onWinner(winner);
    this.rain(section, [...paint(winner), '#ffbf3a', '#f6efdf', '#c32633']);
    await wait(7);
    if (!running()) return false;
    this.stop();
    return true;
  }

  /** Medal schodzi z tablicy i ląduje na piersi. Na tablicy zostaje po nim puste miejsce, żeby napis nie skoczył. */
  private pin(hung: HTMLElement, chest: HTMLElement, medal: Medal): void {
    const from = hung.getBoundingClientRect();
    chest.insertAdjacentHTML('beforeend', medalPicture(medal));
    hung.classList.add('gone');
    if (this.calm.matches) return;
    const pinned = chest.lastElementChild!;
    const to = pinned.getBoundingClientRect();
    const [dx, dy, size] = [from.left + from.width / 2 - to.left - to.width / 2, from.top + from.height / 2 - to.top - to.height / 2, from.height / to.height];
    pinned.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(${size})`, easing: 'cubic-bezier(0.3, 0, 0.5, 1)' },
        { transform: `translate(${dx * 0.55}px, ${dy * 0.75 - 40}px) scale(${size * 1.05}) rotate(${dx > 0 ? -14 : 14}deg)`, offset: 0.4, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' },
        { transform: 'scale(0.8)', offset: 0.82, easing: 'ease-out' },
        { transform: 'scale(1.12)', offset: 0.92 },
        { transform: 'none' },
      ],
      { duration: 720 },
    );
  }

  /** Garść papierków z miejsca, w którym ktoś stoi. */
  private confetti(section: HTMLElement, person: HTMLElement, colours: readonly (string | undefined)[], count: number): void {
    const [box, wall] = [person.querySelector('.figure')!.getBoundingClientRect(), section.getBoundingClientRect()];
    for (let i = 0; i < count; i++) {
      const angle = (Math.random() - 0.5) * 2.4;
      const speed = 130 + Math.random() * 260;
      const [dx, up] = [Math.sin(angle) * speed, -Math.cos(angle) * speed];
      this.paper(section, box.left + box.width / 2 - wall.left, box.top + box.height * 0.4 - wall.top, colours[i % colours.length]!, [
        { transform: 'translate(0, 0) rotate(0) scale(0.4)', easing: 'cubic-bezier(0.1, 0.7, 0.4, 1)' },
        { transform: `translate(${dx}px, ${up}px) rotate(${dx * 2}deg)`, offset: 0.35, easing: 'cubic-bezier(0.5, 0, 0.9, 0.7)' },
        { transform: `translate(${dx * 1.35}px, ${up + 460}px) rotate(${dx * 5}deg) rotateX(720deg)`, opacity: 0.2 },
      ], { duration: 1700 + Math.random() * 900 });
    }
  }

  /** Papierki sypią się z sufitu do końca apelu. */
  private rain(section: HTMLElement, colours: readonly (string | undefined)[]): void {
    const { width, height } = section.getBoundingClientRect();
    for (let i = 0; i < 90; i++) {
      const drift = (Math.random() - 0.5) * 160;
      this.paper(section, Math.random() * width, -24, colours[i % colours.length]!, [
        { transform: 'translate(0, 0) rotate(0)' },
        { transform: `translate(${drift}px, ${height * 0.5}px) rotate(${drift * 3}deg) rotateX(540deg)` },
        { transform: `translate(${drift * 0.3}px, ${height + 60}px) rotate(${drift * 6}deg) rotateX(1080deg)` },
      ], { duration: 2600 + Math.random() * 1900, delay: Math.random() * 2600, iterations: 2 });
    }
  }

  private paper(section: HTMLElement, x: number, y: number, colour: string, moves: Keyframe[], timing: KeyframeAnimationOptions): void {
    if (this.calm.matches) return;
    const bit = document.createElement('s');
    Object.assign(bit.style, { left: `${x}px`, top: `${y}px`, background: colour, width: `${7 + Math.random() * 7}px` });
    section.append(bit);
    void bit.animate(moves, { ...timing, fill: 'both' }).finished.then(() => bit.remove(), () => {});
  }
}
