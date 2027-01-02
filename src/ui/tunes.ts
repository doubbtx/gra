import { Synth } from './synth.ts';

const sound = new Synth();

/** Suwak samej muzyki. Działa w menu i w pauzie każdej minigry, a słuchacz jest jeden na całą stronę. */
export const tunesHtml = (): string => `<label class="tunes">Muzyka <input type="range" min="0" max="100" step="5" value="${Math.round(sound.tunes * 100)}" data-tunes></label>`;

globalThis.addEventListener?.('input', (e) => {
  if (e.target instanceof HTMLInputElement && e.target.matches('[data-tunes]')) sound.tunes = Number(e.target.value) / 100;
});
