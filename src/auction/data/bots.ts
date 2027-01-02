import type { Difficulty } from '../../data/bots.ts';
import type { BotSkill } from '../sim/bots.ts';

export const BOT_SKILLS: Record<Difficulty, BotSkill> = {
  // Łatwy wierzy etykietom i przepłaca. Komandos pamięta, kto już sprzedał swój skarb, i sprawdza to, na czym wyda się kłamstwo.
  easy: { trust: 0.8, blur: 0.45, shade: 1, read: 0, dodge: 0.2, throws: 0.25 },
  normal: { trust: 0.6, blur: 0.32, shade: 0.94, read: 0.15, dodge: 0.45, throws: 0.5 },
  hard: { trust: 0.55, blur: 0.06, shade: 0.95, read: 1, dodge: 0.7, throws: 0.8 },
};
