import type { Difficulty } from '../../data/bots.ts';

export type BotSkill = {
  /** O ile ticków najwyżej się myli, gdy granat leci wolno. Przy szybkim myli się bardziej. */
  spread: number;
  /** Ile ticków potrzebuje, żeby zauważyć, że granat leci do niego. */
  react: number;
  /** Jak często podbija zamiast odbić od razu. */
  tap: number;
  /** Jak często wybiera kogoś, kto ma już inny granat na głowie albo prowadzi. */
  smart: number;
  /** `idle` nic nie robi, `masher` macha bez przerwy, a `early` zawsze zaraz po tym, jak zobaczy granat. */
  way: 'play' | 'idle' | 'masher' | 'early';
};

const play = (spread: number, react: number, tap: number, smart: number): BotSkill => ({ spread, react, tap, smart, way: 'play' });

export const BOT_SKILLS: Record<Difficulty | 'idle' | 'masher' | 'early' | 'tapper' | 'plain', BotSkill> = {
  easy: play(14, 17, 0.06, 0.1),
  normal: play(11.5, 15, 0.12, 0.3),
  hard: play(9.6, 13, 0.18, 0.55),
  idle: { ...play(1, 1, 0, 0), way: 'idle' },
  masher: { ...play(1, 1, 0, 0), way: 'masher' },
  early: { ...play(1, 1, 0, 0), way: 'early' },
  /** Gra jak zwykły bot, ale zawsze podbija albo nigdy tego nie robi. */
  tapper: play(11.5, 15, 1, 0.3),
  plain: play(11.5, 15, 0, 0.3),
};
