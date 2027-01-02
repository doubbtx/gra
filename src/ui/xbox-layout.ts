import type { MinigameKey } from '../campaign/data/minigames.ts';
import { PADS } from './pads.ts';

// Indeksy przycisków w standardowym układzie Gamepad API.
export const names = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS', '↑', '↓', '←', '→'];
type Bindings = Record<number, [code: string, label: string]>;
const actions: Record<MinigameKey, Bindings> = {
  'one-bullet': { 0: ['Space', 'Szarża'], 7: ['left', 'Strzał'] },
  swap: { 0: ['Space', 'Unik'], 6: ['right', 'Czapka'], 7: ['left', 'Cios'] },
  loop: { 0: ['Space', 'Pchnij / rzuć'] },
  parade: { 0: ['Space', 'Kreda'], 7: ['left', 'Wskaż'] },
  rally: { 0: ['Space', 'Ręczny'], 2: ['KeyQ', 'Widok w tył'], 6: ['KeyS', 'Hamulec'], 7: ['KeyW', 'Gaz'], 5: ['left', 'Strzał'] },
  snipers: { 0: ['ShiftLeft', 'Wstrzymaj oddech'], 6: ['right', 'Luneta'], 7: ['left', 'Strzał'] },
  portrait: {},
  dictation: { 4: ['Tab', 'Powtórz słowo'] },
  exam: {},
  enigma: {},
  crew: { 0: ['Space', 'Zryw'], 6: ['right', 'Luneta'], 7: ['left', 'Strzał'] },
  smuggle: { 2: ['Space', 'Kontrola / kopnij'], 4: ['KeyQ', 'Obrót w lewo'], 5: ['KeyE', 'Obrót w prawo'] },
  assembly: { 1: ['right', 'Odłóż'], 2: ['KeyE', 'Obróć'], 3: ['KeyF', 'Pięść'], 6: ['Space', 'Pod stół'] },
  vip: { 0: ['Space', 'Akcja'], 2: ['KeyE', 'Brama / tort'], 6: ['right', 'Luneta / na ziemię'], 7: ['left', 'Strzał / akcja'] },
  workshop: { 0: ['Space', 'Ręka'], 6: ['right', 'Klucz'], 7: ['left', 'Ręka'] },
  airdrop: { 0: ['Space', 'Spadochron'], 2: ['ShiftLeft', 'W dół'], 6: ['right', 'Linka'], 7: ['left', 'Kopnij'] },
  auction: { 1: ['KeyS', 'Schyl się'], 3: ['Enter', 'Zabij wieko'], 13: ['KeyS', 'Schyl się'], 14: ['Digit1', 'Lewa skrzynia'], 12: ['Digit2', 'Środkowa skrzynia'], 15: ['Digit3', 'Prawa skrzynia'] },
  corporal: { 0: ['Space', 'Pchnij'], 6: ['ShiftLeft', 'Skradanie'] },
  junk: { 0: ['Space', 'Gwizd'], 7: ['KeyE', 'Akcja'] },
  planes: { 0: ['Space', 'Beczka'], 2: ['KeyF', 'Mąka'], 6: ['right', 'Zbliżenie'], 7: ['left', 'Ogień'] },
  heroes: { 0: ['Space', 'Zryw'], 1: ['KeyF', 'Chwyt'], 2: ['KeyE', 'Moc'], 6: ['right', 'Mocny cios'], 7: ['left', 'Cios'], 12: ['Digit2', 'Druga moc'], 14: ['Digit1', 'Pierwsza moc'], 15: ['Digit3', 'Trzecia moc'] },
  scrap: { 0: ['Space', 'Tył'], 6: ['right', 'Przód'], 7: ['left', 'Dach / dźwig'] },
  palant: { 0: ['left', 'Odbij'], 1: ['right', 'Podbij'], 6: ['right', 'Podbij'], 7: ['left', 'Odbij'] },
  szlaban: { 0: ['Space', 'Skok'], 1: ['KeyS', 'Kucnij'], 2: ['KeyS', 'Kucnij'] },
  poczta: { 0: ['left', 'Złap'], 1: ['right', 'Serduszko'], 6: ['right', 'Serduszko'], 7: ['left', 'Złap'] },
  lopata: { 0: ['Space', 'Wystaw głowę'], 1: ['right', 'Hełm na kiju'], 6: ['Space', 'Wystaw głowę'], 7: ['left', 'Łopata'] },
  handcar: { 0: ['Space', 'Pompuj / węgiel'], 1: ['KeyS', 'Hamulec i unik'], 2: ['KeyA', 'Zwrotnica po lewej'], 3: ['KeyW', 'Własna zwrotnica'], 5: ['KeyD', 'Zwrotnica po prawej'] },
  fog: { 0: ['ShiftLeft', 'Po cichu'], 6: ['right', 'Petarda / worek'], 7: ['left', 'Strzał / raca'] },
  submarine: { 0: ['KeyE', 'Zatkaj / pompuj / zawór'] },
  nail: { 0: ['left', 'Lewy gwóźdź'], 1: ['right', 'Prawy gwóźdź'], 3: ['KeyE', 'Pięść w wieko'] },
  liar: { 2: ['Enter', 'Wyłóż'], 3: ['Space', 'Sprawdzam!'] },
  bomb: { 4: ['KeyA', 'Obróć w lewo'], 5: ['KeyD', 'Obróć w prawo'], 12: ['KeyQ', 'Poprzednia strona'], 13: ['KeyE', 'Następna strona'] },
};
const pointer: Bindings = { 0: ['left', 'Wybierz'], 7: ['left', 'Kliknij / przeciągnij'] };
export function bindings(game?: MinigameKey): Bindings {
  if (!game)
    return {
      ...pointer,
      1: ['Escape', 'Wróć'],
      2: ['Enter', 'Zatwierdź'],
      3: ['type', 'Pisanie'],
      4: ['up', 'Przewiń w górę'],
      5: ['down', 'Przewiń w dół'],
    };
  return {
    ...(!PADS[game].stick && PADS[game].drag !== 'look' ? pointer : {}),
    ...(PADS[game].letters ? ({ 2: ['Enter', 'Oddaj'], 3: ['type', 'Pisanie'] } as Bindings) : {}),
    ...actions[game],
  };
}
export function axis(value = 0) {
  const magnitude = Math.max(0, (Math.abs(value) - 0.17) / 0.83);
  return Math.sign(value) * magnitude;
}
export function movement(game: MinigameKey, x: number, y: number, rightY: number, driver: boolean) {
  const stick = PADS[game].stick;
  const keys: string[] = [];
  if (!stick) return keys;
  if (driver) {
    if (Math.abs(rightY) > 0.3) keys.push(rightY < 0 ? 'ArrowUp' : 'ArrowDown');
    x = 0;
  } else if (stick === 'cross') {
    if (Math.abs(x) > Math.abs(y)) y = 0;
    else x = 0;
  }
  if (Math.abs(x) > 0.3) keys.push(x < 0 ? 'KeyA' : 'KeyD');
  if (Math.abs(y) > 0.3) keys.push(y < 0 ? 'KeyW' : 'KeyS');
  if (stick === 'run' && Math.hypot(x, y) > 0.82) keys.push('ShiftLeft');
  return keys;
}
