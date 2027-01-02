import { tunesHtml } from '../../ui/tunes.ts';
import { photoOf, playFilm } from '../../game/photos.ts';
import { GENERALS, OWN } from '../../data/generals.ts';
import { plain } from '../../ui/plain.ts';
import { LIMITS } from '../../wardrobe/data/own.ts';
import { missing, sizeOf } from '../../net/messages.ts';
import type { RoomInfo } from '../../online/session.ts';
import { TEXTS as COMMON } from '../../data/texts.ts';
import { MINIGAMES } from '../data/minigames.ts';
import { CAMPAIGN } from '../data/rules.ts';
import { FRONT, ONLINE, RULES_TEXT, TEXTS } from '../data/texts.ts';
import { printHtml, restHtml, titleSize, turnPrint } from './brief.ts';
import type { Setup } from './hud.ts';
import { settingsPanel } from './settings.ts';

/** Ekrany przed wojną. Nick i czekanie na serwer to kartki na tym samym kawałku stołu co poczekalnia. */
type Screen = 'menu' | 'war' | 'photos' | 'game' | 'room' | 'nick' | 'wait';
/** Gdzie który leży na stole: w prawo i w dół. Nowy wjeżdża z tej strony, w którą jedzie kamera. */
const PLACES: Readonly<Record<Screen, readonly [number, number]>> = { menu: [0, 0], war: [0, -0.2], photos: [0, 1], game: [0, 1], room: [1, 0], nick: [1, 0], wait: [1, 0] };
/** Rzeczy, przy których wiszą przywieszki, i miejsca w szeregu. */
export type Hook = { sign: string } | { seat: number; of: number; up: number };

const levels = (act: string, list: readonly (readonly [string, string])[], now: string): string =>
  `<div class="levels">${list.map(([value, name]) => `<button type="button" data-act="${act}" value="${value}" aria-pressed="${value === now}">${name}</button>`).join('')}</div>`;
const sizes = (now: number): string =>
  levels('players', Array.from({ length: CAMPAIGN.maxPlayers - CAMPAIGN.minPlayers + 1 }, (_, i) => [String(CAMPAIGN.minPlayers + i), String(CAMPAIGN.minPlayers + i)] as const), String(now));
const rivals = (now: number): string => levels('level', Object.values(COMMON.difficulty).map((name, i) => [String(i), name] as const), String(now));
const back = (act: string, text: string = FRONT.back): string => `<button type="button" class="link-like back" data-act="${act}">${text}</button>`;
/** Wielki napis z obwódką, taki jak na karcie minigry. */
const headline = (text: string): string => `<h1 class="headline">${text}</h1>`;

export class Front {
  private readonly root: HTMLElement;
  private scene: HTMLElement | null = null;
  private screen: Screen | null = null;
  /** Kartka z ustawieniami pokoju jest odłożona na wierzch. */
  settings = false;
  /** Kto ma już pieczątkę. Przybija się ją raz, a nie przy każdym odświeżeniu. */
  private stamped = new Set<number>();

  constructor(root: HTMLElement) {
    this.root = root;
  }

  get open(): boolean {
    return this.screen !== null;
  }

  /** Ten sam ekran tylko się odświeża. Inny wjeżdża, a poprzedni zjeżdża razem ze stołem. */
  private show(screen: Screen, html: string): HTMLElement {
    const was = this.screen;
    this.screen = screen;
    if (was === screen && this.scene) {
      const held = document.activeElement as HTMLButtonElement | null;
      const [act, value] = held && this.scene.contains(held) ? [held.dataset.act, held.value] : [];
      const scroll = this.scene.querySelector('.sheet')?.scrollTop ?? 0;
      this.scene.innerHTML = html;
      const sheet = this.scene.querySelector('.sheet');
      if (sheet) sheet.scrollTop = scroll;
      if (act) this.scene.querySelector<HTMLElement>(`button[data-act="${act}"][value="${value}"]`)?.focus({ preventScroll: true });
      return this.scene;
    }
    const [x, y] = PLACES[screen];
    const [fromX, fromY] = was ? PLACES[was] : [x, y];
    this.drop(fromX - x, fromY - y);
    const scene = document.createElement('div');
    scene.className = `scene is-${screen}${screen === 'game' ? ' draw' : ''}`;
    scene.innerHTML = html;
    scene.style.setProperty('--x', `${(x - fromX) * 100}%`);
    scene.style.setProperty('--y', `${(y - fromY) * 100}%`);
    this.root.append(scene);
    return (this.scene = scene);
  }

  private drop(x: number, y: number): void {
    const old = this.scene;
    this.scene = null;
    if (!old) return;
    old.inert = true;
    old.style.setProperty('--x', `${x * 100}%`);
    old.style.setProperty('--y', `${y * 100}%`);
    old.classList.add('gone');
    setTimeout(() => old.remove(), 460);
  }

  close(): void {
    this.drop(0, 0.3);
    this.screen = null;
    this.settings = false;
  }

  /** Wiesza przywieszki i podpisy tam, gdzie po przejeździe kamery będą ich rzeczy. */
  place(find: (hook: Hook) => { x: number; y: number }, zoom: number): void {
    this.scene?.querySelectorAll<HTMLElement>('[data-sign]').forEach((sign) => {
      const { x, y } = find({ sign: sign.dataset.sign! });
      sign.style.left = `${x / zoom}px`;
      sign.style.top = `${y / zoom}px`;
    });
    const seats = this.scene?.querySelectorAll<HTMLElement>('.seats li') ?? [];
    seats.forEach((li, seat) => {
      const { x, y } = find({ seat, of: seats.length, up: 0 });
      // Podpis ma 136 pikseli i nie wychodzi za brzeg ekranu.
      li.style.left = `${Math.min(innerWidth / zoom - 72, Math.max(72, x / zoom))}px`;
      li.style.top = `${y / zoom}px`;
      li.style.setProperty('--chest', `${(find({ seat, of: seats.length, up: 2 }).y - y) / zoom}px`);
    });
  }

  /** Generał gracza: strzałki zmieniają go na następnego, a przebieralnia robi własnego. */
  private plate(general: number, own: boolean, extra = ''): string {
    const { name, country } = GENERALS[general]!;
    return `<div class="plate"><button type="button" class="swap-to" data-act="other" value="-1" aria-label="${FRONT.previous}">‹</button><p><b>gen. ${plain(name)}</b><small>${plain(country)}</small></p><button type="button" class="swap-to" data-act="other" value="1" aria-label="${FRONT.next}">›</button>
      <button type="button" class="chip-like" data-act="dress">${own ? FRONT.redress : FRONT.dress}</button>${extra}</div>`;
  }

  /** `online` mówi, czy jest serwer, a `problem` to powód, dla którego nie udało się wejść do pokoju. */
  menu(setup: Setup, muted: boolean, online: boolean, problem = ''): void {
    const sign = (act: string, name: string, text: string) => `<button type="button" class="sign${act === 'war' ? ' first' : ''}" data-sign="${act}" data-act="${act}"><b>${name}</b><span>${text}</span></button>`;
    this.show('menu', `
      <h1 class="title">${TEXTS.title.replace(/ (?=\S+$)/, '<br>')}</h1>
      ${sign('war', FRONT.war, FRONT.warHow)}
      ${sign('photos', FRONT.photos, FRONT.photosHow)}
      ${online ? sign('online', FRONT.online, FRONT.onlineHow) : ''}
      ${this.plate(setup.general, OWN in GENERALS)}
      <div class="corner sounds">${tunesHtml()}<button type="button" class="link-like" data-act="mute">${muted ? COMMON.soundOff : COMMON.soundOn}</button></div>
      ${problem ? `<p class="slip problem" role="alert">${problem}</p>` : ''}`);
  }

  /** Wojna z botami: mapa jest już na wierzchu, więc od razu widać, kto na niej stoi. */
  war(setup: Setup): void {
    this.show('war', `
      ${back('menu')}
      <button type="button" class="link-like corner" data-act="rules" aria-pressed="false">${TEXTS.rules}</button>
      <section class="sheet rules" hidden><h2>${TEXTS.rules}</h2><ul>${RULES_TEXT.map((line) => `<li>${line}</li>`).join('')}</ul></section>
      <div class="choices"><div class="slip"><h2>${TEXTS.howMany}</h2>${sizes(setup.players)}</div><div class="slip"><h2>${TEXTS.rivals}</h2>${rivals(setup.level)}</div>
      <button type="button" class="press" data-act="start">${TEXTS.start}</button></div>`);
  }

  /** Pokazuje albo chowa kartkę leżącą na wierzchu. */
  unfold(act: string): void {
    const sheet = this.scene?.querySelector<HTMLElement>('.sheet');
    if (!sheet) return;
    sheet.hidden = !sheet.hidden;
    this.settings = act === 'terms' && !sheet.hidden;
    this.scene!.querySelector(`button[data-act="${act}"]`)?.setAttribute('aria-pressed', String(!sheet.hidden));
    (sheet.hidden ? this.scene!.querySelector<HTMLElement>(`button[data-act="${act}"]`) : sheet.querySelector<HTMLElement>('button:not(:disabled)'))?.focus({ preventScroll: true });
  }

  /** Ściana zdjęć: każda minigra osobno, bez mapy. */
  photos(setup: Setup): void {
    this.show('photos', `
      ${back('menu')}
      ${headline(FRONT.photos)}
      <div class="dials"><span>${TEXTS.howMany}</span>${sizes(setup.players)}<span>${TEXTS.rivals}</span>${rivals(setup.level)}</div>
      <ul class="wall" style="--n:${Math.ceil(MINIGAMES.length / 4)}">${MINIGAMES.map(({ key, name }, i) => `<li><button type="button" data-act="look" value="${i}"><img src="${photoOf(key)}" alt="" width="728" height="452"><b>${name}</b></button></li>`).join('')}</ul>`);
  }

  /** Karta jednej minigry, taka sama jak na wojnie, tylko bez sklepu. */
  game(index: number): void {
    const { key, name, how } = MINIGAMES[index]!;
    const scene = this.show('game', `
      ${back('photos')}
      ${printHtml('', how, index)}
      <div class="brief"><h1 style="font-size:${titleSize(name)}">${name}</h1><div class="rest">${restHtml(index)}</div></div>
      <div class="foot"><button type="button" class="press" data-act="practice" value="${index}">${TEXTS.play}</button></div>`);
    scene.querySelector<HTMLElement>('.press')?.focus({ preventScroll: true });
    playFilm(scene.querySelector<HTMLImageElement>('.print img')!, key);
  }
  turn(): void {
    if (this.scene) turnPrint(this.scene);
  }

  /** Pytanie o nick: przed założeniem pokoju, przed wejściem z linku albo w poczekalni. */
  nick(now: string, why: 'create' | 'join' | 'rename', problem = ''): void {
    const { nick } = ONLINE;
    const scene = this.show('nick', `
      ${back(why === 'rename' ? 'unname' : 'menu')}
      <form class="sheet small nick" autocomplete="off"><h2>${nick.title}</h2><p>${nick.lead}</p>
        <input value="${plain(now)}" maxlength="${LIMITS.name}" aria-label="${nick.label}" placeholder="${nick.label}" enterkeyhint="go" spellcheck="false">
        ${problem ? `<p class="wrong" role="alert">${problem}</p>` : ''}<button type="submit" class="press">${nick[why]}</button></form>`);
    const input = scene.querySelector<HTMLInputElement>('input')!;
    input.focus({ preventScroll: true });
    input.select();
  }

  /** Sam napis, gdy trzeba poczekać na serwer. */
  wait(text: string, more = ''): void {
    this.show('wait', `${back('exit')}<div class="sheet small"><h2 role="status">${text}</h2>${more ? `<p>${more}</p>` : ''}</div>`);
  }

  /** Poczekalnia. `cast[gracz]` to numer generała, a `mine` ten, którego chciał gracz. `own` mówi, czy ma już własnego. Za ostatnim gościem stoją boty. */
  room(room: RoomInfo, cast: readonly number[], mine: number, own: boolean, link: string): void {
    const { guests, me, host, options } = room;
    const { ready } = guests[me]!;
    const lacking = missing(options, guests.length);
    const people = Array.from({ length: sizeOf(options, guests.length) }, (_, i) => {
      const guest = guests[i];
      if (!guest) return `<li class="bot"><span>${FRONT.bot}</span></li>`;
      return `<li class="${i === me ? 'me' : ''}" style="--c:${GENERALS[cast[i]!]!.uniform}"><b>${plain(GENERALS[cast[i]!]!.name)}</b><span>${i === me ? ONLINE.you : ''}${i === me && i === host ? ', ' : ''}${i === host ? ONLINE.host : ''}</span>${guest.ready ? `<em${this.stamped.has(i) ? '' : ' class="fresh"'}>${FRONT.ready}</em>` : ''}</li>`;
    });
    this.stamped = new Set(guests.flatMap((guest, i) => (guest.ready ? [i] : [])));
    this.show('room', `
      ${back('exit', ONLINE.leave)}
      ${headline(ONLINE.title)}
      <div class="slip link"><p>${ONLINE.lead}</p><input readonly value="${plain(link)}" aria-label="${FRONT.link}"><button type="button" class="chip-like" data-act="copy">${ONLINE.copy}</button>${room.watchers.length ? `<p>${plain(ONLINE.watchers(room.watchers.map((nick) => nick || '?').join(', ')))}</p>` : ''}</div>
      <ul class="seats">${people.join('')}</ul>
      <div class="desk">${this.plate(mine, own, `<button type="button" class="chip-like" data-act="rename">${ONLINE.nick.change}</button>`)}
        <p class="terms">${FRONT.terms(options)} <button type="button" class="link-like" data-act="terms" aria-pressed="${this.settings}">${me === host ? FRONT.change : FRONT.see}</button>${GENERALS[cast[me]!]!.uniform !== GENERALS[mine]!.uniform ? `<br>${ONLINE.changed}` : ''}</p></div>
      <div class="foot">${me === host
        ? `${lacking ? `<p class="slip short" role="status"><b>${ONLINE.missing(lacking)}</b> ${ONLINE.orBots}</p>` : ''}<button type="button" class="press" data-act="start" ${lacking ? 'disabled' : ''}>${TEXTS.start}</button>`
        : `<button type="button" class="press${ready ? ' pale' : ''}" data-act="present">${ready ? FRONT.notReady : FRONT.ready}</button>`}</div>
      <section class="sheet" ${this.settings ? '' : 'hidden'}><button type="button" class="link-like shut" data-act="terms">${TEXTS.close}</button><h2>${FRONT.settings}</h2>${settingsPanel(room, Boolean(this.scene?.querySelector('.settings details[open]')))}${me === host ? `<button type="button" class="press" data-act="terms">${ONLINE.done}</button>` : ''}</section>`);
  }
}
