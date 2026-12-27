# Gra

Gra imprezowa w przeglądarce dla 5–8 znajomych, w duchu Pummel Party. Śmieszni generałowie grają w krótkie minigry, a wyniki decydują, kto zajmuje prowincje na wspólnej mapie. Nazwa „gra" jest robocza.

**Stan:** prototyp. Cała pętla działa dla jednego człowieka i do siedmiu botów: losuje się minigra, wszyscy grają, a miejsca zamieniają się w ataki na mapie. Jest jedenaście minigier. Jeden nabój to strzelanka z pierwszej osoby, Tor pułapek to zimowy poligon, przez który jedni biegną, a drudzy z wieży odpalają im pułapki pod nogami, Zamiana to bijatyka z góry, w której każdy ma inną broń, a rzut czapką zamienia ciałami, w Pętli nosi się skrzynie razem z własnymi kopiami i kradnie cudze, w „Kto tu jest człowiekiem” generałowie chowają się wśród rekrutów na defiladzie, a Rajd to wyścig wojskowych pojazdów na jednej z pięciu tras, z których można wypaść. Dwie są górskie, a jedna z nich, Zjazd, kończy się skocznią. Liczą się w nim punkty za drift, a kto rozbije pojazd, strzela do reszty z działa. W Zawodach snajperskich leży się na skraju łąki i strzela przez lunetę do wspólnych celów, a pocisk opada i znosi go wiatr. W Portrecie pamięciowym przez trzy sekundy widać szpiega, a potem składa się z pamięci jego portret i podmienia coś tym, którzy jeszcze składają. W Dyktandzie pisze się na maszynie słowa, które dyktuje pani Halinka, a byk zacina maszynę. Egzamin na generała to quiz: odpowiada się, strzela na oko i zmyśla odpowiedzi, na które mają się nabrać inni. W Załodze dwie osoby siedzą w jednym czołgu: jedna prowadzi dwiema dźwigniami, a druga celuje ciężką wieżą i ładuje działo klawiszami. Ze znajomymi gra się w pokoju z linkiem, przez serwer na darmowym planie Render. Po kwadransie bez gry serwer zasypia i budzi się około minuty.

- `docs/PRODUCT.md`: co robimy i co jest ustalone.
- `docs/DESIGN.md`: wygląd i humor.
- `docs/IDEAS.md`: lista minigier i odłożone pomysły.
- `docs/audio/`: zamówienie na dźwięki dla osoby lub AI spoza projektu: polecenie, głosy, efekty i lista plików.
- `docs/SECURITY.md`: zasady grania przez internet i lista rzeczy, o które najpierw trzeba zapytać.

## Polecenia

| Polecenie | Co robi |
|---|---|
| `npm run dev` | Cała gra pod `http://localhost:5173/`, same minigry pod `/one-bullet/`, `/trap-run/`, `/swap/`, `/loop/`, `/parade/`, `/rally/`, `/snipers/`, `/portrait/`, `/dictation/`, `/exam/` i `/crew/` |
| `npm test` | Testy symulacji |
| `npm run check` | Sprawdzenie typów |
| `npm run sim -- --matches 100 --first hard` | Rozgrywa mecze botów w terminalu i wypisuje statystyki |
| `npm run sim:trap-run -- --games 200 --first hard` | To samo dla Toru pułapek |
| `npm run sim:swap -- --games 400 --first hard` | To samo dla Zamiany, z podziałem na bronie. `--first stayer` nigdy nie rzuca czapką, więc ma wyraźnie przegrywać, a `hardstayer` to samo przy dobrym graczu |
| `npm run sim:loop -- --games 200 --players 8 --first hard` | To samo dla Pętli |
| `npm run sim:parade -- --games 400 --first hard` | To samo dla „Kto tu jest człowiekiem”. `--first blind` wskazuje na oślep, a `frozen` nie maszeruje |
| `npm run sim:rally -- --games 200 --players 8 --first hard` | To samo dla Rajdu, z podziałem na pojazdy. `--first grip` nigdy nie wchodzi w poślizg, `slow` się wlecze, a `centre` strzela prosto przed siebie |
| `npm run sim:snipers -- --games 400 --players 8 --first hard` | To samo dla Zawodów snajperskich. `--first near` i `far` strzelają tylko do najbliższych albo najdalszych celów, `calm` nie patrzy na wiatr, a `spite` woli beczki i dzwony |
| `npm run sim:portrait -- --games 400 --players 8 --first hard` | To samo dla Portretu pamięciowego. `--first rush` klika byle co i od razu oddaje, `kind` nikomu nic nie podmienia, `blind` nie zauważa podmian, a `slow` składa dwa razy dłużej |
| `npm run sim:dictation -- --games 400 --players 8 --first hard` | To samo dla Dyktanda. `--first typist` pisze szybko i byle jak, `careful` wolno i dokładnie, `kind` nie rzuca kleksami, a `guess` od razu oddaje byle co |
| `npm run sim:exam -- --games 400 --players 8 --first hard` | To samo dla Egzaminu. `--first rush` klika byle co, `silent` nie podnosi kartek, `liar` zawsze na nich kłamie, `honest` nigdy, `shy` nie strzela, a `lazy` nie pisze fałszywek |
| `npm run sim:crew -- --games 200 --players 8 --first hard` | To samo dla Załogi. `--first parked` nie rusza się z miejsca, `peaceful` nie strzela, a `ghost` nie robi nic |
| `npm run sim:campaign -- --campaigns 1000 --players 8 --first 6` | To samo dla mapy. `--first` to siła pierwszego gracza, reszta ma 1. Każda wojna ma inną mapę, a `--map 12` mierzy jedną i pokazuje wygrane według stolicy |
| `node scripts/find-maps.ts --from 1500 --to 1700 --out nowe.json` | Szuka nowych map prowincji i sprawdza, czy stolice mają równe szanse (około kwadransa). `--write a.json b.json` zapisuje je do gry, ale tylko te, które podasz |
| `npm run sim:gear -- --only swap --games 400 --kit gear` | Ile daje rzecz ze sklepu. `--kit soup` mierzy zepsutą grochówkę, a `none` pokazuje, jak jest bez zakupów |
| `npm run server` | Serwer pokoi na porcie 8787. Z nim i z `npm run dev` w menu działa „Zagraj ze znajomymi” |
| `npm run sim:net` | Rozgrywa każdą minigrę przez udawane łącze i wypisuje szarpnięcia i opóźnienia |
| `npm run build` | Każda strona w jednym pliku: `dist/index.html` to cała gra, a `dist/one-bullet/`, `dist/trap-run/`, `dist/swap/`, `dist/loop/`, `dist/parade/`, `dist/rally/`, `dist/snipers/`, `dist/portrait/`, `dist/dictation/`, `dist/exam/` i `dist/crew/` to same minigry. Listę stron ma `scripts/build.ts` |

Każde wypchnięcie na główną gałąź wystawia grę na GitHub Pages: https://doubbtx.github.io/gra/, a pod nim `one-bullet/`, `trap-run/`, `swap/`, `loop/`, `parade/`, `rally/`, `snipers/`, `portrait/`, `dictation/`, `exam/` i `crew/`. Robi to `.github/workflows/pages.yml`, po testach. Strona i repo są publiczne.

## Budowa

- `src/game/`: to, co spina części w jedną grę. `main.ts` otwiera mapę i minigry, `minigame.ts` opisuje, co minigra dostaje i oddaje, `stages.ts` przełącza widoki, `alone.ts` pokazuje samą minigrę.
- `src/campaign/`: mapa prowincji, czyli dom gry. Lista minigier do wylosowania jest w `data/minigames.ts`, a `kind` mówi, czego minigra wymaga: `drawMinigame` najpierw daje po jednej z każdego rodzaju. Na koniec wojny są medale: `service` przy graczu zbiera to, za co się je daje, `medals` w `sim/campaign.ts` je rozdaje, a `ranking` dolicza złote do ziemi. Nazwy i kolejność są w `data/medals.ts`, a apel w `ui/ceremony.ts`. Sklepy otwierają się po wylosowaniu minigry, a zamyka je `shop` w `sim/campaign.ts`. Towar jest w `data/shop.ts`, a ceny i żołd w `data/rules.ts`.
  Mapa jest co wojnę inna. `mapOf(state.map)` w `sim/map.ts` układa ją z ziarna: brzeg, jeziora, prowincje, a czasem cieśninę z mostami. Szukanie równych stolic trwa za długo na serwer, więc robi to wcześniej `scripts/find-maps.ts`, a `data/maps.ts` trzyma gotową listę: ziarno, stolice i sklepy. Tego pliku ręcznie się nie zmienia. Każda mapa wychodzi na cztery sposoby, bo można ją odbić i obrócić. Zmiana w `draw` albo w `LAND` w `data/map.ts` przerysowuje wszystkie mapy, więc listę trzeba wtedy znaleźć od nowa. Prowincje bierz z `provincesOf(state)`, a makietę na nową mapę przebudowuje `Board.lay`.
- `src/trap-run/`: Tor pułapek. W każdym biegu dwie osoby siedzą w wieży (`side: 'tower'`), a reszta biegnie, i każdy trafia do wieży dokładnie raz: pilnuje tego `sitters` w `sim/race.ts`. Tor jest co partię inny: `trackOf` w `sim/build.ts` układa go z ziarna, z odcinków opisanych w `data/track.ts`, a stan pamięta tylko `seed`. Na każdym torze są klocki, rowy i belki nad przepaścią, a przed każdym takim miejscem stoi chorągiewka. Dziury i to, na czym się nad nimi stoi, są w `gaps`. Nowy odcinek musi umieć przejść też bot (`hop` i `balance` w `sim/bots.ts`), więc po zmianie sprawdź w `sim:trap-run` wiersz „dobiega według toru”. Pułapka działa raz na bieg: ostrzega, działa i gaśnie, a liczy to `phaseOf` w `sim/track.ts`. Pierwszy na mecie zaczyna szturm: pułapki stają, a na wieży wszyscy się zrzucają.
- `src/swap/`: Zamiana, bijatyka z zamianą ciał. Broń i serca należą do ciała (`Body`), a punkty i czapka do gracza (`Player`), więc `players[i].body` mówi, kim kto teraz jest. Bronie i ich zasięgi są w `data/weapons.ts`, a `reaches` w `sim/brawl.ts` liczy, kogo sięgną. `ui/weapons.ts` rysuje broń, jej ruch i plamę zasięgu z tych samych liczb. Zamianę robi `trade`: rzucający budzi się pierwszy, a zostawione ciało przez chwilę stoi oszołomione, więc można je od razu dobić. To dzięki temu rzut się opłaca, więc po zmianie zasad sprawdź `--first stayer`. Dziury w ścianach, przez które się wylatuje, są w `exits` w `data/hall.ts`.
- `src/loop/`: Pętla, noszenie skrzyń. Kopie odtwarzają zapisany ruch gracza z poprzednich zmian. Jeden klawisz robi trzy rzeczy (`act` w `sim/loop.ts`): ze skrzynią rzuca, przy cudzej palecie kradnie, a poza tym pcha. `of` przy skrzyni to właściciel palety, na której leży, albo ten, kto nią rzucił. O taką leżącą na podłodze potyka się każda cudza kopia. Punkty są zawsze sumą tego, co leży na palecie, więc kradzież od razu je odejmuje.
- `src/rally/`: Rajd, wyścig pojazdów. Tu wszystko liczy się w metrach. Pojazdy, ich prowadzenie i sprzęt są w `data/vehicles.ts`, a pięć tras w `COURSES` w `data/track.ts`. Która się trafi, wybiera ziarno (`courseOf`), a stan pamięta tylko jej numer (`course`). Tam, gdzie jest `cliffs`, zamiast wału jest przepaść, a `gaps` to wyrwa, którą trzeba przeskoczyć. Kto wypadnie, przez chwilę ma `z` poniżej zera (`isDown`) i wraca na drogę z `sink`. Wygląd okolicy jest w `PLACES` w `data/look.ts`, w tej samej kolejności co trasy, a skarpy i wodę liczy `ui/terrain.ts`. Górki to `hills` w opisie trasy: metr drogi i jej wysokość. Zaokrągla je i liczy nachylenie `profile` w `sim/track.ts`, a co robią z jazdą, mówi `RULES.hills`. `z` pojazdu to wysokość nad drogą, a nie nad mapą, więc w widoku wszystko, co stoi albo leci, podnosi `ui/relief.ts`. Trasa z `leap` nie ma okrążeń (`track.end`): próg skoczni jest metą, a `flown` to długość skoku. Długą okolicę tnie na pasy i chowa z daleka `ui/bands.ts`. Jazdę liczy `sim/tyres.ts`: osobno przednią i tylną oś, każdą z własną przyczepnością. Drift nie jest trybem, tylko tym, co wychodzi, gdy tył puści, a punkty za niego liczy `judge` w `sim/race.ts`. Mnożnik rośnie za metry bokiem w zakręcie, a poniżej połowy prędkości drift nie płaci. Bez driftu i powoli ma się przegrywać, więc po zmianie jazdy albo trasy sprawdź też `--first grip` i `slow`. `--course 2` mierzy jedną trasę, a wiersz „gdzie spadają” mówi, na którym metrze. `health` spada od uderzeń aż do wraka. Kto odpadł, siada do działa (`post`): wtedy `x` i `y` to miejsce działa, a wrak leży w `wreckX` i `wreckY`. O to, czy ktoś jeszcze jedzie, pytaj `inRace`. `part` to urwane koło (0–3) albo popsuta broń (`WEAPON`), a które pole ktoś trafił, mówi `partAt`. Naprawia przejazd przez punkt z `pits` w `data/track.ts`. To, co odpadło, toczy się w `ui/loose.ts`. `style` przy pojeździe wyrównuje szanse: to przelicznik punktów.
- `src/parade/`: „Kto tu jest człowiekiem”, defilada. To, kto za kim się ukrywa, jest tylko w `state.hidden`. Boty, kolumna i napisy dostają `Show`, czyli stan bez tej części, więc nie mogą nikogo zdradzić.
- `src/snipers/`: Zawody snajperskie. Wszystko jest w metrach: `x` w bok, `y` w głąb łąki, `z` w górę, a celowanie w metrach na metr. Lot pocisku, wiatr, bujanie lunety i krowy liczy `sim/flight.ts`, a `ui/overlay.ts` rysuje kreski lunety z tych samych liczb, więc zawsze się zgadzają. Lunetę podnosi tylko interfejs, symulacja o niej nie wie. Dalekie rzędy łatwo robią się zbyt opłacalne: po zmianie punktów albo powrotów celów sprawdź `--first near` i `far`.
- `src/portrait/`: Portret pamięciowy. Rzeczy do wyboru to te same klucze co w przebieralni, a które i z jakich szuflad, mówi `THINGS` w `data/rules.ts`. Stan trzyma same numery: `spies` to wygląd, `parts` to, o co pyta runda, `drawers` to szuflady, a `picks` przy graczu to numery w szufladach. Dobrą odpowiedź daje `answerOf`. Boty zaglądają w nią tylko tyle razy, na ile pozwala im `memory`. `ui/dress.ts` szyje manekiny i robi zdjęcia do szuflad, a `ui/world.ts` ma dwa miejsca w jednym świecie: bramę i izbę z portretami. Cudze portrety powstają dopiero na okazanie, za zasłoną, i do tego czasu nie widać, co na nich jest. Podmiany łatwo spadają na najwolniejszego, więc po zmianie zasad sprawdź `--first slow`.
- `src/dictation/`: Dyktando. Słowa są w `data/words.ts` w kolejności nagrań: numer słowa to numer pliku w `public/words/`, więc nowe dopisuje się tylko razem z nagraniem. Trudne miejsca w pisowni zna `data/spelling.ts` i z nich korzystają boty, ściąga i poprawne słowo na okazaniu. Kartka to pole tekstowe na ekranie, a symulacja ma jej kopię w kawałkach po kilka liter (`chunks`). Rozkaz niesie zawsze jeden kawałek, więc zgubiony wraca sam. Razem z Enterem idzie suma kontrolna całej kartki i dopiero gdy się zgadza, maszyna ocenia słowo: bez tego byk brałby się ze zgubionego pakietu. Litery służą do pisania, więc minigra nie ma skrótów na literach. Po zmianie punktów sprawdź `--first typist`, bo same szybkie palce mają nie wystarczać.
- `src/exam/`: Egzamin na generała, quiz. Pytania są w `data/choices.ts`, `numbers.ts` i `lies.ts`; stan trzyma tylko ich numery, a dobrą odpowiedź dają `rightOf`, `numberOf` i `lieOf`. Nowe pytanie musi być pewne i przejść test: osiem zmyśleń pani Halinki, same litery z klawiatury Dyktanda i najwyżej 30 znaków. Zmyślone odpowiedzi wędrują w kawałkach, tak jak kartka w Dyktandzie (`encode`, `missing`, `sumOf`). `turnOf` numeruje odpowiedzi, a przy fałszywce każdy odpowiada dwa razy: pisze i wybiera. Tablica z pytaniem to HTML liczony od jej rozmiaru, a `SUSPENSE` mówi, po ilu tickach okazania widać, kto miał rację. Kartki mają się opłacać, ale kłamać i mówić prawdę ma być równie dobrze: sprawdź `--first liar`, `honest` i `silent`.
- `src/crew/`: Załoga, czołgi na ogródkach działkowych. Wszystko jest w metrach. Kto z kim siedzi w każdej rundzie, układa `rosterOf` w `sim/crew.ts`: co rundę ktoś inny, a w dwóch kolejnych raz się prowadzi i raz strzela. Wolne miejsce zajmuje rekrut (`RECRUIT`), który nie jest graczem i nie ma punktów. Gdzie kto teraz siedzi, mówi `seatOf`. Każda rola umie tylko swoje i widzi tylko swoje: mapkę ma kierowca, a kreski celownika i klawisze do ładowania działonowy. Lufa patrzy tam, gdzie mówi `barrelOf`, razem z bujaniem w ruchu (`rock`), a lot pocisku liczy `heightAt`. Z tych samych liczb `ui/overlay.ts` rysuje celownik, więc zawsze się zgadzają. Ogródki układa z ziarna `gardenOf` w `sim/garden.ts` z działek opisanych w `data/lots.ts`, a stan pamięta tylko, co już rozjechano (`broken`). Do jakiej wysokości coś zatrzymuje pocisk, mówi `HEIGHTS`. Po zmianie zasad sprawdź `--first parked` i `peaceful`, bo obie role mają być potrzebne.
- `src/net/`: granie przez internet: zasady minigier dla serwera, pokój, wiadomości i mecz liczony w dwóch miejscach naraz. Nie zna przeglądarki.
- `src/net/kits.ts`: zakupy na jedną minigrę. `equip(ZASADY, kits)` oddaje te same zasady ze sprzętem i grochówką. Serwer i przeglądarka muszą dostać te same zakupy. Sprzęt wkłada `outfit` z `sim/online.ts` minigry, a widać go na generale albo pojeździe.
- `src/online/`: połączenie z pokojem po stronie przeglądarki.
- `server/`: serwer pokoi. Trzyma je tylko w pamięci. Adres dla gry podaje się przy budowaniu w `VITE_ROOMS`, a strony, które wpuszcza, w `ORIGINS`. Strona i serwer muszą mieć te same zasady: `version.ts` liczy ich numer z plików w `net`, `sim` i `data`. Działa na Renderze jako `gra-pokoje-7jlk`, z ustawieniami z `render.yaml`. **Sam się nie aktualizuje**, bo Render nie ma podłączonego dostępu do repo. Po wypchnięciu zmiany w `net`, `sim`, `data` albo `server` trzeba uruchomić wdrożenie na Renderze, inaczej strona i serwer mają różne zasady i nikt nie wejdzie do pokoju. Wdrożenie zrywa trwające partie. Adres dla strony jest w `.env.production`.
- `src/wardrobe/`: przebieralnia, w której gracz składa własnego generała. Co można wybrać, jest w `data/options.ts`, a zapis sprawdza `data/own.ts`.
- `src/data/`, `src/sim/`, `src/ui/`: Jeden nabój i rzeczy wspólne dla całej gry.

W szczegółach:

- `src/data/`: liczby, arena, generałowie, boty i wszystkie teksty, także przekleństwa (`voices.ts`). Balans i treść zmieniaj tutaj.
- `src/sim/`: symulacja meczu i boty.
- `src/ui/`: świat 3D (three.js), nakładka z celownikiem, sterowanie, dźwięk i ekrany. `kit.ts` to klocki do budowania brył, `model.ts` generałowie, czapki i broń, `figure.ts` ruszający się generał ze stosem czapek, `synth.ts` dźwięki, `effects.ts` nagrane odgłosy i tła, `speech.ts` nagrane głosy, `talk.ts` wybór kwestii generała, `announcer.ts` komunikaty narratorki, `yard.ts` jednostka wojskowa, `world.ts` światło, ruch i kamera.

Płynności pilnuje `src/ui/quality.ts`, wspólny dla mapy i wszystkich minigier. Mierzy klatki i na słabym komputerze po kolei zabiera ostrość i cienie, a gdy jest zapas, próbuje je oddać. Na mocnym nic nie zmienia. Każdy nowy widok:

- tworzy `new Quality(renderer, [światło rzucające cień])`, w `resize` woła `quality.resize`, a przed każdym rysowaniem `quality.frame()`,
- sam nie ustawia rozdzielczości ani `shadowMap.autoUpdate`,
- podłogę i dalekie tło przepuszcza przez `paintLast` z `kit.ts`, żeby karta nie malowała tego, co i tak zasłonią postacie.

Dźwięków nie generujemy sami. Zamówienie dla kogoś z zewnątrz leży w `docs/audio/`, a gotowe głosy wkłada do gry `node scripts/pack-voices.ts <katalog>`: robi pliki w `public/voices/` i spis `src/data/clips.json`, których ręcznie się nie zmienia. Bez nagrania generał milczy, a na ekranie nie ma żadnych dymków: tak chce autor. Odgłosy i tła wkłada tak samo `node scripts/pack-effects.ts <katalog>`: pliki trafiają do `public/sounds/`, a spis do `src/ui/effects.json`. Minigra gra je przez `this.effect('nazwa', głośność)` ze wspólnego `Synth`, a miejsce i podłoże mówią pola `scene` i `ground`. Muzykę mówi pole `music`, a kto stąpa, mówi trzeci argument `step`, bo Kapeć chodzi w kapciach. Równy dźwięk bez końca, na przykład silnik, robi `this.hum(...)`: trzeba go podtrzymywać, a potem sam cichnie. Całe zamówienie, Etapy 1–5, jest nagrane (gałąź `dzwieki`) i włożone do gry. Słowa do Dyktanda leżą osobno, po jednym pliku w `public/words/`, bo na partię potrzeba siedmiu ze 120. Narratorka, pani Halinka z kadr, ma kwestie w `src/data/narrator.ts`, a minigra ogłasza chwilę przez `announcer.say('chwila')`. Nikomu nie wchodzi w słowo.

Każda następna minigra ma własny katalog z takim samym podziałem i własną stronę, np. `src/trap-run/{data,sim,ui}` i `trap-run/index.html`. Z `src/ui/` i `src/data/` bierze generałów, klocki i kroje pisma, ale ich nie zmienia przy okazji. Do gry wchodzi w czterech krokach: `ui/main.ts` eksportuje funkcję typu `OpenMinigame`, `sim/online.ts` opisuje jej zasady dla sieci (razem z `tally`, czyli kto ile trafił i ile razy leżał, bo za to są medale, i z `outfit`, czyli tym, co robi rzecz ze sklepu) i trafia do `src/net/games.ts`, `src/campaign/data/minigames.ts` dostaje wpis, `src/campaign/data/shop.ts` rzecz do kupienia, a `src/game/main.ts` ją otwiera.

Minigra nie liczy meczu sama. Bierze go z `openRound(ZASADY, party)`, a potem w każdym ticku woła `round.advance(rozkaz)` i czyta `round.state`. Dzięki temu to samo okno gra z botami i ze znajomymi. Dlatego:

- człowiek przy tym komputerze to `round.me`, a nie gracz 0,
- zdarzenia bierze się z tego, co oddaje `advance`, a nie z `state.events`,
- stan to zwykłe dane, które przeżywają JSON, a rozkaz to kilka liczb i klawiszy opisanych w `fields`,
- partia przez internet (`round.live`) nie staje, gdy ktoś otworzy menu,
- `stop()` zamyka minigrę od razu, bo reszta pokoju gra już dalej.

Własny generał gracza ma numer `OWN`, za ósemką z gry, i pojawia się w `GENERALS` dopiero, gdy ktoś go zrobi. Dlatego w każdej minigrze:

- rywali dobiera `rivals(general, ilu)`, a nie lista wszystkich generałów,
- kwestii i nagrań szuka się po `voiceOf(general)`, a nie po nazwisku, bo własny generał głos pożycza,
- nazwisko i państwo wchodzą do HTML tylko przez `plain(...)`, bo wpisuje je gracz,
- przed każdą partią `world.reset()` woła `art.refresh()`, bo generał mógł się przebrać.

Dwie reguły, których trzeba pilnować:

- **Symulacja nie zna przeglądarki.** Dostaje stan i rozkazy graczy i przesuwa mecz o jeden tick. Interfejs tylko czyta stan. Pilnuje tego osobny `tsconfig.sim.json`, bez typów DOM.
- **Symulacja jest powtarzalna.** To samo ziarno i te same rozkazy dają ten sam mecz. Dlatego nie ma w niej `Math.random`, `Date`, potęgowania ani funkcji typu `Math.sin`, które mogą dawać różne wyniki w różnych przeglądarkach. `Math.sqrt` jest w porządku. Pilnuje tego test.

Dzięki temu balans sprawdzamy bez przeglądarki, a granie przez internet nie będzie wymagało przepisywania zasad.

## Sprawdzanie pracy

- Zmiana zasad albo liczb: `npm test` oraz `npm run sim` przed zmianą i po niej. Podaj, co się zmieniło.
- „Pół na pół" mierzymy przez `--first hard`: lepszy gracz powinien wygrywać mniej więcej 50–65% meczów.
- Zmiana w interfejsie: użyj skilla `verify` i obejrzyj zrzuty.
- Naprawa błędu: najpierw test, który go odtwarza.

## Język

Dokumentacja, teksty w grze i commity po polsku. Nazwy w kodzie po angielsku.
