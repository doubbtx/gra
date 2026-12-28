# Portret pamięciowy

Portret pamięciowy. Rzeczy do wyboru to te same klucze co w przebieralni, a które i z jakich szuflad, mówi `THINGS` w `data/rules.ts`. Stan trzyma same numery: `spies` to wygląd, `parts` to, o co pyta runda, `drawers` to szuflady, a `picks` przy graczu to numery w szufladach. Dobrą odpowiedź daje `answerOf`. Boty zaglądają w nią tylko tyle razy, na ile pozwala im `memory`.

`ui/dress.ts` szyje manekiny i robi zdjęcia do szuflad, a `ui/world.ts` ma dwa miejsca w jednym świecie: bramę i izbę z portretami. Cudze portrety powstają dopiero na okazanie, za zasłoną, i do tego czasu nie widać, co na nich jest. Podmiany łatwo spadają na najwolniejszego, więc po zmianie zasad sprawdź `--first slow`.

## Pomiar

`npm run sim:portrait -- --games 400 --players 8 --first hard`

`--first rush` klika byle co i od razu oddaje, `kind` nikomu nic nie podmienia, `blind` nie zauważa podmian, a `slow` składa dwa razy dłużej.
