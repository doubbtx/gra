// Skleja nagrane odgłosy w jeden plik MP3, a każde tło i utwór zapisuje osobno, i robi ich spis w src/ui/effects.json.
// Użycie: node scripts/pack-effects.ts <katalog z nagraniami WAV>. Nazwy plików są w docs/audio/files.csv.
// Za każdym razem robi wszystko od nowa, więc katalog musi mieć komplet.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const RATE = 48000;
/** Tyle ciszy jest między odgłosami, żeby jeden nie wszedł w drugi. */
const GAP = 0.06;
/** Najgłośniejszy moment każdego odgłosu i to, jak głośne może być jego najgłośniejsze 50 ms. */
const PEAK = 0.85;
const PUNCH = 0.3;
/** Nagrane, ale na razie niczego takiego w grze nie ma. */
const UNUSED = ['build', 'build_no', 'wire_twang', 'kettle_roll', 'stamp', 'ui_open', 'pa_chime', 'chair_lift', 'heal'];
/** Tak głośny jest równy szum w pętli, na przykład silnik. */
const HUM = 0.16;
/** MP3 przesuwa dźwięk o ułamek chwili, więc pętla ma z obu stron kawałek siebie samej. Wtedy przesunięcie nie robi w niej dziury. */
const SPARE = RATE * 0.05;

const from = resolve(process.argv[2]!);
const out = resolve('public/sounds');
const temp = join(tmpdir(), `odglosy-${process.pid}.mp3`);
const run = (args: string[], input?: Buffer) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { input, maxBuffer: 1 << 29 });
const files = readFileSync('docs/audio/files.csv', 'utf8').trim().split(/\r?\n/).slice(1).map((row) => row.split(',') as [file: string, stage: string, kind: string]);

function read(file: string, channels: number): Float32Array {
  const raw = run(['-i', join(from, file), '-ac', String(channels), '-ar', String(RATE), '-f', 'f32le', '-']);
  return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
}

function save(name: string, sound: Float32Array, channels: number, bitrate: string): string {
  run(['-f', 'f32le', '-ar', String(RATE), '-ac', String(channels), '-i', '-', '-c:a', 'libmp3lame', '-b:a', bitrate, '-id3v2_version', '0', temp], Buffer.from(sound.buffer));
  const data = readFileSync(temp);
  const file = `${name}-${createHash('sha256').update(data).digest('hex').slice(0, 8)}.mp3`;
  writeFileSync(join(out, file), data);
  console.log(file, Math.round(data.length / 1024), 'kB');
  return file;
}

/** Ucina ciszę na początku i końcu i wyrównuje głośność. Uderzenie ma się zacząć od razu, bo inaczej spóźnia się za obrazem. */
function polish(sound: Float32Array): Float32Array {
  let peak = 0;
  for (const v of sound) peak = Math.max(peak, Math.abs(v));
  const first = Math.max(0, sound.findIndex((v) => Math.abs(v) > peak * 0.02) - RATE * 0.002);
  let last = sound.length;
  while (Math.abs(sound[last - 1]!) <= peak * 0.004) last--;
  const cut = sound.slice(first, last + RATE * 0.02);
  const frame = RATE * 0.05;
  let loudest = 0;
  for (let i = 0; i < cut.length; i += frame / 2) {
    const part = cut.subarray(i, i + frame);
    loudest = Math.max(loudest, Math.sqrt(part.reduce((sum, v) => sum + v * v, 0) / frame));
  }
  const gain = Math.min(PEAK / peak, PUNCH / loudest);
  const fade = RATE * 0.02;
  return cut.map((v, i) => v * gain * Math.min(1, (cut.length - i) / fade));
}

/** Pętli się nie przycina, bo zniknąłby szew, który do siebie pasuje. */
function steady(sound: Float32Array): Float32Array {
  const loud = Math.sqrt(sound.reduce((sum, v) => sum + v * v, 0) / sound.length);
  const whole = new Float32Array(sound.length + SPARE * 2);
  for (let i = 0; i < whole.length; i++) whole[i] = Math.max(-PEAK, Math.min(PEAK, (sound[(i - SPARE + sound.length) % sound.length]! * HUM) / loud));
  return whole;
}

mkdirSync(out, { recursive: true });
for (const old of readdirSync(out)) if (old.endsWith('.mp3')) rmSync(join(out, old));
const sounds: Record<string, [number, number][]> = {};
const hums: Record<string, [number, number]> = {};
const loops: Record<string, string> = {};
const music: Record<string, string> = {};
const parts: Float32Array[] = [];
let position = 0;
for (const [file, , kind] of files) {
  if (!['effect', 'ambience', 'music'].includes(kind) || !existsSync(join(from, file))) continue;
  const name = file.replace('.wav', '').replace(/_(\d+|loop)$/, '');
  if (UNUSED.includes(name)) continue;
  if (kind !== 'effect') {
    const sound = read(file, 2);
    const loud = Math.sqrt(sound.reduce((sum, v) => sum + v * v, 0) / sound.length);
    // Nagrania różnią się głośnością nawet trzykrotnie, a tła i utwory mają brzmieć podobnie cicho.
    (kind === 'music' ? music : loops)[name] = save(name, sound.map((v) => Math.max(-PEAK, Math.min(PEAK, (v * 0.045) / loud))), 2, kind === 'music' ? '96k' : '80k');
    continue;
  }
  const seconds = (samples: number) => Number((samples / RATE).toFixed(5));
  const loop = file.endsWith('_loop.wav');
  const sound = loop ? steady(read(file, 1)) : polish(read(file, 1));
  if (loop) hums[name] = [seconds(position + SPARE), seconds(sound.length - SPARE * 2)];
  else (sounds[name] ??= []).push([seconds(position), seconds(sound.length)]);
  parts.push(sound, new Float32Array(RATE * GAP));
  position += sound.length + RATE * GAP;
}
const whole = new Float32Array(position);
let at = 0;
for (const part of parts) {
  whole.set(part, at);
  at += part.length;
}
// Pierwsze rozdanie w osobnej minigrze wypada przed rozpakowaniem całej paczki.
const deal = save('rozdanie', polish(read('card_deal_2.wav', 1)), 1, '96k');
const file = save('odglosy', whole, 1, '96k');
if (existsSync(temp)) rmSync(temp);
writeFileSync('src/ui/effects.json', `${JSON.stringify({ file, deal, sounds, hums, loops, music }, null, 1).replace(/\[\s+([\d.]+),\s+([\d.]+)\s+\]/g, '[$1, $2]')}\n`);
console.log(Object.keys(sounds).length, 'odgłosów,', Object.keys(hums).length, 'pętli,', parts.length / 2, 'nagrań,', Math.round(position / RATE), 's');
