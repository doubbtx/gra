# Przekazanie projektu

Dla AI, które przejmuje pracę nad grą „Za dużo generałów”. Stan na 28 grudnia 2026. Tu jest to, czego nie widać w kodzie. Zasady i budowa są w `CLAUDE.md`, a lista zadań w `TODO.md`.

## Od czego zacząć

1. Przeczytaj ten plik, `TODO.md` i `CLAUDE.md`. Resztę otwieraj dopiero, gdy jest potrzebna: każda minigra ma własny `CLAUDE.md` w swoim katalogu.
2. Sprawdź, czy autor napisał coś po graniu. To ma pierwszeństwo.
3. Sprawdź, czy na gałęzi `dzwieki` są nowe nagrania: `git fetch origin dzwieki`, potem `git log origin/dzwieki -3`. Jeśli są, włóż je według „Podłączania nowych nagrań” na końcu tego pliku.

## Gdzie co jest

| Co | Gdzie |
|---|---|
| Gra | https://doubbtx.github.io/gra/ |
| Repozytorium (publiczne) | https://github.com/doubbtx/gra |
| Gałąź, na której się pracuje, zarazem główna | `claude/practical-edison-0s1scz` |
| Serwer pokoi | `gra-pokoje-7jlk` na Renderze, darmowy plan, `wss://gra-pokoje-7jlk.onrender.com` |
| Zasady projektu i polecenia | `CLAUDE.md` |
| Opis minigry, pomiar i co mówi o niej autor | `src/<minigra>/CLAUDE.md` |
| Jak zrobić nową minigrę | `MINIGAME.md` |
| Co jest ustalone | `PRODUCT.md` |
| Wygląd, humor, dźwięk | `DESIGN.md` |
| Projekty tego, co przed nami, i co odpadło | `IDEAS.md` |
| Bezpieczeństwo i o co trzeba najpierw zapytać | `SECURITY.md` |
| Zamówienie na dźwięki | `audio/` |

Inne gałęzie zostaw w spokoju. `dzwieki` należy do osoby od dźwięku i leżą tam surowe nagrania. `claude/bold-dirac-2gpsam` to Nocna warta, minigra w stylu Vampire Survivors, której autor jeszcze nie obejrzał. `claude/blissful-mayer-rmgtid` to stara gałąź innego czatu.

## Co jest zrobione

Gra działa od początku do końca: menu, przebieralnia, pokój z linkiem i nickami, mapa co wojnę inna, losowanie, 26 minigier, Wielka wojna na mapie (pieniądze, budynki, wojsko, tajne rozkazy i zadania), sklepy i apel z medalami w 3D. Wszystko działa z botami i ze znajomymi. Nagrania z Etapów 1–10 są w grze, poza tymi, które autor kazał wyrzucić (`retired` w `docs/audio/files.csv`).

**Nowy wygląd jest skończony** (28 grudnia) i autor powiedział, że wygląda super. Nie wracaj do paneli z boku ani do pigułek. Zasady są trzy: obraz zajmuje cały ekran, na nim leżą rzeczy ze stołu sztabu (zdjęcia, kartki, pieczątki), a główny przycisk jest zawsze w prawym dolnym rogu, powrót w lewym górnym. Menu, pokój, przebieralnia, mapa, karta minigry, pauza, podium i apel już tak wyglądają.

**Główną platformą jest PC z myszą i klawiaturą.** Telefon służy do podglądu. Przed zmianami przeczytaj właściwą kartę w [audycie UI na PC](UI-PC.md). Uwagi ze zrzutów rozmowy są już przekazane. Zachowaj kolejność zatwierdzonych prac.

## Jak pracować z autorem

- Pisze po polsku, krótko i z telefonu. Odpowiadaj po polsku, krótko i prostymi słowami, bez żargonu. Nie zna się na kodzie i nie musi. Używaj form neutralnych: „zrobione”, „można”, a nie „zrobiłeś”.
- **„Tylko uporządkuj”, „Tylko poukładaj”:** zapisz uwagi w `IDEAS.md`, oceń je i zaproponuj, ale niczego nie wdrażaj, dopóki nie padnie „działaj”, „dawaj” albo „git”.
- **Chce, żeby podważać jego pomysły.** Gdy coś jest słabe, powiedz to wprost i daj lepszą wersję.
- Drobne decyzje podejmuj bez pytania. Pytaj o pieniądze, nowe usługi i duże zmiany w rozgrywce.
- Po graniu opisuje wrażenia, a nie przyczyny. „Nie czuję frajdy” zwykle znaczy, że jest za mało decyzji albo za mało przeszkadzania innym.
- Lubi rywalizację, przeszkadzanie sobie nawzajem, umiejętności, które trzeba wyćwiczyć, i dużą różnorodność, żeby każdy miał w czym wygrać.
- Każdy skończony kawałek od razu wypuszczaj. Autor testuje na stronie, a nie u siebie. Gdy znajomi grają, autor mówi, żeby poczekać: wtedy wypychaj z `[skip ci]` w treści commitu (strona się nie podmieni) i nie wdrażaj serwera. Strona i serwer muszą mieć te same zasady, więc zawsze idą razem.

## Czego nie robić

- **Nie generuj dźwięków ani głosów.** Robi je ktoś inny na zamówienie z `docs/audio/`. Proste sygnały z syntezatora w kodzie są w porządku. Gdy brakuje nagrania, użyj któregoś z istniejących (`src/ui/effects.json`) albo dopisz je do zamówienia.
- **Żadnych dymków ani napisów z tym, co mówią generałowie.** Autor kazał je usunąć wszędzie.
- Nie dopisuj nowych przekleństw i kwestii generałów. Te, które są, autor sam wybrał. Instrukcje i napisy w grze możesz pisać.
- Nie używaj prawdziwych osób, katastrof ani wyzwisk za pochodzenie, wiarę czy orientację. Nie podrabiaj głosów prawdziwych ludzi.
- Nie zmieniaj planu, limitów ani ustawień na Renderze i nie podawaj karty. Innych usług na tym koncie nie dotykaj.
- Nie dodawaj obcych skryptów, kont, zbierania danych ani płatności. Repozytorium jest publiczne, więc nie wkładaj do niego haseł ani danych autora.
- Nie otwieraj pull requestów, jeśli autor o nie nie prosi. Nie wypychaj na siłę.

## Praca krok po kroku

1. `git pull`, potem `npm ci`. Potrzebny jest Node 22.18 albo nowszy.
2. Przeczytaj `src/<minigra>/CLAUDE.md`. Mówi, jak jest zbudowana, czego chce autor i jakie pomiary zrobić po zmianie.
3. Zmierz stan przed zmianą, na przykład `npm run sim:downhill -- --games 100 --first hard`.
4. Zmień zasady i dane, potem widok, a na końcu teksty. Błąd najpierw odtwórz testem.
5. Zmierz jeszcze raz.
6. Obejrzyj zrzuty. Serwer do pracy to `npm run dev`, a zrzuty z wybranych sekund robi `scripts/shots.cjs` (opis jest w pliku). Umie też ustawić scenę, na przykład postawić gracza przy karabinie.
7. `bash scripts/check-all.sh`. Ma być 0 błędów w typach i 0 niezdanych testów.
8. Przejdź całą pętlę według `.claude/skills/verify/SKILL.md`: `npm run build`, `npx vite preview --port 5199 --strictPort`, a potem `node .claude/skills/verify/whole.cjs /tmp/zrzuty http://localhost:5199/ "Na pełnej petardzie" quit`. Lista `błędy` ma być pusta.
9. Popraw `src/<minigra>/CLAUDE.md`, razem z ostatnim wynikiem pomiaru, i stan w `TODO.md`. Skończony projekt usuń z `IDEAS.md`.
10. Zapisz zmianę po polsku. Pierwsza linia mówi, co się zmieniło dla gracza.
11. Wypchnij i wdróż, tak jak niżej.

Playwright nie jest w zależnościach gry. Jeśli go nie masz, zainstaluj go poza repozytorium i wskaż przez `NODE_PATH`.

## Wypuszczanie wersji

**Strona:** każde wypchnięcie na główną gałąź samo buduje i wystawia grę. Trwa to około dwóch i pół minuty. Gdy testy padną, zostaje poprzednia wersja. Stan widać w zakładce Actions w repozytorium.

**Serwer pokoi:** nie aktualizuje się sam. Jeśli zmiana dotknęła `src/**/net`, `src/**/sim`, `src/**/data` albo `server/`, trzeba go wdrożyć, bo inaczej strona i serwer mają różne zasady i **nikt nie wejdzie do pokoju**.

1. Najpierw sprawdź, czy ktoś nie gra, bo wdrożenie zrywa partie. Pusty serwer zużywa około 0,01 procesora, a w czasie meczu 0,02–0,04.
2. Masz dostęp do Rendera: uruchom wdrożenie usługi `gra-pokoje-7jlk` i poczekaj na stan `live`, około 40 sekund.
3. Nie masz dostępu: poproś autora, żeby na Renderze otworzyć `gra-pokoje-7jlk`, wybrać „Manual Deploy” i „Deploy latest commit”.

Po kwadransie bez gry serwer zasypia i budzi się około minuty. To normalne na darmowym planie. Zużycie za grudzień jest poniżej jednego procenta limitu transferu.

## Na czym już się potknęliśmy

- **Losowość i sinusy w symulacji.** `Math.random`, `Date`, `Math.sin` i potęgowanie w `sim` psują granie przez internet. Pilnuje tego test. Zamiast sinusa jest `wave`, na przykład w `src/snipers/sim/flight.ts`.
- **`round.state` to ciągle ten sam obiekt.** Jeśli chcesz porównać z poprzednim tickiem, zapisz potrzebne liczby osobno.
- **Test nie może wczytać modułu, który importuje CSS** albo od razu woła `matchMedia`.
- **Górna belka** nie może być całkiem kryjąca, bo Chrome bez karty graficznej ucina wtedy dół obrazu.
- **Generał gracza** (`OWN`) pojawia się dopiero, gdy ktoś go zrobi. Rywali bierz z `rivals(...)`, a nazwisko wkładaj do HTML tylko przez `plain(...)`.
- **Listy map** (`src/campaign/data/maps.ts`) i **spisów nagrań** (`clips.json`, `effects.json`) nie zmienia się ręcznie. Robią je skrypty. Wyjątek: wolno usunąć cały wiersz z mapą, na której któraś stolica wygrywa za często.
- **Zasady wojny zmieniają równość stolic.** Po zmianie sił, startu albo dochodu sprawdź kilka map przez `sim:campaign -- --map`, bo lista była mierzona na obecnych liczbach.
- **Słowa Dyktanda** mają stałą kolejność, bo numer słowa to numer nagrania.
- **Boty trafiają lepiej niż ludzie.** Boty znają liczby, a człowiek musi zobaczyć. Jeśli autor mówi, że czegoś nie widać, pomiar tego nie pokaże.
- **Pomiary z małej liczby partii kłamią.** Przy 60 partiach wynik skacze o kilka punktów procentowych w obie strony. Bierz co najmniej 200, najlepiej na kilku ziarnach naraz.
- **Apel można przerwać w każdej chwili,** bo w pokoju ktoś może ruszyć dalej w połowie. Dlatego w `src/campaign/ui/ceremony.ts` po każdym `await` sprawdza się `running()`, a `Hall.stop()` kończy wszystkie czekające animacje. Bez tego gra się zawieszała albo grała dźwięki po fakcie.
- **Przeglądarka trzyma naraz kilkanaście obrazów 3D.** Nowy widok ma się usypiać i budzić tak jak reszta (`rouse` w `src/game/main.ts`), inaczej starsze znikają.
- **Klasy z arkusza mapy działają także na apelu i w menu**, bo to jedna strona. Nowe zaczynaj od nazwy swojego ekranu, na przykład `.apel` albo `.scene`.
- **Osobny serwer na porcie 8787** trzeba uruchomić ponownie po zmianie zasad, bo strona i serwer porównują numer zasad.
- Dwa podobne przyciski w tym samym miejscu i dwa znaczenia jednego klawisza mylą graczy. Klawisz ma być napisany na karcie z zasadami i na ekranie wtedy, gdy jest potrzebny.

## Dźwięki

**Etapy 11–21 są zamówione.** 1 stycznia 2027 autor poprosił, żeby drugi czat Claude nagrał przez ElevenLabs wszystko, czego brakuje. To 1419 plików. Polecenie i sposób pracy są w `docs/audio/PROMPT.md`. Gdy przyjdą na gałąź `dzwieki`, podłącz je tak, jak niżej.

**Etap 11 czeka na nagrania.** W `docs/audio/VOICES.md` i `files.csv` jest 45 nowych kwestii. Przed pakowaniem dopisz je do odpowiednich list w grze i przypisz do zdarzeń. Skrypt pomija teksty spoza list. Po pakowaniu sprawdź wszystkie 45 par głos–tekst, zachowaj wykluczenia `retired` i sprawdź w grze, czy nie wracają te same żarty w kolejnych minigrach.

**Etap 12 czeka na nagrania.** W `docs/audio/EFFECTS.md` i `files.csv` są 22 rodzaje efektów do dziewięciu minigier (46 plików). Po dostawie spakuj je razem z poprzednimi etapami. Podłącz je w odpowiednich `ui/sound.ts`. W Dwupłatowcach własny strzał ma wywołać jedno `plane_single` zamiast serii `plane_gun`. Serie zachowaj dla rywali. Bliskie przeloty samolotów i pocisków wykrywaj po stronie dźwięku, raz na przelot. `plane_cool` ma sygnalizować odblokowanie karabinu. W bombie `bomb_done` zastępuje pieczątkę, a `bomb_latch` odgłos bramy. Sprawdź w przeglądarce po podłączeniu.

**Etap 13 czeka na nagrania.** To 55 plików do Nadgenerałów i 28 do Ostatniego gwoździa. W Nadgenerałach każda moc gra teraz pożyczony dźwięk: spis jest w `CASTS` w `src/heroes/ui/sound.ts`, więc po spakowaniu wystarczy podmienić tam nazwy.

**Etapy 16–21 czekają na nagrania.** Opis odgłosów, teł i muzyki jest w `docs/audio/EFEKTY-16.md`, a głosów w `docs/audio/GLOSY-19.md`. Przy podłączaniu:

- **Podziel paczkę odgłosów.** Teraz wszystkie są w jednym pliku, rozpakowanym do pamięci. Po dołożeniu kilkuset byłoby to około 229 MB (dziś 94). Niech `pack-effects.ts` zrobi jedną paczkę wspólną i po jednej na minigrę, dociąganą przy jej otwarciu.
- **Wykończenia w Nadgenerałach** składa `BEATS` w `src/heroes/ui/ends.ts`. Wystarczy podmienić tam nazwy na `gore_…`.
- **Halinka (etap 19):** dopisz kwestie do `src/data/narrator.ts` razem z chwilą, w której je mówi. Kwestie o torcie w `vip` i `vipSwap` są nieaktualne i zastępują je nowe.
- **Nowi generałowie (etap 20):** ich kwestie idą do `OWN_LINES` w `src/data/voices.ts`, a pole `voice` w `src/data/generals.ts` znika. Autor mógł coś skreślić, więc dopisz tylko to, co ma nagranie.
- **Odgłosy bez słów** mają w `files.csv` rodzaj `grunt`. Skrypty go jeszcze nie znają.
- **Muzyka:** daj osobny suwak i puszczaj ją cicho. Gra nie ma reklam ani opłat, a na tym opiera się licencja.

Zamówienie jest w `docs/audio/`: `PROMPT.md` to polecenie dla czatu od dźwięku razem z ustawieniem ElevenLabs, `VOICES.md` głosy, `EFFECTS.md` i `EFEKTY-16.md` odgłosy, `GLOSY-19.md` nowe głosy, a `files.csv` lista plików. Nagrania trafiają na gałąź `dzwieki`, do katalogu `audio/`. Do gry wkłada je `node scripts/pack-voices.ts <katalog>` i `node scripts/pack-effects.ts <katalog>`. Do głównej gałęzi idą tylko spakowane pliki z `public/`, a nie surowe WAV-y. Etapy 1–10 są włożone do gry (dzwieki 6d83230).

### Podłączanie nowych nagrań

1. Wypakuj nagrania poza repozytorium, na przykład `git archive origin/dzwieki audio | tar -x -C /tmp/nagrania`. Skrypty robią wszystko od nowa, więc katalog musi mieć **komplet od Etapu 1**, a nie same nowe pliki.
2. `node scripts/pack-effects.ts /tmp/nagrania/audio`, a dla głosów `pack-voices.ts`. Potrzebny jest `ffmpeg`.
3. Podmień nazwy w kodzie według zamówienia. `effect('nazwa')` bierze nazwę bez numeru i `.wav`. Pętlę gra `hum`, a tło pole `scene`. `test/effects.test.ts` pilnuje, żeby kod nie prosił o coś, czego nie ma w `src/ui/effects.json`, więc podmieniaj tylko to, co już nagrane.
4. Posłuchaj w grze. Pożyczone dźwięki mają często zmienioną wysokość (`rate`) i głośność dobraną pod siebie: przy nowych zacznij od `rate` 1 i głośności około 0,7.
5. Zmiana w `ui` nie wymaga wdrożenia serwera. Zmiana w `data/words.ts` już tak.

Etapy 1–10 są już podłączone. Tabele, co czym podmieniono, są w historii tego pliku.

Zwykłe kwestie Halinki dopisuje się w `src/data/narrator.ts`, a ogłasza przez `announcer.say(...)`, tak jak w Warsztacie. Dyktando używa 220 nagrań, a zmiana puli wymaga wdrożenia serwera.
