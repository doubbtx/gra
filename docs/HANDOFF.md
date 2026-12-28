# Przekazanie projektu

Dla AI, które przejmuje pracę nad grą „Za dużo generałów”. Stan na 28 grudnia 2026. Tu jest to, czego nie widać w kodzie. Zasady i budowa są w `CLAUDE.md`, a lista zadań w `TODO.md`.

## Gdzie co jest

| Co | Gdzie |
|---|---|
| Gra | https://doubbtx.github.io/gra/ |
| Repozytorium (publiczne) | https://github.com/doubbtx/gra |
| Gałąź, na której się pracuje, zarazem główna | `claude/practical-edison-0s1scz` |
| Serwer pokoi | `gra-pokoje-7jlk` na Renderze, darmowy plan, `wss://gra-pokoje-7jlk.onrender.com` |
| Zasady projektu, polecenia, opis każdej minigry | `CLAUDE.md` |
| Co jest ustalone | `PRODUCT.md` |
| Wygląd, humor, dźwięk | `DESIGN.md` |
| Pomysły z oceną i uwagi autora po graniu | `IDEAS.md` |
| Bezpieczeństwo i o co trzeba najpierw zapytać | `SECURITY.md` |
| Zamówienie na dźwięki | `audio/` |

Inne gałęzie zostaw w spokoju. `dzwieki` należy do osoby od dźwięku i leżą tam surowe nagrania. `claude/bold-dirac-2gpsam` to Nocna warta, minigra w stylu Vampire Survivors, której autor jeszcze nie obejrzał. `claude/blissful-mayer-rmgtid` to stara gałąź innego czatu.

## Co jest zrobione

Gra działa od początku do końca: menu, przebieralnia, pokój z linkiem i nickami, mapa co wojnę inna, losowanie, dwadzieścia minigier, Wielka wojna na mapie (pieniądze, budynki, wojsko, tajne rozkazy i zadania), sklepy i apel z medalami. Wszystko działa z botami i ze znajomymi. Głosy, odgłosy i muzyka są nagrane.

Na telefonie da się grać w poziomie, ale autor powiedział: **nie zajmować się telefonem w ogóle**. Zostaje, jak jest. Sprawdzasz tylko na komputerze.

## Jak pracować z autorem

- Pisze po polsku, krótko i z telefonu. Odpowiadaj po polsku, krótko i prostymi słowami, bez żargonu. Nie zna się na kodzie i nie musi. Używaj form neutralnych: „zrobione”, „można”, a nie „zrobiłeś”.
- **„Tylko uporządkuj”, „Tylko poukładaj”:** zapisz uwagi w `IDEAS.md`, oceń je i zaproponuj, ale niczego nie wdrażaj, dopóki nie padnie „działaj”, „dawaj” albo „git”.
- **Chce, żeby podważać jego pomysły.** Gdy coś jest słabe, powiedz to wprost i daj lepszą wersję.
- Drobne decyzje podejmuj bez pytania. Pytaj o pieniądze, nowe usługi i duże zmiany w rozgrywce.
- Po graniu opisuje wrażenia, a nie przyczyny. „Nie czuję frajdy” zwykle znaczy, że jest za mało decyzji albo za mało przeszkadzania innym.
- Lubi rywalizację, przeszkadzanie sobie nawzajem, umiejętności, które trzeba wyćwiczyć, i dużą różnorodność, żeby każdy miał w czym wygrać.
- Każdy skończony kawałek od razu wypuszczaj. Autor testuje na stronie, a nie u siebie.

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
2. Przeczytaj w `CLAUDE.md` akapit o minigrze, którą zmieniasz. Mówi, jakie pomiary zrobić po zmianie.
3. Zmierz stan przed zmianą, na przykład `npm run sim:trap-run -- --games 100 --first hard`.
4. Zmień zasady i dane, potem widok, a na końcu teksty. Błąd najpierw odtwórz testem.
5. Zmierz jeszcze raz.
6. Obejrzyj zrzuty. Serwer do pracy to `npm run dev`, a zrzuty z wybranych sekund robi `scripts/shots.cjs` (opis jest w pliku). Umie też ustawić scenę, na przykład postawić gracza przy karabinie.
7. `bash scripts/check-all.sh`. Ma być 0 błędów w typach i 0 niezdanych testów. Dziś testów jest 521.
8. Przejdź całą pętlę według `.claude/skills/verify/SKILL.md`: `npm run build`, `npx vite preview --port 5199 --strictPort`, a potem `node .claude/skills/verify/whole.cjs /tmp/zrzuty http://localhost:5199/ "Tor pułapek" quit`. Lista `błędy` ma być pusta.
9. Popraw dokumentację: akapit w `CLAUDE.md`, stan w `IDEAS.md` i `TODO.md`.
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

## Nowa minigra: wszystkie miejsca do zmiany

Najłatwiej wzorować się na Desancie (`src/airdrop/`). Menu, pauzę, wyniki i pętlę ma gotowe `openShell` z `src/game/shell.ts`, więc zostają zasady, świat i własne napisy. Karta, pauza i podium są jedne dla wszystkich (`src/ui/cards.ts`), więc nie rób własnych.

1. `src/<nazwa>/data/`: liczby, teksty (`texts.ts`), boty (`bots.ts`).
2. `src/<nazwa>/sim/`: zasady, boty i `online.ts`, czyli zasady dla sieci z `tally` i `outfit`.
3. `src/<nazwa>/ui/`: `main.ts` z funkcją typu `OpenMinigame`, świat, napisy, sterowanie, dźwięk.
4. `<nazwa>/index.html` i wpis w `scripts/build.ts`.
5. `src/net/games.ts`: zasady dla serwera.
6. `src/campaign/data/minigames.ts`: nazwa, opis i `kind`, czyli rodzaj, którego pilnuje losowanie. Do tego jedno zdanie na kartę w `PITCH` (`src/campaign/data/texts.ts`) i zdjęcie `public/photos/<klucz>.webp`: scenę i kadr dopisz w `scripts/photos.sh`.
7. `src/campaign/data/shop.ts`: rzecz do kupienia.
8. `src/game/main.ts`: otwieranie.
9. `src/ui/pads.ts`: przyciski na telefon. Z tego spisu korzysta też karta z zasadami i strona samej minigry, więc dopisz najprostszy układ.
10. `src/data/narrator.ts` i `src/ui/announcer.ts`: zapowiedzi pani Halinki, tylko z nagranych kwestii.
11. `scripts/simulate-<nazwa>.ts` i polecenie w `package.json`.
12. `test/<nazwa>.test.ts`, a do tego spis w `test/net.test.ts` i `test/wardrobe.test.ts`.
13. Akapity w `CLAUDE.md` i `IDEAS.md`.

Dobra minigra trwa około 90 sekund, wszyscy grają naraz, da się w niej przeszkadzać, a lepszy gracz wygrywa mniej więcej 50–65% partii. Głupia strategia (stanie w miejscu, klikanie byle czego, ciągłe skakanie) ma wyraźnie przegrywać. Dlatego każdy pomiar ma takie głupie boty.

## Balans: ostatnie pomiary

Procent partii, które wygrywa lepszy bot (`--first hard`) z siedmioma zwykłymi. Po równo byłoby 12,5%.

| Minigra | Lepszy wygrywa | Uwagi |
|---|---|---|
| VIP | 47% (60% w pięć osób) | obrona 4,4 i atak 3,7 punktu na osobę i rundę |
| Warsztat | 60% | kto nigdy nie kradnie, wygrywa 4% |
| Desant | 59% | kto za bardzo ryzykuje, wygrywa 19%, kto nie przejmuje się gęsiami, 6%, a kto otwiera wysoko, ani razu |
| Kapral patrzy | 48% (62% w pięć osób) | kto nie patrzy na kaprala albo ciągle się skrada, wygrywa około 1% |
| Chowany w graty | 33% (37% w pięć osób) | kto stoi w miejscu, nie wygrywa ani razu, a kto strzela na oślep, wygrywa 3% |
| Przetarg | 52% (49% w pięć osób) | kto nie patrzy na własną wskazówkę, wygrywa 5%, a kto nie licytuje, ani razu |
| Enigma | 59% | |
| Przemyt | 49% | nagroda za kontrolę musi być niższa od kary |
| Zawody snajperskie | 49% (58% w pięć osób) | |
| Tor pułapek | 36% | dużo zależy od tego, kto kiedy siedzi w wieży. Trafienie z karabinu w jednym biegu na cztery |
| Zamiana | 54–60% | kto nie rzuca czapką, wygrywa 6% |
| Rajd | 52–60% w pięć i sześć osób | |

Mapa: samodzielny lider po trzech rundach wygrywa 24% wojen w osiem osób, a gracz, który wygrywa 47% minigier (`--first 6`), 74%. Style `--style idle`, `peaceful` i `builder` mają nie wygrywać, a `warlord` nie może wygrywać częściej niż zwykły bot.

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
- **Osobny serwer na porcie 8787** trzeba uruchomić ponownie po zmianie zasad, bo strona i serwer porównują numer zasad.
- Dwa podobne przyciski w tym samym miejscu i dwa znaczenia jednego klawisza mylą graczy. Klawisz ma być napisany na karcie z zasadami i na ekranie wtedy, gdy jest potrzebny.

## Dźwięki

Zamówienie jest w `docs/audio/`: `PROMPT.md` to gotowe polecenie dla AI od dźwięku, `VOICES.md` głosy, `EFFECTS.md` odgłosy, a `files.csv` lista plików. Nagrania trafiają na gałąź `dzwieki`, do katalogu `audio/`. Do gry wkłada je `node scripts/pack-voices.ts <katalog>` i `node scripts/pack-effects.ts <katalog>`. Do głównej gałęzi idą tylko spakowane pliki z `public/`, a nie surowe WAV-y. Etapy 1–6 są nagrane i włożone.
