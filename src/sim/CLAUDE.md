# Jeden nabój

Strzelanka z pierwszej osoby. Zasady są tutaj, liczby w `src/data/rules.ts`, areny w `src/data/arena.ts`, a widok w `src/ui` (`main.ts`, `world.ts`, `screens.ts`, `overlay.ts`). Pozostałe pliki w `src/data` i `src/ui` są wspólne dla całej gry.

Punkty to `score`, czyli trafienia, i czapki na głowie. `score` tylko rośnie. Czapki można stracić: każda śmierć i każdy strzał w stos wysypuje ich część (`hatLossShare`). Sumę daje `pointsOf`, kolejność `standings`, a tego, za kogo jest więcej, `leaderOf`. Nad nim wisi gwiazda, a przy remisie nikt jej nie ma.

## Co mówi autor

- 1 stycznia: „możesz mieć dużo killi i mało co to zmienia, bo umrzesz 3 razy z rzędu pod koniec”. Wcześniej liczyły się same czapki, więc w 42% meczów wygrywał ktoś, kto nie miał najwięcej trafień. Teraz trafienia zostają, a mecz trwa 2:30 zamiast 1:30.
- Same stałe punkty dawały lepszemu strzelcowi 95% wygranych. Dlatego za prowadzącego są trzy: wszyscy na niego polują i nikt nie ucieka.

## Pomiar

`npm run sim -- --matches 70 --first hard --arena 0` (`1` to Dworzec, `2` to Magazyn, a `3`–`5` te same trzy areny w wersji dla 9–16 osób, które wybiera `arenaOf`)

Ostatni wynik dla 8 osób: lepszy bot wygrywa około 75%, a w co czwartym meczu wygrywa ktoś, kto nie miał najwięcej trafień. To więcej niż zwykłe 50–65%, bo trudny bot trafia dwa razy częściej od reszty, a autor chce, żeby trafienia ważyły. Kto prowadzi na 15 sekund przed końcem, przegrywa w co trzecim meczu, a przedtem w co drugim.
