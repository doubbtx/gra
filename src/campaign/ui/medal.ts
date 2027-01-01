import * as THREE from 'three';
import { bake, box, group, part, put, slab, tube } from '../../ui/kit.ts';
import { isGold, MEDALS, type Medal } from '../data/medals.ts';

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

/** Rysunek medalu: krążek ze znakiem, a złoty ma jeszcze biało-czerwoną wstążkę. */
export const medalPicture = (medal: Medal): string => `<svg class="medal ${isGold(medal) ? 'gold' : 'cap'}" viewBox="${isGold(medal) ? '0 0 48 66' : '0 18 48 48'}" role="img" aria-label="${MEDALS[medal].name}">
  ${isGold(medal) ? '<path class="white" d="M13 0h22l-6 26H19z"/><path class="red" d="M20.500 0h7l-1.500 26h-4z"/>' : ''}
  <polygon class="rim" points="${RIM}"/><circle class="face" cx="24" cy="42" r="16.500"/>
  <g class="emblem" transform="translate(12.500 30.500) scale(.96)">${SIGNS[medal]}</g></svg>`;

/** Kolory krążka: złoty medal i czerwony kapsel od piwa. */
const PAINT = { gold: { rim: '#e0951a', face: '#ffbf3a', sign: '#241f2b' }, cap: { rim: '#cfd5d9', face: '#c32633', sign: '#f7eedf' } } as const;
const kindOf = (medal: Medal) => (isGold(medal) ? 'gold' : 'cap');

const faces = new Map<Medal, THREE.Material>();
/** Znak na krążku. Rysuje go przeglądarka z tego samego SVG co w tabelach. */
function faceOf(medal: Medal): THREE.Material {
  let face = faces.get(medal);
  if (!face) {
    const paint = PAINT[kindOf(medal)];
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = paint.face;
    ctx.fillRect(0, 0, 256, 256);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const picture = new Image();
    picture.onload = () => {
      ctx.drawImage(picture, 0, 0, 256, 256);
      map.needsUpdate = true;
    };
    picture.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 34 34" width="256" height="256"><style>.hole{fill:${paint.face}}text{font:900 21px sans-serif}</style>
      <circle cx="17" cy="17" r="14.6" fill="none" stroke="${paint.sign}" stroke-width=".9" opacity=".55"/><g fill="${paint.sign}" transform="translate(6.200 6.200) scale(.9)">${SIGNS[medal]}</g></svg>`)}`;
    face = new THREE.MeshStandardMaterial({ map, roughness: 0.42, metalness: 0.25 });
    faces.set(medal, face);
  }
  return face;
}

/** Wstążka w biało-czerwone pasy, od góry do krążka. */
const ribbon = (): THREE.Group => {
  const strip = (from: number, to: number, color: string) => slab((s) => {
    s.moveTo(from * 0.62, 1.95);
    s.lineTo(to * 0.62, 1.95);
    s.lineTo(to * 0.32, 0.86);
    s.lineTo(from * 0.32, 0.86);
  }, 0.05, 0, color);
  return group(strip(-1, -0.34, '#f7eedf'), strip(-0.34, 0.34, '#c32633'), strip(0.34, 1, '#f7eedf'), put(box(1.36, 0.14, 0.12, '#e0951a', 'shiny'), 0, 1.97, 0));
};

const shapes = { gold: null as THREE.Group | null, cap: null as THREE.Group | null };
/** Medal w 3D, o promieniu 1, ze środkiem krążka w zerze. Złoty ma wstążkę, a kapsel jest goły i pogięty. */
export function medalMesh(medal: Medal): THREE.Group {
  const kind = kindOf(medal);
  const paint = PAINT[kind];
  const teeth = kind === 'gold' ? 24 : 21;
  const rim = (shapes[kind] ??= bake(group(
    slab((s) => {
      for (let i = 0; i <= teeth * 2; i++) {
        const [a, r] = [(i / teeth) * Math.PI, i % 2 ? 0.9 : 1];
        if (i) s.lineTo(Math.sin(a) * r, Math.cos(a) * r);
        else s.moveTo(Math.sin(a) * r, Math.cos(a) * r);
      }
    }, 0.12, kind === 'gold' ? 0.03 : 0.05, paint.rim, 'shiny'),
    put(tube(0.82, 0.88, 0.2, paint.rim, 'shiny', 32), 0, 0, 0, Math.PI / 2),
    ...(kind === 'gold' ? [ribbon()] : []),
  ), { vary: 0.04 }));
  const coin = new THREE.CircleGeometry(0.8, 36);
  const face = faceOf(medal);
  return group(rim.clone(), put(new THREE.Mesh(coin, face), 0, 0, 0.112), put(new THREE.Mesh(coin, face), 0, 0, -0.112, 0, Math.PI));
}

/** Łańcuch zwisający od zera w górę. */
export const chainMesh = (length: number): THREE.Group => {
  const links = group();
  for (let i = 0; i * 0.3 < length; i++) links.add(put(part(new THREE.TorusGeometry(0.13, 0.04, 6, 10).scale(0.78, 1.35, 1), '#b9bfc6', 'shiny'), 0, i * 0.3, 0, 0, (i % 2) * (Math.PI / 2)));
  return bake(links, { shadows: false });
};
