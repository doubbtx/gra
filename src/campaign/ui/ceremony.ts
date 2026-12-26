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
  mine: '<circle cx="12" cy="13" r="6.2"/><path d="M11 2h2v5h-2zM1.5 12h5v2h-5zM17.5 12h5v2h-5zM4.2 6l1.5-1.5 3 3-1.5 1.5zM19.8 6l-1.5-1.5-3 3 1.5 1.5z"/>',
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

/** Apel na koniec wojny. Każdy stoi na tylu płytach, ile ma prowincji, a złoty medal dokłada jedną. Zwycięzcę widać dopiero po ostatnim. */
export class Ceremony {
  private readonly root: HTMLElement;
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
    const tallest = Math.max(...table.map((row) => row.total));
    const section = document.createElement('section');
    section.className = 'apel';
    section.style.setProperty('--tallest', String(tallest));
    section.innerHTML = `
      <div class="award" aria-live="polite"><div class="words"><h2>${APEL.title}</h2><p>${APEL.lead}</p></div></div>
      <ol class="line">${state.players.map(({ id }) => {
        const { land } = table.find((row) => row.player === id)!;
        const { uniform, trim } = GENERALS[cast[id]!]!;
        return `<li class="${id === me ? 'me' : ''}" style="--uniform:${uniform};--trim:${trim}">
          <div class="figure"><img src="${art.generals[cast[id]!]}" alt="" width="85" height="116"><div class="chest"></div></div>
          <div class="stack">${Array.from({ length: land }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div>
          <p><b>${land}</b><span>${name(id)}</span></p></li>`;
      }).join('')}</ol>
      <button type="button" class="second" data-act="faster" aria-pressed="${fast}">${TEXTS.faster}</button>`;
    this.root.append(section);
    this.section = section;
    const running = () => this.section === section;
    const board = section.querySelector<HTMLElement>('.award')!;
    const people = [...section.querySelectorAll<HTMLElement>('.line li')];
    const show = (html: string) => (board.innerHTML = html);
    const totals = state.players.map(({ id }) => table.find((row) => row.player === id)!.land);

    await wait(2.4);
    for (const { medal, player, n } of awards) {
      if (!running()) return false;
      const gold = isGold(medal);
      const card = (who: string) => show(`${medalPicture(medal)}<div class="words"><p>${gold ? APEL.gold : APEL.comfort}</p><h2>${MEDALS[medal].name}</h2>${who}</div>`);
      // Przy złotym najpierw wiadomo tylko, za co jest.
      if (gold) {
        card(`<p class="given">${APEL.goesTo}</p>`);
        onDrum(1.5);
        await wait(1.5);
        if (!running()) return false;
      }
      card(`<p class="given"><b>${name(player)}</b> ${MEDALS[medal].why(n)}</p>`);
      const person = people[player]!;
      for (const other of people) other.classList.toggle('now', other === person);
      person.querySelector('.chest')!.insertAdjacentHTML('beforeend', medalPicture(medal));
      if (gold) {
        person.querySelector('.stack')!.insertAdjacentHTML('beforeend', '<i class="gold"></i>'.repeat(CAMPAIGN.medalLand));
        totals[player]! += CAMPAIGN.medalLand;
        person.querySelector('p b')!.textContent = String(totals[player]);
      }
      onMedal(gold);
      await wait(gold ? 1.9 : 1.6);
    }
    if (!running()) return false;
    const winner = table[0]!.player;
    people.forEach((person, id) => {
      person.classList.remove('now');
      person.classList.toggle('won', id === winner);
    });
    show(`<div class="words"><h2>${winner === me ? APEL.youWin : APEL.wins(name(winner))}</h2><p>${APEL.score(table[0]!.land, table[0]!.gold)}</p></div>`);
    onWinner(winner);
    await wait(4);
    if (!running()) return false;
    this.stop();
    return true;
  }
}
