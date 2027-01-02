import './twist.css';
import { TWIST, type Twist } from '../campaign/data/twists.ts';
import { heads } from './heads.ts';

/** Utrudnienie, które widać: ciemność, wielkie głowy i przypomnienie na początku. Rozkazy zmienia src/net/twists.ts. Wspólne dla wszystkich minigier. */
let shown: HTMLElement[] = [];
/** Na własnej stronie minigry można je włączyć adresem, np. ?twist=dark. */
export const trial: { twist: Twist | null } = { twist: null };

const BIG_HEAD = 1.75;
/** Tyle sekund widać przypomnienie. */
const REMIND = 6;
/** Tu grę widać od razu po staremu albo od razu inaczej, więc wystarcza pieczątka na karcie. */
const PLAIN: ReadonlySet<Twist> = new Set<Twist>(['double', 'heads']);
/** Gdy wybiera się broń, moc albo części, przypomnienie i ciemność czekają, bo zasłoniłyby wybór. */
const CHOOSING = new Set(['pick', 'build', 'choose', 'garage']);

export function stopTwist(): void {
  for (const element of shown) element.remove();
  shown = [];
  heads.size = 1;
}

/** `phase` oddaje fazę partii. Po jej końcu wszystko znika. */
export function watchTwist(twist: Twist, phase: () => string): void {
  stopTwist();
  if (twist === 'heads') heads.size = BIG_HEAD;
  if (twist === 'double') return;
  const note = Object.assign(document.createElement('p'), { className: 'twist', textContent: TWIST[twist].note });
  note.setAttribute('role', 'status');
  if (!PLAIN.has(twist)) document.body.append(note);
  const mine = (shown = [note]);
  if (twist === 'dark') {
    const night = Object.assign(document.createElement('div'), { className: 'blackout' });
    // Za obrazem 3D, a przed napisami.
    document.querySelector('canvas')?.after(night);
    shown.push(night);
  }
  let left = REMIND;
  let before = performance.now();
  const frame = (now: number) => {
    if (shown !== mine) return;
    const at = phase();
    if (at === 'over') return stopTwist();
    const waits = CHOOSING.has(at);
    if (!waits) left -= Math.min(0.1, (now - before) / 1000);
    before = now;
    for (const element of mine) element.hidden = waits;
    note.style.opacity = left > 0 ? '1' : '0';
    requestAnimationFrame(frame);
  };
  frame(before);
}
