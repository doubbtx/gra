# Przekazanie projektu

Dla AI, które przejmuje pracę nad grą „Za dużo generałów”. Stan na 28 grudnia 2026. Tu jest to, czego nie widać w kodzie. Zasady i budowa są w `CLAUDE.md`, a lista zadań w `TODO.md`.

## Od czego zacząć

1. Przeczytaj ten plik, `TODO.md` i `CLAUDE.md`. Resztę otwieraj dopiero, gdy jest potrzebna.
2. Sprawdź, czy autor napisał coś po graniu. To ma pierwszeństwo.
3. Sprawdź, czy na gałęzi `dzwieki` są nowe nagrania: `git fetch origin dzwieki`, potem `git log origin/dzwieki -3`. Jeśli są, włóż je według „Podłączania nowych nagrań” na końcu tego pliku.
4. Kłamca, Rozbrajanie bomby i Dwupłatowce są już w grze. Sprawdź uwagi po graniu i następne zadania w `TODO.md`.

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

Gra działa od początku do końca: menu, przebieralnia, pokój z linkiem i nickami, mapa co wojnę inna, losowanie, 23 minigry, Wielka wojna na mapie (pieniądze, budynki, wojsko, tajne rozkazy i zadania), sklepy i apel z medalami w 3D. Wszystko działa z botami i ze znajomymi. Głosy, odgłosy i muzyka z Etapów 1–6 są nagrane, a nowsze minigry i ekrany grają pożyczonymi.

**Nowy wygląd jest skończony** (28 grudnia) i autor powiedział, że wygląda super. Nie wracaj do paneli z boku ani do pigułek. Zasady są trzy: obraz zajmuje cały ekran, na nim leżą rzeczy ze stołu sztabu (zdjęcia, kartki, pieczątki), a główny przycisk jest zawsze w prawym dolnym rogu, powrót w lewym górnym. Menu, pokój, przebieralnia, mapa, karta minigry, pauza, podium i apel już tak wyglądają.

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
7. `bash scripts/check-all.sh`. Ma być 0 błędów w typach i 0 niezdanych testów.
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
12. `test/<nazwa>.test.ts`, a do tego spis w `test/net.test.ts` i `test/wardrobe.test.ts`. Zakupy sprawdzą się same w `test/kits-*.test.ts`.
13. Akapity w `CLAUDE.md` i `IDEAS.md`.

Dobra minigra trwa około 90 sekund, wszyscy grają naraz, da się w niej przeszkadzać, a lepszy gracz wygrywa mniej więcej 50–65% partii. Głupia strategia (stanie w miejscu, klikanie byle czego, ciągłe skakanie) ma wyraźnie przegrywać. Dlatego każdy pomiar ma takie głupie boty.

## Balans: ostatnie pomiary

Procent partii, które wygrywa lepszy bot (`--first hard`) z siedmioma zwykłymi. Po równo byłoby 12,5%.

| Minigra | Lepszy wygrywa | Uwagi |
|---|---|---|
| Kłamca | 47% (36% w trzy osoby, przy równych 33%) | kto kłamie, kiedy się da, wygrywa 49%, kto kłamie tylko z musu, 40%, kto sprawdza prawie każdego, 37%, a na oślep, 24% |
| Rozbrajanie bomby | 54% (64% w pięć osób, przy równych 20%) | klikanie byle czego 1%, bez czytania wyjątków 43%, bez psikusów 50%, psikusy jednego rodzaju 60–70% przy ostatnim wspólnym pomiarze, w którym zwykły `hard` miał 66% |
| Dwupłatowce | 44% (po równo 13%) | lot prosto, w kółko albo w chmurze 0%, bez strzelania 0%, spust bez przerwy 35%, bez uników 45% |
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
- **Apel można przerwać w każdej chwili,** bo w pokoju ktoś może ruszyć dalej w połowie. Dlatego w `src/campaign/ui/ceremony.ts` po każdym `await` sprawdza się `running()`, a `Hall.stop()` kończy wszystkie czekające animacje. Bez tego gra się zawieszała albo grała dźwięki po fakcie.
- **Przeglądarka trzyma naraz kilkanaście obrazów 3D.** Nowy widok ma się usypiać i budzić tak jak reszta (`rouse` w `src/game/main.ts`), inaczej starsze znikają.
- **Klasy z arkusza mapy działają także na apelu i w menu**, bo to jedna strona. Nowe zaczynaj od nazwy swojego ekranu, na przykład `.apel` albo `.scene`.
- **Osobny serwer na porcie 8787** trzeba uruchomić ponownie po zmianie zasad, bo strona i serwer porównują numer zasad.
- Dwa podobne przyciski w tym samym miejscu i dwa znaczenia jednego klawisza mylą graczy. Klawisz ma być napisany na karcie z zasadami i na ekranie wtedy, gdy jest potrzebny.

## Dźwięki

**Etap 11 czeka na nagrania.** W `docs/audio/VOICES.md` i `files.csv` jest 45 nowych kwestii. Przed pakowaniem dopisz je do odpowiednich list w grze i przypisz do zdarzeń. Skrypt pomija teksty spoza list. Po pakowaniu sprawdź wszystkie 45 par głos–tekst, zachowaj wykluczenia `retired` i sprawdź w grze, czy nie wracają te same żarty w kolejnych minigrach.

**Etap 12 czeka na nagrania.** W `docs/audio/EFFECTS.md` i `files.csv` są 23 rodzaje efektów do dziewięciu minigier (48 plików). Po dostawie spakuj je razem z poprzednimi etapami. Podłącz je w odpowiednich `ui/sound.ts`. W Dwupłatowcach własny strzał ma wywołać jedno `plane_single` zamiast serii `plane_gun`. Serie zachowaj dla rywali. Bliskie przeloty samolotów i pocisków wykrywaj po stronie dźwięku, raz na przelot. `plane_cool` ma sygnalizować odblokowanie karabinu. W bombie `bomb_done` zastępuje pieczątkę, a `bomb_latch` odgłos bramy. Sprawdź w przeglądarce po podłączeniu.

Zamówienie jest w `docs/audio/`: `PROMPT.md` to gotowe polecenie dla AI od dźwięku, `VOICES.md` głosy, `EFFECTS.md` odgłosy, a `files.csv` lista plików. Nagrania trafiają na gałąź `dzwieki`, do katalogu `audio/`. Do gry wkłada je `node scripts/pack-voices.ts <katalog>` i `node scripts/pack-effects.ts <katalog>`. Do głównej gałęzi idą tylko spakowane pliki z `public/`, a nie surowe WAV-y. Etapy 1–10 są włożone do gry (dzwieki 6d83230).

### Podłączanie nowych nagrań

1. Wypakuj nagrania poza repozytorium, na przykład `git archive origin/dzwieki audio | tar -x -C /tmp/nagrania`. Skrypty robią wszystko od nowa, więc katalog musi mieć **komplet od Etapu 1**, a nie same nowe pliki.
2. `node scripts/pack-effects.ts /tmp/nagrania/audio`, a dla głosów `pack-voices.ts`. Potrzebny jest `ffmpeg`.
3. Podmień nazwy w kodzie według tabel niżej. `effect('nazwa')` bierze nazwę bez numeru i `.wav`. Pętlę gra `hum`, a tło pole `scene`. `test/effects.test.ts` pilnuje, żeby kod nie prosił o coś, czego nie ma w `src/ui/effects.json`, więc podmieniaj tylko to, co już nagrane.
4. Posłuchaj w grze. Pożyczone dźwięki mają często zmienioną wysokość (`rate`) i głośność dobraną pod siebie: przy nowych zacznij od `rate` 1 i głośności około 0,7.
5. Zmiana w `ui` nie wymaga wdrożenia serwera. Zmiana w `data/words.ts` już tak.

**Etap 7** (`sound.ts` w katalogu minigry):

| Gdzie | Dziś gra | Nowe |
|---|---|---|
| Desant, skok | `whoosh_heavy` | `plane_jump` |
| Desant, spadochron | `cloth_rip` i `whoosh_heavy` | `chute_open` |
| Desant, cudza linka | `gun_spring` | `chute_yank` |
| Desant, puszka | `magnet_clink` | `can_grab` |
| Desant, lądowanie i dziura | `land`, a przy dziurze `ditch_land` i `kettle_bong` | `chute_land`, `ground_hole` |
| Desant, samolot i tło | `engine_truck`, `amb_meadow` | `plane_fly`, `amb_sky` |
| Przetarg, młotek | `hammer_slam` | `gavel` |
| Przetarg, tabliczka | `paper_pull`, `exam_card` | `paddle_up`, `paddle_down` |
| Przetarg, cena | `tick` | `price_tick` |
| Przetarg, but | `hat_throw`, `helmet_bonk` | `boot_throw`, `boot_hit` |
| Przetarg, szept | `breath_out` | `whisper` |
| Przetarg, skrzynia | `crate_drop`, `crate_steal` | `crate_nails` tuż przed otwarciem, `crate_burst` |
| Przetarg, zakup i tło | `exam_right`, `exam_wrong`, `amb_store` | `profit`, `loss`, `amb_depot` |
| Kapral, chrząknięcie przed odwróceniem | syntezator, w `turn` | `corporal_grunt` |
| Kapral, latarka i gazeta | `gun_empty`, `paper_pull` | `torch_on`, `paper_back` |
| Kapral, wpadka i wiadro | `whistle`, `kettle_bong` | `whistle_caught`, `bucket_clang` |
| Kapral, skrzynki | `bottle_shake` w biegu, `crate_drop` | `bottles_run`, `bottles_set` |
| Kapral, hamowanie, kara i tło | nic, nic, `amb_yard` | `skid`, `pushup`, `amb_night` |
| Mapa: budowa, marsz, bitwa (`src/campaign/ui/sound.ts`) | `hammer_slam`, `march`, `rifle` z `shot_far` | `map_build`, `map_march`, `map_battle` |
| VIP, zamiana ubrań | `cloth_rip` | `coat_swap` |
| Apel, kolejna warstwa stosu | patrz `hall.raise` w `ceremony.ts` | `podium_thud`, gdy warstwa staje na miejscu |

**Etap 9:**

| Gdzie | Dziś gra | Nowe |
|---|---|---|
| Desant, gęganie (`honk`, `flock`) | syntezator | `goose_honk`, z daleka `goose_flock` |
| Desant, gęś na plecach | `honk` i `hiccup` | `goose_grab`, `goose_peck`, przy strąceniu `goose_off` |
| Desant, spadochron z gęsią | jak bez gęsi | `chute_goose` |
| Chowany, zamiana i wyskok z grata | `cloth_rip` | `prop_change`, `prop_out` |
| Chowany, gwizd | syntezator | `cheeky_whistle` |
| Chowany, odgłosy zdradzające (`SLIPS`) | czkawka, brzuch i inne | dopisz `hide_sneeze`, `hide_giggle`, `hide_fart`, a wyrzuć te najmniej podobne do człowieka |
| Chowany, śrutówka | `shot`, `bullet_load` | `pellet_shot`, a po pudle `gun_jam` |
| Chowany, rozbite graty (`BREAKS`) | różne | `toilet_break`, `sack_burst`, `bust_break` w miejsce kibla, worka i popiersia. Kolejność to `KINDS` |
| Chowany, kopniak i wejście szukającego | `helmet_bonk`, `garage_gate` | `junk_kick`, `depot_door` |
| Koniec minigry (`src/game/stages.ts`, `leave`) | cisza | `photo_snap` przy błysku, `photo_drop`, gdy zdjęcie ląduje |
| Wejście do minigry (`enter`) | cisza | `photo_open` |
| Kotara (`change`) | cisza | `curtain_shut`, `curtain_open` |
| Karta z zasadami (`src/ui/cards.ts` i karta na mapie) | cisza albo `ui_tap` | `card_turn` |
| Rozkaz (`src/campaign/ui/main.ts`) | `ui_tap` | `order_paper` |
| Ujęcia w menu (`go` w `src/campaign/ui/main.ts`) | cisza | `table_glide`, przy telefonie `phone_pick` |
| Generał na cokole i „Gotowe” w pokoju | `ui_tap` | `stand_turn`, `ready_stamp` |
| Podium minigry (`src/ui/podium.ts`) | `body_fall`, `hammer_slam` | `podium_land`, po ostatnim `crowd_cheer` |
| Apel (`src/campaign/ui/sound.ts`) | `chain`, `medal`, `dark`, `tank`, `salute` z pożyczonych | `medal_chain`, `medal_slam` i `cap_drop`, `hall_dark` z `tank_fall`, `tank_crash`, `tank_party` z `hats_up`. Tło sali: `amb_hall` |

Kwestie Halinki z obu etapów (`narrator_desant`, `przetarg`, `kapral`, `chowany`, `apel` i ich końcówki) dopisuje się w `src/data/narrator.ts`, a ogłasza przez `announcer.say(...)`, tak jak w Warsztacie.

**Etap 8:** Dyktando używa 220 nagrań. Zmiana puli wymaga wdrożenia serwera.

**Etap 10** obejmuje Kłamcę, Rozbrajanie bomby i Dwupłatowce. Każda z nich ma własne `ui/sound.ts`.
