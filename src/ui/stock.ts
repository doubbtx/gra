import * as THREE from 'three';
import { ball, box, group, limb, part, put, sign, tube } from './kit.ts';

/** To, co stoi na Dworcu i w Magazynie. Każda bryła zaczyna się w (0, 0, 0) i dokładnie wypełnia swój prostokąt z areny, więc przez nic nie widać na drugą stronę. */

const RED = '#c32633';
const CREAM = '#f3e9d8';

function dice(seed: number): () => number {
  let s = seed * 97 + 13;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Podwozie wagonu: ostoja, koła, zderzaki. Góra wypada na wysokości 0,95 m. */
function chassis(w: number, d: number): THREE.Group {
  const g = group(put(box(w - 0.3, 0.34, d - 0.1, '#3f3b43'), w / 2, 0.78, d / 2), put(box(w - 0.6, 0.62, d - 0.5, '#2b2930'), w / 2, 0.31, d / 2));
  for (const x of [0.95, 1.95, w - 1.95, w - 0.95]) for (const s of [0, 1]) {
    const z = s ? d - 0.16 : 0.16;
    g.add(put(tube(0.43, 0.43, 0.14, '#55515c', 'shiny', 12), x, 0.43, z, Math.PI / 2), put(tube(0.14, 0.14, 0.2, '#8b8792', 'shiny', 8), x, 0.43, z, Math.PI / 2));
  }
  for (const x of [0.07, w - 0.07]) for (const z of [0.5, d - 0.5]) g.add(put(tube(0.2, 0.2, 0.14, '#6d6974', 'shiny', 10), x, 0.86, z, 0, 0, Math.PI / 2));
  return g;
}

const GOODS = [['BURAKI', 'ściśle tajne'], ['WĘGIEL', 'ktoś już wziął'], ['KIEŁBASA', 'policzona'], ['MEBLE', 'generała'], ['PIACH', 'na wydmy'], ['CEGŁY', 'na sprzedaż']] as const;

/** Kryty wagon towarowy. */
export function wagon(w: number, d: number, height: number, seed: number): THREE.Group {
  const paint = ['#8c4a35', '#5f6f55', '#74503f', '#4f6277'][seed % 4]!;
  const dark = ['#743b2a', '#4d5c45', '#5f4033', '#405164'][seed % 4]!;
  const g = chassis(w, d);
  const top = height - 0.32;
  g.add(put(box(w - 0.1, top - 0.92, d - 0.1, paint), w / 2, (top + 0.92) / 2, d / 2));
  const planks = Math.round(w / 0.42);
  for (let i = 0; i < planks; i++) for (const s of [0, 1]) g.add(put(box(w / planks - 0.035, top - 0.96, 0.05, i % 3 ? paint : dark), 0.05 + (i + 0.5) * ((w - 0.1) / planks), (top + 0.94) / 2, s ? d - 0.03 : 0.03));
  // Dach: trzy coraz węższe warstwy
  g.add(put(box(w, 0.14, d, '#57525b'), w / 2, top + 0.05, d / 2), put(box(w - 0.06, 0.12, d - 0.5, '#625d66'), w / 2, top + 0.17, d / 2), put(box(w - 0.12, 0.1, d - 1.2, '#6d6871'), w / 2, top + 0.27, d / 2));
  for (const x of [0.06, w - 0.06]) for (let i = 0; i < 4; i++) g.add(put(box(0.08, top - 0.96, 0.14, dark), x, (top + 0.94) / 2, 0.2 + (i / 3) * (d - 0.4)));
  const [first, second] = GOODS[seed % GOODS.length]!;
  for (const s of [0, 1]) {
    const z = s ? d + 0.005 : -0.005;
    // Drzwi na rolkach, oczywiście zardzewiałe na amen.
    g.add(put(box(2.05, top - 1.06, 0.08, dark), w / 2, (top + 0.94) / 2, s ? d - 0.01 : 0.01), put(box(2.5, 0.08, 0.1, '#3f3b43'), w / 2, top - 0.08, s ? d - 0.02 : 0.02), put(box(0.08, 0.5, 0.06, '#a9adb5', 'shiny'), w / 2 + 0.8, 1.9, z));
    g.add(put(sign(1.6, 0.62, dark, CREAM, [[first, 0.42], [second, 0.26]], false), w / 2 - w / 3.3, 2.15, z, 0, s ? 0 : Math.PI));
    g.add(put(sign(0.95, 0.34, dark, CREAM, [[`PKP ${1200 + seed * 37}`, 0.5]], false), w / 2 + w / 3.3, 1.35, z, 0, s ? 0 : Math.PI));
  }
  return g;
}

/** Pusta platforma. Górą da się przez nią strzelać. */
export function flatcar(w: number, d: number, height: number): THREE.Group {
  const g = chassis(w, d);
  const planks = Math.round(w / 0.3);
  for (let i = 0; i < planks; i++) g.add(put(box(w / planks - 0.02, 0.12, d - 0.04, ['#8a6a48', '#7d5f40', '#957350'][(i * 5) % 3]!), (i + 0.5) * (w / planks), height - 0.07, d / 2));
  for (const s of [0, 1]) g.add(put(box(w, 0.22, 0.07, '#7a3f2f'), w / 2, height - 0.12, s ? d - 0.035 : 0.035), put(sign(1.7, 0.2, '#7a3f2f', CREAM, [['ZŁOM ODJECHAŁ SAM', 0.62]], false), w / 2, height - 0.12, s ? d + 0.004 : -0.004, 0, s ? 0 : Math.PI));
  return g;
}

/** Cysterna z mlekiem. Podobno. */
export function cistern(w: number, d: number, height: number): THREE.Group {
  const g = chassis(w, d);
  const r = d / 2;
  const y = height - r;
  g.add(
    put(tube(r, r, w - 0.7, '#c9ccd2', 'shiny', 16), w / 2, y, d / 2, 0, 0, Math.PI / 2),
    put(tube(r * 0.72, r, 0.24, '#b4b8c0', 'shiny', 16), w - 0.23, y, d / 2, 0, 0, -Math.PI / 2),
    put(tube(r * 0.72, r, 0.24, '#b4b8c0', 'shiny', 16), 0.23, y, d / 2, 0, 0, Math.PI / 2),
    put(box(w - 0.3, 0.7, d - 0.06, '#4a4650'), w / 2, 1.0, d / 2),
  );
  for (const x of [w * 0.22, w * 0.5, w * 0.78]) g.add(put(tube(r + 0.012, r + 0.012, 0.12, x === w * 0.5 ? RED : '#8f949e', 'matte', 16), x, y, d / 2, 0, 0, Math.PI / 2));
  g.add(put(tube(0.36, 0.4, 0.14, '#8f949e', 'shiny', 10), w / 2, height - 0.02, d / 2));
  for (const s of [0, 1]) g.add(put(sign(1.9, 0.62, CREAM, '#2b2530', [['MLEKO', 0.44], ['nie zbliżać ognia', 0.25]]), w * 0.36, y, s ? d + 0.012 : -0.012, 0, s ? 0 : Math.PI));
  return g;
}

/** Dworcowa ławka na dwie strony. */
export function bench(w: number, d: number, height: number): THREE.Group {
  const g = group(put(box(w - 0.1, 0.4, d * 0.42, '#4b4650'), w / 2, 0.2, d / 2), put(box(w, height - 0.44, 0.08, '#4b4650'), w / 2, (height + 0.4) / 2, d / 2));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) g.add(put(box(w, 0.05, 0.12, ['#9b6a3f', '#a87546', '#8e5f37'][i]!), w / 2, 0.43, d / 2 + s * (0.12 + i * 0.135)));
    for (let i = 0; i < 2; i++) g.add(put(box(w, 0.13, 0.04, i ? '#a87546' : '#9b6a3f'), w / 2, 0.6 + i * 0.18, d / 2 + s * 0.07));
  }
  for (const x of [0.12, w / 2, w - 0.12]) g.add(put(box(0.09, 0.44, d - 0.06, '#35313a'), x, 0.22, d / 2), put(box(0.09, height, 0.12, '#35313a'), x, height / 2, d / 2));
  // Ktoś zostawił walizkę i gazetę.
  g.add(put(box(0.5, 0.3, 0.2, '#7a4a30'), w * 0.72, 0.6, d / 2 + 0.24), put(box(0.36, 0.02, 0.26, '#eee6d4'), w * 0.3, 0.465, d / 2 - 0.26, 0, 0.3));
  return g;
}

const LABELS = [['BUTY', 'lewe'], ['ŁYŻKI', 'bez dziurek'], ['HEŁMY', 'po babci'], ['KALESONY', 'rozmiar 1'], ['MAPY', 'nie nasze'], ['PAPIER', 'nie do pisania'], ['TRĄBKI', 'ciche'], ['ORDERY', 'na wagę']] as const;
const BOXES = ['#b58c5a', '#a67d4d', '#c29a68', '#6d7a4a', '#5f6b42', '#8f5a42', '#5b7286'];

/** Regał: słupki, belki i towar po obu stronach. Niski ma tylko jedną półkę. */
export function rack(w: number, d: number, height: number, seed: number): THREE.Group {
  const along = d >= w;
  const length = along ? d : w;
  const deep = along ? w : d;
  const random = dice(seed);
  const levels = height > 2 ? 3 : 1;
  const g = group(put(box(length - 0.06, height - 0.08, deep * 0.2, '#4b4138'), length / 2, height / 2 - 0.04, deep / 2));
  const bays = Math.max(1, Math.round(length / 1.35));
  const step = length / bays;
  const rise = (height - 0.06) / levels;
  for (let level = 0; level <= levels; level++) {
    const y = Math.max(0.1, level * rise);
    for (const z of [0.05, deep - 0.05]) g.add(put(box(length, 0.11, 0.08, '#d8722c'), length / 2, y, z));
    g.add(put(box(length - 0.04, 0.04, deep - 0.1, '#8f7a5c'), length / 2, y + 0.05, deep / 2));
  }
  for (let i = 0; i <= bays; i++) for (const z of [0.05, deep - 0.05]) g.add(put(box(0.09, height, 0.09, '#2f5d8c'), Math.min(length - 0.045, Math.max(0.045, i * step)), height / 2, z));
  const marked = Math.floor(random() * bays);
  for (let level = 0; level < levels; level++) for (let i = 0; i < bays; i++) for (const s of [0, 1]) {
    const y = Math.max(0.1, level * rise) + 0.07;
    const tall = rise - 0.2;
    const x = (i + 0.5) * step;
    const z = s ? deep * 0.75 : deep * 0.25;
    const look = random();
    if (look < 0.55) {
      const count = look < 0.25 ? 1 : 2;
      for (let k = 0; k < count; k++) {
        const high = tall * (0.62 + random() * 0.36);
        g.add(put(box((step - 0.2) / count - 0.04, high, deep * 0.44, BOXES[Math.floor(random() * BOXES.length)]!), x + (k - (count - 1) / 2) * ((step - 0.2) / count), y + high / 2, z));
      }
    } else if (look < 0.78) {
      for (let k = 0; k < 3; k++) for (let r = 0; r < 2; r++) g.add(put(ball(0.19, ['#6d7a4a', '#5f6b42', '#7a8752'][(k + r) % 3]!, 'matte', [1, 0.75, 1], 1), x + (k - 1) * 0.37, y + 0.13 + r * 0.24, z));
    } else {
      for (let k = 0; k < 4; k++) g.add(put(tube(0.13, 0.13, tall * 0.72, ['#a8b0b8', '#8f5a42', '#c9a24a'][(k + i) % 3]!, k % 2 ? 'shiny' : 'matte', 9), x + (k - 1.5) * 0.28, y + tall * 0.36, z));
    }
    if (level === levels - 1 && i === marked) {
      const [first, second] = LABELS[(seed + s * 3) % LABELS.length]!;
      g.add(put(sign(0.95, 0.4, '#f3d24a', '#2b2530', [[first, 0.42], [second, 0.3]]), x, y + 0.2, s ? deep + 0.006 : -0.006, 0, s ? 0 : Math.PI));
    }
  }
  return along ? group(put(g, w, 0, 0, 0, -Math.PI / 2)) : group(g);
}

/** Wózek widłowy z paletą. Stoi wzdłuż głębi, bo klucze ma kierowca, a kierowca ma urlop. */
export function forklift(w: number, d: number, height: number): THREE.Group {
  const g = group();
  const yellow = '#e2a92f';
  const body = d * 0.62;
  g.add(put(box(w - 0.1, 0.95, body, yellow), w / 2, 0.72, body / 2), put(box(w - 0.04, 0.5, 0.5, '#4a4650'), w / 2, 0.6, 0.25), put(box(w * 0.5, 0.24, 0.6, '#35313a'), w / 2, 1.28, body * 0.42), put(box(w * 0.5, 0.6, 0.14, '#35313a'), w / 2, 1.55, body * 0.2));
  for (const x of [0.14, w - 0.14]) for (const z of [0.42, body - 0.35]) g.add(put(tube(0.34, 0.34, 0.26, '#2b2930', 'matte', 12), x, 0.34, z, 0, 0, Math.PI / 2), put(tube(0.15, 0.15, 0.28, '#c9ccd2', 'shiny', 8), x, 0.34, z, 0, 0, Math.PI / 2));
  // Daszek na czterech słupkach
  for (const x of [0.14, w - 0.14]) for (const z of [0.2, body - 0.12]) g.add(put(box(0.08, height - 1.1, 0.08, '#4a4650'), x, (height + 1.1) / 2, z));
  g.add(put(box(w - 0.1, 0.08, body - 0.02, '#4a4650'), w / 2, height - 0.04, body / 2));
  g.add(limb([w / 2, 1.2, body * 0.72], [w / 2, 1.55, body * 0.62], 0.03, '#35313a'), put(part(new THREE.TorusGeometry(0.18, 0.025, 5, 12), '#35313a'), w / 2, 1.57, body * 0.6, 1.1));
  // Maszt, widły i ładunek, który sięga końca prostokąta
  for (const x of [w * 0.3, w * 0.7]) g.add(put(box(0.12, height, 0.12, '#6d6974', 'shiny'), x, height / 2, body + 0.08));
  g.add(put(box(w - 0.06, 0.12, d - body - 0.16, '#8a6a48'), w / 2, 0.16, (d + body) / 2 + 0.06));
  for (let i = 0; i < 2; i++) g.add(put(box(w - 0.14, 0.8, d - body - 0.24, i ? '#a67d4d' : '#b58c5a'), w / 2, 0.63 + i * 0.83, (d + body) / 2 + 0.08));
  g.add(put(sign(0.95, 0.5, '#b58c5a', '#5a2c1c', [['OSTROŻNIE', 0.32], ['już stłuczone', 0.26]], false), w / 2, 1.46, d - 0.03));
  g.add(put(sign(0.9, 0.34, yellow, '#2b2530', [['PRZEGLĄD 1989', 0.42]], false), w / 2, 0.98, -0.006, 0, Math.PI));
  return g;
}

/** Słup z zegarem i ogłoszeniami na środku dworca. Środek w (0, 0, 0). */
export function clock(r: number, height: number): THREE.Group {
  const g = group(put(tube(r, r, 0.3, '#5b565f', 'matte', 14), 0, 0.15, 0), put(tube(r * 0.94, r * 0.94, 2.3, '#d9cdb4', 'matte', 14), 0, 1.45, 0), put(tube(r * 1.04, r, 0.2, '#7a2530', 'matte', 14), 0, 2.68, 0), put(tube(r * 0.2, r * 1.0, 0.42, '#8f1f2a', 'matte', 14), 0, 2.98, 0));
  const posters = [['ZAGINĘŁA', 'amunicja'], ['ODJAZDY', 'nie dziś'], ['DANCING', 'bez broni'], ['KUPIĘ', 'tor kolejowy']] as const;
  posters.forEach(([first, second], i) => {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    g.add(put(sign(0.95, 1.2, ['#f3d24a', '#fbf5e6', '#e08a76', '#9fc0c9'][i]!, '#2b2530', [[first, 0.17], [second, 0.12]]), Math.sin(a) * (r * 0.93 + 0.03), 1.5, Math.cos(a) * (r * 0.93 + 0.03), 0, a));
  });
  const y = height - 0.42;
  g.add(put(tube(0.07, 0.09, 0.5, '#35313a', 'matte', 8), 0, 3.2, 0));
  for (const s of [0, 1]) {
    const face = group(put(tube(0.42, 0.42, 0.1, '#35313a', 'matte', 18), 0, 0, 0.05, Math.PI / 2), put(tube(0.36, 0.36, 0.02, '#fff6dd', 'glow', 18), 0, 0, 0.11, Math.PI / 2), put(box(0.04, 0.24, 0.02, '#2b2530'), 0.05, 0.08, 0.13, 0, 0, -0.6), put(box(0.03, 0.32, 0.02, '#2b2530'), -0.1, 0.09, 0.13, 0, 0, 0.8));
    face.rotation.y = s * Math.PI;
    g.add(put(face, 0, y, 0));
  }
  return g;
}

/** Żeliwny słup z daszkiem jak parasol. */
export function pillar(r: number, height: number): THREE.Group {
  const g = group(put(tube(r * 0.8, r, 0.5, '#3f5a55', 'matte', 10), 0, 0.25, 0), put(tube(r * 0.62, r * 0.7, height - 0.5, '#4d6b65', 'matte', 10), 0, height / 2 + 0.2, 0));
  for (const y of [0.52, 2.9]) g.add(put(tube(r * 0.86, r * 0.86, 0.12, '#e0a83a', 'shiny', 10), 0, y, 0));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    g.add(limb([Math.sin(a) * 0.2, height - 0.7, Math.cos(a) * 0.2], [Math.sin(a) * 1.5, height + 0.12, Math.cos(a) * 1.5], 0.05, '#4d6b65'));
  }
  g.add(put(tube(0.3, 1.9, 0.5, '#8f1f2a', 'matte', 6), 0, height + 0.4, 0));
  return g;
}

/** Beczki w dwóch piętrach, ułożone w plaster. */
export function drums(r: number, height: number): THREE.Group {
  const g = group();
  const one = r / 3;
  const tall = height / 2;
  const tones = ['#3f6b8f', '#a83a2f', '#c9952f', '#4f7a4c'];
  for (let layer = 0; layer < 2; layer++) for (let i = 0; i < 7; i++) {
    const a = (i / 6) * Math.PI * 2 + layer * 0.12;
    const at = i === 6 ? 0 : one * 1.98;
    const drum = group(put(tube(one * 0.98, one * 0.98, tall - 0.03, tones[(i * 3 + layer) % 4]!, 'matte', 12), 0, tall / 2, 0));
    for (const y of [0.04, tall * 0.36, tall * 0.68, tall - 0.05]) drum.add(put(tube(one, one, 0.06, '#5b565f', 'shiny', 12), 0, y, 0));
    g.add(put(drum, Math.sin(a) * at, layer * tall, Math.cos(a) * at, 0, i));
  }
  // Szpary między beczkami zasłania ciemny środek.
  g.add(put(tube(r * 0.62, r * 0.62, height - 0.1, '#2b2930', 'matte', 12), 0, height / 2, 0));
  for (const s of [0, 1]) g.add(put(sign(0.8, 0.56, '#f3d24a', '#2b2530', [['NIE PALIĆ', 0.3], ['cudzych', 0.3]]), 0, height * 0.72, (s ? 1 : -1) * (r + 0.01), 0, s ? 0 : Math.PI));
  return g;
}
