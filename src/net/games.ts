import type { MinigameKey } from '../campaign/data/minigames.ts';
import { LOOP } from '../loop/sim/online.ts';
import { PARADE } from '../parade/sim/online.ts';
import { ONE_BULLET } from '../sim/online.ts';
import { SURVIVORS } from '../survivors/sim/online.ts';
import { SWAP } from '../swap/sim/online.ts';
import { TRAP_RUN } from '../trap-run/sim/online.ts';
import type { AnyRules } from './rules.ts';

/** Zasady każdej minigry dla serwera. */
export const RULES: Record<MinigameKey, AnyRules> = { 'one-bullet': ONE_BULLET, 'trap-run': TRAP_RUN, swap: SWAP, loop: LOOP, parade: PARADE, survivors: SURVIVORS };
