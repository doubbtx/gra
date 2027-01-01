# Przemyt

Przemyt, pakowanie i prześwietlanie walizek. Rzeczy ze stosu są w `data/things.ts`: `dots` to ich kształt w kołach, w centymetrach. Z tych samych kół liczy się, co się mieści (`settle`), co leży pod myszą i jak dobrze coś widać (`clarityOf`), a bryły w `ui/models.ts` są do nich dopasowane, więc nową rzecz trzeba dopisać w obu miejscach.

`thingFilm` robi z bryły cień na prześwietlenie; części oznaczone `thin`, na przykład etykiety, tam nie widać. Co jest w walizce, zna cały stan, więc interfejs przed werdyktem pokazuje innym tylko cienie. Rozkaz przy pakowaniu niesie zawsze jedną rzecz, w kółko, więc zgubiony wraca sam. Pakowanie po stronie gracza trzyma `ui/packing.ts`.

Nagroda za kontrolę musi być niższa od kary: po zmianie stawek sprawdź `--first rush`, `none` i `full`.

**Duża grupa:** przy wielu osobach odpada pierwsza, najtańsza runda (`firstRound`), żeby partia się nie ciągnęła.

## Co mówi autor

- Pierwsza wersja była „dziwna i szybko nudzi”. Prześwietlanie to druga.

## Pomiar

`npm run sim:smuggle -- --games 400 --players 8 --first hard`

`--first none` i `full` zawsze wożą pustą albo pełną walizkę, `shy` nie robi kontroli, `blind` kontroluje byle co, `rush` wciska od razu, zanim coś zobaczy, a `mess` chowa byle jak.

Ostatni wynik: lepszy bot wygrywa 49%; nagroda za kontrolę musi być niższa od kary.
