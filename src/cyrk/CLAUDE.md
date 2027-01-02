# Cyrk garnizonowy

Szeregowy w bokserkach w serduszka kręci się przypięty do koła, a wszyscy naraz rzucają w nie nożami. Im bliżej niego wbity nóż, tym więcej punktów, a za trafienie w niego minus trzy. Pięć numerów, razem około 100 sekund. Jeden przycisk.

- **Celuje się czasem, nie myszą.** Nóż trafia w to, co jest właśnie pod złotą strzałką na dole koła. Nóż w widoku leci 3 ticki, ale zasady liczą go od razu, więc klik i trafienie to ta sama chwila.
- **Miejsca na kole to stopnie,** zgodnie z zegarem od głowy szeregowego (`BODY` w `data/rules.ts`). Kąt koła zamienia na obraz tylko `onWheel` w `ui/models.ts`. Gdy zmieniasz ciało, zmień oba miejsca, bo kolorowe pola na desce rysują się z tych samych liczb.
- **Deska jest wspólna.** Cudzy nóż bliżej niż `gap` stopni odbija Twój. Trafienie prosto w cudzy trzonek (`split`) wybija go: punkty są Twoje, a tamta osoba je traci. Własnego wybić się nie da. To jedyny sposób, żeby komuś przeszkodzić, i na nim stoi tłok przy najlepszych miejscach.
- **Numery:** pierwszy jest zwykły, trzy następne mają po jednym utrudnieniu, a ostatni dwa naraz i podwójne punkty. Losuje je `createCyrk`.
- **Od dziewięciu osób są dwa koła.** Co numer stoi się z kimś innym, a każdy ma tyle samo noży. Własne koło jest w widoku zawsze na środku.
- **Noże na desce bierze się ze stanu,** a nie ze zdarzeń. Nóż ma klucz z ticku i gracza, więc po zgubionym pakiecie obraz sam się naprawia.
- **Rzut i jego skutek to dwa zdarzenia.** `toss` widać i słychać od razu, a `stick`, `split`, `clash` i `ouch` dopiero od serwera, bo ktoś mógł rzucić tick wcześniej. W widoku skutek czeka, aż nóż doleci (`land`).
- **Ruchy** generałów i szeregowego są w `ui/poses.ts`, a paski klatek w `docs/animacje/cyrk`. Kto stoi po prawej, rzuca lewą ręką.

## Pomiar

`npm run sim:cyrk -- --games 200 --first hard`

2 stycznia, 8 osób: lepszy wygrywa 58% i jest średnio drugi (1,9), w 4 osoby 79%, w 16 osób 42%. Głupie strategie: `masher` (rzuca bez patrzenia) 3%, `greedy` (zawsze tuż przy nim) 1%, `safe` (jak najdalej), `waiter` (czeka na koniec) i `idle` 0%. Prowadzący po trzech numerach przegrywa w 44–68% partii. W zwykłym numerze odbija się mniej więcej co trzeci nóż. Szpikulce ze sklepu (`--gear`): 18% zamiast 13%.
