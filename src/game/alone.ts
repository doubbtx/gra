import { readyXbox } from '../ui/xbox.ts';
import '../ui/fonts.css';
import '../ui/gestures.css';
import { loadOwn } from '../wardrobe/ui/save.ts';
import type { MinigameKey } from '../campaign/data/minigames.ts';
import { company } from '../data/generals.ts';
import { TWISTS } from '../campaign/data/twists.ts';
import { PADS } from '../ui/pads.ts';
import { trial } from '../ui/twist.ts';
import { expectSounds } from '../ui/synth.ts';
import { useTouch } from '../ui/touch.ts';
import { loadFont } from './font.ts';
import type { OpenMinigame } from './minigame.ts';

/** Sama minigra na własnej stronie, z własnym menu. Do ćwiczenia i do pracy nad nią. */
export async function openAlone(open: OpenMinigame): Promise<void> {
  await loadFont();
  loadOwn();
  // Do sprawdzania, jak minigra wygląda w innym składzie.
  const asked = new URLSearchParams(location.search);
  trial.twist = TWISTS.find((twist) => twist === asked.get('twist')) ?? null;
  const players = Number(asked.get('players'));
  if (players >= 2 && players <= 16) company.rivals = players - 1;
  const stage = document.createElement('div');
  document.body.append(stage);
  // Każda minigra ma własny adres, więc on mówi, która to.
  const key = location.pathname.split('/').filter((part) => part in PADS).at(-1);
  if (key) expectSounds(key);
  if (key) useTouch(key as MinigameKey, stage);
  if (key) readyXbox().use(key as MinigameKey, stage);
  open(stage).menu();
}
