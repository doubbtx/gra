// Podgląd stylu: generałowie, minigra i szkic mapy. Otwórz /preview/ w trybie dev.
import '../src/ui/fonts.css';
import { PALACE_GARDEN } from '../src/data/arena.ts';
import { BOT_SKILLS } from '../src/data/bots.ts';
import { GENERALS } from '../src/data/generals.ts';
import { botInput, createBot } from '../src/sim/bots.ts';
import { createMatch, step } from '../src/sim/match.ts';
import { buildGrid } from '../src/sim/navigation.ts';
import { drawGeneral } from '../src/ui/drawGeneral.ts';
import { C } from '../src/ui/palette.ts';
import { positionsOf, Renderer } from '../src/ui/render.ts';
import { drawMap } from './drawMap.ts';

const get = (id: string) => document.getElementById(id) as HTMLCanvasElement;
await Promise.all(['700 40px Corben', '500 20px Rubik'].map((font) => document.fonts.load(font, 'Wąsalski ć ó')));

const cast = get('cast').getContext('2d')!;
cast.scale(2, 2);
cast.fillStyle = C.gravel;
cast.fillRect(0, 0, 1600, 520);
cast.fillStyle = C.lawn;
cast.fillRect(0, 400, 1600, 120);
GENERALS.forEach((general, i) => {
  cast.save();
  cast.translate(110 + i * 197, 426);
  cast.fillStyle = C.shadow;
  cast.beginPath();
  cast.ellipse(10, 4, 62, 20, 0, 0, Math.PI * 2);
  cast.fill();
  cast.scale(2.3, 2.3);
  const extra = [0, 3, 1, 0, 2, 0, 5, 1][i]!;
  drawGeneral(cast, general, {
    aimX: i % 2 ? 0.75 : -0.6, aimY: 0.55, loaded: i % 3 !== 1, walk: 0, sway: i % 2 ? 0.1 : -0.12,
    hats: Array.from({ length: extra }, (_, k) => GENERALS[(i + k * 3 + 2) % 8]!),
  });
  cast.restore();
  cast.fillStyle = C.ink;
  cast.font = '700 24px Corben';
  cast.textAlign = 'center';
  cast.fillText(general.name, 110 + i * 197, 490);
});

const state = createMatch(PALACE_GARDEN, 8, 11);
const grid = buildGrid(PALACE_GARDEN);
const minds = state.players.map((p) => createBot(BOT_SKILLS.normal, 90 + p.id));
const renderer = new Renderer(get('arena'), PALACE_GARDEN);
renderer.resize(1600, 940, 0, 2);
const casting = GENERALS.map((_, i) => i);
let previous = positionsOf(state);
const until = Number(new URLSearchParams(location.search).get('tick') ?? 2600);
while (state.tick < until) {
  previous = positionsOf(state);
  step(state, minds.map((mind, id) => botInput(mind, state, id, grid)), PALACE_GARDEN);
  if (state.tick > until - 60) {
    renderer.onEvents(state.events, state, casting);
    renderer.draw({ state, previous, alpha: 1, time: state.tick * 16.7, dt: 1 / 60, cast: casting, human: 0, pointer: null });
  }
}
const me = state.players[0]!;
renderer.draw({
  state, previous, alpha: 1, time: state.tick * 16.7, dt: 0.001, cast: casting, human: 0,
  pointer: { x: me.x + me.aimX * 210, y: me.y + me.aimY * 210 },
});

const map = get('map').getContext('2d')!;
map.scale(2, 2);
drawMap(map);
document.body.dataset.ready = 'yes';
