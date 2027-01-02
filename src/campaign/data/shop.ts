import type { MinigameKey } from './minigames.ts';

/** Sprzęt do każdej minigry: jedna rzecz, która trochę pomaga i trochę przeszkadza. Działa w jednej minigrze. */
export const GEAR: Readonly<Record<MinigameKey, { name: string; how: string }>> = {
  'one-bullet': { name: 'Magnes na sznurku', how: 'Nabój z ziemi sam do Ciebie przyskakuje. Magnes dzwoni, więc słychać, gdzie idziesz.' },
  swap: { name: 'Druga czapka', how: 'Rzucasz czapką co 4 sekundy zamiast co 8, ale leci krócej.' },
  loop: { name: 'Buty bez dziur', how: 'Biegasz szybciej, ale dłużej hamujesz.' },
  parade: { name: 'Zaświadczenie od lekarza', how: 'Pierwsze złe wskazanie uchodzi Ci na sucho.' },
  rally: { name: 'Blachy z czołgu', how: 'Pojazd wytrzymuje więcej uderzeń, ale wolniej się rozpędza.' },
  snipers: { name: 'Wiatromierz', how: 'Pokazuje siłę wiatru liczbą, ale dłużej się przeładowuje.' },
  portrait: { name: 'Niewyraźne zdjęcie', how: 'W każdej rundzie jedna rzecz od razu jest na portrecie. Zdjęcie się wywołuje, więc przez 9 sekund go nie oddasz.' },
  dictation: { name: 'Ściąga', how: 'Pokazuje najtrudniejsze miejsce w każdym słowie, ale po byku maszyna zacina się na dwa razy dłużej.' },
  crew: { name: 'Ładowniczy z siłowni', how: 'W Twoim czołgu działo ładuje się dwoma klawiszami zamiast trzech, ale wóz wolniej się rozpędza, bo ładowniczy waży.' },
  smuggle: { name: 'Walizka z podwójnym dnem', how: 'Przy kontroli jedna butelka zostaje w dnie i dalej płaci, ale do walizki wchodzi o jedną rzecz mniej.' },
  enigma: { name: 'Kartka z cudzego kosza', how: 'Przy każdym szyfrze wiesz, której litery w nim nie ma, ale masz o jedną próbę mniej.' },
  assembly: { name: 'Wkrętak na baterie', how: 'Śruby dokręcają się prawie trzy razy szybciej, ale z wkrętakiem w garści nie walniesz pięścią w stół.' },
  vip: { name: 'Energetyk', how: 'Mierzysz, podnosisz broń i wstajesz szybciej, ale ręce się trzęsą: strzał ucieka, a skok i pistolet sięgają bliżej.' },
  workshop: { name: 'Szara taśma', how: 'Każdą część mocujesz o połowę szybciej, ale taśma klei się do butów, więc chodzisz wolniej.' },
  auction: { name: 'Stetoskop', how: 'Przy każdej skrzyni słyszysz, czy na dnie leży skarb, rzecz średnia, grat czy kłopot. Wymieniasz go za but, więc nie masz czym rzucić.' },
  liar: { name: 'As z rękawa', how: 'W każdym rozdaniu masz kucharza, a na partię dwa kopniaki.' },
  bomb: { name: 'Bezpiecznik', how: 'Pierwsza pomyłka przy każdej bombie nic nie kosztuje, a zegar ma 6 sekund więcej.' },
  planes: { name: 'Chłodnica', how: 'Karabin stygnie szybciej, ale samolot jest cięższy i wolniejszy.' },
  heroes: { name: 'Atest na pelerynę', how: 'Zryw wraca szybciej, ale mocny cios ładuje się trochę dłużej.' },
  scrap: { name: 'Akumulator z autobusu', how: 'Prąd wraca o jedną czwartą szybciej, ale akumulator waży, więc auto wolniej się zbiera.' },
  palant: { name: 'Długi kij', how: 'Sięga dalej, więc możesz uderzyć odrobinę za wcześnie. Po machnięciu w powietrze dłużej się go podnosi.' },
  cyrk: { name: 'Szpikulce', how: 'Noże cienkie jak igły. Mieszczą się tam, gdzie zwykły nóż odbija się od cudzego.' },
  palki: { name: 'Rękawice bramkarskie', how: 'Pałkę, która już odbiła się od podestu, możesz jeszcze przez chwilę złapać.' },
  olimpiada: { name: 'Witaminy', how: 'Po pomyłce szybciej dochodzisz do siebie, a zielone pola na wskaźnikach są szersze. Recepty nie było.' },
  szlaban: { name: 'Kask z demobilu', how: 'Raz na partię wytrzyma uderzenie wysokiego szlabanu. Niski i tak podetnie Ci nogi.' },
  poczta: { name: 'Rękawice sapera', how: 'Wybuch boli tak samo, ale nie kasuje Twojej serii.' },
  lopata: { name: 'Garnek na głowę', how: 'Pierwsza łopata w tej partii robi tylko brzdęk, a pula zostaje Twoja.' },
  fog: { name: 'Filc na koła', how: 'Na koła idzie stary koc, więc po cichu pchasz działo prawie tak szybko jak zwykle. Koc był czyjś.' },
  submarine: { name: 'Olej do pompy', how: 'Pompa ciągnie trochę więcej wody i wolniej się grzeje. Olej kapie na podłogę, więc dłużej się hamuje.' },
  nail: { name: 'Naparstek', how: 'Pierwsze uderzenie po palcach przy każdym gwoździu uchodzi na sucho i wolno poprawić, ale pięścią walniesz w wieko tylko raz.' },
  junk: { name: 'Skarpety na butelki', how: 'Łup pod spodem brzęczy dwa razy rzadziej, więc trudniej Cię usłyszeć. Za to mieszczą się dwie rzeczy zamiast trzech.' },
  exam: { name: 'Koperta dla komisji', how: 'Skreśla dwie złe odpowiedzi do każdego pytania, ale zła odpowiedź zabiera dwa punkty zamiast jednego.' },
};

export const SOUP = { name: 'Zepsuta grochówka', how: 'Wybierz rywala. Po starcie postoi 3 sekundy.' } as const;

/** Sklepy na mapie, w tej samej kolejności co `shops` w stanie. */
export const SHOP_NAMES: readonly string[] = ['Kantyna', 'Kiosk za płotem', 'Magazyn po godzinach'];
