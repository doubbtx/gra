import * as THREE from 'three';

const FLAKES = 420;
/** Płatki lecą w pudełku, które jeździ za kamerą. Rozmiar w metrach. */
const BOX = new THREE.Vector3(46, 15, 34);

/** Rzadki śnieg. Wszystko liczy karta graficzna, jednym wywołaniem rysowania. */
export class Snowfall {
  readonly root: THREE.Points;
  private readonly uniforms = { time: { value: 0 }, middle: { value: new THREE.Vector3() }, box: { value: BOX }, size: { value: 1 } };

  constructor() {
    const spots = new Float32Array(FLAKES * 3).map(() => Math.random());
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(spots, 3));
    this.root = new THREE.Points(geometry, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: this.uniforms,
      vertexShader: `uniform float time; uniform vec3 middle; uniform vec3 box; uniform float size;
        void main() {
          vec3 at = position * box + vec3(time * 0.9 + sin(time + position.y * 40.0) * 0.4, -time * (1.1 + position.x), time * 0.35);
          vec3 low = middle - box * vec3(0.5, 0.0, 0.5);
          vec4 seen = viewMatrix * vec4(low + mod(at - low, box), 1.0);
          gl_Position = projectionMatrix * seen;
          gl_PointSize = clamp(size * 0.075 * projectionMatrix[1][1] / -seen.z, 1.0, size * 0.011);
        }`,
      fragmentShader: 'void main() { if (length(gl_PointCoord - 0.5) > 0.5) discard; gl_FragColor = vec4(1.0, 1.0, 1.0, 0.8); }',
    }));
    this.root.frustumCulled = false;
  }

  /** `height` to połowa wysokości obrazu w pikselach. */
  resize(height: number): void {
    this.uniforms.size.value = height;
  }

  move(time: number, middle: THREE.Vector3): void {
    this.uniforms.time.value = time % 10000;
    this.uniforms.middle.value.set(middle.x, -0.2, middle.z);
  }
}
