import { readyXbox } from '../ui/xbox.ts';
import '../ui/fonts.css';
import '../ui/gestures.css';
import { MINIGAMES, type MinigameKey } from '../campaign/data/minigames.ts';
import { openCampaign } from '../campaign/ui/main.ts';
import { openAssembly } from '../assembly/ui/main.ts';
import { openDictation } from '../dictation/ui/main.ts';
import { openCorporal } from '../corporal/ui/main.ts';
import { openLiar } from '../liar/ui/main.ts';
import { openBomb } from '../bomb/ui/main.ts';
import { openPlanes } from '../planes/ui/main.ts';
import { openHeroes } from '../heroes/ui/main.ts';
import { openNail } from '../nail/ui/main.ts';
import { openSubmarine } from '../submarine/ui/main.ts';
import { openFog } from '../fog/ui/main.ts';
import { openPalant } from '../palant/ui/main.ts';
import { openSzlaban } from '../szlaban/ui/main.ts';
import { openPoczta } from '../poczta/ui/main.ts';
import { openLopata } from '../lopata/ui/main.ts';
import { openHandcar } from '../handcar/ui/main.ts';
import { openScrap } from '../scrap/ui/main.ts';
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
import { openOneBullet } from '../ui/main.ts';
import { takePhoto } from '../ui/film.ts';
import { stopSoup } from '../ui/soup.ts';
import { stopTwist } from '../ui/twist.ts';
import { expectSounds } from '../ui/synth.ts';
import { TEXTS as WARDROBE } from '../wardrobe/data/texts.ts';
import { readyTouch, useTouch } from '../ui/touch.ts';
import { openWardrobe, type Wardrobe } from '../wardrobe/ui/main.ts';
import { loadOwn } from '../wardrobe/ui/save.ts';
import { loadFont } from './font.ts';
import type { Minigame, MinigameResult, OpenMinigame, Party } from './minigame.ts';
import { photoOf } from './photos.ts';
import { Stages } from './stages.ts';

const OPEN: Record<MinigameKey, OpenMinigame> = { 'one-bullet': openOneBullet, swap: openSwap, loop: openLoop, parade: openParade, rally: openRally, snipers: openSnipers, portrait: openPortrait, dictation: openDictation, exam: openExam, crew: openCrew, smuggle: openSmuggle, enigma: openEnigma, assembly: openAssembly, vip: openVip, workshop: openWorkshop, airdrop: openAirdrop, auction: openAuction, corporal: openCorporal, junk: openJunk, planes: openPlanes, heroes: openHeroes, nail: openNail, submarine: openSubmarine, handcar: openHandcar, fog: openFog, scrap: openScrap, bomb: openBomb, liar: openLiar, palant: openPalant, szlaban: openSzlaban, poczta: openPoczta, lopata: openLopata };

await loadFont();
loadOwn();
const stages = new Stages();
readyTouch();
readyXbox();
/** Mapa z menu, czyli dom całej gry. */
const menu = stages.create();
stages.put(menu);

type Part = { stage: HTMLElement; game: Minigame };
/** Minigra powstaje przy pierwszym wylosowaniu i zostaje w pamięci, więc następnym razem rusza od razu. */
const ready = new Map<MinigameKey, Part>();
function minigame(key: MinigameKey): Part {
  let part = ready.get(key);
  if (!part) {
    const stage = stages.create();
    // Wymiary paneli da się zmierzyć dopiero na stronie.
    stages.put(stage);
    ready.set(key, (part = { stage, game: OPEN[key](stage) }));
  }
  return part;
}

/**
 * Przeglądarka trzyma naraz najwyżej kilkanaście obrazów 3D, a najdawniejsze sama gasi.
 * Dlatego tylko kilka ostatnio granych minigier zostaje na karcie graficznej. Reszta śpi i budzi się przed wejściem.
 */
const AWAKE = 6;
const asleep = new Map<MinigameKey, () => Promise<void>>();
async function rouse(key: MinigameKey): Promise<void> {
  const part = ready.get(key);
  if (part) {
    // Ostatnio użyta idzie na koniec kolejki do uśpienia.
    ready.delete(key);
    ready.set(key, part);
    await asleep.get(key)?.();
    asleep.delete(key);
  }
  const others = [...ready.keys()].filter((other) => other !== key && !asleep.has(other));
  for (const other of others.slice(0, Math.max(0, others.length - AWAKE + 1))) sleep(other);
}

function sleep(key: MinigameKey): void {
  const canvas = [...ready.get(key)!.stage.querySelectorAll('canvas')].find((one) => one.getContext('webgl2'));
  const card = canvas?.getContext('webgl2')?.getExtension('WEBGL_lose_context');
  if (!canvas || !card) return;
  card.loseContext();
  asleep.set(key, () =>
    new Promise((resolve) => {
      canvas.addEventListener('webglcontextrestored', () => resolve(), { once: true });
      setTimeout(resolve, 2000);
      card.restoreContext();
    }),
  );
}

// Zdjęcia do kart wczytują się w tle, żeby losowanie nie migało pustymi ramkami.
(window.requestIdleCallback ?? setTimeout)(() => MINIGAMES.forEach(({ key }) => (new Image().src = photoOf(key))));

/** Minigra, która jest teraz na ekranie. */
let playing: Minigame | null = null;
/** Wchodzi do minigry przez zdjęcie z karty, czeka na wynik i wraca. `home` pokazuje mapę i oddaje ramkę na ostatnie zdjęcie. */
async function playMinigame(index: number, party: Party, news: readonly string[], home: () => HTMLElement | null): Promise<MinigameResult | null> {
  const { key, name } = MINIGAMES[index]!;
  expectSounds(key);
  await rouse(key);
  let result: Promise<MinigameResult | null> | null = null;
  try {
    await stages.enter(photoOf(key), name, () => {
      const part = minigame(key);
      stages.put(part.stage);
      useTouch(key, part.stage);
      readyXbox().use(key, part.stage);
      playing = part.game;
      result = part.game.play(party).finally(() => {
        playing = null;
        stopSoup();
        stopTwist();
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
