// Wypisuje listę kwestii do nagrania: kto, co i w jakim nastroju. Użycie: node scripts/voices/lines.ts [--new] > lines.json
// Z --new pomija to, co już jest nagrane.
import { MAP_LINES } from '../../src/campaign/data/voices.ts';
import { clipKey, VOICE_CLIPS } from '../../src/data/clips.ts';
import { GENERALS } from '../../src/data/generals.ts';
import { COMMON_LINES, OWN_LINES } from '../../src/data/voices.ts';

/** Jaką część wspólnych kwestii ma nagraną jeden generał. Reszta należy do innych, więc głosy się mniej powtarzają. */
const SHARE = 0.4;

const list: { id: number; general: string; text: string; moment: string; own: boolean }[] = [];
const add = (general: string, text: string, moment: string, own: boolean) => {
  const key = clipKey(text);
  if (list.some((l) => l.general === general && clipKey(l.text) === key)) return;
  // Trąba w dymku krzyczy wielkimi literami, a do czytania potrzebne jest zwykłe zdanie.
  const plain = text === text.toUpperCase() ? key.replace(/(^|[.?!]\s+)(\p{L})/gu, (_, gap: string, letter: string) => gap + letter.toUpperCase()) : text;
  list.push({ id: list.length, general, text: plain, moment, own });
};

GENERALS.forEach(({ name }, i) => {
  for (const [moment, lines] of Object.entries(OWN_LINES[name]!)) for (const text of lines) add(name, text, moment, true);
  for (const [prefix, book] of [['', COMMON_LINES], ['map-', MAP_LINES]] as const) {
    for (const [moment, lines] of Object.entries(book)) {
      // Każdy ma coś do powiedzenia w każdej chwili, ale nie wszyscy to samo.
      const count = Math.min(lines.length, Math.max(2, Math.round(lines.length * SHARE)));
      for (let k = 0; k < count; k++) add(name, lines[(i * count + k + (i * count >= lines.length ? Math.floor((i * count) / lines.length) : 0)) % lines.length]!, prefix + moment, false);
    }
  }
});
const wanted = process.argv.includes('--new') ? list.filter((l) => !VOICE_CLIPS[l.general] || !(clipKey(l.text) in VOICE_CLIPS[l.general]!.lines)) : list;
console.log(JSON.stringify(wanted, null, 1));
