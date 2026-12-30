import { create, places, step } from '../scrap/sim/game.ts';
import { think, createBot } from '../scrap/sim/online.ts';
const times = Number(process.argv[2] ?? 50);
for (const level of ['hard', 'normal', 'random', 'idle', 'ram'] as const) {
  let wins = 0,
    duration = 0,
    damage = 0;
  for (let j = 1; j <= times; j++) {
    const s = create(8, j * 7919),
      bots = s.players.map((_, i) => createBot(i ? 'normal' : level, j * 101 + i));
    while (s.phase !== 'over')
      step(
        s,
        bots.map((b, i) => think(b, s, i)),
      );
    if (places(s)[0] === 1) wins++;
    duration += s.tick / 60;
    damage += s.players[0]!.damage;
  }
  console.log(level, (wins / times) * 100 + '%', Math.round(duration / times) + ' s', Math.round(damage / times) + ' obrażeń');
}
