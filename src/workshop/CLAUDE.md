# Warsztat

Warsztat, składanie pojazdu z części, z pierwszej osoby. Wszystko jest w metrach. Części są w `data/parts.ts`: `size` mówi, jak wolno się z nimi chodzi, a `task`, którą robótką się je mocuje. `VEHICLES` to trzy pojazdy po osiem miejsc, a w partii trafiają się dwa. Pojazd gracza ma ten sam numer co gracz, a gdzie stoi, mówi `bay`.

Halę opisuje `data/hall.ts`, a `sim/hall.ts` wypycha z przeszkód (`settle`) i prowadzi boty (`route`). Na co patrzy gracz, wybiera `targetAt` w `ui/world.ts` i wysyła jako jeden numer (`TARGET`), a symulacja sprawdza tylko, czy to jest w zasięgu rąk. Co się stanie po kliknięciu, mówi `deedAt`, i z tego samego jest podpowiedź na ekranie. Część luźną (`tight` poniżej 1) da się wykręcić, a dokręconej nikt nie ruszy.

Robótki liczy `work` w `sim/workshop.ts`, a gdzie jest młotek, gniazda kabli i zielone pole, mówią `hammerAt`, `socketsOf` i `zoneOf`: z tych samych liczb rysuje je `ui/hud.ts`. Pasującą część wkłada się z większej odległości (`fitReach`), a gdzie ma trafić, pokazują zielony cień, strzałka i napis pod belką (`way` w `ui/world.ts`).

Kształty części ustawia się w `ui/parts.ts` tak, jak siedzą w pojeździe, a bryła pojazdu w `ui/cars.ts` jest bez nich, więc przy nowej części trzeba sprawdzić oba. Kradzież ma się opłacać, ale nie wystarczać: po zmianie zasad sprawdź `--first honest` i `thief`.

**Duża grupa:** powyżej ośmiu osób hala jest większa i ma szesnaście stanowisk (`BAYS`).

## Co mówi autor

- Autor: „zajebisty”. Prosił tylko o czytelniejsze miejsce na część i większe pole wkładania. Jest.

## Pomiar

`npm run sim:workshop -- --games 60 --players 8 --first hard`

Wypisuje wyniki z podziałem na pojazdy. `--first honest` nigdy nie kradnie, `thief` kradnie, kiedy się da, `sloppy` nie dokręca od razu, `calm` nie bije i nie goni złodziei, a `idle` nie robi nic.

Ostatni wynik: lepszy bot wygrywa 60%; kto nigdy nie kradnie, wygrywa 4%.
