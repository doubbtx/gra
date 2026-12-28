import type { MinigameKey } from '../campaign/data/minigames.ts';
import { AUCTION } from '../auction/sim/online.ts';
import { AIRDROP } from '../airdrop/sim/online.ts';
import { ASSEMBLY } from '../assembly/sim/online.ts';
import { DICTATION } from '../dictation/sim/online.ts';
import { CORPORAL } from '../corporal/sim/online.ts';
import { LIAR } from '../liar/sim/online.ts';
import { BOMB } from '../bomb/sim/online.ts';
import { PLANES } from '../planes/sim/online.ts';
import { HEROES } from '../heroes/sim/online.ts';
import { JUNK } from '../junk/sim/online.ts';
import { CREW } from '../crew/sim/online.ts';
import { SMUGGLE } from '../smuggle/sim/online.ts';
import { ENIGMA } from '../enigma/sim/online.ts';
import { EXAM } from '../exam/sim/online.ts';
import { LOOP } from '../loop/sim/online.ts';
import { PARADE } from '../parade/sim/online.ts';
import { PORTRAIT } from '../portrait/sim/online.ts';
import { RALLY } from '../rally/sim/online.ts';
import { ONE_BULLET } from '../sim/online.ts';
import { SNIPERS } from '../snipers/sim/online.ts';
import { SWAP } from '../swap/sim/online.ts';
import { TRAP_RUN } from '../trap-run/sim/online.ts';
import { VIP } from '../vip/sim/online.ts';
import { WORKSHOP } from '../workshop/sim/online.ts';
import type { AnyRules } from './rules.ts';

/** Zasady każdej minigry dla serwera. */
export const RULES: Record<MinigameKey, AnyRules> = { 'one-bullet': ONE_BULLET, 'trap-run': TRAP_RUN, swap: SWAP, loop: LOOP, parade: PARADE, rally: RALLY, snipers: SNIPERS, portrait: PORTRAIT, dictation: DICTATION, exam: EXAM, crew: CREW, smuggle: SMUGGLE, enigma: ENIGMA, assembly: ASSEMBLY, vip: VIP, workshop: WORKSHOP, airdrop: AIRDROP, auction: AUCTION, corporal: CORPORAL, junk: JUNK, planes: PLANES, heroes: HEROES, bomb: BOMB, liar: LIAR };
