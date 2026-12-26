import '../ui/fonts.css';
import { loadOwn } from '../wardrobe/ui/save.ts';
import { loadFont } from './font.ts';
import type { OpenMinigame } from './minigame.ts';

/** Sama minigra na własnej stronie, z własnym menu. Do ćwiczenia i do pracy nad nią. */
export async function openAlone(open: OpenMinigame): Promise<void> {
  await loadFont();
  loadOwn();
  const stage = document.createElement('div');
  document.body.append(stage);
  open(stage).menu();
}
