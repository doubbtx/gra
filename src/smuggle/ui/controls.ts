/** Co robi mysz i klawisze. Pilnuje tego ekran, bo wie, co na nim jest. */
export type Hands = {
  take(x: number, y: number): void;
  move(x: number, y: number): void;
  drop(): void;
  turn(steps: number): void;
  hit(): void;
  ready(): void;
};

/** Mysz układa rzeczy w walizce, a Spacja robi kontrolę albo kopie w maszynę. */
export class Controls {
  active = false;

  constructor(canvas: HTMLCanvasElement, hands: Hands) {
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      e.preventDefault();
      // Prawy przycisk obraca o ćwierć obrotu, także wtedy, gdy lewy coś trzyma.
      if (e.button === 2) hands.turn(6);
      if (e.button !== 0) return;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Bez przechwycenia wskaźnika upuszczanie poza oknem nie działa, reszta tak.
      }
      hands.take(e.clientX, e.clientY);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!this.active) return;
      // Drugi przycisk wciśnięty w czasie trzymania nie daje osobnego `pointerdown`.
      if (e.button === 2 && e.buttons & 2) hands.turn(6);
      hands.move(e.clientX, e.clientY);
    });
    for (const type of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(type, () => hands.drop());
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener(
      'wheel',
      (e) => {
        if (!this.active) return;
        e.preventDefault();
        if (e.deltaY) hands.turn(e.deltaY > 0 ? 1 : -1);
      },
      { passive: false },
    );
    addEventListener('keydown', (e) => {
      if (!this.active || e.ctrlKey || e.metaKey || e.altKey) return;
      // Kto chodzi po ekranie Tabem, temu Spacja i Enter klikają to, na czym stoi.
      const onButton = document.activeElement instanceof HTMLButtonElement;
      if (e.code === 'KeyQ' || e.code === 'KeyA') hands.turn(-1);
      else if (e.code === 'KeyE' || e.code === 'KeyD') hands.turn(1);
      else if (e.code === 'Space' && !onButton && !e.repeat) hands.hit();
      else if (e.code === 'Enter' && !onButton && !e.repeat) hands.ready();
      else return;
      e.preventDefault();
    });
  }
}
