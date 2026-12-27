import * as THREE from 'three';
import type { Arena, House, Solid } from '../sim/types.ts';
import { bake, ball, box, group, limb, paintLast, part, path, put, sign, slab, tube } from './kit.ts';
import { bench, cistern, clock, drums, flatcar, forklift, pillar, rack, wagon } from './stock.ts';

/** Tyle jednostek symulacji ma jeden metr. */
export const UNITS = 44;

const CONCRETE = ['#a79fa0', '#9c9496', '#b1a9a8', '#a29a9e'];
const CREAM = '#f3e9d8';
const RED = '#c32633';
const GREEN = '#55673f';
const LIT = '#ffca62';

export function dice(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Trylinka: sześciokątne płyty, każda trochę inna, tu i ówdzie wybita i zarośnięta. */
function paving(w: number, d: number, indoors: (x: number, z: number, margin: number) => boolean): THREE.Group {
  const g = group();
  const random = dice(41);
  const r = 0.62;
  const stepX = r * Math.sqrt(3);
  const stepZ = r * 1.5;
  const tones = ['#8f8488', '#988c8e', '#857b82', '#a09394', '#8b8189'];
  for (let row = -1; row * stepZ < d + r; row++) {
    for (let col = -1; col * stepX < w + r; col++) {
      const x = col * stepX + (row % 2 ? stepX / 2 : 0);
      const z = row * stepZ;
      const roll = random();
      if (indoors(x, z, -0.6)) continue;
      const fromCenter = Math.hypot(x - w / 2, z - d / 2);
      if (roll < 0.035 && !indoors(x, z, 0.8)) {
        // Brakująca płyta: żołnierze pomalowali trawę na zielono, bo miała być wizytacja.
        for (let i = 0; i < 7; i++) g.add(put(part(new THREE.ConeGeometry(0.045, 0.16 + random() * 0.12, 4), i % 2 ? '#4fb84a' : '#3f9a44'), x + (random() - 0.5) * 0.7, 0.05, z + (random() - 0.5) * 0.7, random() * 0.5 - 0.25, 0, random() * 0.5 - 0.25));
        g.add(put(tube(r * 0.95, r * 0.95, 0.04, '#5b5248', 'matte', 6), x, -0.05, z));
        continue;
      }
      // Pobielony krąg wokół pomnika
      const whitewashed = fromCenter > 2.7 && fromCenter < 3.5;
      const tile = tube(r * 0.955, r * 0.985, 0.12, whitewashed ? '#e6dcd2' : tones[Math.floor(random() * 5)]!, 'matte', 6);
      // Spodu płyty nikt nie zobaczy, a to jedna czwarta jej trójkątów.
      tile.geometry.setIndex([...tile.geometry.getIndex()!.array].slice(0, -18));
      g.add(put(tile, x, -0.06 + (random() - 0.5) * 0.02, z, (random() - 0.5) * 0.018, 0, (random() - 0.5) * 0.018));
    }
  }
  return g;
}

/** Betonowy płot z prefabrykatów, wzór „romby i kółka”. Początek w (0, 0, 0), biegnie w stronę +x. */
export function fence(length: number, height: number, thick = 0.08): THREE.Group {
  const g = group();
  const count = Math.max(1, Math.round(length / 2.1));
  const step = length / count;
  const rows = 4;
  const rowH = (height - 0.06) / rows;
  for (let i = 0; i <= count; i++) {
    const x = Math.min(length - 0.09, Math.max(0.09, i * step));
    g.add(put(box(0.18, height, thick + 0.1, '#8d8589'), x, height / 2, 0), put(box(0.24, 0.07, thick + 0.16, '#b9b1ae'), x, height + 0.02, 0));
  }
  // Cienka płyta w środku zasłania szpary między prefabrykatami. Przez mur nie może być nic widać.
  g.add(put(box(length - 0.1, height - 0.04, thick * 0.5, '#6f676d'), length / 2, height / 2 - 0.02, 0));
  for (let i = 0; i < count; i++) for (let row = 0; row < rows; row++) {
    const x = (i + 0.5) * step;
    const y = 0.03 + (row + 0.5) * rowH;
    g.add(put(box(step - 0.16, rowH - 0.03, thick, CONCRETE[(i * 3 + row) % 4]!), x, y, 0));
    const marks = Math.max(1, Math.floor((step - 0.2) / 0.48));
    for (let k = 0; k < marks; k++) {
      const at = x + (k - (marks - 1) / 2) * 0.48;
      for (const side of [-1, 1]) {
        const z = side * (thick / 2 + 0.01);
        const tone = CONCRETE[(i + row + k + 1) % 4]!;
        g.add(row === rows - 1 ? put(tube(0.14, 0.14, 0.04, tone, 'matte', 8), at, y, z, Math.PI / 2) : put(tube(0.2, 0.2, 0.04, tone, 'matte', 4), at, y, z, Math.PI / 2));
      }
    }
  }
  return g;
}

function sandbags(w: number, d: number, height: number): THREE.Group {
  const g = group();
  const along = w >= d;
  const length = along ? w : d;
  const thick = along ? d : w;
  const rows = Math.round(height / 0.262);
  const tones = ['#c4aa7a', '#b69b6c', '#cfb688', '#ad9365'];
  const inner = group();
  for (let row = 0; row < rows; row++) {
    // Co drugi rząd jest przesunięty o pół worka i kończy się połówkami.
    const whole = Math.max(1, Math.round(length / 0.66));
    const pitch = length / whole;
    const y = 0.13 + row * (height / rows);
    const tone = (i: number) => tones[(i * 3 + row * 5) % 4]!;
    if (row % 2) for (const s of [-1, 1]) inner.add(put(ball(0.5, tone(s + 1), 'matte', [pitch * 0.72, 0.37, thick * 1.12], 2), s * (length / 2 - pitch * 0.27), y, 0));
    const count = whole - (row % 2);
    for (let i = 0; i < count; i++) {
      const bag = ball(0.5, tone(i), 'matte', [pitch * 1.2, 0.37, thick * 1.12], 2);
      inner.add(put(bag, (i - (count - 1) / 2) * pitch, y, 0, 0, Math.sin(i * 5 + row * 3) * 0.05, Math.sin(i * 3.1 + row) * 0.04));
    }
  }
  // Rdzeń, żeby między workami nie było prześwitów
  inner.add(put(box(length - 0.34, height - 0.12, thick * 0.62, '#8a744c'), 0, height / 2 - 0.04, 0));
  for (const s of [-1, 1]) inner.add(put(box(0.1, height + 0.12, 0.1, '#6b4a30'), s * (length / 2 - 0.05), height / 2, thick / 2 + 0.05), put(box(0.1, height + 0.12, 0.1, '#6b4a30'), s * (length / 2 - 0.05), height / 2, -thick / 2 - 0.05));
  // Przesuwa się środek, a nie cała grupa, bo tę dopiero ustawi `buildSolid`.
  g.add(put(inner, w / 2, 0, d / 2, 0, along ? 0 : Math.PI / 2));
  return g;
}

const CRATE_LABELS = [['BUTY', 'same lewe'], ['MYDŁO', 'nieużywane'], ['TAJNE', 'nie czytać'], ['KONSERWY', 'chyba']] as const;

function crates(w: number, d: number, height: number, seed: number): THREE.Group {
  const g = group();
  const count = 3;
  const size = w / count;
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5) * size;
    const wood = ['#7b7245', '#6d683f', '#867b4b'][(i + seed) % 3]!;
    g.add(put(box(size - 0.05, height - 0.06, d - 0.04, wood), x, height / 2, d / 2));
    for (const y of [0.09, height - 0.06]) g.add(put(box(size - 0.01, 0.1, d + 0.03, '#565232'), x, y, d / 2));
    const planks = Math.max(3, Math.round(d / 0.2));
    for (let k = 0; k < planks; k++) g.add(put(box(size - 0.09, 0.03, d / planks - 0.025, k % 2 ? '#8d8252' : '#7f7549'), x, height, (k + 0.5) * (d / planks)));
    for (const s of [-1, 1]) {
      const [first, second] = CRATE_LABELS[(i + seed + (s > 0 ? 0 : 2)) % CRATE_LABELS.length]!;
      g.add(put(sign(size * 0.8, 0.5, wood, '#f4ecc9', [[first, 0.38], [second, 0.27]], false), x, height * 0.48, d / 2 + s * (d / 2 - 0.012), 0, s > 0 ? 0 : Math.PI));
    }
  }
  return g;
}

/** Ściana z pustaków, których nikt nie otynkował do końca. Początek w (0, 0, 0). */
function wall(w: number, d: number, height: number, seed: number): THREE.Group {
  const along = w >= d;
  const length = along ? w : d;
  const thick = along ? d : w;
  const g = group();
  const random = dice(seed * 37 + 11);
  // Wysoką ścianę kończy betonowy wieniec, a murek pod oknem parapet.
  const cap = height > 2 ? 0.2 : 0.07;
  const rows = Math.round((height - cap) / 0.36);
  const rowH = (height - cap) / rows;
  const bricks = ['#a8674c', '#9c5d44', '#b07256', '#935741', '#a96b50'];
  g.add(
    put(box(length - 0.04, height - 0.04, thick * 0.8, '#a59a92'), 0, height / 2 - 0.02, 0),
    put(box(length, cap, thick + (height > 2 ? 0 : 0.06), '#9f9795'), 0, height - cap / 2, 0),
  );
  const count = Math.max(1, Math.round(length / 0.58));
  const pitch = length / count;
  for (let row = 0; row < rows; row++) {
    // Co drugi rząd zaczyna się i kończy połówką.
    const halves = row % 2 === 1 && count > 1;
    for (let i = 0; i < (halves ? count + 1 : count); i++) {
      const half = halves && (i === 0 || i === count);
      const x = halves ? (i === 0 ? pitch / 4 : i === count ? length - pitch / 4 : i * pitch) : (i + 0.5) * pitch;
      const plastered = Math.sin(x * 1.15 + seed * 2.1) + Math.sin(row * 0.85 + seed * 1.4) > -0.55;
      const tone = plastered ? ['#cfc4a4', '#c6b997', '#d6ccb0'][Math.floor(random() * 3)]! : bricks[Math.floor(random() * 5)]!;
      g.add(put(box((half ? pitch / 2 : pitch) - 0.026, rowH - 0.026, thick + (plastered ? 0.03 : 0), tone), x - length / 2, (row + 0.5) * rowH, 0));
    }
  }
  if (!along) g.rotation.y = Math.PI / 2;
  return group(put(g, w / 2, 0, d / 2));
}

const MENU = [['GROCHÓWKA', 'bez grochu'], ['KOTLETY', 'wydane']] as const;

/** Lada w stołówce. Naczynia są niskie, bo nabój przelatuje nad nimi. */
function counter(w: number, d: number, height: number, index: number): THREE.Group {
  const along = w >= d;
  const length = along ? w : d;
  const thick = along ? d : w;
  const g = group(
    put(box(length - 0.08, height - 0.08, thick - 0.08, '#5f7f78'), 0, height / 2 - 0.04, 0),
    put(box(length, 0.08, thick, '#d8d2c8', 'shiny'), 0, height - 0.04, 0),
    put(box(length - 0.04, 0.1, thick - 0.04, '#3f5a55'), 0, 0.05, 0),
  );
  const panels = Math.round(length / 0.7);
  for (let i = 1; i < panels; i++) g.add(put(box(0.05, height - 0.16, thick - 0.05, '#4d6b65'), (i / panels - 0.5) * length, height / 2, 0));
  const [first, second] = MENU[index % 2]!;
  for (const s of [-1, 1]) g.add(put(sign(1.5, 0.56, CREAM, '#8f1f2a', [[first, 0.36], [second, 0.27]]), 0, height * 0.52, s * (thick / 2 + 0.005), 0, s > 0 ? 0 : Math.PI));
  for (let i = 0; i < 5; i++) {
    const x = (i / 4 - 0.5) * (length - 0.6);
    if (i === 1) g.add(put(tube(0.21, 0.19, 0.2, '#8a9098', 'shiny', 10), x, height + 0.1, 0), put(tube(0.17, 0.17, 0.02, '#a3a04a', 'matte', 10), x, height + 0.2, 0));
    else g.add(put(tube(0.16, 0.1, 0.03, '#f3efe6', 'matte', 9), x, height + 0.015, (i % 2) * 0.12 - 0.04), put(box(0.03, 0.012, 0.22, '#a9adb5', 'shiny'), x + 0.24, height + 0.006, 0, 0, i));
  }
  if (!along) g.rotation.y = Math.PI / 2;
  return group(put(g, w / 2, 0, d / 2));
}

/** Ciężarówka bez kół. Stoi na cegłach i cała mieści się w prostokącie z areny. */
function truck(w: number, d: number, height: number): THREE.Group {
  const g = group();
  const paint = '#5b6b41';
  const dark = '#454f33';
  const cab = 1.75;
  const bed = w - cab - 0.12;
  const bedX = w / 2 - bed / 2;
  const cabX = -w / 2 + cab / 2;
  const deck = 0.86;
  // Cień pod podwoziem, żeby nie było widać na drugą stronę: tamtędy nabój nie przeleci.
  g.add(put(box(w - 0.3, 0.6, d - 0.24, '#45404c'), 0, 0.3, 0), put(box(w - 0.1, 0.16, d - 0.5, '#3a363d'), 0, 0.66, 0));
  for (const x of [cabX, bedX - 0.3, bedX + 1.0]) for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) g.add(put(box(0.62, 0.15, 0.34, i % 2 ? '#a85838' : '#b86545'), x + (i % 2) * 0.05, 0.08 + i * 0.16, s * (d / 2 - 0.18), 0, (i % 2) * 0.06));
    g.add(put(tube(0.2, 0.2, 0.16, '#6d7078', 'shiny', 8), x, 0.62, s * (d / 2 - 0.12), Math.PI / 2));
  }
  // Skrzynia z plandeką
  g.add(put(box(bed, 0.42, d - 0.04, paint), bedX, deck + 0.13, 0), put(box(bed - 0.08, height - deck - 0.62, d - 0.12, '#7d7d57'), bedX, (height + deck) / 2 + 0.05, 0));
  g.add(put(box(bed - 0.04, 0.34, d - 0.5, '#8a8a62'), bedX, height - 0.17, 0));
  for (const s of [-1, 1]) g.add(put(box(bed - 0.06, 0.4, 0.3, '#838359'), bedX, height - 0.28, s * (d / 2 - 0.24), s * 0.72));
  for (let i = 0; i <= 4; i++) {
    const x = bedX + (i / 4 - 0.5) * (bed - 0.12);
    for (const s of [-1, 1]) g.add(put(box(0.07, height - deck - 0.7, 0.04, '#686845'), x, (height + deck) / 2 + 0.02, s * (d / 2 - 0.045)), put(box(0.06, 0.38, 0.05, dark), x, deck + 0.13, s * (d / 2 - 0.01)));
  }
  for (const s of [-1, 1]) g.add(put(sign(2.1, 0.72, '#7d7d57', '#f4ecc9', [['SPRAWNY', 0.42], ['w papierach', 0.28]], false), bedX, height - 0.95, s * (d / 2 - 0.015), 0, s > 0 ? 0 : Math.PI));
  // Kabina
  g.add(
    put(box(cab, 0.95, d - 0.06, paint), cabX, 1.12, 0),
    put(box(cab - 0.24, 0.72, d - 0.2, '#2f3a46', 'shiny'), cabX + 0.06, 1.94, 0),
    put(box(cab - 0.1, 0.14, d - 0.1, paint), cabX + 0.03, height - 0.18, 0),
    put(box(0.1, 0.22, d, dark), -w / 2 + 0.05, 0.74, 0),
    put(box(0.05, 0.42, 1.0, dark), -w / 2 + 0.005, 1.2, 0),
  );
  for (const s of [-1, 1]) {
    for (const x of [cabX - cab / 2 + 0.2, cabX + 0.12, cabX + cab / 2 - 0.05]) g.add(put(box(0.09, 0.78, 0.1, paint), x, 1.94, s * (d / 2 - 0.1)));
    g.add(put(box(0.05, 0.8, 0.02, dark), cabX + 0.1, 1.12, s * (d / 2 - 0.025)), put(box(0.18, 0.05, 0.03, '#a9adb5', 'shiny'), cabX + 0.3, 1.36, s * (d / 2 - 0.02)));
    // Jeden reflektor ktoś już sobie wziął.
    g.add(put(tube(0.15, 0.15, 0.05, s > 0 ? '#f7e6b4' : '#29262e', s > 0 ? 'shiny' : 'matte', 10), -w / 2 + 0.02, 1.18, s * (d / 2 - 0.3), 0, 0, Math.PI / 2));
  }
  g.add(put(box(0.09, 0.78, 0.08, paint), cabX - cab / 2 + 0.2, 1.94, 0));
  return group(put(g, w / 2, 0, d / 2));
}

/** Podłoga, więźba i szyldy budynku. Dachu nie ma: nabój ma prawo wylecieć górą. */
function house(place: House, wallTop: number, turned: boolean): THREE.Group {
  const w = place.w / UNITS;
  const d = place.h / UNITS;
  const canteen = place.look === 'canteen';
  const g = group();
  const random = dice(canteen ? 71 : 113);
  if (canteen) {
    // Linoleum w kratę
    const cols = Math.round(w / 0.9);
    const rows = Math.round(d / 0.9);
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
      const tone = (c + r) % 2 ? ['#cdb994', '#c6b18b'][Math.floor(random() * 2)]! : ['#7d4a3c', '#744337'][Math.floor(random() * 2)]!;
      g.add(put(box(w / cols, 0.06, d / rows, tone), (c + 0.5) * (w / cols), 0, (r + 0.5) * (d / rows)));
    }
  } else {
    const planks = Math.round(d / 0.3);
    for (let i = 0; i < planks; i++) g.add(put(box(w, 0.06, d / planks - 0.015, ['#8a6a48', '#7d5f40', '#957350'][Math.floor(random() * 3)]!), w / 2, 0, (i + 0.5) * (d / planks)));
    g.add(put(box(w, 0.04, d, '#4a382a'), w / 2, 0, d / 2));
  }
  // Więźba bez dachu
  const wood = ['#a87d4e', '#9b7145', '#b38857'];
  const ridge = wallTop + 1.75;
  const pairs = 8;
  const lean = Math.atan2(ridge - wallTop, d / 2);
  const long = Math.hypot(ridge - wallTop, d / 2) + 0.3;
  for (let i = 0; i < pairs; i++) {
    const x = 0.25 + (i / (pairs - 1)) * (w - 0.5);
    for (const s of [-1, 1]) g.add(put(box(0.1, 0.17, long, wood[i % 3]!), x + s * 0.03, (ridge + wallTop) / 2 + 0.04, d / 2 + s * (d / 4 + 0.05), s * lean));
    if (i % 2) g.add(put(box(0.07, 0.13, d * 0.42, wood[(i + 1) % 3]!), x, wallTop + 1.05, d / 2));
  }
  g.add(put(box(w - 0.1, 0.18, 0.12, '#8f683f'), w / 2, ridge - 0.02, d / 2));
  for (const z of [0.3, d - 0.3]) g.add(put(box(w - 0.1, 0.12, 0.16, '#8f683f'), w / 2, wallTop + 0.06, z));
  // Wiecha na szczycie. Miała wisieć tydzień.
  const top = group(put(tube(0.03, 0.03, 1.1, '#7d5f40', 'matte', 5), 0, 0.55, 0));
  for (let i = 0; i < 9; i++) top.add(put(part(new THREE.ConeGeometry(0.13, 0.42, 5), i % 2 ? '#8a7a3c' : '#6f7a3e'), Math.sin(i * 0.7) * 0.24, 0.95 + Math.cos(i * 0.7) * 0.24, 0, 0, 0, -i * 0.7));
  for (let i = 0; i < 3; i++) top.add(put(box(0.06, 0.6, 0.015, [RED, CREAM, '#e0a83a'][i]!), (i - 1) * 0.12, 0.45, 0.03, 0.1, 0, (i - 1) * 0.16));
  g.add(put(top, w - 0.25, ridge, d / 2));

  // Szyld nad drzwiami na plac, tabliczka o dachu od strony koszar i kartki na ściance działowej.
  const at = (x: number, z: number, y: number, out: number, board: THREE.Object3D) => {
    const px = turned ? w - x : x;
    const pz = turned ? d - z : z;
    g.add(put(group(board), px, y, pz, 0, (turned ? -out : out) > 0 ? 0 : Math.PI));
  };
  const name = canteen ? ([['STOŁÓWKA', 0.44], ['dziś to samo', 0.27]] as const) : ([['MAGAZYN', 0.44], ['wydajemy w środy', 0.25]] as const);
  at(7.5, d + 0.25, wallTop + 0.42, 1, group(put(box(3.5, 0.94, 0.1, '#8f1f2a'), 0, 0, -0.07), put(sign(3.4, 0.86, '#b3242f', '#fff3dc', name), 0, 0, -0.015)));
  at(2.75, -0.25, wallTop + 0.4, -1, group(put(box(2.9, 0.84, 0.1, '#6b4a30'), 0, 0, -0.07), put(sign(2.8, 0.78, '#f3d24a', '#2b2530', [['DACH', 0.42], ['w drodze od 1987', 0.27]]), 0, 0, -0.015)));
  const note = (x: number, side: number, lines: readonly (readonly [string, number])[]) => {
    const px = turned ? w - x : x;
    g.add(put(sign(1.2, 0.8, '#fbf5e6', '#3a2c2a', lines), px, 1.75, turned ? d - 2.4 : 2.4, 0, (turned ? -side : side) * (Math.PI / 2)));
  };
  const [left, right] = canteen
    ? ([[['SMACZNEGO', 0.26], ['i powodzenia', 0.21]], [['KUCHARZ WYSZEDŁ', 0.18], ['w 1994', 0.24]]] as const)
    : ([[['ROZMIARY', 0.28], ['za duży i za mały', 0.17]], [['ZWROTY', 0.3], ['nie', 0.3]]] as const);
  note(7.68 - 0.02, -1, left);
  note(8.28 + 0.02, 1, right);
  return g;
}

function stripes(w: number, h: number, d: number, count: number): THREE.Group {
  const g = group(box(w, h, d, CREAM));
  const step = h / count;
  for (let i = 0; i < count; i++) {
    // Ukośny pas na każdej ściance
    const y = -h / 2 + (i + 0.5) * step;
    for (const s of [-1, 1]) {
      const lean = Math.min(step * 0.45, w * 0.45);
      g.add(put(slab((p) => {
        p.moveTo(-w / 2, -step / 4 - lean / 2);
        p.lineTo(w / 2, -step / 4 + lean / 2);
        p.lineTo(w / 2, step / 4 + lean / 2);
        p.lineTo(-w / 2, step / 4 - lean / 2);
      }, 0.004, 0, RED), 0, y, s * (d / 2 + 0.003), 0, s > 0 ? 0 : Math.PI));
      const leanSide = Math.min(step * 0.45, d * 0.45);
      g.add(put(slab((p) => {
        p.moveTo(-d / 2, -step / 4 - leanSide / 2);
        p.lineTo(d / 2, -step / 4 + leanSide / 2);
        p.lineTo(d / 2, step / 4 + leanSide / 2);
        p.lineTo(-d / 2, step / 4 - leanSide / 2);
      }, 0.004, 0, RED), s * (w / 2 + 0.003), y, 0, 0, s * (Math.PI / 2)));
    }
  }
  return g;
}

/** Budka wartownika. Środek w (0, 0, 0). */
function booth(r: number, height: number, turn: number): THREE.Group {
  const w = r * 1.62;
  const h = height - 0.55;
  const g = group();
  for (const s of [-1, 1]) g.add(put(stripes(0.1, h, w, 5), s * (w / 2 - 0.05), h / 2, 0));
  g.add(
    put(stripes(w - 0.2, h, 0.08, 5), 0, h / 2, -w / 2 + 0.04),
    put(stripes(w - 0.2, 0.36, 0.08, 1), 0, h - 0.18, w / 2 - 0.05),
    put(box(w - 0.18, h - 0.4, 0.02, '#3a2c2a'), 0, h / 2 - 0.1, -w / 2 + 0.1),
    put(box(w + 0.12, 0.1, w + 0.12, '#857d80'), 0, 0.05, 0),
    put(tube(0.03, (w / 2 + 0.16) * Math.SQRT2, 0.55, '#3f4b45', 'matte', 4), 0, h + 0.27, 0, 0, Math.PI / 4),
    put(ball(0.09, '#e0a83a', 'shiny'), 0, height + 0.02, 0),
  );
  // Wartownik wyszedł. Została po nim kartka.
  g.add(put(sign(0.46, 0.34, '#fbf5e6', '#3a2c2a', [['ZARAZ', 0.34], ['WRACAM', 0.28]], false), 0, 1.5, -w / 2 + 0.115));
  g.rotation.y = turn;
  return g;
}

/** Na cokole zamiast czołgu stoi kajak. */
function monument(r: number, height: number): THREE.Group {
  const g = group(
    put(tube(r * 0.97, r, 0.42, '#8f878b', 'matte', 8), 0, 0.21, 0, 0, Math.PI / 8),
    put(tube(r * 0.9, r * 0.98, height - 0.6, '#aaa2a3', 'matte', 8), 0, 0.42 + (height - 0.6) / 2, 0, 0, Math.PI / 8),
    put(tube(r * 0.98, r * 0.94, 0.2, '#c2bab6', 'matte', 8), 0, height - 0.1, 0, 0, Math.PI / 8),
  );
  for (const s of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const plate = group(
      put(box(1.02, 1.0, 0.06, '#7a2a2c'), 0, 0, 0),
      put(sign(0.96, 0.94, '#8c2f31', '#ffe9b8', [['POMNIK', 0.21], ['nie siadać', 0.14]]), 0, 0, 0.035),
    );
    g.add(put(group(put(plate, 0, 1.75, r * 0.81 * Math.cos(Math.PI / 8) + 0.05, -0.07)), 0, 0, 0, 0, s));
  }
  const kayak = group();
  const hull = ball(1, '#5f7a42', 'matte', [0.42, 0.3, 2.5], 2);
  kayak.add(
    hull,
    put(ball(1, '#4c6335', 'matte', [0.36, 0.1, 2.3], 2), 0, 0.2, 0),
    put(tube(0.4, 0.44, 0.34, '#6b8a4a', 'matte', 8), 0, 0.44, -0.1),
    put(tube(0.2, 0.34, 0.12, '#54703a', 'matte', 8), 0, 0.66, -0.1),
    // Lufa z rury od pieca, z kolankiem
    limb([0, 0.48, 0.25], [0, 0.62, 1.75], 0.075, '#4b4f58', 'shiny', 8),
    put(tube(0.115, 0.115, 0.2, '#4b4f58', 'shiny', 8), 0, 0.628, 1.8, Math.PI / 2 - 0.09),
    limb([0.95, 0.28, -1.0], [-0.95, 0.5, -0.65], 0.035, '#9a6a3c'),
    put(ball(0.2, '#d0303c', 'matte', [0.35, 1.2, 0.7], 1), 1.05, 0.27, -1.02, 0, 0, 1.2),
    put(ball(0.2, '#d0303c', 'matte', [0.35, 1.2, 0.7], 1), -1.05, 0.51, -0.63, 0, 0, 1.2),
  );
  for (const s of [-1, 1]) {
    // Koła domalowane, żeby się zgadzało w papierach
    for (let i = 0; i < 5; i++) kayak.add(put(tube(0.15, 0.15, 0.05, i % 2 ? '#2d2a30' : '#3a363d', 'matte', 8), s * (0.4 - Math.abs(i - 2) * 0.05), -0.06, (i - 2) * 0.62, 0, 0, Math.PI / 2));
    kayak.add(put(slab((p) => {
      for (let i = 0; i < 10; i++) {
        const a = Math.PI / 2 + (i * Math.PI) / 5;
        const q = i % 2 ? 0.045 : 0.11;
        if (i === 0) p.moveTo(Math.cos(a) * q, Math.sin(a) * q);
        else p.lineTo(Math.cos(a) * q, Math.sin(a) * q);
      }
    }, 0.02, 0, CREAM), s * 0.42, 0.42, -0.1, 0, s * (Math.PI / 2)));
  }
  g.add(put(kayak, 0, height + 0.72, 0, -0.24, 0.7), put(box(0.3, 0.75, 0.3, '#8f878b'), 0.2, height + 0.25, 0.25), put(box(0.3, 0.4, 0.3, '#8f878b'), -0.35, height + 0.1, -0.45));
  return g;
}

function windowPane(lit: boolean, scene: number): THREE.Group {
  const g = group(put(box(1.1, 1.4, 0.05, lit ? LIT : '#39465f', lit ? 'glow' : 'shiny'), 0, 0, 0.0));
  if (lit && scene === 1) {
    // Oficer dyżurny czuwa. Z butelką.
    const dark = '#4a2618';
    const shade = (r: number, wide: number, tall: number, x: number, y: number) => put(ball(r, dark, 'glow', [wide, tall, 0.06], 2), x, y, 0.04);
    const flat = (w: number, h: number, x: number, y: number, turn = 0, color = dark) => put(box(w, h, 0.02, color, 'glow'), x, y, 0.045, 0, 0, turn);
    g.add(
      shade(0.36, 1, 0.95, -0.14, -0.48), shade(0.17, 1, 1.1, -0.12, -0.02), flat(0.46, 0.12, -0.14, 0.2, 0.12), flat(0.3, 0.05, -0.06, 0.12, 0.12),
      flat(0.12, 0.42, 0.22, -0.36, -0.9), flat(0.11, 0.3, 0.33, -0.1, 0.35), flat(0.13, 0.26, 0.25, 0.16, 1.0, '#3f7a4a'), flat(0.055, 0.14, 0.09, 0.06, 1.0, '#3f7a4a'),
    );
  }
  for (const [w, h, x, y, d] of [[1.3, 0.11, 0, 0.72, 0.16], [1.5, 0.13, 0, -0.76, 0.3], [0.11, 1.44, -0.6, 0, 0.16], [0.11, 1.44, 0.6, 0, 0.16], [0.06, 1.4, 0, 0, 0.12], [1.1, 0.06, 0, 0.2, 0.12]] as const) {
    // Okno z oficerem jest otwarte, żeby szprosy nie przecinały sylwetki.
    if (scene === 1 && d === 0.12) continue;
    g.add(put(box(w, h, d, CREAM), x, y, 0.05));
  }
  return g;
}

/** Koszary wzdłuż całej północnej ściany. Lico w z = 0. */
function barracks(w: number): THREE.Group {
  const h = 7.2;
  const g = group();
  const random = dice(5);
  // Tynk w płatach, żeby ściana nie była jedną gładką płaszczyzną
  const cols = Math.round(w / 1.3);
  for (let c = 0; c < cols; c++) for (let r = 0; r < 5; r++) {
    const y0 = 1.35 + r * 1.17;
    const tone = ['#d9ab6b', '#d2a262', '#e0b475', '#cc9b5c'][Math.floor(random() * 4)]!;
    // Płaty zachodzą na siebie i różnią się głębokością, żeby na łączeniach nie było szczelin.
    g.add(put(box(w / cols + 0.03, 1.2, 0.3, random() < 0.05 ? '#a85d45' : tone), (c + 0.5) * (w / cols), y0 + 0.585, -0.17 + ((c * 2 + r) % 5) * 0.005));
  }
  g.add(put(box(w, 1.35, 0.34, '#4d6a55'), w / 2, 0.675, -0.16), put(box(w, 0.07, 0.38, '#35503f'), w / 2, 1.37, -0.16));
  g.add(put(box(w, h, 5, '#8a6a4c'), w / 2, h / 2, -2.9), put(box(w + 0.6, 0.3, 6, '#7d3b34'), w / 2, h + 0.12, -2.6), put(box(w + 0.3, 0.2, 5.6, CREAM), w / 2, h - 0.1, -2.6));
  const count = 2 * Math.round(w / 6.2);
  const spacing = w / count;
  for (let floor = 0; floor < 2; floor++) for (let i = 0; i < count; i++) {
    if (floor === 0 && (i === count / 2 - 1 || i === count / 2)) continue;
    const code = (i * 5 + floor * 3) % 7;
    const drinking = floor === 1 && i % 6 === 3;
    g.add(put(windowPane(code < 3 || drinking, drinking ? 1 : 0), (i + 0.5) * spacing, 2.45 + floor * 2.85, 0));
  }
  const door = w / 2;
  g.add(
    put(box(2.5, 2.9, 0.16, '#6b3f2a'), door, 1.45, 0.02), put(box(0.05, 2.7, 0.2, '#3c2418'), door, 1.4, 0.03),
    put(box(2.9, 0.18, 0.4, CREAM), door, 2.98, 0.06), put(ball(0.07, '#e0a83a', 'shiny'), door + 0.2, 1.35, 0.14), put(ball(0.07, '#e0a83a', 'shiny'), door - 0.2, 1.35, 0.14),
    put(box(5.2, 1.05, 0.14, '#8f1f2a'), door, 3.85, 0.05),
    put(sign(5.1, 0.95, '#b3242f', '#fff3dc', [['JEDNOSTKA WOJSKOWA', 0.38], ['dzwonek nie działa', 0.26]]), door, 3.85, 0.135),
  );
  for (const x of [0.35, spacing * 3, spacing * (count - 3), w - 0.35]) g.add(put(tube(0.075, 0.075, h, '#7d838c', 'shiny', 7), x, h / 2, 0.08), put(tube(0.12, 0.09, 0.2, '#7d838c', 'shiny', 7), x, h - 0.25, 0.08));

  // Pranie: kalesony generała schną na sznurku między oknami.
  const from = spacing * (count / 2 + 1.6);
  g.add(path([[from, 4.7, 0.25], [from + 2.2, 4.45, 0.42], [from + 4.4, 4.7, 0.25]], 0.014, '#efe6d6'));
  const pants = (x: number, color: string) => group(put(box(0.5, 0.24, 0.05, color), x, 4.32, 0.4), put(box(0.21, 0.62, 0.05, color), x - 0.15, 3.94, 0.42, 0.06), put(box(0.21, 0.62, 0.05, color), x + 0.15, 3.94, 0.42, 0.1));
  g.add(pants(from + 0.9, '#f5ecdc'), pants(from + 1.75, '#ee9fb0'));
  for (let i = 0; i < 6; i++) g.add(put(box(0.62, 0.09, 0.05, i % 2 ? '#3f64a8' : '#f5ecdc'), from + 2.75, 4.34 - i * 0.09, 0.42));
  g.add(put(box(0.2, 0.34, 0.05, '#c8433f'), from + 3.4, 4.3, 0.38), put(box(0.2, 0.34, 0.05, '#4b9b58'), from + 3.7, 4.34, 0.36));

  // Anteny, kominy i talerz satelitarny na dachu
  for (const x of [0.1, 0.32, 0.64, 0.88].map((k) => k * w)) g.add(put(box(0.8, 1.2, 0.8, '#94523f'), x, h + 0.8, -2.4), put(box(0.95, 0.14, 0.95, '#6f3a2d'), x, h + 1.42, -2.4));
  g.add(limb([9, h, -1], [9, h + 2.2, -1], 0.035, '#4a4654'));
  for (let i = 0; i < 4; i++) g.add(limb([8.5 + i * 0.05, h + 1.3 + i * 0.25, -1], [9.5 - i * 0.05, h + 1.3 + i * 0.25, -1], 0.022, '#4a4654'));
  g.add(put(part(new THREE.SphereGeometry(0.55, 10, 4, 0, Math.PI * 2, 0, 1.1), '#d9d6dc'), w * 0.53, h + 0.75, -0.6, 1.1, 0.4));
  return g;
}

/** Garaże po wschodniej stronie. Lico w z = 0, biegną w stronę +x. */
function garages(w: number): THREE.Group {
  const h = 3.9;
  const g = group(put(box(w, h, 4, '#a8685a'), w / 2, h / 2, -2.02), put(box(w + 0.3, 0.32, 4.6, '#5b4b55'), w / 2, h + 0.12, -1.9));
  const count = Math.floor(w / 4);
  const step = w / count;
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5) * step;
    g.add(put(box(3.3, 3.05, 0.08, CREAM), x, 1.52, 0.0));
    for (const s of [-1, 1]) {
      g.add(put(box(1.45, 2.85, 0.1, GREEN), x + s * 0.76, 1.45, 0.05));
      for (const y of [0.55, 1.45, 2.35]) g.add(put(box(1.4, 0.1, 0.05, '#465634'), x + s * 0.76, y, 0.12));
      g.add(put(box(0.09, 2.7, 0.05, '#465634'), x + s * 0.76, 1.45, 0.115));
    }
    g.add(put(box(0.2, 0.24, 0.1, '#e0a83a', 'shiny'), x, 1.3, 0.17));
    const label = [['REMONT', 'od 1974'], ['ROWERY', 'bez kół'], ['PALIWO', 'wyparowało'], ['ZŁOM', 'w użyciu'], ['SKŁAD', 'wina']][i % 5]!;
    g.add(put(sign(1.5, 0.52, CREAM, '#3b3541', [[label[0]!, 0.44], [label[1]!, 0.26]]), x, 3.42, 0.02));
  }
  return g;
}

export function birch(random: () => number, tall: number): THREE.Group {
  const lean = (random() - 0.5) * 0.6;
  const g = group(limb([0, -0.3, 0], [lean, tall * 0.75, 0], 0.13, '#efe7dc'));
  for (let i = 0; i < 6; i++) g.add(put(box(0.2, 0.06, 0.12, '#3a3038'), lean * (i / 7) + (random() - 0.5) * 0.1, 0.8 + i * tall * 0.1, 0.09));
  const greens = ['#8f9a45', '#a8a64a', '#7a8c42', '#c0a548'];
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4 + random();
    const r = i === 0 ? 0 : 0.85;
    g.add(put(ball(0.8 + random() * 0.35, greens[Math.floor(random() * 4)]!, 'matte', [1, 0.85, 1], 1), lean + Math.sin(a) * r, tall * 0.7 + (i % 4) * 0.55, Math.cos(a) * r, random() * 3, random() * 3));
  }
  return g;
}

export function pine(random: () => number, tall: number): THREE.Group {
  const g = group(put(tube(0.1, 0.16, tall * 0.4, '#6a4538', 'matte', 6), 0, tall * 0.2, 0));
  for (let i = 0; i < 4; i++) g.add(put(part(new THREE.ConeGeometry(1.35 - i * 0.28, tall * 0.34, 7), ['#3e5f55', '#466a5a', '#365349'][i % 3]!), 0, tall * (0.36 + i * 0.18), 0, 0, random() * 3));
  return g;
}

/** Osiedle z wielkiej płyty na horyzoncie. */
export function flats(floors: number, sections: number, seed: number): THREE.Group {
  const random = dice(seed);
  const w = sections * 4.4;
  const h = floors * 2.7;
  const g = group(put(box(w, h, 7, '#6d6484'), 0, h / 2, 0));
  for (let f = 0; f < floors; f++) for (let i = 0; i < sections * 2; i++) {
    const lit = random() < 0.34;
    g.add(put(box(1.15, 1.25, 0.1, lit ? (random() < 0.3 ? '#8fd4e8' : LIT) : '#4a4567', 'glow'), -w / 2 + (i + 0.5) * 2.2, f * 2.7 + 1.6, 3.52));
  }
  for (let i = 0; i <= sections; i++) g.add(put(box(0.18, h, 0.2, '#7d7494'), -w / 2 + i * 4.4, h / 2, 3.5));
  return g;
}

/** Koksownik: kosz z żarem, przy którym grzeje się warta. */
export function brazier(): THREE.Group {
  const g = group(put(tube(0.3, 0.2, 0.06, '#3b3238', 'matte', 8), 0, 0.45, 0));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.add(limb([Math.sin(a) * 0.21, 0.45, Math.cos(a) * 0.21], [Math.sin(a) * 0.32, 1.0, Math.cos(a) * 0.32], 0.018, '#3b3238', 'matte', 4));
  }
  for (const y of [0.72, 1.0]) g.add(put(part(new THREE.TorusGeometry(y === 1 ? 0.32 : 0.26, 0.02, 4, 10), '#3b3238'), 0, y, 0, Math.PI / 2));
  for (let i = 0; i < 3; i++) g.add(limb([0, 0.45, 0], [Math.sin(i * 2.1) * 0.3, 0, Math.cos(i * 2.1) * 0.3], 0.022, '#3b3238', 'matte', 4));
  for (let i = 0; i < 9; i++) g.add(put(ball(0.1, ['#ff7a2a', '#ffb347', '#ff5722'][i % 3]!, 'glow', [1, 0.8, 1]), Math.sin(i * 2.4) * 0.15, 0.62 + (i % 3) * 0.13, Math.cos(i * 2.4) * 0.15, i, i));
  return g;
}

/** Miękka poświata udaje blask światła bez drogiego filtra na cały ekran. */
function haloTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const fade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  fade.addColorStop(0, 'rgba(255,255,255,0.9)');
  fade.addColorStop(0.2, 'rgba(255,255,255,0.38)');
  fade.addColorStop(0.55, 'rgba(255,255,255,0.09)');
  fade.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}
let halo: THREE.Texture | null = null;

export function glow(color: string, size: number, opacity = 1): THREE.Sprite {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: (halo ??= haloTexture()), color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  sprite.scale.setScalar(size);
  return sprite;
}

export type Yard = {
  root: THREE.Group;
  /** Migoczące ognie: światło i poświata. */
  fires: { light: THREE.PointLight; halo: THREE.Sprite; power: number }[];
  clouds: THREE.Group;
  flag: THREE.Mesh<THREE.BufferGeometry>;
  mood: Mood;
};

/** Pora dnia: skąd świeci słońce, jakim światłem, i kolor powietrza. */
export type Mood = { from: readonly [number, number, number]; sun: string; power: number; above: string; below: string; fill: number; fog: string; halo: readonly [color: string, size: number, opacity: number] };
const DUSK_MOOD: Mood = { from: [-22, 13, 9], sun: '#ffb07a', power: 4.4, above: '#a9acff', below: '#9a6a62', fill: 2.35, fog: '#8a4a5c', halo: ['#ffb066', 70, 0.95] };

/** Kolory nieba: nad ziemią i wyżej, każdy po stronie bez słońca i od słońca, a na końcu sam szczyt. */
export type Sky = { low: readonly [Tone, Tone]; mid: readonly [Tone, Tone]; top: Tone; stars: number; east?: boolean };
type Tone = readonly [number, number, number];
/** Zachód słońca po zachodniej stronie, granat i pierwsze gwiazdy po wschodniej. */
const DUSK: Sky = { low: [[0.7, 0.25, 0.3], [1, 0.42, 0.16]], mid: [[0.2, 0.13, 0.36], [0.62, 0.2, 0.33]], top: [0.035, 0.055, 0.17], stars: 1 };

function skyDome({ low, mid, top, stars, east }: Sky): THREE.Mesh {
  const tone = (value: Tone) => ({ value: new THREE.Vector3(...value) });
  return new THREE.Mesh(
    new THREE.SphereGeometry(190, 40, 24),
    new THREE.ShaderMaterial({
      uniforms: { low0: tone(low[0]), low1: tone(low[1]), mid0: tone(mid[0]), mid1: tone(mid[1]), top: tone(top), stars: { value: stars }, side: { value: east ? -1 : 1 } },
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: 'varying vec3 dir; void main() { dir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 dir;
        uniform vec3 low0, low1, mid0, mid1, top;
        uniform float stars, side;
        float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
        void main() {
          vec3 d = normalize(dir);
          float west = 0.5 - 0.5 * side * normalize(d.xz + 1e-4).x;
          float h = max(d.y, 0.0);
          vec3 low = mix(low0, low1, west);
          vec3 mid = mix(mid0, mid1, west);
          vec3 c = mix(low, mid, smoothstep(0.0, 0.24, h));
          c = mix(c, top, smoothstep(0.16, 0.72, h));
          vec3 cell = floor(d * 90.0);
          float star = step(0.9965, hash(cell)) * smoothstep(0.42, 0.05, length(fract(d * 90.0) - 0.5));
          c += stars * star * smoothstep(0.25, 0.6, h) * vec3(0.9, 0.9, 1.0);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
}

/** Osiedle na horyzoncie, niebo i chmury. Chmury oddaje osobno, bo płyną. */
export function surroundings(W: number, D: number, sky: Sky, { tones, shine }: { tones: readonly [string, string]; shine: string }, random: () => number): { parts: THREE.Object3D[]; moving: THREE.Group } {
  const horizon = group(
    put(flats(11, 4, 3), -58, 0, 34, 0, 1.9), put(flats(11, 3, 9), -62, 0, 4, 0, 1.5), put(flats(5, 7, 21), -52, 0, D + 42, 0, 2.3),
    put(flats(11, 4, 33), 4, 0, D + 62, 0, Math.PI), put(flats(5, 8, 17), W + 10, 0, D + 66, 0, Math.PI + 0.2), put(flats(11, 3, 55), W + 52, 0, D + 22, 0, -1.9),
    // Komin ciepłowni i wieża ciśnień
    put(tube(1.3, 2.1, 38, '#8a6f86', 'matte', 9), W + 48, 19, 2), put(tube(1.45, 1.55, 3, RED, 'matte', 9), W + 48, 34, 2), put(tube(1.62, 1.72, 3, RED, 'matte', 9), W + 48, 27, 2),
    put(tube(4.4, 2.6, 5, '#7a6a86', 'matte', 9), W * 0.6, 20, D + 58), put(tube(1.5, 1.9, 18, '#6d5f7a', 'matte', 9), W * 0.6, 9, D + 58), put(tube(0.2, 4.7, 2.2, '#5d4a63', 'matte', 9), W * 0.6, 23.6, D + 58),
  );
  const parts: THREE.Object3D[] = [paintLast(bake(horizon, { shadows: false, vary: 0.03 }), 3), paintLast(put(skyDome(sky), W / 2, 0, D / 2), 4)];

  const clouds = new THREE.Group();
  const cloudParts = group();
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * Math.PI * 2 + random() * 0.3;
    const far = 105 + random() * 45;
    const cloud = group();
    for (let k = 0; k < 5; k++) cloud.add(put(ball(5 + random() * 4, tones[k % 2]!, 'matte', [1.7, 0.42, 0.9], 1), (k - 2) * 6.5, random() * 2, random() * 4, 0, random()));
    cloudParts.add(put(cloud, Math.cos(a) * far, 34 + random() * 34, Math.sin(a) * far, 0, -a + Math.PI / 2));
  }
  clouds.add(bake(cloudParts, { shadows: false, vary: 0.04 }));
  clouds.traverse((o) => {
    if (o instanceof THREE.Mesh) o.material = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: shine, emissiveIntensity: 0.55 });
  });
  clouds.position.set(W / 2, 0, D / 2);
  parts.push(clouds);
  return { parts, moving: clouds };
}

/** Flaga na maszcie. Dół masztu jest w podanym miejscu. */
export function flagpole(x: number, y: number, z: number): { flag: Yard['flag']; mast: THREE.Group } {
  const cloth = new THREE.PlaneGeometry(2.9, 1.8, 12, 4).toNonIndexed();
  const at = cloth.getAttribute('position');
  const paint = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i += 3) {
    const middle = (at.getY(i) + at.getY(i + 1) + at.getY(i + 2)) / 3;
    for (let k = i; k < i + 3; k++) new THREE.Color(middle > 0 ? '#fff8ea' : '#d9202e').toArray(paint, k * 3);
  }
  cloth.setAttribute('color', new THREE.BufferAttribute(paint, 3));
  const flag = new THREE.Mesh(cloth, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true, emissive: '#ffffff', emissiveIntensity: 0.06 }));
  flag.position.set(x + 1.5, y + 5.2, z);
  const mast = bake(group(put(tube(0.05, 0.08, 6.4, '#d8d4da', 'matte', 7), x, y + 3.2, z), put(ball(0.13, '#e0a83a', 'shiny'), x, y + 6.4, z)));
  return { flag, mast };
}

/** Koksowniki w czterech rogach areny. */
export function braziers(W: number, D: number): { fires: Yard['fires']; parts: THREE.Object3D[] } {
  const fires: Yard['fires'] = [];
  const parts: THREE.Object3D[] = [];
  const fire = bake(brazier());
  for (const [x, z] of [[0.42, 0.42], [W - 0.42, D - 0.42], [W - 0.42, 0.42], [0.42, D - 0.42]] as const) {
    const light = new THREE.PointLight('#ff8a3c', 9, 9, 1.7);
    light.position.set(x + (x < 1 ? 0.35 : -0.35), 1.35, z + (z < 1 ? 0.35 : -0.35));
    const spark = glow('#ff8b3d', 2.6, 0.75);
    spark.position.set(x, 0.95, z);
    parts.push(put(fire.clone(), x, 0, z), light, spark);
    fires.push({ light, halo: spark, power: 9 });
  }
  return { fires, parts };
}

/** Cała jednostka: plac z przeszkodami z areny, budynki dookoła i osiedle na horyzoncie. */
export function buildYard(arena: Arena): Yard {
  const W = arena.width / UNITS;
  const D = arena.height / UNITS;
  const root = new THREE.Group();
  const random = dice(97);

  const houses = arena.houses ?? [];
  // Pod budynkami jest ich własna podłoga.
  const indoors = (x: number, z: number, margin: number) =>
    houses.some((h) => x > h.x / UNITS - margin && x < (h.x + h.w) / UNITS + margin && z > h.y / UNITS - margin && z < (h.y + h.h) / UNITS + margin);
  const floor = paintLast(bake(paving(W, D, indoors), { vary: 0.06 }));
  // Płaska podłoga nie rzuca cienia na nic.
  floor.traverse((o) => (o.castShadow = false));
  root.add(floor);
  const soil = new THREE.Mesh(new THREE.CircleGeometry(170, 40), new THREE.MeshLambertMaterial({ color: '#4d4a44' }));
  root.add(paintLast(put(soil, W / 2, -0.14, D / 2, -Math.PI / 2), 2));
  soil.receiveShadow = true;

  const cover = group();
  let count = 0;
  for (const solid of arena.solids) cover.add(buildSolid(solid, count++, D / 2));
  const wallTop = Math.max(...arena.solids.filter((s) => s.look === 'wall').map((s) => s.height)) / UNITS;
  for (const place of houses) cover.add(put(house(place, wallTop, place.y / UNITS > D / 2), place.x / UNITS, 0, place.y / UNITS));
  root.add(bake(cover, { grounded: true, vary: 0.06 }));

  const around = group(put(barracks(W + 1.2), -0.6, 0, 0), put(garages(D), W, 0, 0, 0, -Math.PI / 2));
  // Południe i zachód to betonowy płot. Za nim wszystko, na co nie starczyło budżetu.
  around.add(put(fence(W, 2.7), 0, 0, D + 0.06), put(fence(D, 2.7), -0.06, 0, D, 0, Math.PI / 2));
  around.add(put(sign(3.4, 0.9, '#f3d24a', '#2b2530', [['TEREN WOJSKOWY', 0.34], ['grzyby są nasze', 0.25]]), W * 0.19, 1.9, D - 0.13, 0, Math.PI));
  around.add(put(sign(2.6, 0.9, '#f3e9d8', '#2b2530', [['SZUKAMY AMUNICJI', 0.27], ['ktokolwiek widział', 0.22]]), 0.13, 1.8, D * 0.3, 0, Math.PI / 2));
  around.add(put(sign(2.9, 0.9, '#f3e9d8', '#a3222c', [['UWAGA, ZŁY KAPRAL', 0.25], ['pies jest w porządku', 0.21]]), W * 0.81, 1.8, D - 0.13, 0, Math.PI));
  for (const [x, z] of [[-0.5, D + 0.5], [W * 0.33, D + 0.5], [W * 0.68, D + 0.5]] as const) {
    around.add(put(tube(0.07, 0.1, 6, '#5a5663', 'matte', 7), x, 3, z), limb([x, 6, z], [x + 0.5, 6.25, z - 0.9], 0.05, '#5a5663'), put(box(0.36, 0.14, 0.6, '#5a5663'), x + 0.55, 6.25, z - 1.05), put(box(0.28, 0.05, 0.48, '#ffe2a0', 'glow'), x + 0.55, 6.16, z - 1.05));
  }
  root.add(bake(around, { grounded: true }));

  const beyond = group();
  for (let i = 0; i < 26; i++) {
    const south = i < 16;
    const x = south ? -6 + i * ((W + 12) / 16) + random() * 1.5 : -4 - random() * 9;
    const z = south ? D + 2.6 + random() * 8 : -2 + (i - 16) * (D / 8);
    const tree = random() < 0.6 ? birch(random, 5.5 + random() * 2.5) : pine(random, 7 + random() * 3);
    beyond.add(put(tree, x, 0, z));
  }
  for (let i = 0; i < 9; i++) beyond.add(put(pine(random, 8 + random() * 4), W + 8 + random() * 10, 0, -4 + i * (D / 6)));
  root.add(bake(beyond, { vary: 0.09 }));

  const clouds = surroundings(W, D, DUSK, { tones: ['#c9788a', '#e59a86'], shine: '#5a2438' }, random);
  // Maszt z flagą na dachu, widać ją z każdego miejsca
  const { flag, mast } = flagpole(W / 2, 7.1, -1.4);
  const { fires, parts } = braziers(W, D);
  root.add(...clouds.parts, flag, mast, ...parts);
  // Latarnie za płotem i lampa nad wejściem to sama poświata. Każde prawdziwe światło kosztuje, więc dwa ostatnie świecą w budynkach.
  for (const [x, y, z, size] of [[0.05, 6.1, D - 0.55, 3.4], [W * 0.33 + 0.55, 6.1, D - 0.55, 3.4], [W * 0.68 + 0.55, 6.1, D - 0.55, 3.4], [W / 2, 4.75, 0.45, 2.4]] as const) {
    root.add(put(glow('#ffc777', size, 0.8), x, y, z));
  }
  const bulb = bake(group(put(tube(0.012, 0.012, 1.6, '#2b2530', 'matte', 4), 0, 0.85, 0), put(ball(0.09, '#ffe6b0', 'glow'), 0, 0, 0)), { shadows: false });
  for (const place of houses) {
    const x = (place.x + place.w / 2) / UNITS;
    const z = (place.y + place.h / 2) / UNITS;
    const light = new THREE.PointLight('#ffc070', 26, 13, 1.5);
    light.position.set(x, wallTop + 0.05, z);
    root.add(light, put(bulb.clone(), x, wallTop + 0.1, z), put(glow('#ffc777', 1.9, 0.75), x, wallTop + 0.1, z));
  }
  return { root, fires, clouds: clouds.moving, flag, mood: DUSK_MOOD };
}

/** Bryła przeszkody dokładnie tam, gdzie symulacja zatrzymuje kule i ludzi. */
export function buildSolid(solid: Solid, index: number, middle: number): THREE.Object3D {
  const height = solid.height / UNITS;
  if (solid.kind === 'disc') {
    const x = solid.x / UNITS;
    const z = solid.y / UNITS;
    if (solid.look === 'monument') return put(monument(solid.r / UNITS, height), x, 0, z);
    if (solid.look === 'clock') return put(clock(solid.r / UNITS, height), x, 0, z);
    if (solid.look === 'pillar') return put(pillar(solid.r / UNITS, height), x, 0, z);
    if (solid.look === 'drums') return put(drums(solid.r / UNITS, height), x, 0, z);
    return put(booth(solid.r / UNITS, height, z < middle ? 0 : Math.PI), x, 0, z);
  }
  const w = solid.w / UNITS;
  const d = solid.h / UNITS;
  const x = solid.x / UNITS;
  const z = solid.y / UNITS;
  if (solid.look === 'sandbags') return put(sandbags(w, d, height), x, 0, z);
  if (solid.look === 'wall') return put(wall(w, d, height, index), x, 0, z);
  if (solid.look === 'wagon') return put(wagon(w, d, height, index), x, 0, z);
  if (solid.look === 'flatcar') return put(flatcar(w, d, height), x, 0, z);
  if (solid.look === 'cistern') return put(cistern(w, d, height), x, 0, z);
  if (solid.look === 'bench') return put(bench(w, d, height), x, 0, z);
  if (solid.look === 'rack' || solid.look === 'shelf') return put(rack(w, d, height, index), x, 0, z);
  // Drugi wózek stoi przodem w przeciwną stronę.
  if (solid.look === 'forklift') return z < middle ? put(forklift(w, d, height), x, 0, z) : put(forklift(w, d, height), x + w, 0, z + d, 0, Math.PI);
  if (solid.look === 'truck') return put(truck(w, d, height), x, 0, z);
  if (solid.look === 'counter') return put(counter(w, d, height, index), x, 0, z);
  if (solid.look === 'crates') return w >= d ? put(crates(w, d, height, index), x, 0, z) : put(crates(d, w, height, index), x, 0, z + d, 0, Math.PI / 2);
  // Mur stoi w kierunku dłuższego boku.
  return w >= d ? put(fence(w, height - 0.05, d - 0.14), x, 0, z + d / 2) : put(fence(d, height - 0.05, w - 0.14), x + w / 2, 0, z + d, 0, Math.PI / 2);
}
