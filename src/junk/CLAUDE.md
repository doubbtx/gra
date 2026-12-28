# Chowany w graty

Chowany w graty. Wszystko jest w metrach: drzwi są po lewej (`x` ujemne), a `y` rośnie w stronę kamery. Magazyn układa z ziarna `stashOf` w `sim/stash.ts`, a stan pamięta tylko numer (`stash`) i rozbite graty (`gone`). Kto kiedy szuka, mówi `order`, a pyta się o to `seekerOf`. `kind` przy graczu to numer grata z `KINDS` w `data/things.ts`, a -1 to zwykły generał.

Nowy grat potrzebuje tam rozmiaru i liczby sztuk, bryły w `ui/models.ts` i koloru odłamków w `BITS`. W co trafi strzał, liczy `hitOf`, w co zmieni się schowany, `likeAt`, a co kopnie znaleziony, `footAt`: z tego samego rysują się obwódka i napis. Śrut leci wysoko, więc niski grat trzeba brać z góry. Interfejs nie pokazuje szukającemu podpisów ani butów spod nieruszającego się grata.

Każdy schowany co jakiś czas hałasuje (`nextNoise`), a gwizd na własne życzenie daje punkt tylko blisko szukającego i odsuwa następny hałas. Kopnięty grat przez chwilę jest na koncie tego, kto go kopnął (`kicks`). Pudło zacina broń (`fine`), ale nie skraca rundy. Schowani zaczynają rundę tuż przy drzwiach, bo inaczej stanie w miejscu dawało tyle samo co granie: po zmianie liczb sprawdź `--first idle` i `loud`.

## Co mówi autor

- **Do przeróbki na kradzież z magazynu z dwoma szukającymi** (projekt w `docs/IDEAS.md`). Autor: szukanie spoko, ale po dwóch, trzech rundach nuda.

## Pomiar

`npm run sim:junk -- --games 100 --players 8 --first hard`

`--first mad` strzela na oślep, `deaf` nie słucha, `runner` ciągle się przenosi, `shy` nigdy nie gwiżdże, `loud` gwiżdże, kiedy się da, `rare` udaje tylko rzadkie graty, `calm` po znalezieniu stoi, `snitch` kopie tylko kolegów, `bluff` tylko puste graty, a `idle` nie robi nic.

Ostatni wynik: lepszy bot wygrywa 33% (37% w pięć osób); kto stoi w miejscu, nie wygrywa ani razu, a kto strzela na oślep, wygrywa 3%.
