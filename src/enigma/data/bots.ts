import type { Difficulty } from '../../data/bots.ts';
import type { BotSkill } from '../sim/bots.ts';

/** `first` i `think` to sekundy namysłu, `reads` to liczba cudzych prób, które bot ogarnia, `looks` i `tweaks` to staranność, a `lie` skłonność do kłamstwa. */
export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  easy: { first: [14, 30], think: [26, 44], reads: 1, looks: 14, tweaks: 12, lie: 0.25 },
  normal: { first: [11, 26], think: [20, 36], reads: 4, looks: 30, tweaks: 40, lie: 0.35 },
  hard: { first: [11, 25], think: [19, 34], reads: 6, looks: 60, tweaks: 160, lie: 0.45 },
};
