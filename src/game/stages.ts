import './stages.css';

/** Przełącza części gry. Na stronie jest zawsze tylko jedna, a zmianę zasłania szlaban z nazwą następnej. */
export class Stages {
  private readonly wipe = document.createElement('div');
  private readonly title = document.createElement('p');
  private readonly news = document.createElement('ul');
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');
  private current: HTMLElement | null = null;

  constructor() {
    this.wipe.className = 'wipe';
    this.wipe.setAttribute('role', 'status');
    this.wipe.append(this.title, this.news);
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
   * `news` to zakupy przed minigrą. Zasłona stoi tak długo, żeby dało się je przeczytać.
   */
  async change(title: string, swap: () => void, news: readonly string[] = []): Promise<void> {
    this.title.textContent = title;
    this.news.replaceChildren(...news.map((text) => Object.assign(document.createElement('li'), { textContent: text })));
    await this.slide('closed');
    if (news.length) await new Promise((done) => setTimeout(done, 900 + 700 * Math.min(4, news.length)));
    try {
      swap();
      // Pierwsza klatka nowej części powstaje jeszcze pod zasłoną.
      await nextFrame();
      await nextFrame();
    } finally {
      void this.slide('open').then(() => this.wipe.classList.remove('open'));
    }
  }

  private async slide(to: 'closed' | 'open'): Promise<void> {
    this.wipe.classList.remove('closed', 'open');
    void this.wipe.offsetWidth;
    this.wipe.classList.add(to);
    await new Promise((done) => setTimeout(done, this.calm.matches ? 60 : 420));
    await nextFrame();
  }
}

const nextFrame = () => new Promise<void>((done) => requestAnimationFrame(() => done()));
