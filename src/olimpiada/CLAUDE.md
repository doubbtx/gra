# Olimpiada

Trzy konkurencje z dwunastu, każda sterowana inaczej, w strojach z szatni dla dzieci. Partia trwa około 95 sekund. Pomysł autora: „mamy 12 sportów, rozgrywane na minigrę są 3, wszystkie polegają na zręczności gracza. Generałowie ubierają się w jakieś stroje, żeby śmiesznie wyglądało”. Po zagraniu poprosił o „lepszy poradnik przed konkurencją i większą różnorodność niż A D”. Próby na sucho przed startem nie chciał.

| Sport | Sterowanie |
|---|---|
| `sprint` | A i D na zmianę. Jedyny sport z samym waleniem |
| `walk` | Trzymana spacja to bieg. Puszcza się, gdy sędzia opuszcza gazetę |
| `lift` | Spacja, aż sztanga pójdzie w górę, potem A i D na równowagę |
| `bike` | Trzymane W, a biegi na Q i E albo kółkiem myszy |
| `horse` | Spacja: stuknięcie to krótki skok, przytrzymanie długi |
| `vault` | A i D w rozbiegu, spacja wbija tyczkę i trzyma, a puszczenie wybija |
| `hammer` | Mysz: kółka z wciśniętym przyciskiem i puszczenie z przodu |
| `ski` | Mysz: klik na progu, równowaga w bok, klik nad ziemią |
| `swim` | A i D w rytm, a co kilka ruchów W na oddech |
| `dive` | Trzymane S to salta |
| `ribbon` | Mysz: machnięcie w jedną z czterech stron, bez klikania |
| `fence` | Mysz: klik w kukłę, a nie w szeregowego |

- **Po jednym sporcie z każdej grupy** (`RULES.groups`): szybkość, wyczucie, rytm i refleks, a dokładnie jeden z trzech jest na mysz (`MOUSE`). Każdy sport wypada równie często.
- **Jeden sport to jeden wpis w `PLAY`** (`sim/sports.ts`): `lay` układa tor, ten sam dla wszystkich, `step` rusza jednego zawodnika, a `mark` ocenia. Nikt nikomu nie wchodzi w drogę. Co znaczą `x`, `v`, `a` i `b`, jest napisane nad każdym sportem.
- **Punkty:** po jednym za każdą pokonaną osobę, a za medale jeszcze 4, 2 i 1. Kto nic nie zrobił, ten nic nie dostaje. Pilnuje tego test, bo raz dało się zarobić, stojąc na trampolinie.
- **Mysz:** do zasad idą tylko `aim` (kąt w kotle, wychylenie na nartach) i `spot` (kukła albo kierunek z `WAY`). Liczy się kierunek i chwila, a nie droga myszy, bo inaczej wygrywałaby czułość. Piksele zna tylko `ui/keys.ts`.
- **Naciśnięcia czekają w kolejce** (`ui/keys.ts`) i wychodzą po jednym na tick, w takich odstępach, w jakich padły. Inaczej na wolnym komputerze dwa szybkie kroki zlałyby się w jeden. A i D naraz to potknięcie (`QUICKEST`).
- **Miejsce nowego sportu:** `SPORTS` w `data/rules.ts` i w `ui/costumes.ts` (test sprawdza, że są takie same), słowa w `data/texts.ts`, strój, ruch, tor w `ui/sets.ts`, a w `ui/world.ts` gałąź w `onTrack` albo `onStage`. Do tego bot w `sim/bots.ts`, bo on robi też pokaz.

## Pokaz i podpowiedzi

- **Pokaz** (`ui/demo.ts`) zajmuje ostatnie 290 ticków karty (`RULES.demo`). Bot bez pomyłek gra kawałek sportu generałem gracza, na prawdziwych zasadach i torze, a klawisze i mysz na ekranie wciskają się razem z nim. Liczy się tylko na obrazku, więc meczu nie rusza i działa też w pokoju. Długie próby są przewijane do chwili, którą warto zobaczyć (`LAST`). Test pilnuje, że bot się w nim nie myli.
- **Podpowiedzi** (`sim/causes.ts`): `causeOf` mówi, co dokładnie poszło źle, a `Streak` czeka na drugą taką samą pomyłkę z rzędu. Gdzie są tylko dwie próby, podpowiedź jest od razu, a kto wali na oślep, słyszy, żeby robił to raz. Słowa są w `TIPS`.

## Widok

- **Wyścigi i skoki ogląda się z boku:** ruch jest w prawo (+x), tory idą w głąb (−z), a własny jest zawsze najbliżej kamery. Ciężary, wstążka i szermierka, tak samo jak przebieranie i podium, są na scenie, a własny generał stoi z przodu pośrodku (`seatsOf`).
- **Na scenie lewy klawisz to lewa strona ekranu,** czyli prawa ręka generała. Dlatego w szermierce `side −1` daje pozę `right`.
- **Obroty idą wokół środka ciała** (`CENTRE` w `paint`), nie wokół butów.
- **Tyczka** stoi w dołku, a generał jest dosuwany tak, żeby jego dłoń trafiła w jej koniec (`plant`). Kocioł po puszczeniu leci osobno (`throwPot`), a metry są ściśnięte przez `FIELD`.
- `ui/costumes.ts` i `ui/poses.ts` robił czat od animacji. Próby są na stronie `ruchy/index.html`.
- **Kukły w szermierce** stoją w `FENCE.spots` tylko u własnego zawodnika. U reszty są z boku, żeby scena nie zarosła. `world.pick` mówi, w którą kliknięto.
- Zegar na ekranie ostrzega dopiero w ostatnich pięciu sekundach, bo konkurencja trwa od 14 do 23.

## Pomiar

`npm run sim:olimpiada -- --games 200 --first hard`, a jeden sport przez `--sport ski`.

2 stycznia, po zmianie sterowania, 8 osób: lepszy wygrywa 91% i jest średnio 1,1, w 4 osoby 95%, w 16 osób 83%. Autor chce, żeby bardzo dobry wygrywał często, więc tak zostaje. Prowadzący przed ostatnią konkurencją przegrywa w 15% takich partii, a gdy wszyscy są równi, w około 43%. Głupie strategie: `masher` (wali we wszystko i macha myszą), `holder` (trzyma wszystko) i `idle` 0%. Witaminy (`--gear`): 26% zamiast 13%.

Jednym sportem najmniej rządzi umiejętność w nartach (lepszy wygrywa 37%), tyczce (38%) i kotle (43%, przed zmianą 22%), a najbardziej w skokach do wody i szermierce (100%). Każdy wyścig da się skończyć w czasie.
