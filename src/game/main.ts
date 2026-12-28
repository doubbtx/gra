import '../ui/fonts.css';
import { MINIGAMES, type MinigameKey } from '../campaign/data/minigames.ts';
import { openCampaign } from '../campaign/ui/main.ts';
import { openAssembly } from '../assembly/ui/main.ts';
import { openDictation } from '../dictation/ui/main.ts';
import { openCorporal } from '../corporal/ui/main.ts';
import { openJunk } from '../junk/ui/main.ts';
import { openCrew } from '../crew/ui/main.ts';
import { openSmuggle } from '../smuggle/ui/main.ts';
import { openVip } from '../vip/ui/main.ts';
import { openAuction } from '../auction/ui/main.ts';
import { openAirdrop } from '../airdrop/ui/main.ts';
import { openWorkshop } from '../workshop/ui/main.ts';
import { openEnigma } from '../enigma/ui/main.ts';
import { openExam } from '../exam/ui/main.ts';
import { openLoop } from '../loop/ui/main.ts';
import { openParade } from '../parade/ui/main.ts';
import { openPortrait } from '../portrait/ui/main.ts';
import { openRally } from '../rally/ui/main.ts';
import { openSnipers } from '../snipers/ui/main.ts';
import { openSwap } from '../swap/ui/main.ts';
import { openTrapRun } from '../trap-run/ui/main.ts';
import { openOneBullet } from '../ui/main.ts';
import { loadFilm, takePhoto } from '../ui/film.ts';
import { stopSoup } from '../ui/soup.ts';
import { TEXTS as WARDROBE } from '../wardrobe/data/texts.ts';
import { readyTouch, useTouch } from '../ui/touch.ts';
import { openWardrobe, type Wardrobe } from '../wardrobe/ui/main.ts';
import { loadOwn } from '../wardrobe/ui/save.ts';
import { loadFont } from './font.ts';
import type { Minigame, MinigameResult, OpenMinigame, Party } from './minigame.ts';
import { photoOf } from './photos.ts';
import { Stages } from './stages.ts';

const OPEN: Record<MinigameKey, OpenMinigame> = { 'one-bullet': openOneBullet, 'trap-run': openTrapRun, swap: openSwap, loop: openLoop, parade: openParade, rally: openRally, snipers: openSnipers, portrait: openPortrait, dictation: openDictation, exam: openExam, crew: openCrew, smuggle: openSmuggle, enigma: openEnigma, assembly: openAssembly, vip: openVip, workshop: openWorkshop, airdrop: openAirdrop, auction: openAuction, corporal: openCorporal, junk: openJunk };

await loadFont();
loadOwn();
const stages = new Stages();
readyTouch();
/** Mapa z menu, czyli dom całej gry. */
const menu = stages.create();
stages.put(menu);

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

// Zdjęcia do kart wczytują się w tle, żeby losowanie nie migało pustymi ramkami.
(window.requestIdleCallback ?? setTimeout)(() => MINIGAMES.forEach(({ key }) => (new Image().src = photoOf(key))));

/** Minigra, która jest teraz na ekranie. */
let playing: Minigame | null = null;
/** Wchodzi do minigry przez zdjęcie z karty, czeka na wynik i wraca. `home` pokazuje mapę i oddaje ramkę na ostatnie zdjęcie. */
async function playMinigame(index: number, party: Party, news: readonly string[], home: () => HTMLElement | null): Promise<MinigameResult | null> {
  const { key, name } = MINIGAMES[index]!;
  let result: Promise<MinigameResult | null> | null = null;
  try {
    await stages.enter(photoOf(key), name, () => {
      const part = minigame(key);
      stages.put(part.stage);
      useTouch(key, part.stage);
      playing = part.game;
      loadFilm();
      result = part.game.play(party).finally(() => {
        playing = null;
        stopSoup();
      });
    }, news);
    return await result!;
  } finally {
    const photo = takePhoto() ?? Object.assign(new Image(), { src: photoOf(key) });
    await stages.leave(photo, () => {
      stages.put(menu);
      return home();
    });
  }
}

let wardrobe: { stage: HTMLElement; part: Wardrobe } | null = null;
async function dress(): Promise<boolean> {
  let saved: Promise<boolean> | null = null;
  try {
    await stages.change(WARDROBE.title, () => {
      if (!wardrobe) {
        const stage = stages.create();
        stages.put(stage);
        wardrobe = { stage, part: openWardrobe(stage) };
      }
      stages.put(wardrobe.stage);
      saved = wardrobe.part.edit();
    });
    return await saved!;
  } finally {
    await stages.change(WARDROBE.toMenu, () => stages.put(menu));
  }
}

openCampaign(menu, playMinigame, () => playing?.stop(), dress);
