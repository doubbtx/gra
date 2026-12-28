import { COLOR } from '../data/look.ts';
import { type Kind, KINDS, MODELS } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { pageNumber } from '../sim/make.ts';
import type { Cut, Fact, Page, WireCheck } from '../sim/types.ts';
import { signSvg } from './signs.ts';

const plain = (fact: Fact): string => {
  if (fact.is === 'cells') return TEXTS.facts.cells(fact.n);
  if (fact.is === 'sticker') return TEXTS.facts.sticker(fact.n);
  return TEXTS.facts[fact.is];
};
/** Próbka kabla obok zdania, z tymi samymi paskami co na bombie. */
const wire = (color: number): string => {
  const { color: paint, ring, rings } = COLOR[color]!;
  const stripes = Array.from({ length: rings }, (_, i) => (rings === 1 ? '<i style="left:36%;width:28%"></i>' : `<i style="left:${((i + 0.5) / rings) * 100}%"></i>`)).join('');
  return `<span class="wire" style="background:${paint};--ring:${ring}">${stripes}</span>`;
};
const check = (when: WireCheck): string => ('color' in when ? `${wire(when.color)}${TEXTS.wires[when.is](when.color)}` : plain(when));
function cut(it: Cut): string {
  if (it.at === 'nth') return TEXTS.wires.nth(it.n);
  return it.at === 'last' ? TEXTS.wires.end : TEXTS.wires[it.at](it.color);
}
const rule = (when: string, then: string): string => `<li><span>${when}</span><b>${then}</b></li>`;

function body(page: Page, seed: number): string {
  if (page.kind === 'contents') {
    const cell = (kind: Kind, model: number) => `<td><button type="button" data-page="${pageNumber(seed, kind, model)}">${pageNumber(seed, kind, model)}</button></td>`;
    const models = Array.from({ length: MODELS }, (_, model) => model);
    return `<p>${TEXTS.contentsHow}</p><table class="index"><tr><th></th>${models.map((model) => `<th>${TEXTS.model(model)}</th>`).join('')}</tr>${KINDS.map((kind) => `<tr><td>${TEXTS.names[kind]}</td>${models.map((model) => cell(kind, model)).join('')}</tr>`).join('')}</table>`;
  }
  if (page.kind === 'joke') return `<ol class="joke">${TEXTS.jokes[page.n]!.lines.map((line) => `<li>${line}</li>`).join('')}</ol>`;
  if (page.kind === 'wires') return `<p>${TEXTS.wires.how}</p><ol class="rules">${page.rules.map(({ when, cut: it }) => rule(check(when), cut(it))).join('')}${rule(TEXTS.wires.other, cut(page.other))}</ol>`;
  if (page.kind === 'dial') return `<p>${TEXTS.dial.how}</p><ol class="rules"><li><b>${TEXTS.dial.start[page.start]}</b></li>${page.steps.map(({ when, add }) => rule(when ? plain(when) : TEXTS.dial.always, TEXTS.dial.add(add))).join('')}</ol><p class="last">${TEXTS.dial.end}</p>`;
  if (page.kind === 'signs') return `<p>${TEXTS.signs.how}</p><div class="signs">${page.columns.map((column) => `<div>${column.map(signSvg).join('')}</div>`).join('')}</div>`;
  if (page.kind === 'button')
    return `<p>${TEXTS.button.how}</p><div class="lights">${page.digits.map((digit, color) => `<div><span style="background:${COLOR[color]!.color};color:${color < 2 ? '#fff' : 'var(--ink)'}">${TEXTS.colors[color]}</span><b>${digit}</b></div>`).join('')}</div><ul class="rules">${rule(TEXTS.button.word(page.word), TEXTS.button.always(page.always))}</ul>`;
  if (page.kind === 'levers') {
    const cell = (way: 'up' | 'down' | 'fact') => `<td class="${way}">${TEXTS.levers[way]}</td>`;
    const row = (lit: 0 | 1) => `<tr><th>${lit ? TEXTS.levers.lit : TEXTS.levers.dark}</th>${cell(page.table[lit]![1]!)}${cell(page.table[lit]![0]!)}</tr>`;
    return `<p>${TEXTS.levers.how}</p><table class="levers"><tr><th></th><th>${TEXTS.levers.star}</th><th>${TEXTS.levers.plain}</th></tr>${row(1)}${row(0)}</table><ul class="rules">${rule(plain(page.fact), TEXTS.levers.then)}<li><span>${TEXTS.levers.otherwise}</span></li></ul>`;
  }
  return `<p>${TEXTS.crank.how}</p><ol class="rules"><li><b>${TEXTS.crank.turns(page.add)}</b></li>${rule(plain(page.when), TEXTS.crank.more(page.more))}<li><b>${TEXTS.crank.way(page.right)}</b></li><li><span>${wire(page.swap)}${TEXTS.crank.swap(page.swap, !page.right)}</span></li></ol>`;
}

/** Jedna strona instrukcji. Wzór stoi zaraz przy tytule, bo łatwo otworzyć nie tę stronę. */
export function pageHtml(page: Page, n: number, seed: number): string {
  const title = page.kind === 'contents' ? TEXTS.contents : page.kind === 'joke' ? TEXTS.jokes[page.n]!.title : TEXTS.names[page.kind];
  return `<header><h2>${title}</h2>${'model' in page ? `<b>${TEXTS.model(page.model)}</b>` : ''}</header>${body(page, seed)}<footer>${n || ''}</footer>`;
}
