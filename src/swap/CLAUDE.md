# Zamiana

Zamiana, bijatyka z zamianą ciał. Broń i serca należą do ciała (`Body`), a punkty i czapka do gracza (`Player`), więc `players[i].body` mówi, kim kto teraz jest. Bronie i ich zasięgi są w `data/weapons.ts`, a `reaches` w `sim/brawl.ts` liczy, kogo sięgną. `ui/weapons.ts` rysuje broń, jej ruch i plamę zasięgu z tych samych liczb.

Zamianę robi `trade`: rzucający budzi się pierwszy, a zostawione ciało przez chwilę stoi oszołomione, więc można je od razu dobić. To dzięki temu rzut się opłaca, więc po zmianie zasad sprawdź `--first stayer`. Sale są w `HALLS` w `data/hall.ts`, a stan pamięta numer (`hall`). Dziury w ścianach, przez które się wylatuje, to `exits`.

Dach koszar ma je z każdej strony (`open`): zjeżdża z niego też ten, kogo tylko odepchnięto, a `shove` mówi, o ile szybciej leci ktoś, komu zostało mało serc. Światło, siatkę i kadr każdej sali opisuje `ui/rooms.ts`, a bryły dachu są w `ui/roof.ts`. Bronie mierz osobno w każdej sali, bo na dachu najwięcej warte są te, które daleko odrzucają.

**Duża grupa:** powyżej ośmiu osób są te same dwie sale, tylko szersze, a powyżej dwunastu jeszcze szersze (`hallOf(seed, players)`, w pomiarze `--hall 2`–`5`), a tej samej broni może mieć więcej osób (`RULES.sameWeapon(players)`).

## Co mówi autor

- Pierwsza wersja „bez frajdy”, bo zamiana ciał nic nie zmieniała. Teraz zmienia się broń i serca.
- Żadnych powiadomień przy biciu i żadnych dymków.

## Pomiar

`npm run sim:swap -- --games 400 --first hard`

Wypisuje wyniki z podziałem na bronie. `--first stayer` nigdy nie rzuca czapką, więc ma wyraźnie przegrywać, a `hardstayer` to samo przy dobrym graczu. `--hall 1` mierzy dach, a `0` salę balową.

Ostatni wynik: lepszy bot wygrywa 54–60%; kto nie rzuca czapką, wygrywa 6%.
