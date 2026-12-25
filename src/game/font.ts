/** Napisy na tablicach i planszy rysujemy krojem z gry, więc musi być wczytany przed budowaniem świata. */
export async function loadFont(): Promise<void> {
  await document.fonts.load('800 60px Rubik', 'JEDNOSTKA Żółć ąęśćźńół').catch(() => []);
}
