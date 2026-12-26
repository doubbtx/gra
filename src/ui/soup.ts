import { Synth } from './synth.ts';

/** Napis dla kogoś, kto zjadł zepsutą grochówkę: klawisze nie działają, więc trzeba powiedzieć dlaczego. Wspólny dla wszystkich minigier. */
let note: HTMLElement | null = null;
const belly = new Synth();

export function stopSoup(): void {
  note?.remove();
  note = null;
}

/** `left` oddaje, ile ticków zostało do ruszenia się. Przy zerze napis znika. */
export function watchSoup(left: () => number): void {
  stopSoup();
  const mine = document.createElement('p');
  mine.className = 'soup';
  mine.setAttribute('role', 'status');
  note = mine;
  document.body.append(mine);
  const frame = () => {
    if (note !== mine) return;
    const ticks = left();
    if (ticks <= 0) return stopSoup();
    const text = `Zepsuta grochówka. Stoisz jeszcze ${Math.ceil(ticks / 60)} s`;
    if (mine.textContent !== text) {
      mine.textContent = text;
      // Burczy co drugą sekundę.
      if (Math.ceil(ticks / 60) % 2) belly.effect('tummy', 0.9);
    }
    requestAnimationFrame(frame);
  };
  frame();
}
