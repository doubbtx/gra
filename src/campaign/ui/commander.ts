import * as THREE from 'three';
import { Figure, type Art } from '../../ui/figure.ts';
import { bake, box, group, put, tube } from '../../ui/kit.ts';

/** Gdzie przed kamerą stoi generał: w prawo, w dół i w głąb, a także jak daleko jest jego głowa. Widać go od pasa, tyłem. */
const PLACE = { right: 1.86, down: 1.98, deep: 6.6, head: 5.4 } as const;
const SIZE = 1.02;
/** Skąd wychodzi kij: sprzed brzucha, więc drugi koniec chowa się za plecami. */
const HAND = { right: 2.05, down: 1.3, deep: 6.9, head: 6.9 } as const;
const IDLE = { loaded: false, speed: 0, sideSpeed: 0, slope: 0, charging: false, stunned: false, stack: [] };

/** Własny generał przy stole, widziany zza pleców. Kijem jak u krupiera wskazuje prowincje i przesuwa po nich figurki. */
export class Commander {
  readonly root = new THREE.Group();
  private readonly art: Art;
  private readonly body = new THREE.Group();
  private readonly pole: THREE.Group;
  private readonly head: THREE.Group;
  private figure: Figure | null = null;
  private general = -1;
  /** Gdzie jest koniec kija i dokąd zmierza. */
  private readonly tip = new THREE.Vector3();
  private readonly goal = new THREE.Vector3();
  private fresh = true;
  /** Wjeżdża z dołu ekranu: 1 schowany, 0 stoi na miejscu. */
  drop = 0;

  constructor(art: Art) {
    this.art = art;
    this.pole = bake(put(tube(0.032, 0.05, 1, '#c99a5b', 'shiny', 7), 0, 0, 0.5, Math.PI / 2), { shadows: false });
    this.head = bake(group(
      put(box(0.62, 0.13, 0.07, '#6f4527'), 0, 0.02, 0),
      put(tube(0.07, 0.07, 0.16, '#d9a441', 'shiny', 8), 0, 0.02, 0.02, Math.PI / 2),
    ), { shadows: false });
    this.root.add(this.body, this.pole, this.head);
    this.root.visible = false;
  }

  /** Czyj to generał. Własny mógł się przebrać, więc `force` robi go od nowa. */
  wear(general: number, force = false): void {
    if (general === this.general && !force) return;
    this.general = general;
    this.body.clear();
    this.figure = new Figure(this.art, general, false);
    this.figure.root.scale.setScalar(SIZE);
    this.figure.root.rotation.y = Math.PI;
    this.figure.root.traverse((one) => (one.castShadow = one.receiveShadow = false));
    this.body.add(this.figure.root);
  }

  /** Kij sięga w to miejsce na stole. `now` przestawia go od razu. */
  point(at: THREE.Vector3, now = false): void {
    this.goal.copy(at);
    if (now || this.fresh) this.tip.copy(at);
    this.fresh = false;
  }

  /** Gdzie jest teraz koniec kija. */
  get at(): THREE.Vector3 {
    return this.tip;
  }

  update(camera: THREE.PerspectiveCamera, time: number, dt: number): void {
    if (!this.root.visible || !this.figure) return;
    // Obraz bywa przesunięty, żeby mapa mieściła się obok kartek, a generał ma zawsze stać w tym samym rogu.
    const view = camera.view;
    const unit = view ? (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / view.fullHeight : 0;
    const spot = ({ right, down, deep, head }: Record<keyof typeof PLACE, number>) =>
      camera.localToWorld(new THREE.Vector3(right + (view?.offsetX ?? 0) * unit * head, -down - (view?.offsetY ?? 0) * unit * head - this.drop * 2.5, -deep));
    this.body.position.copy(spot(PLACE));
    // Stoi prosto, a nie pochylony razem z kamerą.
    const look = camera.getWorldDirection(new THREE.Vector3());
    this.body.rotation.y = Math.atan2(-look.x, -look.z);
    this.tip.lerp(this.goal, 1 - Math.exp(-dt * 11));
    // Odwraca się trochę za kijem.
    const side = new THREE.Vector3().subVectors(this.tip, this.body.position);
    const turn = Math.atan2(side.x, side.z) - Math.atan2(look.x, look.z);
    this.figure.root.rotation.y = Math.PI + THREE.MathUtils.clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -0.9, 0.5) * 0.8;
    this.figure.pose({ ...IDLE, time, dt });
    const hand = spot(HAND);
    this.pole.position.copy(hand);
    this.pole.lookAt(this.tip);
    this.pole.scale.z = hand.distanceTo(this.tip);
    this.head.position.copy(this.tip);
    this.head.rotation.y = Math.atan2(this.tip.x - hand.x, this.tip.z - hand.z);
  }
}
