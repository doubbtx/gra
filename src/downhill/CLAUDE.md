# Na pełnej petardzie

Zjazd z góry na wojskowych wózkach bez hamulców. Każdy może wystrzelić się z fotela i zabrać komuś wózek. Dwa biegi, drugi o zachodzie słońca, partia trwa około 2:45. Fazy: `grid` (odliczanie) → `race` → `finish` (tabela) → drugi bieg albo `over`. Zastąpiła Tor pułapek 1 stycznia 2027.

- **Trasa to lista metrów** (`sim/track.ts`): `y` to metr trasy, `x` odległość od jej środka, `z` wysokość nad drogą. Zakrętów w zasadach nie ma, jest tylko to, jak mocno wynoszą na bok. Kształt drogi rysuje `ui/road.ts`.
- Trasa składa się z kawałków losowanych z ziarna: rozjazdy, szlabany, ciężarówki z opuszczoną klapą, krowy, przejazd kolejowy, tunel, przepaście. Tunel, pociąg i krowy podaje funkcja od ticku (`trainAt`, `cowAt`, `truckAt`), więc nic o nich nie chodzi po sieci.
- **Skok leci dokładnie tam, gdzie stoi ramka.** `targetOf` wybiera wózek po wskazanej stronie, `shot` liczy potrzebny rozpęd, a `leap` go daje. Ruch rywala po wyskoku dalej może zepsuć lądowanie. W miejscu (bez kierunku albo nad szlabanem) to zwykły podskok.
- **Po przesiadce sprężyna napina się 6 sekund.** Bez tego najlepiej było skakać bez przerwy. Podskoczyć nad szlabanem można zawsze.
- **Bez fotela jedzie się na hełmie.** Nikt nie wypada z biegu: puste wózki podjeżdżają z tyłu, a po trzech sekundach skręcają prosto pod gracza (`RULES.empty.help`). Połowa ślizgów trwa krócej niż sekundę, najdłuższy w pomiarze 14 s.
- **Petarda** daje półtorej sekundy rozpędu, ale prawie nie da się wtedy skręcać, a uderzenie zabiera dwa koła zamiast jednego. Osmala też tego, kto jedzie tuż za nią.
- **Odbicie własnego wózka** (`return`) działa zawsze, nawet w chwili, w której złodziej jest jeszcze chroniony.
- Ciężarówka: klapa to rampa, a na dachu można jechać i przeskoczyć korek.
- W `movers` gracze muszą być pierwsi, a wózki po nich. `view` musi oddawać kopie graczy **i wózków**, bo wygładzanie zmienia je w miejscu. Przez brak kopii wózków przewidywanie rozjeżdżało się o kilkadziesiąt metrów.

## Widok

- Okolica jest pocięta na kawałki po 50 m (`Scenery.near`) i w oddali znika, więc długość trasy nie kosztuje. W ośmiu około 70 rysowań i 200 tysięcy trójkątów, w szesnastu do 160.
- Na wyspie rozjazdu tylko krzaki i kamienie, bo drzewa zasłaniały własny wózek. Z tego samego powodu tron ma niskie oparcie.
- Złota ramka: w kogo trafisz. Czerwony pierścień pod Tobą: ktoś leci na Twój fotel. Powód, dla którego nie da się skoczyć, pisze się na szaro w tym samym miejscu, co podpowiedź.
- W locie i na hełmie generałowie mają ruchy `jump` i `fall` z `src/ui/moves.ts`.
- Słońce świeci zza kamery. Pod światło generałowie byli czarni.

## Pomiar

`npm run sim:downhill -- --games 100 --players 8 --first hard`

1 stycznia: lepszy gracz wygrywa 46% w ośmiu (po równo byłoby 13%), 38% w pięciu i 52% w trzech. Na osobę i bieg wypada 1,2 kradzieży, a 77% czasu siedzi się w jakimś wózku. Głupie strategie do `--first`: `idle` i `slider` (na hełmie) 0%, `driver` (sama jazda), `hopper` (skacze bez przerwy) 5%, `hasty` (od razu odpala petardę) 13%. Sprężyna ze sklepu daje 11% przy średnim miejscu 4,2 zamiast 4,5, a grochówka 8%.
