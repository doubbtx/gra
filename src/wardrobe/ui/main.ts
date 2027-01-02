import { recorded } from '../../data/clips.ts';
import { GENERALS, OWN, type General } from '../../data/generals.ts';
import { OWN_LINES } from '../../data/voices.ts';
import { hatPhoto, photos } from '../../ui/figure.ts';
import { hatMesh } from '../../ui/model.ts';
import { Synth } from '../../ui/synth.ts';
import * as options from '../data/options.ts';
import { cleanText, finish, guessAccusative, LIMITS, randomOwn, VOICES, type TextField } from '../data/own.ts';
import { TEXTS, WRONG } from '../data/texts.ts';
import { Room, VIEWS, type View } from './room.ts';
import { saveOwn } from './save.ts';
import css from './style.css?inline';

type Tab = keyof typeof TEXTS.tabs;
type Field = Exclude<keyof General, 'role'>;
type Row = { field: Field; tab: Tab; view: View } & ({ kind: 'names'; names: Readonly<Record<string, string>> } | { kind: 'colors'; colors: readonly (readonly [string, string])[] } | { kind: 'hats' | 'sizes' | 'voices' });

/** Kolejność na ekranie. `view` ustawia podgląd tak, żeby było widać to, co się właśnie zmienia. */
const ROWS: readonly Row[] = [
  { field: 'hat', tab: 'head', view: VIEWS.head, kind: 'hats' },
  { field: 'moustache', tab: 'head', view: VIEWS.head, kind: 'names', names: options.MOUSTACHES },
  { field: 'hair', tab: 'head', view: VIEWS.head, kind: 'colors', colors: options.HAIRS },
  { field: 'nose', tab: 'head', view: VIEWS.head, kind: 'names', names: options.NOSES },
  { field: 'face', tab: 'head', view: VIEWS.head, kind: 'names', names: options.FACES },
  { field: 'skin', tab: 'head', view: VIEWS.head, kind: 'colors', colors: options.SKINS },
  { field: 'uniform', tab: 'uniform', view: VIEWS.all, kind: 'colors', colors: options.UNIFORMS },
  { field: 'trim', tab: 'uniform', view: VIEWS.all, kind: 'colors', colors: options.TRIMS },
  { field: 'pattern', tab: 'uniform', view: VIEWS.front, kind: 'names', names: options.PATTERNS },
  { field: 'front', tab: 'uniform', view: VIEWS.front, kind: 'names', names: options.FRONTS },
  { field: 'back', tab: 'uniform', view: VIEWS.back, kind: 'names', names: options.BACKS },
  { field: 'gloves', tab: 'uniform', view: VIEWS.front, kind: 'colors', colors: options.GLOVES },
  { field: 'trousers', tab: 'uniform', view: VIEWS.feet, kind: 'colors', colors: options.TROUSERS },
  { field: 'feet', tab: 'uniform', view: VIEWS.feet, kind: 'names', names: options.FEET },
  { field: 'build', tab: 'body', view: VIEWS.all, kind: 'names', names: options.BUILDS },
  { field: 'girth', tab: 'body', view: VIEWS.all, kind: 'sizes' },
  { field: 'weapon', tab: 'body', view: VIEWS.gun, kind: 'names', names: options.WEAPONS },
  { field: 'voice', tab: 'name', view: VIEWS.all, kind: 'voices' },
];
const HINTS: Partial<Record<Field, string>> = { uniform: TEXTS.uniformHint, weapon: TEXTS.weaponHint, voice: TEXTS.voiceHint };
const OPENING: Readonly<Record<Tab, View>> = { head: VIEWS.head, uniform: VIEWS.all, body: VIEWS.all, name: VIEWS.all };
const FIELDS: readonly TextField[] = ['name', 'nameAcc', 'country'];

export interface Wardrobe {
  /** Otwiera przebieralnię. Prawda, gdy gracz zapisał generała. */
  edit(): Promise<boolean>;
}

/** Przebieralnia, w której gracz składa własnego generała. Budowana tak samo jak minigry. */
export function openWardrobe(stage: HTMLElement): Wardrobe {
  stage.innerHTML = `<style>${css}</style><canvas id="room" tabindex="0" role="img" aria-label="${TEXTS.turn}" title="${TEXTS.turn}"></canvas>
    <form class="panel" novalidate>
      <button type="button" class="back" data-act="leave">${TEXTS.leave}</button>
      <h1>${TEXTS.title}</h1>
      <div class="paper"><div class="tabs" role="tablist">${(Object.keys(TEXTS.tabs) as Tab[]).map((tab) => `<button type="button" role="tab" id="tab-${tab}" aria-controls="rows" data-tab="${tab}">${TEXTS.tabs[tab][0]}<span>${TEXTS.tabs[tab][1]}</span></button>`).join('')}</div>
        <div class="rows" id="rows" role="tabpanel"></div></div>
      <p class="problem" role="alert" hidden></p>
      <div class="bottom"><button type="button" class="dice" data-act="random">${TEXTS.random}</button>
        <button type="submit" class="main">${TEXTS.save}</button></div>
    </form>`;
  const find = <T extends HTMLElement>(name: string) => stage.querySelector<T>(name)!;
  const canvas = find<HTMLCanvasElement>('#room');
  const panel = find<HTMLFormElement>('.panel');
  const paper = find('.paper');
  const rows = find('.rows');
  const problem = find('.problem');
  const room = new Room(canvas);
  const sound = new Synth();
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  let general: General = randomOwn(Math.random);
  /** Napisy tak, jak je wpisano. Do generała trafiają dopiero przy zapisie, po sprawdzeniu. */
  let words: Record<TextField, string> = { name: '', nameAcc: '', country: '' };
  let tab: Tab = 'head';
  let done: ((saved: boolean) => void) | null = null;
  let hatIcons = { key: '', list: [] as string[] };
  /** Kwestia z ostatniej próby głosu. */
  let heard = '';
  let last = 0;

  const read = (from: General) => ({ name: from.name, nameAcc: from.nameAcc, country: from.country });

  function icons(): string[] {
    const key = general.uniform + general.trim;
    if (hatIcons.key !== key) {
      const list = photos((shoot) => Object.keys(options.HATS).map((hat) => hatPhoto(shoot, hatMesh({ ...general, hat: hat as General['hat'] }))));
      hatIcons = { key, list };
    }
    return hatIcons.list;
  }

  /** Przyciski jednego wiersza: wartość do zapisu, nazwa i to, co widać na przycisku. */
  function choices(row: Row): { value: string; name: string; face: string }[] {
    if (row.kind === 'hats') return Object.entries(options.HATS).map(([value, name], i) => ({ value, name, face: `<img src="${icons()[i]}" alt="" width="72" height="54"><span>${name}</span>` }));
    if ('names' in row) return Object.entries(row.names).map(([value, name]) => ({ value, name, face: name }));
    if (row.kind === 'sizes') return options.GIRTHS.map(([size, name]) => ({ value: String(size), name, face: name }));
    if ('colors' in row) return row.colors.map(([value, name]) => ({ value, name, face: `<i style="background:${value}"></i>` }));
    return VOICES.map((name) => ({ value: name, name, face: name }));
  }

  /** Wszystko w tym HTML pochodzi z danych gry. Napisy gracza trafiają do pól osobno, jako wartości. */
  function rowHtml(row: Row): string {
    const list = choices(row);
    const now = String(general[row.field]);
    const chosen = row.kind === 'colors' ? `<em>${list.find((c) => c.value === now)?.name ?? ''}</em>` : '';
    const hint = HINTS[row.field] ? `<p class="hint">${HINTS[row.field]}</p>` : '';
    return `<fieldset class="${row.kind}" data-field="${row.field}"><legend>${TEXTS[row.field]}${chosen}</legend>${hint}
      <div>${list.map(({ value, name, face }) => `<button type="button" value="${value}" aria-pressed="${value === now}"${row.kind === 'colors' ? ` aria-label="${name}" title="${name}"` : ''}>${face}</button>`).join('')}</div></fieldset>`;
  }

  function show(next: Tab): void {
    const moved = next !== tab;
    tab = next;
    for (const button of stage.querySelectorAll<HTMLElement>('[data-tab]')) button.setAttribute('aria-selected', String(button.dataset.tab === tab));
    const inputs = tab !== 'name' ? '' : FIELDS.map((field) => `<label class="text">${TEXTS[field]}
      <input name="${field}" maxlength="${LIMITS[field]}" autocomplete="off" spellcheck="false" enterkeyhint="done">
      ${field === 'nameAcc' ? `<span class="hint">${TEXTS.nameAccHint}</span>` : ''}</label>`).join('');
    rows.innerHTML = inputs + ROWS.filter((row) => row.tab === tab).map(rowHtml).join('');
    rows.setAttribute('aria-labelledby', `tab-${tab}`);
    fill();
    if (moved) rows.scrollTop = 0;
    if (tab === 'name') sound.unlock([VOICES.indexOf(general.voice!)]);
  }

  function fill(): void {
    for (const input of rows.querySelectorAll('input')) input.value = words[input.name as TextField];
  }

  function wear(next: General): void {
    general = finish({ ...next } as Parameters<typeof finish>[0]);
    room.wear(general);
  }

  function choose(row: Row, value: string): void {
    wear({ ...general, [row.field]: row.kind === 'sizes' ? Number(value) : value });
    room.look(row.view);
    const at = rows.scrollTop;
    show(tab);
    rows.scrollTop = at;
    rows.querySelector<HTMLElement>(`[data-field="${row.field}"] [aria-pressed="true"]`)?.focus({ preventScroll: true });
    if (row.kind === 'voices') speak();
  }

  /** Jedna kwestia wybranym głosem. */
  function speak(): void {
    const voice = VOICES.indexOf(general.voice!);
    const lines = recorded(general.voice!, Object.values(OWN_LINES[general.voice!]!).flat()).filter((line) => line !== heard);
    const line = lines[Math.floor(Math.random() * lines.length)];
    if (!line) return;
    heard = line;
    sound.unlock([voice]);
    sound.hush();
    // Głos waży pół megabajta, więc pobiera się dopiero po wyborze. Mówi ostatnio wybrany.
    const say = (tries: number) => {
      if (heard !== line) return;
      if (sound.knows(voice)) sound.say(line, voice, 0.8, 0, true);
      else if (tries) setTimeout(() => say(tries - 1), 150);
    };
    say(40);
  }

  function randomize(): void {
    // Nazwisko, które ktoś sam wpisał, zostaje. Losuje się tylko to z naszej listy.
    const ours = options.NAMES.some(([name]) => name === words.name.trim()) || !words.name.trim();
    const next = randomOwn(Math.random);
    if (ours) words = read(next);
    wear(next);
    complain('');
    show(tab);
    room.look(OPENING[tab]);
    room.spin();
  }

  function complain(text: string): void {
    problem.textContent = text;
    problem.hidden = !text;
  }

  function save(): void {
    for (const field of FIELDS) {
      const text = cleanText(field, words[field]);
      if (text === null) {
        show('name');
        room.look(OPENING.name);
        complain(WRONG[field]);
        rows.querySelector<HTMLInputElement>(`input[name="${field}"]`)?.focus();
        return;
      }
      words[field] = text;
    }
    // Bez pamięci przeglądarki najpierw mówimy, co z tego wynika. Drugie kliknięcie wychodzi.
    if (!saveOwn({ ...general, ...words }) && problem.textContent !== TEXTS.notSaved) return complain(TEXTS.notSaved);
    leave(true);
  }

  function leave(saved: boolean): void {
    const finished = done;
    done = null;
    sound.hush();
    finished?.(saved);
  }

  function fit(): void {
    // Ten sam warunek co w style.css: w pionowym oknie kartka jest na dole.
    const below = innerWidth < innerHeight || innerWidth < 640;
    room.resize(innerWidth, innerHeight, Math.min(devicePixelRatio, 2), below ? 0 : paper.offsetLeft + paper.offsetWidth, below ? paper.offsetHeight : 0);
  }

  function frame(now: number): void {
    if (!done) return;
    room.render(now, Math.min(0.1, (now - last) / 1000));
    last = now;
    requestAnimationFrame(frame);
  }

  panel.addEventListener('submit', (e) => {
    e.preventDefault();
    save();
  });
  panel.addEventListener('click', (e) => {
    const button = (e.target as Element).closest('button');
    if (!button || button.type === 'submit') return;
    if (button.dataset.tab) {
      show(button.dataset.tab as Tab);
      room.look(OPENING[tab]);
    } else if (button.dataset.act === 'random') randomize();
    else if (button.dataset.act === 'leave') leave(false);
    else {
      const field = button.closest<HTMLElement>('fieldset')?.dataset.field;
      const row = ROWS.find((r) => r.field === field);
      if (row) choose(row, button.value);
    }
  });
  panel.addEventListener('input', (e) => {
    const input = e.target as HTMLInputElement;
    const field = input.name as TextField;
    // Dopóki gracz sam nie poprawi odmiany, zgadujemy ją z nazwiska.
    const follow = field === 'name' && (words.nameAcc === guessAccusative(words.name) || !words.nameAcc.trim());
    words[field] = input.value;
    if (follow) {
      words.nameAcc = guessAccusative(input.value).slice(0, LIMITS.nameAcc);
      rows.querySelector<HTMLInputElement>('input[name=nameAcc]')!.value = words.nameAcc;
    }
    complain('');
  });

  let grabbed = -1;
  canvas.addEventListener('pointerdown', (e) => {
    grabbed = e.clientX;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!e.buttons || grabbed < 0) return;
    room.turn((e.clientX - grabbed) * 0.011);
    grabbed = e.clientX;
  });
  canvas.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') room.turn(e.key === 'ArrowLeft' ? -0.35 : 0.35);
  });
  addEventListener('resize', () => done && fit());

  return {
    edit: () =>
      new Promise((resolve) => {
        done = resolve;
        room.calm = calm.matches;
        const own = GENERALS[OWN];
        wear(own ?? randomOwn(Math.random));
        words = read(general);
        complain('');
        tab = 'name';
        show('head');
        room.look(VIEWS.all);
        fit();
        last = performance.now();
        // Pierwsza klatka od razu, żeby odsłonić gotowy obraz.
        frame(last);
      }),
  };
}
