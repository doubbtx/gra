# Desant

Desant, trzy skoki ze spadochronem. Wszystko jest w metrach: `z` to wysokość nad ziemią, a `y` rośnie w stronę kamery. Kto w jakim jest stanie, mówi `how`: `wing` (na skrzydle), `air`, `chute` albo `down`. Zepsute wysokościomierze to `GAUGES` w `data/rules.ts`, a stan pamięta tylko, który jest w którym skoku (`gauges`). Interfejs pokazuje to, co na tarczy, a prawdziwej wysokości nie wolno nigdzie wypisać.

Pogodę i warstwę chmur kolejnych skoków mówi `WEATHER` w `data/look.ts`. Kogo da się kopnąć albo złapać za linkę, mówi `preyOf`, a punkty za wysokość liczy `braveryOf`: najniższy z żywych dostaje tyle, ilu jest graczy. Kto kogoś zmusi do otwarcia, zabiera mu więc całą nagrodę za odwagę.

Klucze gęsi (`flocks`) prowadzi `honk`: lecą tam, gdzie ktoś na nie spadnie, a gdzie jest która gęś, liczy `birdsOf`, i z tego samego się rysują. `goose` przy graczu to tick, od którego gęś siedzi na plecach: spowalnia, zjada punkty i opóźnia spadochron (`lateOf`). `wind` w stanie to wiatr tego skoku. Okolicę rysuje `ui/ground.ts` jako płaskie kawałki bez liczenia głębi, bo z kilometra inaczej by migały.

Po zmianie zasad sprawdź `--first brave`, `careful`, `calm` i `tame`.

## Co mówi autor

- Autor: za łatwy. Dlatego są gęsi i wiatr.

## Pomiar

`npm run sim:airdrop -- --games 200 --players 8 --first hard`

`--first coward` otwiera od razu, `stone` nigdy, `careful` wysoko, a `brave` za nisko, `blind` nie zbiera puszek, `calm` nikogo nie rusza, `bully` tylko goni innych, a `tame` nie ucieka przed gęsiami.

Ostatni wynik: lepszy bot wygrywa 59%; kto za bardzo ryzykuje, wygrywa 19%, kto nie przejmuje się gęsiami, 6%, a kto otwiera wysoko, ani razu.
