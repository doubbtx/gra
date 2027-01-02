# Nowa minigra albo nowy widok

Przed projektem lub poprawką zajrzyj do [20 mechanik i audytu minigier](MECHANIKI.md). Wybierz te, które pasują do głównej decyzji gracza. Sprawdź, co widać przed ryzykownym ruchem, jak gra wyjaśnia porażkę i kiedy można spróbować ponownie.

Przy każdej nowej minigrze i poprawce widoku stosuj [wspólny standard UI](UI-PC.md#standard-ui-dla-wszystkich-minigier). Przy projektowaniu użyj legendy kolorów, a podczas próby na PC sprawdź siedem pytań kontrolnych.

## Miejsca do zmiany

Najłatwiej wzorować się na Poczcie (`src/poczta/`). Menu, pauzę, wyniki i pętlę ma gotowe `openShell` z `src/game/shell.ts`, więc zostają zasady, świat i własne napisy. Karta, pauza i podium są jedne dla wszystkich (`src/ui/cards.ts`), więc nie rób własnych.

1. `src/<nazwa>/data/`: liczby, teksty (`texts.ts`), boty (`bots.ts`).
2. `src/<nazwa>/sim/`: zasady, boty i `online.ts`, czyli zasady dla sieci z `tally` i `outfit`.
3. `src/<nazwa>/ui/`: `main.ts` z funkcją typu `OpenMinigame`, świat, napisy, sterowanie, dźwięk.
4. `<nazwa>/index.html` i wpis w `scripts/build.ts`.
5. `src/net/games.ts`: zasady dla serwera.
6. `src/campaign/data/minigames.ts`: nazwa, opis i `kind`, czyli rodzaj, którego pilnuje losowanie. Do tego jedno zdanie na kartę w `PITCH` (`src/campaign/data/texts.ts`) i zdjęcie `public/photos/<klucz>.webp`: scenę i kadr dopisz w `scripts/photos.sh`. Karta pokazuje też siedem sekund gry z `public/films/<klucz>.mp4`: wiersz dopisz w `scripts/films.sh` i wybierz chwilę, w której najwięcej się dzieje.
7. `src/campaign/data/shop.ts`: rzecz do kupienia.
8. `src/game/main.ts`: otwieranie.
9. `src/ui/pads.ts`: przyciski na telefon. Z tego spisu korzysta też karta z zasadami i strona samej minigry, więc dopisz najprostszy układ.
10. `src/data/narrator.ts` i `src/ui/announcer.ts`: zapowiedzi pani Halinki, tylko z nagranych kwestii.
11. `scripts/simulate-<nazwa>.ts` i polecenie w `package.json`.
12. `test/<nazwa>.test.ts`, a do tego spis w `test/net.test.ts` i `test/wardrobe.test.ts`. Zakupy sprawdzą się same w `test/kits-*.test.ts`. Dopisz też minigrę do `FITS` w `src/campaign/data/twists.ts`: które utrudnienia dziwnej rundy do niej pasują. Jeśli gracz chodzi albo skręca w nowy sposób, dopisz klawisze do `LEGS` w `src/net/twists.ts`.

Zasady muszą działać od 3 do 16 graczy, a wygląd ma być najlepszy przy 5–8. Miejsca startu, tabliczki i szeregi sprawdź pod `/<nazwa>/?players=16`.

**Powyżej ośmiu osób mapa ma być większa** (autor: „potrzebujemy większych map minigier na 16 osób”). Próg to 9, a stan pamięta tylko numer mapy, przy czym większe mają numery po zwykłych. Dobrą wielkość daje pomiar: w 16 osób na jedną ma wypadać mniej więcej tyle samo miejsca, trafień i zderzeń co w 8. Partia w 8 osób ma wyjść identycznie jak przed zmianą.
13. `src/<nazwa>/CLAUDE.md` z opisem budowy, pomiarem i tym, co mówi autor. Do tego wiersz w tabeli w głównym `CLAUDE.md` i stan w `TODO.md`.
14. `src/ui/xbox-layout.ts`: przypisania na pada.
15. Dodaj arkusz wyników do odpowiedniego pliku w `src/results/`. Sprawdź go poleceniem `node --test test/results.test.ts`.

[Karty 26 gier, kolory i testy na PC](UI-PC.md) pomagają sprawdzić, co już jest na ekranie. Około 90 sekund jest punktem odniesienia. Dłuższa rozgrywka może działać dobrze, jeśli każdy podejmuje decyzje. Przeszkadzanie dobierz do celu gry, w Portrecie autor chce usunąć podmiany. Lepszy gracz powinien wygrywać mniej więcej 50–65% partii. Głupia strategia (stanie w miejscu, klikanie byle czego, ciągłe skakanie) ma wyraźnie przegrywać. Dlatego każdy pomiar ma takie głupie boty.

## Skąd minigra bierze mecz

Minigra nie liczy meczu sama. Bierze go z `openRound(ZASADY, party, kluczMinigry)`, a potem w każdym ticku woła `round.advance(rozkaz)` i czyta `round.state`. Dzięki temu to samo okno gra z botami i ze znajomymi. Dlatego:

- człowiek przy tym komputerze to `round.me`, a nie gracz 0,
- zdarzenia bierze się z tego, co oddaje `advance`, a nie z `state.events`,
- stan to zwykłe dane, które przeżywają JSON, a rozkaz to kilka liczb i klawiszy opisanych w `fields`,
- partia przez internet (`round.live`) nie staje, gdy ktoś otworzy menu,
- `stop()` zamyka minigrę od razu, bo reszta pokoju gra już dalej.

Wspólna rama nowych minigier: `openShell` w `src/game/shell.ts` ma pętlę, pauzę, menu, wyniki i zdarzenia, a `src/ui/panel.ts` z `panel.css` górną belkę. Minigra oddaje w `act` swój świat, sterowanie, dźwięk i to, co robi w każdym ticku, a własne napisy wstawia w `panel().own`. Jeśli ma zegar, podaje go w `clock` (ile zostało, ile trwa cała faza, czy to ostatnia), a rama sama ostrzega 20 sekund przed końcem i odlicza. Korzystają z niej Przetarg, Chowany w graty, Dwupłatowce, Kłamca, Rozbrajanie bomby i każda następna.

Karta z zasadami, pauza i wyniki są jedne dla wszystkich minigier: klasa `Cards` w `src/ui/cards.ts`, wygląd w `cards.css`. Karta bierze nazwę, zdanie, klawisze i punktację po kluczu minigry, a wyniki dostają kolejność, kolumny tabeli i opcjonalnie `unit` (jednostkę punktów) i `lead` (zdanie pod tytułem). Podium rysuje `src/ui/podium.ts`: jedna scena na całą grę. Pod podium leży rozmyte ostatnie zdjęcie z gry (`lastPhoto` z `film.ts`), bo minigra w trybie `results` przestaje rysować. Wypłatę pod podium podaje mapa przez `Party.pay`. Klasy kart (`.press`, `.reverse`, `.picks`, `.slate`, `.feet`, `.ledger`) są zajęte: minigra nie używa ich we własnych stylach. Nie nazywaj w minigrze niczego klasą `foot`: tak nazywa się stopka wyników, więc styl minigry zasłoniłby guzik wyjścia. Pilnuje tego `test/styles.test.ts`.

**Wyniki minigry.** Najpierw każdy widzi tabelę, swój wiersz i maksymalnie trzy kategorie wyróżnień. „Dalej” pokazuje podium, „Statystyki” wracają do tabeli. Dopiero „Gotowe” kończy oglądanie wyników w kampanii. W pokoju obowiązuje dotychczasowy limit czasu serwera. Na osobnej stronie zostają rewanż i wybór generała.

- `src/results/track.ts` obserwuje potwierdzone kroki meczu. Przy luce po wznowieniu pokazuje się dotychczasowa tabela z `Results`. Zachowaj jej kolumny. Obserwacja nie może zmieniać stanu, miejsc, wypłaty ani medali za kampanię.
- W arkuszu `sheet` opisz kolumny, zbieranie zdarzeń i wartości w tej samej kolejności. Dla każdej minigry wybierz przynajmniej pięć kategorii. Brak pomiaru to `null`. Wyróżnienie wymaga tytułu i dodatniej wartości. Dla rekordów czasu ustaw `low`, a przy procentach i średnich rozważ minimalną liczbę prób i opisz ją na ekranie. Tylko jawne wyniki można oznaczać jako `live`.
- `src/results/book.ts` wybiera kategorie. Remis daje wyróżnienie wszystkim najlepszym w kategorii, chyba że obejmuje całą stawkę. W tabeli i na podium korzystaj z tych samych liczb. Przetestuj osiem osób, remis, brak trafień, długi pseudonim oraz przełączenie tabeli i podium w obie strony.

Kratki z punktami na górnej belce są wspólne: robi je `chip(...)` z `src/ui/chip.ts`, a wygląd jest w `src/ui/chips.css`, który minigra wciąga przez `@import`. Tło kratki to kolor munduru. Minigra dokłada tylko własne klasy i ewentualnie coś obok punktów.

Własny generał gracza ma numer `OWN`, za generałami z gry, i pojawia się w `GENERALS` dopiero, gdy ktoś go zrobi. Dlatego w każdej minigrze:

- rywali dobiera `rivals(general, ilu)`, a nie lista wszystkich generałów,
- kwestii i nagrań szuka się po `voiceOf(general)`, a nie po nazwisku, bo własny generał głos pożycza,
- nazwisko i państwo wchodzą do HTML tylko przez `plain(...)`, bo wpisuje je gracz,
- przed każdą partią `world.reset()` woła `art.refresh()`, bo generał mógł się przebrać.

Zakupy opisuje `src/net/CLAUDE.md`: `outfit` mówi, co robi rzecz ze sklepu, a `sicken`, co robi grochówka, gdy trzy sekundy to za mało. `tally` oddaje, kto ile trafił i ile razy leżał, bo za to są medale.

## Płynność

Płynności pilnuje `src/ui/quality.ts`, wspólny dla mapy i wszystkich minigier. Mierzy klatki i na słabym komputerze po kolei zabiera ostrość i cienie, a gdy jest zapas, próbuje je oddać. Na mocnym nic nie zmienia. Każdy nowy widok:

- tworzy `new Quality(renderer, [światło rzucające cień])`, w `resize` woła `quality.resize`, a przed każdym rysowaniem `quality.frame()`,
- górnej belki (`.bar`) nie robi całkiem kryjącej, bo pod taką Chrome bez karty graficznej urywa dół obrazu, gdy nad nim coś się animuje,
- sam nie ustawia rozdzielczości ani `shadowMap.autoUpdate`,
- podłogę i dalekie tło przepuszcza przez `paintLast` z `kit.ts`, żeby karta nie malowała tego, co i tak zasłonią postacie.

Ostatnią klatkę do zdjęcia na mapę pamięta `src/ui/film.ts`, który woła `Quality.frame()`, więc nowy widok dostaje to za darmo.

## Klocki

- `src/ui/kit.ts` to klocki do budowania brył, `model.ts` generałowie, czapki i broń, `figure.ts` ruszający się generał.
- Areny Jednego naboju są w `ARENAS` w `src/data/arena.ts`, a stan pamięta tylko numer (`arena`). Połowę przeszkód układa się ręcznie, a drugą daje obrót (`both`). `src/ui/places.ts` stawia miejsce, `yard.ts` jednostkę i wspólne tło, a `stock.ts` bryły z Dworca i Magazynu. Porę dnia mówi `mood`. Przeszkoda na ekranie ma dokładnie wypełniać swój prostokąt, bo przez szparę widać by było kogoś, kogo nie da się trafić. Nową arenę sprawdza sam `test/arenas.test.ts`.
- Z `src/ui/` i `src/data/` minigra bierze, co potrzebuje, ale ich nie zmienia przy okazji.

## Dźwięk

Dźwięków nie generujemy sami. Zamówienie dla kogoś z zewnątrz leży w `docs/audio/`, a gotowe głosy wkłada do gry `node scripts/pack-voices.ts <katalog>`: robi pliki w `public/voices/` i spis `src/data/clips.json`, których ręcznie się nie zmienia. Bez nagrania generał milczy, a na ekranie nie ma żadnych dymków: tak chce autor. Odgłosy i tła wkłada tak samo `node scripts/pack-effects.ts <katalog>`: pliki trafiają do `public/sounds/`, a spis do `src/ui/effects.json`. Minigra gra je przez `this.effect('nazwa', głośność)` ze wspólnego `Synth`, a miejsce i podłoże mówią pola `scene` i `ground`. Muzykę mówi pole `music`, a kto stąpa, mówi trzeci argument `step`, bo Kapeć chodzi w kapciach. Równy dźwięk bez końca, na przykład silnik, robi `this.hum(...)`: trzeba go podtrzymywać, a potem sam cichnie. Jęk, śmiech albo krzyk generała gra `this.grunt(gracz, 'hit', głośność)`. Nazwy, o które prosi kod, sprawdza `test/effects.test.ts`. Słowa do Dyktanda leżą osobno, po jednym pliku w `public/words/`, bo na partię potrzeba siedmiu z 320. Narratorka, pani Halinka z kadr, ma kwestie w `src/data/narrator.ts`, a minigra ogłasza chwilę przez `announcer.say('chwila')`. Nikomu nie wchodzi w słowo.

## Pad i telefon

Pad Xbox działa w kampanii i na osobnych stronach przez `src/ui/xbox.ts`. Wymaga standardowego układu Gamepad API. Przytrzymanie View pokazuje przypisania z `src/ui/xbox-layout.ts`. Przy dodawaniu gry uzupełnij tam tabelę i sprawdź ruch oraz celowanie, które korzystają z pól `stick` i `drag` w `PADS`. Menu otwiera pauzę. Y w polu tekstowym otwiera klawiaturę z polskimi literami. Na telefonie przycisk „Pad Xbox” w menu i na pauzie pozwala wyłączyć obsługę i sprawdzić połączenie. Po odłączeniu pada wracają przyciski dotykowe.

Telefonów nie rozwijamy, ale układ przycisków w `src/ui/pads.ts` musi być, bo korzysta z niego też karta z zasadami i pad. Wystarczy najprostszy.
