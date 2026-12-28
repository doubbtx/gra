import { RULES } from '../src/net/games.ts';
const [key, skill = 'hard', count = '200'] = process.argv.slice(2);
const r = RULES[key as keyof typeof RULES];
let wins = 0;
for (let n = 1; n <= +count; n++) {
  const s = r.create(8, n * 7841),
    minds = Array.from({ length: 8 }, (_, i) => r.createBot(i ? 'normal' : (skill as 'hard'), n * 771 + i * 5151));
  while (s.phase !== 'over' && s.tick < 12000)
    r.step(
      s,
      minds.map((m, i) => r.think(m, s, i)),
    );
  if (s.phase !== 'over') throw Error('Brak końca');
  if (r.places(s)[0] === 1) wins++;
}
console.log(key, skill, (100 * wins) / +count);
