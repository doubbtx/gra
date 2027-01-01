# Portret pamięciowy

Portret pamięciowy. Rzeczy do wyboru to te same klucze co w przebieralni, a które i z jakich szuflad, mówi `THINGS` w `data/rules.ts`. Stan trzyma same numery: `spies` to wygląd, `parts` to, o co pyta runda, `drawers` to szuflady, a `picks` przy graczu to numery w szufladach. Dobrą odpowiedź daje `answerOf`. Boty zaglądają w nią tylko tyle razy, na ile pozwala im `memory`.

`ui/dress.ts` szyje manekiny i robi zdjęcia do szuflad, a `ui/world.ts` ma dwa miejsca w jednym świecie: bramę i izbę z portretami. Cudze portrety powstają dopiero na okazanie, za zasłoną, i do tego czasu nie widać, co na nich jest.

## Co mówi autor

- **Cudzych portretów się nie rusza**, bo szpiega i tak ciężko zapamiętać. Podmiany były tu do 1 stycznia. To jedna z niewielu minigier, w których się nie przeszkadza, i tak ma zostać.
- Im więcej pytań w rundzie, tym dłużej widać szpiega: od 3 do 5,5 sekundy.

## Pomiar

`npm run sim:portrait -- --games 400 --players 8 --first hard`

`--first rush` klika byle co i od razu oddaje, a `slow` składa dwa razy dłużej. Ostatni wynik: lepszy bot wygrywa 52%, `slow` 6%, `rush` zawsze jest ostatni. Partia botów trwa 125 sekund.
