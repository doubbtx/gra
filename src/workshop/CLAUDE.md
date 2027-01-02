# Warsztat

Warsztat, składanie pojazdu z części, z pierwszej osoby. Wszystko jest w metrach. Części są w `data/parts.ts`: `size` mówi, jak wolno się z nimi chodzi, a `task`, którą robótką się je mocuje. `VEHICLES` to trzy pojazdy po osiem miejsc, a w partii trafiają się dwa. Pojazd gracza ma ten sam numer co gracz, a gdzie stoi, mówi `bay`.

Halę opisuje `data/hall.ts`, a `sim/hall.ts` wypycha z przeszkód (`settle`) i prowadzi boty (`route`). Na co patrzy gracz, wybiera `targetAt` w `ui/world.ts` i wysyła jako jeden numer (`TARGET`), a symulacja sprawdza tylko, czy to jest w zasięgu rąk. Co się stanie po kliknięciu, mówi `deedAt`, i z tego samego jest podpowiedź na ekranie. Część luźną (`tight` poniżej 1) da się wykręcić, a dokręconej nikt nie ruszy.

Robótki liczy `work` w `sim/workshop.ts`, a gdzie jest młotek, gniazda kabli i zielone pole, mówią `hammerAt`, `socketsOf` i `zoneOf`: z tych samych liczb rysuje je `ui/hud.ts`. Pasującą część wkłada się z większej odległości (`fitReach`), a gdzie ma trafić, pokazują zielony cień, strzałka i napis pod belką (`way` w `ui/world.ts`).

**Koło się pompuje** (`RULES.pump`), a klika się w rytm, gdy tłok jest na zielonym. Gdzie jest tłok, mówi `plungerAt`, i z tego samego rysuje się pompka. Każdy równy ruch przyspiesza, a za szybki wypuszcza powietrze. Cudze napompowane koło można przepompować, aż pęknie (`Job` `burst`, `RULES.burst`): daje punkt, zabiera tamtemu koło i ogłusza wszystkich wokół. Właściciel dostaje alarm jak przy kradzieży i może oddać kluczem w głowę. `slot.over` to, ile już ktoś dopompował, a −1 znaczy, że jedno koło tu pękło i następne jest bezpieczne. Czołg kół nie ma, a w partii są dwa różne pojazdy, więc pompowanie trafia się zawsze.

Kształty części ustawia się w `ui/parts.ts` tak, jak siedzą w pojeździe, a bryła pojazdu w `ui/cars.ts` jest bez nich, więc przy nowej części trzeba sprawdzić oba. Kradzież ma się opłacać, ale nie wystarczać: po zmianie zasad sprawdź `--first honest` i `thief`.

**Duża grupa:** powyżej ośmiu osób hala jest większa i ma szesnaście stanowisk (`BAYS`).

## Co mówi autor

- Autor: „zajebisty”. Prosił tylko o czytelniejsze miejsce na część i większe pole wkładania. Jest.
- 2 stycznia, o Okręcie: „podoba mi się to pompowanie komuś, takie zręcznościowe, zobacz, gdzie możemy coś podobnego dodać”. Stąd koło.

## Pomiar

`npm run sim:workshop -- --games 60 --players 8 --first hard`

Wypisuje wyniki z podziałem na pojazdy. `--first honest` nigdy nie kradnie, `thief` kradnie, kiedy się da, `sloppy` nie dokręca od razu, `calm` nie bije i nie goni złodziei, a `idle` nie robi nic.

Ostatni wynik (2 stycznia, z pompowaniem): lepszy bot wygrywa 53–54%, kto nigdy nie kradnie, 4%, a kto tylko kradnie, 3%. Na rundę pęka około jednego koła.
