# Olimpiada

Trzy konkurencje z dwunastu, każda na dwa klawisze, w strojach z szatni dla dzieci. Partia trwa około 92 sekund. Pomysł autora: „mamy 12 sportów, rozgrywane na minigrę są 3, wszystkie polegają na zręczności gracza. Generałowie ubierają się w jakieś stroje, żeby śmiesznie wyglądało”.

- **Po jednym sporcie z każdej grupy** (`RULES.groups`): szybkość, wyczucie, rytm i refleks. Dzięki temu nikt nie trafi na trzy wyścigi w klikaniu.
- **Jeden sport to jeden wpis w `PLAY`** (`sim/sports.ts`): `lay` układa tor, ten sam dla wszystkich, `step` rusza jednego zawodnika, a `mark` ocenia. Nikt nikomu nie wchodzi w drogę. Co znaczą `x`, `v`, `a` i `b`, jest napisane nad każdym sportem.
- **Punkty:** po jednym za każdą pokonaną osobę, a za medale jeszcze 4, 2 i 1. Kto nic nie zrobił, ten nic nie dostaje. Pilnuje tego test, bo raz dało się zarobić, stojąc na trampolinie.
- **Oba klawisze naraz to potknięcie** (`QUICKEST`). `ui/keys.ts` trzyma naciśnięcia w kolejce i oddaje je po jednym na tick, w takich odstępach, w jakich padły. Inaczej na wolnym komputerze dwa szybkie kroki zlałyby się w jeden.
- **Miejsce nowego sportu:** `SPORTS` w `data/rules.ts` i w `ui/costumes.ts` (test sprawdza, że są takie same), słowa w `data/texts.ts`, strój, ruch, tor w `ui/sets.ts`, a w `ui/world.ts` gałąź w `onTrack` albo `onStage`.

## Widok

- **Wyścigi i skoki ogląda się z boku:** ruch jest w prawo (+x), tory idą w głąb (−z), a własny jest zawsze najbliżej kamery. Ciężary, wstążka i szermierka, tak samo jak przebieranie i podium, są na scenie, a własny generał stoi z przodu pośrodku (`seatsOf`).
- **Na scenie lewy klawisz to lewa strona ekranu,** czyli prawa ręka generała. Dlatego w szermierce `side −1` daje pozę `right`.
- **Obroty idą wokół środka ciała** (`CENTRE` w `paint`), nie wokół butów.
- **Tyczka** stoi w dołku, a generał jest dosuwany tak, żeby jego dłoń trafiła w jej koniec (`plant`). Kocioł po puszczeniu leci osobno (`throwPot`), a metry są ściśnięte przez `FIELD`.
- `ui/costumes.ts` i `ui/poses.ts` robił czat od animacji. Próby są na stronie `ruchy/index.html`.
- Zegar na ekranie ostrzega dopiero w ostatnich pięciu sekundach, bo konkurencja trwa od 14 do 23.

## Pomiar

`npm run sim:olimpiada -- --games 200 --first hard`, a jeden sport przez `--sport ski`.

2 stycznia, 8 osób: lepszy wygrywa 92% i jest średnio 1,1, w 4 osoby 95%, w 16 osób 82%. Autor chce, żeby bardzo dobry wygrywał często, więc tak zostaje. Prowadzący przed ostatnią konkurencją przegrywa w 13% takich partii, a gdy wszyscy są równi, w około 45%. Głupie strategie: `masher` (wali na zmianę bez patrzenia), `holder` (trzyma jeden klawisz) i `idle` 0%. Sam sprint `masher` wygrywa, bo sprint to właśnie walenie. Witaminy (`--gear`): 28% zamiast 13%.

Jednym sportem najmniej rządzi umiejętność w rzucie kotłem (lepszy wygrywa 22%) i w skokach narciarskich (42%), a najbardziej w skokach do wody (100%). Chodu nie kończy w czasie około 6%, a kolarstwa 14%. Wtedy liczą się przejechane metry.
