import { names } from './xbox-layout.ts';
const saveKey = 'xbox-enabled';
type Status = 'waiting' | 'ready' | 'unknown' | 'unavailable';
const messages: Record<Status, string> = {
  waiting: 'Czekam na pada. Naciśnij przycisk na kontrolerze.',
  ready: 'Pad połączony. Porusz gałką lub naciśnij przycisk, żeby go sprawdzić.',
  unknown: 'Kontroler wykryty, ale układ przycisków jest nieobsługiwany.',
  unavailable: 'Ta przeglądarka nie udostępnia pada. Otwórz grę bezpośrednio w Chrome lub Safari.',
};

/** Przeglądarka widzi kontroler dopiero po sparowaniu w telefonie i pierwszym naciśnięciu. */
export function phonePad() {
  const root = document.createElement('div');
  root.className = 'xbox-phone';
  root.innerHTML = `
 <button class="xbox-open" type="button" aria-expanded="false" aria-controls="xbox-config">Pad Xbox</button>
 <section id="xbox-config" hidden aria-label="Ustawienia pada Xbox">
   <h2>Pad Xbox</h2>
   <button type="button" role="switch" aria-label="Obsługa pada Xbox"></button>
   <p role="status"></p>
   <div class="xbox-test" hidden></div>
   <ol><li>Przytrzymaj przycisk parowania na padzie, aż logo Xbox zacznie szybko migać.</li>
   <li>W ustawieniach Bluetooth telefonu wybierz <b>Xbox Wireless Controller</b>.</li>
   <li>Wróć do gry i naciśnij przycisk na padzie.</li></ol>
   <button type="button" class="xbox-close">Gotowe</button>
 </section>`;
  document.body.append(root);
  const open = root.querySelector('button')!;
  const box = root.querySelector('section')!;
  const toggle = root.querySelector<HTMLButtonElement>('[role=switch]')!;
  const label = root.querySelector('p')!;
  const test = root.querySelector<HTMLElement>('.xbox-test')!;
  const close = root.querySelector<HTMLButtonElement>('.xbox-close')!;
  const steps = root.querySelector('ol')!;
  let enabled = true;
  try {
    enabled = localStorage.getItem(saveKey) !== 'off';
  } catch {
    /* ustawienie działa do odświeżenia */
  }
  let state: Status = 'waiting';
  function paint() {
    const ready = enabled && state === 'ready';
    document.documentElement.classList.toggle('xbox-playing', ready);
    open.textContent = ready ? '✓ Pad Xbox' : enabled ? 'Pad Xbox' : 'Pad wył.';
    toggle.setAttribute('aria-checked', String(enabled));
    toggle.textContent = enabled ? 'Włączony' : 'Wyłączony';
    label.textContent = enabled ? messages[state] : 'Sterujesz dotykiem. Włącz obsługę pada, żeby grać kontrolerem.';
    test.hidden = !ready;
    close.textContent = ready ? 'A • Gotowe' : 'Gotowe';
    steps.hidden = !enabled || state !== 'waiting';
  }
  function show(on: boolean) {
    box.hidden = !on;
    open.setAttribute('aria-expanded', String(on));
  }
  open.onclick = () => show(Boolean(box.hidden));
  close.onclick = () => show(false);
  toggle.onclick = () => {
    enabled = !enabled;
    try {
      localStorage.setItem(saveKey, enabled ? 'on' : 'off');
    } catch {
      /* pamięć może być zablokowana */
    }
    paint();
  };
  addEventListener(
    'pointerdown',
    (e) => {
      if (!box.hidden && !root.contains(e.target as Node)) show(false);
    },
    true,
  );
  paint();
  return {
    update(next: Status, pad?: Gamepad) {
      if (state !== next) {
        state = next;
        paint();
      }
      if (!enabled) return false;
      if (box.hidden) return true;
      if (pad) {
        const pressed = pad.buttons.flatMap((b, i) => (b.pressed || b.value >= 0.5 ? [names[i] ?? String(i)] : []));
        for (const [index, name] of ['Lewa', 'Prawa'].entries()) {
          const x = pad.axes[index * 2] ?? 0,
            y = pad.axes[index * 2 + 1] ?? 0;
          if (Math.hypot(x, y) > 0.23)
            pressed.push(name + ' gałka ' + (Math.abs(x) > Math.abs(y) ? (x < 0 ? '←' : '→') : y < 0 ? '↑' : '↓'));
        }
        const reading = pressed.join('  ·  ') || 'Czekam na ruch gałki lub przycisk';
        if (test.textContent !== reading) test.textContent = reading;
        if (pad.buttons[0]?.pressed || pad.buttons[1]?.pressed) show(false);
      }
      // Zamknięcie okna nie może równocześnie wybrać opcji w grze.
      return false;
    },
  };
}
