import assert from 'node:assert/strict';
import { readdirSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { MINIGAMES } from '../src/campaign/data/minigames.ts';

test('każda minigra ma zdjęcie i lekki film na kartę, a zbędnych plików nie ma', () => {
  const files = (folder: string) => readdirSync(`public/${folder}`).sort();
  const keys = MINIGAMES.map(({ key }) => key).sort();
  assert.deepEqual(files('photos'), keys.map((key) => `${key}.webp`).sort());
  assert.deepEqual(files('films'), keys.map((key) => `${key}.mp4`).sort());
  // Film ściąga się w kilkanaście sekund czekania na gotowość, także na słabym łączu.
  for (const file of files('films')) assert.ok(statSync(`public/films/${file}`).size < 900_000, file);
});
