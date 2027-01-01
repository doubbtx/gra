import '../src/ui/fonts.css';
import * as T from 'three';
import { Art, Figure, studio } from '../src/ui/figure.ts';
import { GENERALS, OWN, setOwn } from '../src/data/generals.ts';
import { randomOwn } from '../src/wardrobe/data/own.ts';
import { stride } from '../src/ui/moves.ts';

const $ = <E extends HTMLElement>(id: string) => document.getElementById(id) as E;
const who = $<HTMLSelectElement>('who');
const strip = $<HTMLCanvasElement>('strip');
const ctx = strip.getContext('2d')!;
const speed = 5;
const cycle = stride(speed) / speed;
const step = 1 / 120;
let mode = 'run';
let time = 0;
const pressed = (id: string) => $(id).getAttribute('aria-pressed') === 'true';
const set = (id: string, value: boolean) => $(id).setAttribute('aria-pressed', String(value));
set('calm', matchMedia('(prefers-reduced-motion: reduce)').matches);
setOwn({ ...randomOwn(() => 0.25), back: 'cape', gloves: '#f0c419', girth: 1.12, feet: 'boots', hat: 'garrison', build: 'closet' });
const art = new Art();
const scene = new T.Scene();
studio(scene);
const camera = new T.OrthographicCamera(-9.6, 9.6, 1.6, -1.6, 0.01, 50);
camera.position.set(0, 1.4, 8);
const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.45;
renderer.setSize(strip.width, strip.height, false);
$('stage').append(renderer.domElement);
const line = GENERALS.map((g, i) => {
  const name = i === OWN ? 'Peleryna i rękawice' : g.name;
  who.add(new Option(name, String(i)));
  if (i < 8) $('names').append(Object.assign(document.createElement('span'), { textContent: name }));
  const figure = new Figure(art, i, false);
  scene.add(figure.root);
  return figure;
});

function pose(person: Figure, t: number, dt: number) {
  const v = mode === 'idle' ? 0 : mode === 'start' ? Math.min(1, t / 0.19) : mode === 'stop' ? Math.min(1, Math.max(0, (0.25 - t) / 0.19)) : 1;
  person.pose({ speed: speed * v, sideSpeed: 0, loaded: false, slope: 0, charging: false, stunned: false, stack: [], calm: pressed('calm'), time: t * 1000, dt });
}

// Rozbieg przed pierwszą klatką biegu i hamowania. Startujemy z tego samego miejsca w cyklu.
function reset(person: Figure) {
  person.pose({ speed: 0, sideSpeed: 0, loaded: false, slope: 0, charging: false, stunned: false, stack: [], time: 0, dt: 2 });
  if (mode === 'run' || mode === 'stop') for (let i = 0; i < 120; i++) pose(person, -1, 2 * cycle / 120);
}
function row() {
  const last = Math.max(7, +who.value);
  line.forEach(({ root }, i) => {
    root.visible = i < 7 || i === last;
    root.position.x = (Math.min(i, 7) - 3.5) * 2.4;
    root.rotation.y = pressed('side') ? Math.PI / 2 : 0;
  });
  $('names').lastElementChild!.textContent = last === OWN ? 'Przebieralnia' : GENERALS[last]!.name;
  renderer.render(scene, camera);
  $('calls').textContent = 'Osiem postaci · ' + renderer.info.render.calls + ' wywołań rysowania na klatkę';
}

function frames() {
  const actor = line[+who.value]!;
  line.forEach(f => f.root.visible = f === actor);
  actor.root.rotation.y = Math.PI / 2;
  actor.root.position.x = 0;
  camera.left = -1.2;
  camera.right = 1.2;
  camera.updateProjectionMatrix();
  renderer.setSize(240, 320, false);
  ctx.fillStyle = '#30364e';
  ctx.fillRect(0, 0, strip.width, strip.height);
  ctx.fillStyle = '#8991aa';
  ctx.fillRect(0, 300, strip.width, 2);
  reset(actor);
  let t = 0;
  for (let i = 0; i < 8; i++) {
    const until = mode === 'run' ? i * cycle / 8 : i * 0.085;
    while (t < until) {
      const dt = Math.min(step, until - t);
      t += dt;
      pose(actor, t, dt);
    }
    renderer.render(scene, camera);
    ctx.drawImage(renderer.domElement, i * 240, 0);
    ctx.fillStyle = '#626c88';
    ctx.fillRect(i * 240, 0, 1, strip.height);
    ctx.fillStyle = '#f9eedb';
    ctx.font = 'bold 16px system-ui';
    ctx.fillText(String(i + 1), i * 240 + 12, 24);
  }
  $<HTMLAnchorElement>('save').href = strip.toDataURL();
  camera.left = -9.6;
  camera.right = 9.6;
  camera.updateProjectionMatrix();
  renderer.setSize(strip.width, strip.height, false);
  time = 0;
  line.forEach(reset);
  row();
}
for (const button of document.querySelectorAll<HTMLButtonElement>('#mode button')) {
  button.onclick = () => {
    mode = button.value;
    for (const other of document.querySelectorAll('#mode button')) other.setAttribute('aria-pressed', String(other === button));
    frames();
  };
}
for (const id of ['side', 'calm', 'slow', 'pause']) $(id).onclick = () => {
  set(id, !pressed(id));
  $('pause').textContent = pressed('pause') ? 'Wznów' : 'Pauza';
  if (id === 'calm') frames();
  else row();
};
who.onchange = frames;
frames();
let prev = performance.now();
function draw(now: number) {
  const dt = Math.max(0, Math.min(0.06, (now - prev) / 1000)) * (pressed('slow') ? 0.25 : 1);
  prev = now;
  if (!pressed('pause')) {
    time += dt;
    if (mode !== 'run' && time > 1.35) {
      time = 0;
      line.forEach(reset);
    }
    line.forEach(person => pose(person, time, dt));
    row();
  }
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
