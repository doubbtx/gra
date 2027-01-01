# Pętla

Pętla, noszenie skrzyń. Kopie odtwarzają zapisany ruch gracza z poprzednich zmian. Jeden klawisz robi trzy rzeczy (`act` w `sim/loop.ts`): ze skrzynią rzuca, przy cudzej palecie kradnie, a poza tym pcha. `of` przy skrzyni to właściciel palety, na której leży, albo ten, kto nią rzucił. O taką leżącą na podłodze potyka się każda cudza kopia.

Punkty są zawsze sumą tego, co leży na palecie, więc kradzież od razu je odejmuje.

**Duża grupa:** powyżej ośmiu osób magazyn rośnie, a palety są dalej od środka (`src/loop/data/floor.ts`).

## Co mówi autor

- Autor: „spoko”, ma być dużo przeszkadzania. **Nie zmieniać bez prośby.**

## Pomiar

`npm run sim:loop -- --games 200 --players 8 --first hard`

Zwykły i lepszy gracz, bez sztuczek.
