import type { MinigameKey } from '../campaign/data/minigames.ts';

/** Przycisk na ekranie. Udaje klawisz (`key` to jego `code`) albo przycisk myszy. */
export type PadButton = { label: string; key?: string; mouse?: 0 | 2; /** Tylko dla tej roli, gdy minigra pisze ją w `data-role`. */ role?: string };

/** Jak się gra w minigrę palcami. */
export type Pad = {
  /** Gałka po lewej, czyli WASD. `cross` daje tylko jeden kierunek naraz, `drive` sam trzyma gaz, a `run` wychylona do końca biegnie. */
  stick?: 'free' | 'cross' | 'drive' | 'run';
  /** Druga dźwignia po prawej: strzałki w górę i w dół. Mówi, dla której jest roli. */
  lever?: string;
  /** Co robi palec na obrazie: `look` obraca widok, `tap` wskazuje i klika. Bez tego dotyk trafia do gry bez zmian. */
  drag?: 'look' | 'tap';
  /** Przy `look` krótkie stuknięcie to też klik. */
  tap?: true;
  buttons?: readonly PadButton[];
  /** Wybór na całym ekranie. Dopóki go widać, gałka i przyciski się chowają. */
  chooser?: string;
  /** Klawiatura z polskimi literami, gdy jest co pisać. */
  letters?: true;
  /** Opis na kartę z zasadami, zamiast klawiszy. */
  how: readonly { keys: readonly string[]; text: string }[];
};

const STICK = { keys: ['Gałka'], text: 'chodzenie' };
const LOOK = { keys: ['Palec na ekranie'], text: 'rozglądanie się' };

export const PADS: Record<MinigameKey, Pad> = {
  'one-bullet': {
    stick: 'free', drag: 'look', tap: true, buttons: [{ label: 'Strzał', mouse: 0 }, { label: 'Szarża', key: 'Space' }],
    how: [STICK, LOOK, { keys: ['Strzał'], text: 'albo stuknięcie w ekran' }, { keys: ['Szarża'], text: 'wytrąca rywalowi nabój albo czapkę' }],
  },
  swap: {
    stick: 'free', drag: 'tap', chooser: '.armoury', buttons: [{ label: 'Czapka', mouse: 2 }, { label: 'Unik', key: 'Space' }],
    how: [STICK, { keys: ['Stuknięcie'], text: 'cios w tę stronę' }, { keys: ['Czapka'], text: 'rzut tam, gdzie był ostatni palec, czyli zamiana' }, { keys: ['Unik'], text: 'mija też czapki' }],
  },
  loop: {
    stick: 'free', buttons: [{ label: 'Pchnij', key: 'Space' }],
    how: [{ keys: ['Gałka'], text: 'chodzenie. Skrzynię bierzesz, wchodząc w nią' }, { keys: ['Pchnij'], text: 'ze skrzynią w rękach rzut, a przy cudzej palecie kradzież' }],
  },
  parade: {
    stick: 'cross', drag: 'tap', buttons: [{ label: 'Kreda', key: 'Space' }],
    how: [{ keys: ['Gałka'], text: 'postawa z tablicy, chyba że jest przekreślona' }, { keys: ['Stuknięcie'], text: 'wskazanie podejrzanego' }, { keys: ['Kreda'], text: 'i kierunek: raz na partię fałszywa komenda' }],
  },
  rally: {
    stick: 'drive', drag: 'tap', chooser: '.garage', buttons: [{ label: 'Ręczny', key: 'Space' }, { label: 'W tył', key: 'KeyQ' }],
    how: [{ keys: ['Gałka'], text: 'gaz i skręt, a w dół hamulec' }, { keys: ['Ręczny'], text: 'zrywa tył w zakręcie' }, { keys: ['Stuknięcie'], text: 'celowanie i strzał, także z działa' }],
  },
  snipers: {
    drag: 'look', buttons: [{ label: 'Strzał', mouse: 0 }, { label: 'Luneta', key: 'Space' }, { label: 'Oddech', key: 'ShiftLeft' }],
    how: [{ keys: ['Palec na ekranie'], text: 'celowanie' }, { keys: ['Luneta'], text: 'podnosi i opuszcza' }, { keys: ['Oddech'], text: 'trzymaj, a luneta prawie nie buja' }, { keys: ['Strzał'], text: 'oddaje strzał' }],
  },
  portrait: { how: [{ keys: ['Stuknięcie'], text: 'wybór rzeczy i oddanie portretu' }] },
  dictation: { letters: true, how: [{ keys: ['Litery'], text: 'pisanie na ekranie, ogonki się liczą' }, { keys: ['Enter'], text: 'oddanie słowa' }, { keys: ['Stuknięcie'], text: 'w rywala rzuca kleksem' }] },
  exam: { letters: true, how: [{ keys: ['Stuknięcie'], text: 'odpowiedź, a potem kartka z podpowiedzią dla reszty' }, { keys: ['Enter'], text: 'oddanie liczby albo fałszywki' }] },
  crew: {
    stick: 'cross', lever: 'driver', drag: 'look', tap: true, buttons: [{ label: 'Strzał', mouse: 0, role: 'gunner' }, { label: 'Luneta', mouse: 2, role: 'gunner' }, { label: 'Zryw', key: 'Space', role: 'driver' }],
    how: [{ keys: ['Lewa', 'Prawa gałka'], text: 'kierowca: lewa i prawa gąsienica' }, { keys: ['Zryw'], text: 'kierowca: taranowanie' }, { keys: ['Palec na ekranie'], text: 'działonowy: wieża i lufa' }, { keys: ['Lewa gałka'], text: 'działonowy: ładowanie według strzałek' }],
  },
  smuggle: { buttons: [{ label: 'Obróć', key: 'KeyE' }], how: [{ keys: ['Palec'], text: 'układasz rzeczy w walizce' }, { keys: ['Obróć'], text: 'obraca trzymaną rzecz' }] },
  enigma: { how: [{ keys: ['Stuknięcie'], text: 'litery, nadanie próby i fałszywy meldunek' }] },
  assembly: {
    buttons: [{ label: 'Obróć', key: 'KeyE' }, { label: 'Odłóż', mouse: 2 }, { label: 'Pod stół', key: 'Space' }, { label: 'Pięść', key: 'KeyF' }],
    how: [{ keys: ['Palec'], text: 'bierze, wkłada i mocuje' }, { keys: ['Obróć', 'Odłóż'], text: 'część w ręku' }, { keys: ['Pod stół'], text: 'trzymaj, żeby się schować' }, { keys: ['Pięść'], text: 'w stół, sąsiadom wypada' }],
  },
  vip: {
    stick: 'run', drag: 'look', tap: true, buttons: [{ label: 'Akcja', key: 'Space' }, { label: 'Luneta', mouse: 2 }, { label: 'Brama', key: 'KeyE' }],
    how: [{ keys: ['Gałka'], text: 'chodzisz, a wychylona do końca biegniesz' }, LOOK, { keys: ['Akcja'], text: 'strzał, bomba, skok albo dokumenty' }, { keys: ['Luneta'], text: 'trzymaj i mierz, a przy ministrze: na ziemię' }, { keys: ['Brama'], text: 'kamienice i torty na ulicy' }],
  },
  workshop: {
    stick: 'free', drag: 'look', tap: true, buttons: [{ label: 'Ręka', key: 'Space' }, { label: 'Klucz', key: 'KeyQ' }],
    how: [STICK, LOOK, { keys: ['Ręka'], text: 'weź, włóż, dokręć. Trzymaj i przesuwaj palec, żeby kręcić i ciągnąć' }, { keys: ['Klucz'], text: 'kluczem w głowę' }],
  },
  airdrop: {
    stick: 'free', buttons: [{ label: 'Spadochron', key: 'Space' }, { label: 'Kop', mouse: 0 }, { label: 'Linka', mouse: 2 }, { label: 'W dół', key: 'ShiftLeft' }],
    how: [{ keys: ['Gałka'], text: 'lot w bok' }, { keys: ['W dół'], text: 'głową w dół, czyli szybciej' }, { keys: ['Kop', 'Linka'], text: 'kopniak albo cudzy spadochron, gdy ktoś jest obok' }],
  },
  auction: {
    tap: true, buttons: [{ label: 'Schyl się', key: 'KeyS' }],
    how: [{ keys: ['Palec'], text: 'pakowanie, sprawdzanie, podbijanie i but' }, { keys: ['Schyl się'], text: 'przed butem' }],
  },
  corporal: {
    stick: 'free', buttons: [{ label: 'Pchnij', key: 'Space' }, { label: 'Skradaj się', key: 'ShiftLeft' }],
    how: [{ keys: ['Gałka'], text: 'bieg' }, { keys: ['Skradaj się'], text: 'trzymaj, żeby stanąć prawie od razu' }, { keys: ['Pchnij'], text: 'najbliższego albo wiadro' }],
  },
  liar: { tap: true, buttons: [], how: [{ keys: ['Palec'], text: 'karty, oba przyciski i kopniak w generała' }] },
  palant: { tap: true, buttons: [{ label: 'Podbij', key: 'KeyE' }], how: [{ keys: ['Palec'], text: 'odbijasz do tego, kogo dotkniesz' }, { keys: ['Podbij'], text: 'granat leci nad Ciebie, a potem szybciej dalej' }] },
  szlaban: { buttons: [{ label: 'Skok', key: 'Space' }, { label: 'Kucnij', key: 'KeyS' }], how: [{ keys: ['Skok'], text: 'skaczesz, a przy korbie zawracasz szlabany' }, { keys: ['Kucnij'], text: 'kucasz, a przy korbie przestawiasz najbliższy' }] },
  poczta: { tap: true, buttons: [{ label: 'Serduszko', key: 'KeyE' }], how: [{ keys: ['Palec'], text: 'łapiesz paczkę, której dotkniesz' }, { keys: ['Serduszko'], text: 'przyklejasz „od mamy” na ostatnio dotkniętą' }] },
  lopata: { tap: true, buttons: [{ label: 'Wystaw głowę', key: 'Space' }, { label: 'Hełm', key: 'KeyE' }], how: [{ keys: ['Wystaw głowę'], text: 'trzymasz, a punkty lecą. Puszczasz i są Twoje' }, { keys: ['Palec'], text: 'walisz łopatą w dziurę, której dotkniesz' }, { keys: ['Hełm'], text: 'wystawiasz hełm na kiju, żeby ktoś się nabrał' }] },
  handcar: { buttons: [{ label: 'Pompuj', key: 'Space' }, { label: 'S', key: 'KeyS' }, { label: 'A', key: 'KeyA' }, { label: 'W', key: 'KeyW' }, { label: 'D', key: 'KeyD' }], how: [{ keys: ['Pompuj'], text: 'w rytm, a na lokomotywie rzut węglem' }, { keys: ['S'], text: 'hamulec i unik' }, { keys: ['A', 'D', 'W'], text: 'łopata w zwrotnicę sąsiada albo własną' }] },
  fog: { stick: 'free', drag: 'look', tap: true, buttons: [{ label: 'Ogień', mouse: 0 }, { label: 'Petarda', mouse: 2 }, { label: 'Cicho', key: 'ShiftLeft' }], how: [{ keys: ['Gałka'], text: 'pchanie działa' }, { keys: ['Palec na ekranie'], text: 'celowanie' }, { keys: ['Ogień'], text: 'strzał, a z balonu raca' }, { keys: ['Petarda'], text: 'udaje wystrzał, a z balonu leci worek' }, { keys: ['Cicho'], text: 'trzymaj, a działo nie skrzypi' }] },
  submarine: { stick: 'run', buttons: [{ label: 'E', key: 'KeyE' }], how: [{ keys: ['Gałka'], text: 'biegasz po przedziale' }, { keys: ['E'], text: 'dziura: trzymaj, pompa: w rytm, zawór: raz' }] },
  nail: { tap: true, buttons: [{ label: 'Pięść', key: 'KeyE' }], how: [{ keys: ['Palec'], text: 'uderzasz, a po gwoździu wybierasz, komu zrobić kłopot' }] },
  bomb: { tap: true, buttons: [], how: [{ keys: ['Palec'], text: 'klapki, instrukcja i psikusy' }] },
  planes: {
    stick: 'free', drag: 'look', buttons: [{ label: 'Ogień', mouse: 0 }, { label: 'Beczka', key: 'Space' }, { label: 'Mąka', key: 'KeyF' }],
    how: [{ keys: ['Palec na ekranie'], text: 'dokąd lecieć' }, { keys: ['Gałka'], text: 'w górę szybciej, w dół wolniej' }, { keys: ['Beczka'], text: 'przez chwilę nikt Cię nie trafi' }, { keys: ['Mąka'], text: 'oślepia tego, kto Cię goni' }],
  },
  scrap: {
    stick: 'free', drag: 'look', tap: true, chooser: '.garage', buttons: [{ label: 'Dach', mouse: 0 }, { label: 'Przód', mouse: 2 }, { label: 'Tył', key: 'Space' }],
    how: [{ keys: ['Gałka'], text: 'jazda' }, { keys: ['Palec na ekranie'], text: 'celowanie' }, { keys: ['Dach', 'Przód', 'Tył'], text: 'to, co masz w tych miejscach' }],
  },
  heroes: {
    stick: 'free', drag: 'look', tap: true, buttons: [{ label: 'Cios', mouse: 0 }, { label: 'Mocny', mouse: 2 }, { label: 'Zryw', key: 'Space' }, { label: 'Chwyt', key: 'KeyF' }, { label: 'Moc', key: 'KeyE' }],
    how: [STICK, LOOK, { keys: ['Mocny'], text: 'trzymaj i puść' }, { keys: ['Chwyt'], text: 'złap i rzuć' }, { keys: ['Moc'], text: 'to, co wybierzesz z okładki' }],
  },
  junk: {
    stick: 'free', drag: 'look', tap: true, buttons: [{ label: 'Klik', key: 'KeyE' }, { label: 'Gwizd', key: 'Space' }],
    how: [STICK, LOOK, { keys: ['Klik'], text: 'strzał, przebranie albo kopniak' }, { keys: ['Gwizd'], text: 'gdy jesteś schowany' }],
  },
};
