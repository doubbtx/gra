# Łap pałki

Nad każdym generałem wisi na magnesach sześć pałek żandarmerii. Spadają bez ostrzeżenia, a trzeba je złapać, zanim gruchną o podest. Pięć serii, razem około 76 sekund. Mysz wybiera hak, klik łapie. Pomysł autora z filmu: „każdy po prostu ma swoje te i musi łapać, i kilka rund”.

- **Wszyscy mają to samo w tej samej chwili.** Kolejność, zmyłki i granaty losuje `hang` raz na serię, więc wygrywa refleks, a nie szczęście.
- **Liczy się część lotu, nie czas** (`RULES.high`). Pasy na tablicy rysują się z tych samych liczb: `heightAt` w `ui/models.ts` zamienia część lotu na wysokość, a rzecz spada coraz szybciej, jak prawdziwa.
- **Na oślep nie warto.** Gdy nic pod hakiem nie leci, dłoń zaciska się na 27 ticków. Punktów to nie zabiera.
- **Zmyłka:** pałka drga, ale lampka przy magnesie świeci dalej. Gaśnie dopiero, gdy magnes naprawdę puszcza.
- **Złota pałka** (od drugiej serii) to jedyne miejsce, gdzie gra się o to samo: trzy punkty więcej dostaje tylko pierwsza osoba. Rozstrzyga serwer.
- **Komplet** daje trzy punkty, a prowadzącym (co czwartej osobie) wisi w następnej serii dodatkowy, czerwony granat. Jeśli jedyny komplet miał sam prowadzący, nic mu nie dokłada.
- **Kursor pomaga:** `World.pick` wybiera sąsiedni hak, jeśli tam akurat coś leci. Na granaty to nie działa.
- **W sieci** od razu rusza tylko ręka (`reach`), a co złapała, mówi serwer. Widok zakłada, że się udało (`grips`), i cofa to, jeśli serwer powie inaczej.
- Wszystkie pałki i granaty na wszystkich stojakach to cztery bryły (`things`). Gdzie która jest, wynika ze stanu, więc zgubione zdarzenie niczego nie psuje.
- **Ruchy** są w `ui/poses.ts`, a paski klatek w `docs/animacje/palki`. Granat wybucha w widoku `FUSE` ticków po złapaniu, żeby był czas na dumę, a zasady liczą go od razu.

## Pomiar

`npm run sim:palki -- --games 200 --first hard`

2 stycznia, 8 osób: lepszy wygrywa 89% i jest średnio 1,2, w 4 osoby 96%. To czysty refleks, więc autor woli tak („jak ktoś jest bardzo dobry, to powinien często wygrywać”). Prowadzący po trzech seriach przegrywa w 27% takich partii, a gdy wszyscy są równi, w 55%. Głupie strategie: `masher` (klika na oślep), `careful` (czeka, aż będzie pewny) i `idle` 0%, `hugger` (łapie wszystko, co drgnie) 1%. W pierwszej serii zwykły gracz łapie 5,8 z 6, w ostatniej 4,2. Rękawice bramkarskie (`--gear`): 24% zamiast 13%.
