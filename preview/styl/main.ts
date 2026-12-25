// Ta sama scena w kilku stylach 3D, do wyboru kierunku. Styl wybiera parametr ?styl=1, 2 albo 3.
import '../../src/ui/fonts.css';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { group, Kit, put, type Kind, type Look } from './kit.ts';
import { blunderbuss, soldier } from './soldier.ts';
import { grounded, yard } from './yard.ts';

const ROUGH: Record<Kind, number> = { cloth: 0.82, skin: 0.6, metal: 0.36, gloss: 0.28, stone: 0.92, leaf: 0.9 };

/** Płynne przejście od cienia do światła z ciepłą granicą i jasną krawędzią, jak na malowanej figurce. */
function painted(color: string, kind: Kind): THREE.Material {
  const shiny = kind === 'metal' || kind === 'gloss';
  const m = new THREE.MeshStandardMaterial({ color, roughness: shiny ? 0.42 : 1, metalness: kind === 'metal' ? 0.45 : 0, envMapIntensity: shiny ? 0.9 : 0.35 });
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float edge = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.2);
       float up = saturate(normal.y * 0.6 + 0.55);
       outgoingLight += edge * up * vec3(0.55, 0.62, 0.72) * (0.25 + diffuseColor.rgb) * ${kind === 'stone' ? '0.12' : '0.75'};
       #include <opaque_fragment>`,
    );
  };
  return m;
}

const LOOKS: Record<string, Look> = {
  1: {
    name: 'winyl', detail: 1.2, faceted: false,
    material: (color, kind) => new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(color).offsetHSL(0, 0.12, 0.03),
      roughness: kind === 'stone' || kind === 'leaf' ? 0.7 : 0.4,
      metalness: kind === 'metal' ? 0.35 : 0,
      clearcoat: kind === 'stone' || kind === 'leaf' ? 0.1 : 0.7,
      clearcoatRoughness: 0.28,
      envMapIntensity: 0.75,
    }),
    sky: ['#3f9fe0', '#cdeefa'], fog: ['#cdeefa', 22, 70],
    sun: { color: '#fff3dc', power: 3.4, at: [-7, 13, 5] },
    fill: { sky: '#cfe8ff', ground: '#c9a27a', power: 0.9 }, exposure: 0.95, lamps: false,
  },
  2: {
    name: 'malowany', detail: 1.1, faceted: false,
    material: painted,
    sky: ['#6f8fae', '#f3cf9a'], fog: ['#e2bd8e', 14, 60],
    sun: { color: '#ffc488', power: 5.2, at: [-11, 8, 4] },
    fill: { sky: '#86a8dc', ground: '#6b4c42', power: 1.0 }, exposure: 0.95, lamps: false,
  },
  3: {
    name: 'low poly', detail: 0.3, faceted: true,
    material: (color, kind) => new THREE.MeshStandardMaterial({ color, roughness: ROUGH[kind], metalness: kind === 'metal' ? 0.3 : 0, flatShading: true, envMapIntensity: 0.3 }),
    sky: ['#25325f', '#e88f6d'], fog: ['#a8697a', 12, 52],
    sun: { color: '#ff9d6b', power: 4.0, at: [-11, 6, 4] },
    fill: { sky: '#7f8fd8', ground: '#5a4258', power: 1.5 }, exposure: 1.05, lamps: true,
  },
};

const look = LOOKS[new URLSearchParams(location.search).get('styl') ?? '2']!;
await document.fonts.load('800 60px Rubik');
const canvas = document.querySelector<HTMLCanvasElement>('#view')!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(devicePixelRatio);
renderer.setSize(innerWidth, innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = look.name === 'winyl' ? THREE.NeutralToneMapping : THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = look.exposure;

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.3;
scene.fog = new THREE.Fog(...look.fog);

const dome = new THREE.Mesh(
  new THREE.SphereGeometry(90, 32, 20),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(look.sky[0]) }, bottom: { value: new THREE.Color(look.sky[1]) } },
    vertexShader: 'varying float h; void main() { h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying float h; void main() { gl_FragColor = vec4(mix(bottom, top, smoothstep(0.0, 0.55, h)), 1.0); \n#include <colorspace_fragment>\n }',
  }),
);
scene.add(dome, new THREE.HemisphereLight(look.fill.sky, look.fill.ground, look.fill.power));

const sun = new THREE.DirectionalLight(look.sun.color, look.sun.power);
sun.position.set(...look.sun.at);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.radius = 5;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 0.5, far: 60 });
sun.target.position.set(0, 0, -4);
scene.add(sun, sun.target);

const kit = new Kit(look);
scene.add(yard(kit));

if (look.lamps) {
  for (const [x, y, z] of [[-7.6, 2.2, -7.7], [1.2, 3.0, -12.4], [6.6, 2.2, -5.2]] as const) {
    const lamp = new THREE.PointLight('#ffb65c', 26, 11, 1.8);
    lamp.position.set(x, y, z);
    scene.add(lamp);
  }
}

const cast = {
  wasalski: { coat: '#6d5a86', accent: '#b3262f', hat: 'garrison', hatColor: '#6d5a86', hair: '#8d8580', moustache: 'handlebar' },
  pompa: { coat: '#2f55a8', accent: '#e0b23a', hat: 'helmet', hatColor: '#c9ccd0', hair: '#5a3a26', moustache: 'walrus', wings: true },
  kartofel: { coat: '#8b6236', accent: '#8b6236', hat: 'chef', hatColor: '#8b6236', hair: '#b86a2c', moustache: 'walrus', apron: true },
  kapec: { coat: '#4a4c55', accent: '#d98a98', hat: 'rogatywka', hatColor: '#4a4c55', hair: '#c07a3a', moustache: 'brush' },
} as const;
const cap = (k: keyof typeof cast) => ({ hat: cast[k].hat, color: cast[k].hatColor, accent: cast[k].accent });
const beret = { hat: 'beret', color: '#2f7a4c', accent: '#2f7a4c' } as const;

const place = (who: Parameters<typeof soldier>[1], x: number, z: number, turn: number) => {
  scene.add(put(group(soldier(kit, who), grounded(2, 1.8)), x, 0, z, 0, turn));
};
place({ ...cast.wasalski, armed: true, stack: [cap('kartofel'), beret, cap('kapec')] }, -0.55, 1.6, 0.1);
place({ ...cast.pompa, armed: false, stack: [] }, 2.6, -2.0, -0.5);
place({ ...cast.kapec, armed: true, stack: [beret, cap('wasalski'), cap('kartofel'), beret, cap('kapec')] }, -4.0, -2.8, 0.7);
place({ ...cast.kartofel, armed: true, stack: [beret] }, 5.0, -5.0, -0.6);

const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.05, 200);
camera.position.set(0.35, 1.72, 5.1);
camera.rotation.set(-0.015, 0.03, 0);

// Własna ręka z garłaczem
const hand = group(put(blunderbuss(kit, true), 0, 0, 0, 0, Math.PI));
hand.add(put(kit.ball(0.082, '#f2ece0', 'cloth', [1, 1.1, 1.1]), 0, -0.11, 0.06));
for (let i = 0; i < 4; i++) hand.add(kit.limb({ x: 0.055, y: -0.06 - i * 0.034, z: 0.01 + i * 0.012 }, { x: -0.055, y: -0.066 - i * 0.034, z: -0.015 + i * 0.012 }, 0.021, '#f2ece0'));
hand.add(kit.limb({ x: -0.045, y: -0.05, z: 0.09 }, { x: -0.052, y: -0.015, z: -0.02 }, 0.022, '#f2ece0'));
hand.add(kit.limb({ x: 0.01, y: -0.17, z: 0.13 }, { x: 0.02, y: -0.21, z: 0.19 }, 0.09, '#b3262f'), kit.limb({ x: 0.025, y: -0.23, z: 0.22 }, { x: 0.12, y: -0.46, z: 0.6 }, 0.105, '#4f5f3a'));
put(hand, 0.34, -0.3, -0.78, 0.13, 0.17, 0);
hand.scale.setScalar(0.8);
camera.add(hand);
scene.add(camera);

renderer.render(scene, camera);
document.title = 'gotowe';
