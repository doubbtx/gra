// Skleja nagrane odgłosy w paczki MP3, a każde tło i utwór zapisuje osobno, i robi ich spis w src/ui/effects.json.
// Użycie: node scripts/pack-effects.ts <katalog z nagraniami WAV>. Nazwy plików są w docs/audio/files.csv.
// Za każdym razem robi wszystko od nowa, więc katalog musi mieć komplet.
//
// Co do której paczki, wynika z kodu: odgłos, o który prosi tylko jedna minigra, trafia do jej paczki i pobiera się przy wejściu do niej.
// Używany w kilku miejscach idzie do paczki wspólnej, a nieużywany do żadnej. Dlatego najpierw wpisz nazwę w kodzie, a potem pakuj.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { askedIn, COMMON } from './asked.ts';

const RATE = 48000;
/** Tyle ciszy jest między odgłosami, żeby jeden nie wszedł w drugi. */
const GAP = 0.06;
/** Najgłośniejszy moment każdego odgłosu i to, jak głośne może być jego najgłośniejsze 50 ms. */
const PEAK = 0.85;
const PUNCH = 0.3;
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

/** Głośniej niż tyle (względem najgłośniejszej chwili) tuż przed końcem znaczy, że nagranie urwano w pół dźwięku. */
const TORN = 0.05;
/** Tyle trwa wybrzmienie dodane urwanemu nagraniu. */
const RING = RATE * 0.38;
/** Przyciski, klawisze, tykanie i kroki mają być suche, a werbel i świsty kończą się co do chwili (`ends`). Takie tylko schodzą łagodnie. */
const DRY = /^(ui|tick|typewriter|step|time|drum_roll|shell_whistle|fog_whistle|bottle_shake)_/;

/**
 * Co siódme nagranie z generatora kończy się w pół świstu i brzmi jak ucięte nożem. Takie schodzi łagodnie i jeszcze
 * chwilę wybrzmiewa samym sobą: kilka rozmytych, coraz cichszych powtórzeń końcówki, jak odbicie od ścian.
 */
function ring(sound: Float32Array, dry: boolean): Float32Array {
  const level = (from: number, to: number) => {
    const part = sound.subarray(Math.max(0, from), to);
    return Math.sqrt(part.reduce((sum, v) => sum + v * v, 0) / part.length);
  };
  let loudest = 0;
  for (let i = 0; i < sound.length; i += RATE * 0.01) loudest = Math.max(loudest, level(i, i + RATE * 0.01));
  if (level(sound.length - RATE * 0.06, sound.length - RATE * 0.03) < loudest * TORN) return sound;
  const fade = Math.min(RATE * 0.16, Math.round(sound.length * 0.45));
  const whole = new Float32Array(sound.length + (dry ? 0 : RING));
  sound.forEach((v, i) => { whole[i] = v * Math.min(1, (sound.length - i) / fade) ** 1.5; });
  if (dry) return whole;
  // Cztery opóźnienia o różnych długościach, każde z uciętymi wysokimi tonami. Karmi je to samo nagranie.
  for (const [gap, back] of [[0.0297, 0.71], [0.0371, 0.66], [0.0411, 0.63], [0.0437, 0.6]] as const) {
    const size = Math.round(gap * RATE);
    const line = new Float32Array(size);
    let soft = 0;
    for (let i = 0; i < whole.length; i++) {
      const at = i % size;
      const echo = line[at]!;
      soft += (echo - soft) * 0.45;
      line[at] = (sound[i] ?? 0) * 0.5 + soft * back;
      whole[i]! += echo * 0.22 * Math.min(1, (whole.length - i) / (RATE * 0.12));
    }
  }
  return whole;
}

/** Ucina ciszę na początku i końcu i wyrównuje głośność. Uderzenie ma się zacząć od razu, bo inaczej spóźnia się za obrazem. */
function polish(sound: Float32Array, dry = false): Float32Array {
  let peak = 0;
  for (const v of sound) peak = Math.max(peak, Math.abs(v));
  const first = Math.max(0, sound.findIndex((v) => Math.abs(v) > peak * 0.02) - RATE * 0.002);
  let last = sound.length;
  while (Math.abs(sound[last - 1]!) <= peak * 0.004) last--;
  const cut = ring(sound.slice(first, last + RATE * 0.02), dry);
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
const asked = askedIn(resolve('.'));
const sounds: Record<string, [number, number][]> = {};
const hums: Record<string, [number, number]> = {};
const loops: Record<string, string> = {};
/** Utwór może mieć kilka wersji, na przykład mapa. Gra wybiera je po kolei. */
const music: Record<string, string[]> = {};
type Pack = { parts: Float32Array[]; position: number; names: Set<string> };
const packs = new Map<string, Pack>();
const unused = new Set<string>();
const extra = readdirSync(from).filter((file) => /^music_\w+_loop_\d+\.wav$/.test(file)).map((file) => [file, '', 'music'] as const);
for (const [file, , kind] of [...files, ...extra]) {
  if (!['effect', 'ambience', 'music'].includes(kind) || !existsSync(join(from, file))) continue;
  const name = file.replace('.wav', '').replace(/(_loop)?(_\d+)?$/, '');
  const home = asked.get(name);
  if (!home) {
    unused.add(name);
    continue;
  }
  if (kind !== 'effect') {
    const sound = read(file, 2);
    const loud = Math.sqrt(sound.reduce((sum, v) => sum + v * v, 0) / sound.length);
    // Nagrania różnią się głośnością nawet trzykrotnie, a tła i utwory mają brzmieć podobnie cicho.
    const saved = save(file.replace(/(_loop)?\.wav$/, ''), sound.map((v) => Math.max(-PEAK, Math.min(PEAK, (v * 0.045) / loud))), 2, kind === 'music' ? '96k' : '80k');
    if (kind === 'music') (music[name] ??= []).push(saved);
    else loops[name] = saved;
    continue;
  }
  let pack = packs.get(home);
  if (!pack) packs.set(home, (pack = { parts: [], position: 0, names: new Set() }));
  const seconds = (samples: number) => Number((samples / RATE).toFixed(5));
  const loop = file.endsWith('_loop.wav');
  const sound = loop ? steady(read(file, 1)) : polish(read(file, 1), DRY.test(file));
  if (loop) hums[name] = [seconds(pack.position + SPARE), seconds(sound.length - SPARE * 2)];
  else (sounds[name] ??= []).push([seconds(pack.position), seconds(sound.length)]);
  pack.names.add(name);
  pack.parts.push(sound, new Float32Array(RATE * GAP));
  pack.position += sound.length + RATE * GAP;
}
const shelf: Record<string, { file: string; names: string[] }> = {};
let long = 0;
for (const [key, pack] of [...packs].sort(([a], [b]) => (a === COMMON ? -1 : b === COMMON ? 1 : a < b ? -1 : 1))) {
  const whole = new Float32Array(pack.position);
  let at = 0;
  for (const part of pack.parts) {
    whole.set(part, at);
    at += part.length;
  }
  shelf[key] = { file: save(key, whole, 1, '96k'), names: [...pack.names] };
  long += pack.position;
  console.log(`  ${key}: ${pack.names.size} nazw, ${Math.round(pack.position / RATE)} s, w pamięci ${Math.round((pack.position * 4) / 1e6)} MB`);
}
// Pierwsze rozdanie w osobnej minigrze wypada przed rozpakowaniem całej paczki.
const deal = save('rozdanie', polish(read('card_deal_2.wav', 1)), 1, '96k');
if (existsSync(temp)) rmSync(temp);
writeFileSync('src/ui/effects.json', `${JSON.stringify({ deal, packs: shelf, sounds, hums, loops, music }, null, 1).replace(/\[\s+([\d.]+),\s+([\d.]+)\s+\]/g, '[$1, $2]')}\n`);
console.log(Object.keys(sounds).length, 'odgłosów,', Object.keys(hums).length, 'pętli,', Math.round(long / RATE), 's. Nieużywane:', [...unused].join(' ') || 'brak');
const missing = [...asked.keys()].filter((name) => /^(amb|music|jingle|cue|hero|gore|scrap|sub|map|ui|vip)_/.test(name) && !sounds[name] && !hums[name] && !loops[name] && !music[name]);
if (missing.length) console.log('Kod prosi o coś, czego nie nagrano (albo to nie są nazwy odgłosów):', missing.join(' '));
