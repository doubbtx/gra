import { TEXTS as ONE_BULLET } from '../../data/texts.ts';
import { TEXTS as AUCTION } from '../../auction/data/texts.ts';
import { TEXTS as AIRDROP } from '../../airdrop/data/texts.ts';
import { TEXTS as ASSEMBLY } from '../../assembly/data/texts.ts';
import { TEXTS as DICTATION } from '../../dictation/data/texts.ts';
import { TEXTS as CORPORAL } from '../../corporal/data/texts.ts';
import { TEXTS as LIAR } from '../../liar/data/texts.ts';
import { TEXTS as BOMB } from '../../bomb/data/texts.ts';
import { TEXTS as PLANES } from '../../planes/data/texts.ts';
import { TEXTS as HEROES } from '../../heroes/data/texts.ts';
import { TEXTS as NAIL } from '../../nail/data/texts.ts';
import { TEXTS as SUBMARINE } from '../../submarine/data/texts.ts';
import { TEXTS as FOG } from '../../fog/data/texts.ts';
import { TEXTS as PALANT } from '../../palant/data/texts.ts';
import { TEXTS as SZLABAN } from '../../szlaban/data/texts.ts';
import { TEXTS as POCZTA } from '../../poczta/data/texts.ts';
import { TEXTS as LOPATA } from '../../lopata/data/texts.ts';
import { TEXTS as HANDCAR } from '../../handcar/data/texts.ts';
import { TEXTS as SCRAP } from '../../scrap/data/texts.ts';
import { TEXTS as JUNK } from '../../junk/data/texts.ts';
import { TEXTS as CREW } from '../../crew/data/texts.ts';
import { TEXTS as EXAM } from '../../exam/data/texts.ts';
import { TEXTS as LOOP } from '../../loop/data/texts.ts';
import { TEXTS as PARADE } from '../../parade/data/texts.ts';
import { TEXTS as PORTRAIT } from '../../portrait/data/texts.ts';
import { TEXTS as RALLY } from '../../rally/data/texts.ts';
import { TEXTS as SMUGGLE } from '../../smuggle/data/texts.ts';
import { TEXTS as ENIGMA } from '../../enigma/data/texts.ts';
import { TEXTS as SNIPERS } from '../../snipers/data/texts.ts';
import { TEXTS as SWAP } from '../../swap/data/texts.ts';
import { TEXTS as VIP } from '../../vip/data/texts.ts';
import { TEXTS as WORKSHOP } from '../../workshop/data/texts.ts';

export type MinigameKey = 'one-bullet' | 'swap' | 'loop' | 'parade' | 'rally' | 'snipers' | 'portrait' | 'dictation' | 'exam' | 'crew' | 'smuggle' | 'enigma' | 'assembly' | 'vip' | 'workshop' | 'airdrop' | 'auction' | 'corporal' | 'bomb' | 'planes' | 'junk' | 'liar' | 'heroes' | 'nail' | 'scrap' | 'submarine' | 'handcar' | 'fog' | 'palant' | 'szlaban' | 'poczta' | 'lopata';

/** Czego minigra wymaga. Losowanie najpierw daje po jednej z każdego rodzaju, żeby każdy trafił na coś dla siebie. */
export type Kind = 'shooting' | 'driving' | 'fighting' | 'watching' | 'planning' | 'typing' | 'knowing' | 'pairs' | 'bluffing' | 'puzzling' | 'handling' | 'teaming' | 'fixing' | 'daring' | 'dealing' | 'sneaking' | 'reading' | 'flying' | 'hiding' | 'smashing' | 'building' | 'reacting' | 'sinking' | 'chasing' | 'listening' | 'batting' | 'jumping' | 'sorting' | 'nerves';

type Entry = { key: MinigameKey; kind: Kind; name: string; how: string; controls: readonly { keys: readonly string[]; text: string }[] };

/** Minigry do wylosowania. Trafia tu tylko taka, w którą da się zagrać. Otwiera je src/game/main.ts. */
export const MINIGAMES: readonly Entry[] = [
  { key: 'one-bullet', kind: 'shooting', name: ONE_BULLET.title, how: ONE_BULLET.lead, controls: ONE_BULLET.controls },
  { key: 'swap', kind: 'fighting', name: SWAP.title, how: `${SWAP.lead} ${SWAP.scoring}`, controls: SWAP.controls },
  { key: 'loop', kind: 'planning', name: LOOP.title, how: `${LOOP.lead} ${LOOP.scoring}`, controls: LOOP.controls },
  { key: 'parade', kind: 'watching', name: PARADE.title, how: `${PARADE.lead} ${PARADE.scoring}`, controls: PARADE.controls },
  { key: 'rally', kind: 'driving', name: RALLY.title, how: `${RALLY.lead} ${RALLY.scoring}`, controls: RALLY.controls },
  { key: 'snipers', kind: 'shooting', name: SNIPERS.title, how: `${SNIPERS.lead} ${SNIPERS.scoring}`, controls: SNIPERS.controls },
  { key: 'portrait', kind: 'watching', name: PORTRAIT.title, how: `${PORTRAIT.lead} ${PORTRAIT.scoring}`, controls: PORTRAIT.controls },
  { key: 'dictation', kind: 'typing', name: DICTATION.title, how: `${DICTATION.lead} ${DICTATION.scoring}`, controls: DICTATION.controls },
  { key: 'exam', kind: 'knowing', name: EXAM.title, how: `${EXAM.lead} ${EXAM.scoring}`, controls: EXAM.controls },
  { key: 'crew', kind: 'pairs', name: CREW.title, how: `${CREW.lead} ${CREW.scoring}`, controls: CREW.controls },
  { key: 'smuggle', kind: 'bluffing', name: SMUGGLE.title, how: `${SMUGGLE.lead} ${SMUGGLE.scoring}`, controls: SMUGGLE.controls },
  { key: 'enigma', kind: 'puzzling', name: ENIGMA.title, how: `${ENIGMA.lead} ${ENIGMA.scoring}`, controls: ENIGMA.controls },
  { key: 'assembly', kind: 'handling', name: ASSEMBLY.title, how: `${ASSEMBLY.lead} ${ASSEMBLY.scoring}`, controls: ASSEMBLY.controls },
  { key: 'vip', kind: 'teaming', name: VIP.title, how: `${VIP.lead} ${VIP.scoring}`, controls: VIP.controls },
  { key: 'workshop', kind: 'fixing', name: WORKSHOP.title, how: `${WORKSHOP.lead} ${WORKSHOP.scoring}`, controls: WORKSHOP.controls },
  { key: 'airdrop', kind: 'daring', name: AIRDROP.title, how: `${AIRDROP.lead} ${AIRDROP.scoring}`, controls: AIRDROP.controls },
  { key: 'auction', kind: 'dealing', name: AUCTION.title, how: `${AUCTION.lead} ${AUCTION.scoring}`, controls: AUCTION.controls },
  { key: 'corporal', kind: 'sneaking', name: CORPORAL.title, how: `${CORPORAL.lead} ${CORPORAL.scoring}`, controls: CORPORAL.controls },
  { key: 'liar', kind: 'bluffing', name: LIAR.title, how: LIAR.lead, controls: LIAR.controls },
  { key: 'bomb', kind: 'reading', name: BOMB.title, how: BOMB.lead, controls: BOMB.controls },
  { key: 'planes', kind: 'flying', name: PLANES.title, how: PLANES.lead, controls: PLANES.controls },
  { key: 'heroes', kind: 'smashing', name: HEROES.title, how: HEROES.lead, controls: HEROES.controls },
  { key: 'nail', kind: 'reacting', name: NAIL.title, how: `${NAIL.lead} ${NAIL.scoring}`, controls: NAIL.controls },
  { key: 'submarine', kind: 'sinking', name: SUBMARINE.title, how: `${SUBMARINE.lead} ${SUBMARINE.scoring}`, controls: SUBMARINE.controls },
  { key: 'handcar', kind: 'chasing', name: HANDCAR.title, how: `${HANDCAR.lead} ${HANDCAR.scoring}`, controls: HANDCAR.controls },
  { key: 'fog', kind: 'listening', name: FOG.title, how: `${FOG.lead} ${FOG.scoring}`, controls: FOG.controls },
  { key: 'palant', kind: 'batting', name: PALANT.title, how: `${PALANT.lead} ${PALANT.scoring}`, controls: PALANT.controls },
  { key: 'szlaban', kind: 'jumping', name: SZLABAN.title, how: `${SZLABAN.lead} ${SZLABAN.scoring}`, controls: SZLABAN.controls },
  { key: 'poczta', kind: 'sorting', name: POCZTA.title, how: `${POCZTA.lead} ${POCZTA.scoring}`, controls: POCZTA.controls },
  { key: 'lopata', kind: 'nerves', name: LOPATA.title, how: `${LOPATA.lead} ${LOPATA.scoring}`, controls: LOPATA.controls },
  { key: 'scrap', kind: 'building', name: SCRAP.title, how: SCRAP.lead, controls: SCRAP.controls },
  { key: 'junk', kind: 'hiding', name: JUNK.title, how: `${JUNK.lead} ${JUNK.scoring}`, controls: JUNK.controls },
];
