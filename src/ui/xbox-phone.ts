const saveKey = 'xbox-enabled';
type Status = 'waiting' | 'ready' | 'unknown' | 'unavailable';
const messages: Record<Status, string> = {
  waiting: 'Czekam na pada. Naciśnij przycisk na kontrolerze.',
  ready: 'Pad połączony. Przytrzymaj View, żeby zobaczyć sterowanie.',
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
    steps.hidden = !enabled || state !== 'waiting';
  }
  function show(on: boolean) {
    box.hidden = !on;
    open.setAttribute('aria-expanded', String(on));
  }
  open.onclick = () => show(Boolean(box.hidden));
  root.querySelector<HTMLButtonElement>('.xbox-close')!.onclick = () => show(false);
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
    update(next: Status) {
      if (state !== next) {
        state = next;
        paint();
      }
      return enabled && box.hidden;
    },
  };
}
