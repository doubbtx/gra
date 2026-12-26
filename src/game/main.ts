import '../ui/fonts.css';
import { MINIGAMES, type MinigameKey } from '../campaign/data/minigames.ts';
import { openCampaign } from '../campaign/ui/main.ts';
import { openLoop } from '../loop/ui/main.ts';
import { openSwap } from '../swap/ui/main.ts';
import { openTrapRun } from '../trap-run/ui/main.ts';
import { openOneBullet } from '../ui/main.ts';
import { loadFont } from './font.ts';
import type { Minigame, OpenMinigame } from './minigame.ts';
import { Stages } from './stages.ts';

const OPEN: Record<MinigameKey, OpenMinigame> = { 'one-bullet': openOneBullet, 'trap-run': openTrapRun, swap: openSwap, loop: openLoop };

await loadFont();
const stages = new Stages();
const home = stages.create();
stages.put(home);

/** Minigra powstaje przy pierwszym wylosowaniu i zostaje w pamięci, więc następnym razem rusza od razu. */
const ready = new Map<MinigameKey, { stage: HTMLElement; game: Minigame }>();
function minigame(key: MinigameKey): { stage: HTMLElement; game: Minigame } {
  let part = ready.get(key);
  if (!part) {
    const stage = stages.create();
    // Wymiary paneli da się zmierzyć dopiero na stronie.
    stages.put(stage);
    ready.set(key, (part = { stage, game: OPEN[key](stage) }));
  }
  return part;
}

openCampaign(home, async (index, party, back) => {
  const { key, name } = MINIGAMES[index]!;
  let result: Promise<number[] | null> | null = null;
  try {
    await stages.change(name, () => {
      const part = minigame(key);
      stages.put(part.stage);
      result = part.game.play(party);
    });
    return await result!;
  } finally {
    await stages.change(back, () => stages.put(home));
  }
});
