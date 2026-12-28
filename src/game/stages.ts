import './stages.css';
import {Synth} from '../ui/synth.ts';

/**
 * Przełącza części gry. Na stronie jest zawsze tylko jedna, a zmianę coś zasłania.
 * Do przebieralni prowadzi kotara. Do minigry prowadzi zdjęcie z karty, które rośnie na cały ekran i ożywa. Z minigry ostatnia klatka spada jako zdjęcie na stół.
 */
export class Stages {
  private readonly sound=new Synth();
  private readonly wipe = document.createElement('div');
  private readonly title = document.createElement('p');
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');
  private current: HTMLElement | null = null;

  constructor() {
    this.wipe.className = 'wipe';
    this.wipe.setAttribute('role', 'status');
    this.wipe.append(this.title);
    document.body.append(this.wipe);
  }

  create(): HTMLElement {
    return document.createElement('div');
  }

  /** Podmienia część bez zasłony. */
  put(stage: HTMLElement): void {
    this.current?.remove();
    this.current = stage;
    document.body.prepend(stage);
  }

  /**
   * Zasłania ekran, wykonuje podmianę i odsłania. Budowanie nowej części może chwilę zablokować stronę, więc dzieje się pod zasłoną.
   */
  async change(title: string, swap: () => void): Promise<void> {
    this.title.textContent = title;
    this.sound.effect('curtain_shut',.65);await this.slide('closed');
    try {
      swap();
      // Pierwsza klatka nowej części powstaje jeszcze pod zasłoną.
      await nextFrame();
      await nextFrame();
    } finally {
      this.sound.effect('curtain_open',.65);void this.slide('open').then(() => this.wipe.classList.remove('open'));
    }
  }

  private readonly shot = document.createElement('div');

  /** Zdjęcie rośnie z karty na cały ekran, pod nim powstaje minigra, a potem zdjęcie znika. */
  async enter(src: string, title: string, swap: () => void, news: readonly string[] = []): Promise<void> {
    this.sound.effect('photo_open',.65);const photo = new Image();
    photo.src = src;
    // Zdjęcie z karty jest już wczytane. Bez karty czekamy na nie najwyżej chwilę.
    await Promise.race([photo.decode().catch(() => {}), pause(700)]);
    const card = document.querySelector('.print:not(.turned) .front img');
    const text = document.createElement('div');
    text.append(Object.assign(document.createElement('p'), { textContent: title }));
    if (news.length) text.append(Object.assign(document.createElement('ul'), {}));
    for (const line of news) text.lastElementChild!.append(Object.assign(document.createElement('li'), { textContent: line }));
    this.shot.className = 'shot';
    this.shot.replaceChildren(photo, text);
    document.body.append(this.shot);
    const from = card?.getBoundingClientRect();
    if (this.calm.matches) await finish(photo.animate({ opacity: [0, 1] }, { duration: 150 }));
    else {
      const start = from ? placed(from, -2.4) : { transform: 'scale(0.4) rotate(-6deg)', clipPath: 'inset(0)', opacity: 0 };
      await finish(photo.animate([start, { transform: 'none', clipPath: 'inset(0)', opacity: 1 }], { duration: 430, easing: 'cubic-bezier(0.5, 0, 0.15, 1)', fill: 'backwards' }));
    }
    text.classList.add('told');
    if (news.length) await pause(900 + 700 * Math.min(4, news.length));
    try {
      swap();
      // Pierwsza klatka minigry powstaje jeszcze pod zdjęciem.
      await nextFrame();
      await nextFrame();
    } finally {
      const { shot } = this;
      void finish(shot.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: this.calm.matches ? 'none' : 'scale(1.05)' }], { duration: 260, easing: 'ease-in', fill: 'forwards' })).then((done) => {
        shot.remove();
        done.cancel();
      });
    }
  }

  /**
   * Błyska flesz, a to, co było widać na końcu minigry, spada na stół jako zdjęcie.
   * `swap` pokazuje mapę i oddaje ramkę, w której zdjęcie ma zostać, albo null, gdy ma tylko zniknąć.
   */
  async leave(photo: HTMLElement, swap: () => HTMLElement | null): Promise<void> {
    // Minigra mogła skończyć się tak szybko, że poprzednie zdjęcie jeszcze znika.
    for (const old of this.shot.getAnimations()) old.cancel();
    this.shot.className = 'shot flash';
    this.sound.effect('photo_snap',.65);this.shot.replaceChildren(photo);
    document.body.append(this.shot);
    await nextFrame();
    const frame = swap();
    await nextFrame();
    await nextFrame();
    const to = frame?.getBoundingClientRect();
    if (to?.width && !this.calm.matches) {
      const turn = parseFloat(getComputedStyle(frame!).getPropertyValue('--turn')) || 0;
      // Ramka na stole jest już obrócona, więc jej prostokąt jest trochę większy od zdjęcia.
      const scale = frame!.offsetWidth ? (to.width / innerWidth) * 0.95 : 0.06;
      const [x, y] = [to.left + to.width / 2 - innerWidth / 2, to.top + to.height / 2 - innerHeight / 2];
      await finish(photo.animate(
        [{ transform: 'none' }, { transform: `translate(${x * 0.25}px, ${y * 0.25 - innerHeight * 0.02}px) rotate(${-turn * 1.5}deg) scale(0.62)`, offset: 0.4 }, { transform: `translate(${x}px, ${y}px) rotate(${turn}deg) scale(${scale})` }],
        { duration: 620, easing: 'cubic-bezier(0.45, 0, 0.3, 1)', fill: 'forwards' },
      ));
    } else await finish(photo.animate({ opacity: [1, 0], transform: ['none', this.calm.matches || frame ? 'none' : 'scale(0.6) rotate(-5deg)'] }, { duration: 300, easing: 'ease-in', fill: 'forwards' }));
    for (const done of photo.getAnimations()) done.cancel();
    this.sound.effect('photo_drop',.65);frame?.append(photo);
    this.shot.remove();
  }

  private async slide(to: 'closed' | 'open'): Promise<void> {
    this.wipe.classList.remove('closed', 'open');
    void this.wipe.offsetWidth;
    this.wipe.classList.add(to);
    await new Promise((done) => setTimeout(done, this.calm.matches ? 60 : to === 'closed' ? 230 : 270));
    await nextFrame();
  }
}

const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
/** Czeka na koniec ruchu. Zegar pilnuje, żeby karta w tle, w której animacje stoją, nie zatrzymała gry. */
const finish = async (move: Animation): Promise<Animation> => {
  await Promise.race([move.finished.catch(() => {}), pause(1200)]);
  return move;
};
/** Zdjęcie na cały ekran, pomniejszone i przycięte tak, żeby leżało dokładnie w tym prostokącie. */
function placed(to: DOMRect, turn: number): Keyframe {
  const scale = Math.max(to.width / innerWidth, to.height / innerHeight);
  const [across, down] = [(1 - to.width / scale / innerWidth) * 50, (1 - to.height / scale / innerHeight) * 50];
  return { transform: `translate(${to.left + to.width / 2 - innerWidth / 2}px, ${to.top + to.height / 2 - innerHeight / 2}px) rotate(${turn}deg) scale(${scale})`, clipPath: `inset(${down}% ${across}%)`, opacity: 1 };
}
const nextFrame = () => new Promise<void>((done) => requestAnimationFrame(() => done()));
