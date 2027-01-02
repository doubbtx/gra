import type { Difficulty } from '../../data/bots.ts';
import type { BotSkill } from '../sim/bots.ts';

export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  // Łatwy liczy na oko i daje się złapać na skarb z wierzchu. Komandos wie, po czym poznać przynętę, i szybciej podbija.
  // Nikt nie licytuje do pełnej wartości, bo zarobek na skrzyni jest tym, co zostanie między ceną a tym, ile zapłaci klient.
  easy: { blur: 0.6, shade: 0.85, read: 0, slow: 70, dodge: 0.2, throws: 0.3, shill: 0.1 },
  normal: { blur: 0.45, shade: 0.78, read: 0.1, slow: 45, dodge: 0.45, throws: 0.6, shill: 0.3 },
  hard: { blur: 0.06, shade: 0.9, read: 1, slow: 22, dodge: 0.7, throws: 0.9, shill: 0.6 },
};
