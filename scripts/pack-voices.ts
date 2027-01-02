// Skleja gotowe nagrania głosów w jeden plik MP3 na osobę i zapisuje, gdzie w nim leży każda kwestia.
// Użycie: node scripts/pack-voices.ts <katalog z nagraniami WAV>. Nazwy plików i teksty są w docs/audio/files.csv.
// Słowa do Dyktanda zapisuje osobno w public/words, po jednym pliku na słowo, bo na jedną partię potrzeba tylko kilku.
// Można dawać nagrania partiami. To, co przyszło wcześniej, zostaje, jeśli nadal jest w grze.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { MAP_LINES, OWN_MAP_LINES } from '../src/campaign/data/voices.ts';
import { clipKey, VOICE_CLIPS, type VoiceClips } from '../src/data/clips.ts';
import { GENERALS } from '../src/data/generals.ts';
import { NARRATOR, NARRATOR_LINES } from '../src/data/narrator.ts';
import { COMMON_LINES, OWN_LINES } from '../src/data/voices.ts';

const RATE = 48000;
/** Wszyscy mówią tak samo głośno, licząc tylko chwile, w których coś słychać. */
const LOUDNESS = 0.14;
const PEAK = 0.9;

const from = resolve(process.argv[2]!);
const out = resolve('public/voices');
/** Jeden wiersz tabeli. Tekst w cudzysłowie może mieć przecinki, a podwojony cudzysłów to zwykły znak. */
const cells = (row: string) => [...row.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map((m) => (m[1] ?? m[2] ?? '').replaceAll('""', '"'));
const [head, ...rows] = readFileSync('docs/audio/files.csv', 'utf8').trim().split(/\r?\n/).map(cells);
const lines = rows.map((row) => Object.fromEntries(head!.map((name, i) => [name, row[i] ?? ''])) as Record<'file' | 'kind' | 'who' | 'text', string>).filter((l) => l.kind === 'voice' || l.kind === 'narrator' || l.kind === 'retired' || l.kind === 'grunt');
/** Odgłosy bez słów mają u każdego ten sam tekst, więc ich klucz bierze się z nazwy pliku: `*oberwal_1`. */
const gruntKey = (file: string) => `*${/_x-([a-z]+_\d+)\.wav$/.exec(file)?.[1]}`;
const keyOf = (line: (typeof lines)[number]) => (line.kind === 'grunt' ? gruntKey(line.file) : clipKey(line.text));
const temp = join(tmpdir(), `glos-${process.pid}.mp3`);
const run = (args: string[], input?: Buffer) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { input, maxBuffer: 1 << 28 });

/** Ucina ciszę z obu stron, wyrównuje głośność i wygładza końce, żeby nic nie stuknęło. */
function polish(file: string): Buffer {
  const raw = run(['-i', file, '-af', 'highpass=f=70', '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-']);
  const sound = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  const frame = RATE / 100;
  const level = Array.from({ length: Math.floor(sound.length / frame) }, (_, i) => Math.sqrt(sound.subarray(i * frame, (i + 1) * frame).reduce((sum, v) => sum + v * v, 0) / frame));
  const floor = Math.max(...level) * 0.03;
  const first = Math.max(0, level.findIndex((v) => v > floor) - 2);
  const last = Math.min(level.length, level.length - [...level].reverse().findIndex((v) => v > floor) + 8);
  const cut = sound.slice(first * frame, last * frame);
  const spoken = level.filter((v) => v > floor * 4);
  const gain = LOUDNESS / Math.sqrt(spoken.reduce((sum, v) => sum + v * v, 0) / spoken.length);
  const fade = RATE * 0.012;
  for (let i = 0; i < cut.length; i++) {
    const v = cut[i]! * gain * Math.min(1, i / fade, (cut.length - i) / (fade * 4));
    // Szczyty ponad 0,6 są łagodnie ściskane, a nie ucinane.
    const over = Math.abs(v) - 0.6;
    cut[i] = over > 0 ? Math.sign(v) * (0.6 + ((PEAK - 0.6) * over) / (over + PEAK - 0.6)) : v;
  }
  run(['-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', '-', '-ar', '32000', '-c:a', 'libmp3lame', '-b:a', '56k', '-id3v2_version', '0', temp], Buffer.from(cut.buffer));
  return readFileSync(temp);
}

/** Co dana osoba może w grze powiedzieć. */
const bookOf = (name: string) => new Set((name === NARRATOR ? [NARRATOR_LINES] : [OWN_LINES[name]!, OWN_MAP_LINES[name] ?? {}, COMMON_LINES, MAP_LINES]).flatMap((b) => Object.values(b).flat()).map(clipKey).concat(lines.filter((l) => l.who === name && l.kind === 'grunt').map(keyOf)));

/** Wszystkie nagrania jednej osoby: stare, które nadal są w grze, i nowe z katalogu. */
function collect(general: string): Map<string, Buffer> {
  const book = bookOf(general);
  // Wycofane nagrania pomijamy także przy ponownym wgraniu całej paczki WAV.
  for (const line of lines) {
    if (line.who === general && line.kind === 'retired') book.delete(clipKey(line.text));
  }
  const parts = new Map<string, Buffer>();
  const old = VOICE_CLIPS[general];
  if (old && existsSync(join(out, old.file))) {
    const data = readFileSync(join(out, old.file));
    for (const [key, [start, length]] of Object.entries(old.lines)) if (book.has(key)) parts.set(key, data.subarray(start, start + length));
  }
  for (const line of lines.filter((l) => l.who === general && l.kind !== 'retired')) {
    if (book.has(keyOf(line)) && existsSync(join(from, line.file))) parts.set(keyOf(line), polish(join(from, line.file)));
  }
  return parts;
}

mkdirSync(out, { recursive: true });
const all = [...GENERALS.map(({ name }) => name), NARRATOR].map((name) => [name, collect(name)] as const);
for (const old of readdirSync(out)) if (old.endsWith('.mp3')) rmSync(join(out, old));
const clips: Record<string, VoiceClips> = {};
for (const [general, parts] of all) {
  if (!parts.size) continue;
  const at: Record<string, [number, number]> = {};
  let position = 0;
  for (const [key, part] of parts) {
    at[key] = [position, part.length];
    position += part.length;
  }
  const whole = Buffer.concat([...parts.values()]);
  // Skrót w nazwie, bo stary spis z nowym plikiem z pamięci przeglądarki trafiałby w środek innych kwestii.
  const plain = general.toLowerCase().replaceAll('ł', 'l').normalize('NFD').replace(/\p{M}/gu, '');
  const file = `${plain}-${createHash('sha256').update(whole).digest('hex').slice(0, 8)}.mp3`;
  writeFileSync(join(out, file), whole);
  clips[general] = { file, lines: at };
  console.log(general, Object.keys(at).length, 'kwestii', Math.round(whole.length / 1024), 'kB');
}
const words = resolve('public/words');
mkdirSync(words, { recursive: true });
for (const row of rows) {
  const at = /^dictation_(\d{3})\.wav$/.exec(row[0]!);
  if (at && existsSync(join(from, row[0]!))) writeFileSync(join(words, `${at[1]}.mp3`), polish(join(from, row[0]!)));
}
console.log('Dyktando:', readdirSync(words).length, 'słów');
if (existsSync(temp)) rmSync(temp);
writeFileSync('src/data/clips.json', `${JSON.stringify(clips, null, 1).replace(/\[\s+(\d+),\s+(\d+)\s+\]/g, '[$1, $2]')}\n`);
