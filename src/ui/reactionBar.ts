import type { Effect } from './effects.ts';
import { Synth } from './synth.ts';
import { GESTURES, isGesture, type Reactions } from '../online/reactions.ts';

/** Odgłos każdego gestu, w kolejności z `GESTURES`. */
const HEARD: readonly Effect[] = ['gest_salute', 'gest_laugh', 'gest_clap', 'gest_yawn', 'gest_hat'];
const MOST = 16;
const sound = new Synth();

/** Przyciski nie mają data-act. Żaden nie jest potwierdzeniem gotowości. */
export function reactionBar(host: HTMLElement, track: Reactions, me: number, localOnly: boolean): void {
  const bar = document.createElement('div');
  bar.className = 'gestures';
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', 'Reakcje generała');
  if (localOnly) {
    const hint = document.createElement('span');
    hint.textContent = 'Widzisz tylko Ty';
    bar.append(hint);
  }
  const buttons = GESTURES.map(({ title }, id) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.title = title;
    button.setAttribute('aria-label', title);
    button.style.setProperty('--pose', id * 25 + '%');
    button.textContent = id === 4 ? 'Czapka' : title;
    button.onclick = (event) => {
      event.stopPropagation();
      if (!isGesture(id)) return;
      track.start(me, id, performance.now(), true);
      paint();
    };
    bar.append(button);
    return button;
  });
  const seats = [...host.querySelectorAll<HTMLElement>('.seats li')];
  const rows = [...host.querySelectorAll<HTMLElement>('[data-player]')];
  /** Kiedy zaczął się ostatni usłyszany gest każdego gracza. Te, które trwają już przy otwarciu, są przemilczane. */
  const began = Array.from({ length: MOST }, (_, player) => track.current(player, performance.now())?.at);
  function paint() {
    const now = performance.now();
    for (let player = 0; player < MOST; player++) {
      const current = track.current(player, now);
      if (!current || current.at === began[player]) continue;
      began[player] = current.at;
      sound.effect(HEARD[current.gesture]!, player === me ? 0.7 : 0.45);
    }
    const mine = track.current(me, now);
    buttons.forEach((button, id) => {
      button.classList.toggle('performing', id === mine?.gesture);
      button.setAttribute('aria-disabled', String(!!mine));
    });
    seats.forEach((seat, player) => seat.classList.toggle('reacting', !!track.current(player, now)));
    for (const row of rows) {
      const current = track.current(Number(row.dataset.player), now);
      const mark = row.querySelector<HTMLElement>('.reaction-mark')!;
      mark.hidden = !current;
      if (current) {
        mark.title = GESTURES[current.gesture].title;
        mark.style.setProperty('--pose', current.gesture * 25 + '%');
      }
    }
  }
  host.append(bar);
  paint();
  const timer = setInterval(() => {
    if (!bar.isConnected || host.inert || host.closest('[inert]')) return clearInterval(timer);
    paint();
  }, 125);
}
