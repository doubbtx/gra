import { TEXTS as ONE_BULLET } from '../../data/texts.ts';
import { TEXTS as DICTATION } from '../../dictation/data/texts.ts';
import { TEXTS as LOOP } from '../../loop/data/texts.ts';
import { TEXTS as PARADE } from '../../parade/data/texts.ts';
import { TEXTS as PORTRAIT } from '../../portrait/data/texts.ts';
import { TEXTS as RALLY } from '../../rally/data/texts.ts';
import { TEXTS as SNIPERS } from '../../snipers/data/texts.ts';
import { TEXTS as SWAP } from '../../swap/data/texts.ts';
import { TEXTS as TRAP_RUN } from '../../trap-run/data/texts.ts';

export type MinigameKey = 'one-bullet' | 'trap-run' | 'swap' | 'loop' | 'parade' | 'rally' | 'snipers' | 'portrait' | 'dictation';

type Entry = { key: MinigameKey; name: string; how: string; controls: readonly { keys: readonly string[]; text: string }[] };

/** Minigry do wylosowania. Trafia tu tylko taka, w którą da się zagrać. Otwiera je src/game/main.ts. */
export const MINIGAMES: readonly Entry[] = [
  { key: 'one-bullet', name: ONE_BULLET.title, how: ONE_BULLET.lead, controls: ONE_BULLET.controls },
  { key: 'trap-run', name: TRAP_RUN.title, how: TRAP_RUN.lead, controls: TRAP_RUN.controls },
  { key: 'swap', name: SWAP.title, how: `${SWAP.lead} ${SWAP.scoring}`, controls: SWAP.controls },
  { key: 'loop', name: LOOP.title, how: `${LOOP.lead} ${LOOP.scoring}`, controls: LOOP.controls },
  { key: 'parade', name: PARADE.title, how: `${PARADE.lead} ${PARADE.scoring}`, controls: PARADE.controls },
  { key: 'rally', name: RALLY.title, how: `${RALLY.lead} ${RALLY.scoring}`, controls: RALLY.controls },
  { key: 'snipers', name: SNIPERS.title, how: `${SNIPERS.lead} ${SNIPERS.scoring}`, controls: SNIPERS.controls },
  { key: 'portrait', name: PORTRAIT.title, how: `${PORTRAIT.lead} ${PORTRAIT.scoring}`, controls: PORTRAIT.controls },
  { key: 'dictation', name: DICTATION.title, how: `${DICTATION.lead} ${DICTATION.scoring}`, controls: DICTATION.controls },
];
