# Przetarg

Przetarg, licytacja sześciu skrzyń. Co bywa w środku, jest w `data/things.ts`: `value` to złote, a `traits` to waga, odgłos, pochodzenie i zapach. Sześć kartek na skrzynię układa `lotOf` w `sim/auction.ts` tak, żeby jedna cecha zostawiała od dwóch do czterech kartek, a cztery razem jedną (`isFair`), więc nowa rzecz powinna mieć cechy inne niż reszta.

Którą cechę kto zna, mówi `kindOf`, a co wie na pewno, `cluesOf`: z tego interfejs sam skreśla kartki. Cały stan zna prawdę, ale pokazać innym wolno tylko to, którą cechę ktoś zna, a nie jaka ona jest. Szept (`whisper`) idzie raz na skrzynię, but (`shoes`) dwa razy na partię, a oba to kliknięcie w generała: przed licytacją jedno, w trakcie drugie.

Boty mają charakter (`honest`), więc po ptaszkach i krzyżykach przy szeptach da się poznać, kto kłamie. Lepszy bot zgaduje z tego, kto i przy jakiej cenie puścił. Bryły biorą się z Przemytu i Warsztatu albo z `OWN` w `ui/models.ts`. Prowizja za podbijanie (`cut`) łatwo robi się lepsza od kupowania: po zmianie liczb sprawdź `--first pusher`, `greedy` i `blind`.

## Pomiar

`npm run sim:auction -- --games 400 --players 8 --first hard`

`--first idle` nie licytuje, `greedy` trzyma do końca, `blind` nie patrzy na własną wskazówkę, `deaf` nie słucha szeptów, `peaceful` nie rzuca butem, a `pusher` tylko podbija cudze.

Ostatni wynik: lepszy bot wygrywa 52% (49% w pięć osób); kto nie patrzy na własną wskazówkę, wygrywa 5%, a kto nie licytuje, ani razu.
