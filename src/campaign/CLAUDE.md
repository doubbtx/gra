# Mapa prowincji i Wielka wojna

mapa prowincji, czyli dom gry i Wielka wojna. Lista minigier do wylosowania jest w `data/minigames.ts`, a `kind` mówi, czego minigra wymaga: `drawMinigame` najpierw daje po jednej z każdego rodzaju. Wszystkie liczby wojny są w `CAMPAIGN` w `data/rules.ts`: ceny, siły, wypłaty i punkty potęgi.

Co stoi na prowincji, mówi `state.land[id]`: właściciel, żołnierze, czołgi, budynek i mur (`fort`). Rozkazy to lista najwyżej trzech (`Order`: `build`, `recruit`, `march`). `draftOf` w `sim/campaign.ts` pokazuje, jak państwo będzie po nich wyglądać, i odrzuca niedozwolone. Z tego samego korzystają serwer, boty i panel człowieka (`ui/planner.ts`), więc zasady są w jednym miejscu. `resolve` wykonuje wszystko naraz: budowy, przerzuty, a potem bitwy od ostatniego w minigrze do pierwszego. Bitwę liczy `fight`, bez losowania. Remis jest dla obrońcy, a ziemia zdobyta w tej samej rundzie nie ma własnej obrony: dzięki temu zwycięzca minigry ma na spornej prowincji przewagę. Potęgę liczy `powerOf`, a `ranking` dolicza złote medale.

Tajne zadania są w `data/tasks.ts` (treść) i `sim/tasks.ts` (kto jakie dostaje i czy je wykonał). Nowe musi też umieć dostać test „każde zadanie da się wykonać”. Boty w `sim/bots.ts` liczą w punktach potęgi, ile da każdy możliwy rozkaz, i nie zaglądają do cudzych.

Mapa zajmuje cały ekran, a to, co na niej leży, rysuje `ui/hud.ts`: ranking z głowami, kartka z zadaniem, kartki rozkazów, okienko przy prowincji (`pin`), kartka pokazu, zdjęcia z rund i karta minigry (`draw`). Wszystko siedzi w `.table`, ułożonym na 1280 na 720 i skalowanym w `fit`, które oddaje marginesy, żeby mapa nie chowała się pod kartkami. Karta minigry bierze zdjęcie z `public/photos/`, jedno zdanie z `PITCH` w `data/texts.ts`, a dokładne zasady ma na odwrocie.

Wszystko przed wojną leży na tym samym stole: `ui/desk.ts` stawia generała na cokole, telefon, zdjęcia i szereg z pokoju, a `Board.look` w `ui/board.ts` przesuwa kamerę między ujęciami `map`, `menu`, `photos` i `room`. Napisy i kartki do tych ujęć rysuje `ui/front.ts` (wygląd w `ui/front.css`), a przechodzi między nimi `go` w `ui/main.ts`. Przywieszki i nicki wiszą przy rzeczach 3D, więc po zmianie ujęcia albo okna ich miejsca liczy `hang` w `fit`. Klasy z `front.css` działają w całej mapie, także na apelu, więc nowe zaczynaj od `.scene`. Główny przycisk jest zawsze w prawym dolnym rogu, a powrót (`.back`, także Escape) w lewym górnym.

Pokaz po rozkazach robi `march` w `ui/main.ts` ze zdarzeń z `state.events`. Mapa, pasek i pieniądze gonią wtedy stan (`view`, `past`), bo `resolve` policzył już całą rundę. Budynki, mury i figurki wojska są w `ui/props.ts`, ruch na makiecie w `ui/board.ts`, a znaczki z liczbą wojska to HTML z `marks`. Nie ma dyplomacji w grze: autor chce, żeby działa się na Discordzie.

Na koniec wojny są medale: `service` przy graczu zbiera to, za co się je daje, a `medals` w `sim/campaign.ts` je rozdaje. Nazwy i kolejność są w `data/medals.ts`, a apel reżyseruje `ui/ceremony.ts`: każdy stoi na stosie z ziemi, fabryk, bitew, zadań i minigier, a złoty medal dokłada płytę. Salę w 3D ma `ui/hall.ts` (nic nie wie o wojnie, robi to, co jej każe apel), medale i kapsle `ui/medal.ts`, a napisy `ui/apel.css`. Ostatni obraz apelu zostaje na ekranie i jest wynikami wojny, więc osobnej tabeli nie ma: liczby są na kartce po najechaniu na stos. Po każdym `await` w apelu sprawdza się `running()`, bo w pokoju ktoś może ruszyć dalej w połowie. Apel schodzi z ekranu w `show()` w `ui/main.ts`. Sklepy otwierają się po wylosowaniu minigry, a zamyka je `shop` w `sim/campaign.ts`. Towar jest w `data/shop.ts`, a ceny w `data/rules.ts`.

Mapa jest co wojnę inna. `mapOf(state.map)` w `sim/map.ts` układa ją z ziarna: brzeg, jeziora, prowincje, a czasem cieśninę z mostami. Szukanie równych stolic trwa za długo na serwer, więc robi to wcześniej `scripts/find-maps.ts`, a `data/maps.ts` trzyma gotową listę: ziarno, stolice i sklepy. Tego pliku ręcznie się nie zmienia. Każda mapa wychodzi na cztery sposoby, bo można ją odbić i obrócić. Zmiana w `draw` albo w `LAND` w `data/map.ts` przerysowuje wszystkie mapy, więc listę trzeba wtedy znaleźć od nowa. Prowincje bierz z `provincesOf(state)`, a makietę na nową mapę przebudowuje `Board.lay`.

Ustawienia pokoju są w `src/campaign/data/rules.ts`. Sprawdza je `readClient`, a ekran rysuje `settingsPanel`. W kampanii czytaj `state.settings.rounds`. W trybie „Same minigry” serwer po wynikach woła `nextArcade`, a ranking liczy pokonanych rywali z `service.minigames`. W Enigmie 3 sekundy za miskę liczą się od startu pierwszego szyfru, równolegle ze wspólną blokadą.

## Zasady wojny w skrócie

Minigra płaci od 6 do 4 zł, fabryka dokłada 2 zł, a armia powyżej ośmiu ludzi kosztuje. Wszyscy naraz wydają najwyżej trzy rozkazy i odkrywają je jednocześnie. Wygrywa większa siła, a zwycięzca traci połowę tego, co miał przegrany. Tajne zadanie daje 4 zł i 2 punkty. Potęga: prowincja 3, fabryka 2, zadanie 2, wygrana minigra 2, bitwa 1, złoty medal 3.

## Co mówi autor

- Mapa ma być rozwijaniem własnego państwa i dawać powody do kłótni. Dyplomacja jest na Discordzie, więc w grze nie ma sojuszy ani przelewów.
- Nowy układ ekranów „wygląda super”. Obraz zajmuje cały ekran, a na nim leżą rzeczy ze stołu sztabu. Nie wracaj do paneli z boku ani do pigułek.
- Medale mają nagradzać całą wojnę, tak żeby każdy mógł coś dostać.

## Pomiar

`npm run sim:campaign -- --campaigns 1000 --players 8 --first 6`

`--first` to siła pierwszego gracza, reszta ma 1. Każda wojna ma inną mapę, a `--map 12` mierzy jedną i pokazuje wygrane według stolicy. `--style peaceful`, `warlord`, `builder` albo `idle` zmienia sposób gry pierwszego, a `--set '{"ground":3}'` podmienia liczby z `data/rules.ts` na jeden pomiar.

Ostatni wynik: samodzielny lider po trzech rundach wygrywa 24% wojen w osiem osób, a gracz, który wygrywa 47% minigier (`--first 6`), 74%. Style `idle`, `peaceful` i `builder` mają nie wygrywać, a `warlord` nie może wygrywać częściej niż zwykły bot.

`node scripts/find-maps.ts --from 1500 --to 1700 --out nowe.json`

Szuka nowych map prowincji i sprawdza, czy stolice mają równe szanse (około kwadransa). `--write a.json b.json` zapisuje je do gry, ale tylko te, które podasz.

## Reakcje generałów

W poczekalni i na podium kliknij jeden z pięciu gestów. Przycisk działa też po „Gotowe”, dopóki pokój czeka na innych. Tabela nadal pojawia się pierwsza. Jeśli ktoś ogląda statystyki, przy nazwie reagującego przez chwilę widzi kadr gestu. W czasie minigry, zakupów i wydawania rozkazów reakcje są wyłączone. W grze z botami można reagować na podium.

- `src/ui/gesture.ts` porusza postacią z części `model.ts` dopiero po pierwszym geście. Przy ograniczonym ruchu pokazuje stałą pozę. Rysują ją `desk.ts` i `src/ui/podium.ts`. W tabeli miejsce wyznacza numer gracza, a nie pozycja w rankingu.
- `src/online/reactions.ts` trzyma po jednym geście na osobę. `server/reactions.ts` ustala nadawcę z połączenia i rozsyła sam numer gracza i gest. Nie zmieniaj przez to kolejki kroków wojny, odliczania ani gotowości.
- Próba w dwóch oknach. Najpierw różne gesty obu osób w poczekalni. Na wynikach jedna osoba zostaje w tabeli, a druga wchodzi na podium i klaszcze. Pierwsza widzi ikonę przy właściwym nicku. Po przejściu na podium klika „Gotowe” i ziewa. Licznik ma zostać na 1 z 2. Druga klika „Gotowe” podczas animacji. Obie strony od razu przechodzą dalej. Dodatkowe próby są w `test/reactions.test.ts`.

Sprawdzone przy wdrożeniu w Chromium. We wszystkich 26 minigrach po tabeli otwierało się podium z pięcioma przyciskami. Pasek nie nachodził na podpisy ani nawigację, a w trakcie gestu dało się wyjść. W dwóch oknach na lokalnym serwerze pokoi po Dwupłatowcach obaj gracze widzieli gesty, także po potwierdzeniu gotowości. Na starszym serwerze z tym samym numerem zasad pasek ma dopisek „Widzisz tylko Ty”.
