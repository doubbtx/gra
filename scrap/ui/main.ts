import { MINIGAMES, type MinigameKey } from '../../src/campaign/data/minigames.ts';
import { PITCH } from '../../src/campaign/data/texts.ts';
import { GENERALS } from '../../src/data/generals.ts';
import { isTouch } from '../../src/ui/device.ts';
import { PADS } from '../../src/ui/pads.ts';
import { plain } from '../../src/ui/plain.ts';
import { Synth } from '../../src/ui/synth.ts';
import { openShell } from '../../src/game/shell.ts';
import type { OpenMinigame } from '../../src/game/minigame.ts';
import { parts, budget, arenas, hints, isGun, isTool, combos } from '../data/parts.ts';
import { target, editable, cost, mass, idle, places, maxSpeed, len, dist, type Event, type State, type Input } from '../sim/game.ts';
import { SCRAP } from '../sim/online.ts';
import { icon } from './icons.ts';
import { World } from './world.ts';
import css from './style.css?inline';

// Rejestr wyłącznie w samodzielnej stronie. Losowanie i serwer kampanii pozostają bez zmian.
const key = 'scrap' as MinigameKey;
const controls = [
  { keys: ['Klik'], text: 'wybierz część i miejsce montażu' },
  { keys: ['WASD'], text: 'prowadź auto lub przesuwaj dźwig' },
  { keys: ['Mysz'], text: 'przeciągnij, żeby wycelować' },
  { keys: ['Spacja', 'E'], text: 'strzał lub zrzut złomu • sprzęt' },
];
const how =
  'Wydaj 16 śrub na własne auto. Uderzaj w koła i silnik z tyłu. Po rozbiciu zrzucaj złom. Między bitwami wymień jedną część. Co 20 obrażeń dostajesz punkt, za rozbicie 2, za przetrwanie 4.';
PADS[key] = {
  stick: 'drive',
  drag: 'look',
  chooser: '.sc-garage',
  buttons: [
    { key: 'Space', label: 'Ogień' },
    { key: 'KeyE', label: 'Sprzęt' },
  ],
  how: [
    { keys: ['Dotyk'], text: 'wybierz część i jej miejsce' },
    { keys: ['Gałka'], text: 'jazda i dźwig' },
    { keys: ['Przesuń'], text: 'celowanie' },
    { keys: ['Ogień', 'Sprzęt'], text: 'broń lub zrzut • sprzęt' },
  ],
};

const card: (typeof MINIGAMES)[number] = { key, kind: 'driving', name: 'Wojna złomów', how, controls: isTouch ? PADS[key].how : controls };
if (!MINIGAMES.some((entry) => entry.key === key)) Object.assign(MINIGAMES, { [MINIGAMES.length]: card });
Object.assign(PITCH, { [key]: 'Zbuduj maszynę, przetrwaj trzy bitwy i zrób z rywali złom.' });

class Sound extends Synth {
  protected override readonly scene = 'amb_garage';
  onEvents(events: readonly Event[], me: number, s: State) {
    const p = s.players[me]!;
    if (s.phase === 'fight' && p.hp) this.hum('auto', 'engine_jeep', 0.17, 0.75 + len(p.vx, p.vy) * 0.034);
    for (const e of events) {
      const vol = e.player === me ? 0.76 : 0.23;
      if (e.type === 'fit' && e.player === me) this.effect('part_fit', 0.66);
      if (e.type === 'shot') this.effect(e.id === 11 ? 'hook' : e.id === 9 ? 'soup_splash' : 'cannon', vol);
      if (e.type === 'use') this.effect(e.id === 15 ? 'rocket' : 'hook_hit', vol);
      if (e.type === 'hit') this.effect('car_crash', vol * 0.58);
      if (e.type === 'break') this.effect('wheel_off', vol);
      if (e.type === 'wreck') this.effect('wreck', vol);
      if (e.type === 'start') this.effect('shift_bell', 0.65);
      if (e.type === 'over') this.finale(places(s)[me]!, s.players.length);
    }
  }
}
class Controls {
  active = false;
  onRelease = () => {};
  keys = new Set<string>();
  aim = 0;
  pointer = false;
  chosen = 0;
  slot = 1;
  phase = '';
  queue: Input[] = [];
  garage = false;
  canEdit = true;
  constructor(canvas: HTMLCanvasElement, w: World) {
    addEventListener('keydown', (e) => {
      if (!this.active) return;
      this.keys.add(e.code);
      if (this.garage && e.code === 'Enter') this.pick(this.slot);
      if (this.garage && e.code === 'ArrowRight') this.slot = (this.slot + 1) % 9;
      if (this.garage && e.code === 'ArrowLeft') this.slot = (this.slot + 8) % 9;
      if (this.garage && e.code === 'ArrowUp') this.chosen = (this.chosen + 1) % 14;
      if (this.garage && e.code === 'ArrowDown') this.chosen = (this.chosen + 13) % 14;
      if (e.code === 'KeyR') this.aim = 0;
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    canvas.addEventListener('pointerdown', () => (this.pointer = true));
    addEventListener('pointerup', () => (this.pointer = false));
    addEventListener('pointercancel', () => (this.pointer = false));
    addEventListener('pointermove', (e) => {
      if (!this.active || (!this.pointer && e.isTrusted)) return;
      if (this.garage) w.angle += e.movementX * 0.01;
      else this.aim = Math.max(-1, Math.min(1, this.aim + e.movementX * 0.004));
    });
  }
  offer: number[] = [];
  pick(slot: number) {
    const id = this.offer[this.chosen] ?? -1;
    this.queue.push({ ...idle, id, slot: id !== -1 && id < 4 ? 8 : slot, fit: true });
  }
  capture() {}
  clear() {
    this.pointer = false;
    this.keys.clear();
    this.queue = [];
  }
  reset() {
    this.clear();
    this.chosen = 0;
    this.aim = 0;
    this.phase = '';
  }
  release() {
    this.active = false;
    this.clear();
  }
  take(s: State, i: number) {
    this.canEdit = editable(s, i);
    if (this.phase !== s.phase) {
      this.phase = s.phase;
      this.queue = [];
      this.aim = 0;
      this.chosen = 3;
    }
    this.offer = s.offer;
    this.garage = s.phase === 'build' || s.phase === 'swap';
    if (this.garage) return this.queue.shift() ?? idle;
    const has = (k: string) => this.keys.has(k);
    this.aim = Math.max(-1, Math.min(1, this.aim + 0.036 * (Number(has('KeyF')) - Number(has('KeyQ')))));
    return {
      ...idle,
      turn: Number(has('KeyD') || has('ArrowRight')) - Number(has('KeyA') || has('ArrowLeft')),
      gas: Number(has('KeyW') || has('ArrowUp')) - Number(has('KeyS') || has('ArrowDown')),
      aim: this.aim,
      fire: has('Space'),
      use: has('KeyE'),
    };
  }
}
const name = (id: number) => parts[id]?.[0] ?? 'Usuń';
const order = [0, 1, 2, 3, 8, 4, 5, 6, 7];
function garage(s: State, i: number, c: Controls, cast: readonly number[]) {
  const p = s.players[i]!,
    kit = p.kit,
    swap = s.phase === 'swap',
    choice = s.offer[c.chosen] ?? -1;
  const ids = [0, 1, 2, 3, 4, 5, 12, 6, 7, 8, 9, 10, 11, 13];
  const menu = ids
    .map((j) => {
      const id = s.offer[j] ?? -1;
      return `<button data-part="${j}" aria-pressed="${c.chosen === j}" class="${id < 0 ? 'undo' : ''}">${id < 0 ? '×' : icon(id)}<b>${name(id)}</b>${id < 0 ? '' : `<small>${parts[id]![2]} ◆</small>`}</button>`;
    })
    .join('');
  const active = editable(s, i);
  const status = !active
    ? s.last.includes(i)
      ? 'Twój ruch za ' + Math.ceil((s.phaseEndsAt - s.tick - 240) / 60) + ' s'
      : 'Wybierają ostatni'
    : swap
      ? 'Wymień jedną część'
      : 'Zbuduj swój wóz';
  const combo = combos.find((a) => a.every((id) => kit.includes(id)));
  const rival = swap
    ? s.players
        .map((q, j) =>
          j === i
            ? ''
            : `<div><span><b style="color:${GENERALS[cast[j]!]!.uniform}">●</b> ${plain(GENERALS[cast[j]!]!.name)}</span>${q.kit
                .filter((id) => id >= 0)
                .map(icon)
                .join('')}</div>`,
        )
        .join('')
    : '';
  const pick = choice === -1 ? 'Odzyskaj śruby za wybraną część' : parts[choice]![3];
  return `<div class="sc-garage">
   <div class="sc-bin">
   <h2><span>${status}</span><b>${budget - cost(kit)} / ${budget} ◆</b></h2>
   <h1>${name(choice)}</h1>
   <p>${pick}</p>
   <div class="sc-numbers"><span>${mass(kit)} t</span><span>${Math.round(maxSpeed(p) * 3.6)} km/h</span><span>${kit[8] === 3 ? 180 : 155} blachy</span></div>
   <div class="sc-mounts"><b>▲ Przód</b><div class="sc-grid">${order.map((k) => `<button data-slot="${k}" aria-label="Miejsce ${k + 1}" class="${k === 8 ? 'base ' : ''}${k === c.slot ? 'picked' : ''}">${kit[k] === -1 ? '＋' : name(kit[k]!)}</button>`).join('')}</div><b>Tył ▼</b></div>
   <div class="sc-how">${choice >= 0 && choice < 4 ? 'Podwozie zmieniasz od razu.' : 'Wybierz część na dole, potem jej miejsce na schemacie.'}</div>
   ${combo ? `<div class="sc-pair">✓ ${combo.map(name).join(' + ')}</div>` : ''}</div>
   ${swap ? `<div class="sc-rivals">${rival}</div>` : ''}
   <div class="sc-fleet">${menu}</div></div>`;
}
function combat(s: State, i: number, w: World, cast: readonly number[]) {
  const p = s.players[i]!,
    timer = (t: number) => (t > s.tick ? ((t - s.tick) / 60).toFixed(1) + ' s' : 'Gotowe');
  if (s.phase === 'show') {
    const j = Math.round((1 - (s.phaseEndsAt - s.tick) / 240) * (s.players.length - 1));
    return `<div class="sc-head sc-intro"><strong>${arenas[s.yard]}</strong><br>${hints[s.yard]}</div><div class="sc-foot sc-parade">${plain(GENERALS[cast[j]!]!.name)} · ${s.players[
      j
    ]!.kit.filter((k) => k >= 0)
      .map(name)
      .join(' + ')}</div>`;
  }
  let tags = '',
    behind = Infinity,
    dir = '';
  const used: { x: number; y: number }[] = [];
  const guns = p.kit.flatMap((id, k) => (isGun(id) ? [k] : []));
  if (p.hp)
    for (const k of guns) {
      const { end, victim } = target(s, p, k);
      const a = w.project(end.x, end.y, 1.9);
      if (!a.visible) continue;
      tags += `<div class="sc-sight ${victim ? 'in-range' : ''}" style="left:${a.x}%;top:${a.y}%"></div>`;
    }
  s.players.forEach((q, j) => {
    if (!q.hp || i === j) return;
    const a = w.project(q.x, q.y, 3.55 + q.z);
    if (a.visible && a.y > 12 && a.y < 85) {
      a.x = Math.min(96, Math.max(4, a.x));
      const step = 3300 / innerHeight;
      while (used.some((u) => Math.abs(u.x - a.x) < 8200 / innerWidth && Math.abs(u.y - a.y) < step)) a.y -= step;
      if (a.y < 14 || (a.x < 22 && a.y < 20)) return;
      used.push(a);
      const g = GENERALS[cast[j]!]!;
      tags += `<div class="sc-tag" style="left:${a.x}%;top:${a.y}%">${plain(g.name)}<div style="width:${q.hp / 1.8}%;background:${g.uniform}"></div></div>`;
    } else if (dist(p, q) < behind) {
      behind = dist(p, q);
      dir = (q.x - p.x) * p.dy - (q.y - p.y) * p.dx > 0 ? '▶' : '◀';
    }
  });
  const wheel = p.wheels.filter(Boolean).length;
  const damaged = p.original.flatMap((id, k) => (id >= 0 && p.kit[k] === -1 ? [id] : []));
  const status = damaged.map((id) => '<del>' + icon(id) + '</del>').join('') + (wheel < 4 ? '<b>Koła ' + wheel + '/4</b>' : '');
  const warning = s.drops.some((d) => dist(p, d) < 3.8)
    ? 'Uciekaj spod dźwigu!'
    : p.flip > s.tick
      ? 'Dachowanie!'
      : !p.engine
        ? 'Uszkodzony silnik'
        : p.oil > s.tick && p.kit[8] !== 2
          ? 'Poślizg!'
          : '';
  return (
    tags +
    `<div class="sc-place">BITWA ${s.round + 1} / 3 · ${arenas[s.yard]}</div>
 ${p.flash > s.tick ? '<div class="sc-flash"></div>' : ''}
 ${p.hp && status ? '<div class="sc-lost">' + status + '</div>' : ''}
 ${
   p.hp
     ? `<div class="sc-meter"><strong>${p.hp}</strong> blachy <b>${Math.round(len(p.vx, p.vy) * 3.6)} km/h</b>
 <div class="sc-health"><div style="width:${p.hp / (p.kit[8] === 3 ? 1.8 : 1.55)}%"></div></div>
 <span>${p.kit.filter(isGun).map(name).join(' + ') || 'Brak broni'} · ${p.kit.some(isGun) ? timer(p.gun) : 'Taranuj'}</span>
 <span>${p.kit.filter(isTool).map(name).join(' + ') || 'Brak sprzętu'} ${p.kit.some(isTool) ? '· ' + timer(p.tool) : ''}</span></div>
 ${dir ? `<div class="sc-dir" style="${dir === '▶' ? 'right' : 'left'}:2%">${dir} ${Math.round(behind)} m</div>` : ''}
 ${warning ? `<div class="sc-head">${warning}</div>` : ''}`
     : `<div class="sc-meter">Dźwig · ${timer(p.crane)}<span>Wyceluj i zrzuć złom</span></div>`
 }`
  );
}
export const openScrap: OpenMinigame = (stage) =>
  openShell<State, Input>(stage, {
    key,
    css,
    save: 'scrap:2',
    rules: SCRAP,
    act(canvas, desk) {
      const world = new World(canvas),
        controls = new Controls(canvas, world),
        sound = new Sound();
      let before = '';
      stage.addEventListener('click', (e) => {
        if (!controls.active || !(e.target instanceof Element)) return;
        const b = e.target.closest('button');
        if (!b) return;
        if (!controls.canEdit && b.dataset.slot !== undefined) {
          desk.panel().tell('Poczekaj na swoją kolej');
          return;
        }
        if (b.dataset.part !== undefined) {
          controls.chosen = Number(b.dataset.part);
          if (controls.chosen < 3 && controls.canEdit) controls.pick(8);
        }
        if (b.dataset.slot !== undefined) {
          const k = Number(b.dataset.slot);
          controls.slot = k;
          if (controls.chosen < 3 && k !== 8) {
            desk.panel().tell('Wybierz broń lub sprzęt ze składu');
            return;
          }
          if (controls.chosen >= 3 && k === 8) {
            desk.panel().tell('Tu pasuje tylko podwozie');
            return;
          }
          controls.pick(k);
        }
      });
      return {
        controls,
        sound,
        world,
        opening: [],
        input: (s, i) => controls.take(s, i),
        reset() {
          before = '';
        },
        onTick(events, s, i) {
          for (const e of events)
            if (e.player === i) {
              if (e.type === 'blocked') desk.panel().tell('Brakuje śrub! Usuń inną część');
              if (e.type === 'break')
                desk.panel().tell(e.id === -3 ? 'Urwane koło!' : e.id === -2 ? 'Silnik oberwał!' : 'Odpada ' + name(e.id) + '!');
              if (e.type === 'wreck') desk.panel().tell('Twój dźwig! Zrzucaj złom');
              if (e.type === 'repair') desk.panel().tell('Naprawa +' + e.id);
            }
          if (events.some((e) => e.type === 'wreck' && e.id === i && e.player !== i)) desk.panel().tell('Rozbicie! +2 pkt');
          if (events.some((e) => e.type === 'over')) desk.announcer.watch(s.players.map((p) => p.points));
        },
        update(s, i, cast) {
          const panel = desk.panel(),
            secs = Math.ceil((s.phaseEndsAt - s.tick) / 60);
          panel.time(String(secs), secs <= 5);
          panel.score(
            places(s),
            s.players.map((p) => p.points),
            cast,
            i,
          );
          const html = s.phase === 'build' || s.phase === 'swap' ? garage(s, i, controls, cast) : combat(s, i, world, cast);
          if (html !== before) panel.own.innerHTML = before = html;
        },
        results: (s) => ({
          points: s.players.map((p) => p.points),
          columns: ['Obrażenia', 'Rozbicia', 'Przetrwane'],
          cells: (i) => {
            const p = s.players[i]!;
            return [p.damage, p.kills, p.wins];
          },
        }),
      };
    },
  });
