# Kapral patrzy

„Kapral patrzy”, skradanie po placu. Dwie noce po 66 sekund (`nights`), a druga jest na innym placu i po deszczu: kałuże (`puddle` w `data/rules.ts`) nie dają hamować, a skrzynka jest warta 3 punkty zamiast 2. Wszystko jest w metrach: `x` rośnie od koszar (`home`) do sklepu (`shop`), a `y` w stronę kamery. Kaprala prowadzi `watch` w `sim/corporal.ts`: `away` stoi tyłem, `turn` się odwraca, `look` patrzy, `back` wraca do gazety. `calm` to spokój, który mu ucieka, szybciej od brzęku skrzynek, a wiadro (`clang`) zabiera go prawie cały i wyklucza udawanie (`feint`).

Czy kapral coś widzi, mówi `isLit` w `sim/yard.ts`, i z tego samego `reachOf` rysuje się światło na ziemi (`pool` w `ui/world.ts`), więc cień na ekranie zawsze jest prawdziwy. Bieg i hamowanie liczy `move`: skrzynki zabierają prędkość i hamulec (`topOf`, `brakeOf`). Za wpadkę popchniętego punkt dostaje `by`, dopóki trwa `blameUntil`, także po zwykłym zderzeniu.

Rozmiary osłon są w `COVERS` w `data/rules.ts`, a ich bryły w `ui/models.ts`, więc nowa osłona musi być w obu miejscach. Interfejs nie zdradza, że kapral tylko udaje, dopóki nie skończy. Po zmianie liczb sprawdź `--first sneak`, `rush` i `gentle`.

**Duża grupa:** powyżej ośmiu osób plac jest szerszy (`state.h`, 16 metrów zamiast 11), a w każdym rzędzie stoi jedna osłona więcej.

## Pomiar

`npm run sim:corporal -- --games 150 --players 8 --first hard`

`--first blind` nie patrzy na kaprala, `sneak` ciągle się skrada, `gentle` nie pcha, `bully` tylko pcha, `one` i `three` biorą po jednej albo trzy skrzynki, `rush` i `calm` biegają szybciej albo wolniej, a `idle` stoi.

Ostatni wynik, już z dwiema nocami: lepszy bot wygrywa 48%; kto nie patrzy na kaprala, wygrywa około 1%, a kto ciągle się skrada, 8% w pięć osób.
