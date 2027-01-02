# Drift na rozkaz (do 1 stycznia 2027 „Rajd”)

Wyścig pojazdów, w którym punkty są za jazdę bokiem. Tu wszystko liczy się w metrach. Pojazdy, ich prowadzenie i sprzęt są w `data/vehicles.ts`, a pięć tras w `COURSES` w `data/track.ts`. Która się trafi, wybiera ziarno (`courseOf`), a stan pamięta tylko jej numer (`course`). Tam, gdzie jest `cliffs`, zamiast wału jest przepaść, a `gaps` to wyrwa, którą trzeba przeskoczyć.

Kto wypadnie, przez chwilę ma `z` poniżej zera (`isDown`) i wraca na drogę z `sink`. Wygląd okolicy jest w `PLACES` w `data/look.ts`, w tej samej kolejności co trasy, a skarpy i wodę liczy `ui/terrain.ts`. Górki to `hills` w opisie trasy: metr drogi i jej wysokość. Zaokrągla je i liczy nachylenie `profile` w `sim/track.ts`, a co robią z jazdą, mówi `RULES.hills`.

`z` pojazdu to wysokość nad drogą, a nie nad mapą, więc w widoku wszystko, co stoi albo leci, podnosi `ui/relief.ts`. Trasa z `leap` nie ma okrążeń (`track.end`): próg skoczni jest metą, a `flown` to długość skoku. Długą okolicę tnie na pasy i chowa z daleka `ui/bands.ts`. Jazdę liczy `sim/tyres.ts`: osobno przednią i tylną oś, każdą z własną przyczepnością.

Drift nie jest trybem, tylko tym, co wychodzi, gdy tył puści, a punkty za niego liczy `judge` w `sim/race.ts`. Mnożnik rośnie za metry bokiem w zakręcie, a poniżej połowy prędkości drift nie płaci. Bez driftu i powoli ma się przegrywać, więc po zmianie jazdy albo trasy sprawdź też `--first grip` i `slow`. `--course 2` mierzy jedną trasę, a wiersz „gdzie spadają” mówi, na którym metrze.

`health` spada od uderzeń aż do wraka. Kto odpadł, siada do działa (`post`): wtedy `x` i `y` to miejsce działa, a wrak leży w `wreckX` i `wreckY`. O to, czy ktoś jeszcze jedzie, pytaj `inRace`. `part` to urwane koło (0–3) albo popsuta broń (`WEAPON`), a które pole ktoś trafił, mówi `partAt`. Naprawia przejazd przez punkt z `pits` w `data/track.ts`. To, co odpadło, toczy się w `ui/loose.ts`.

`style` przy pojeździe wyrównuje szanse: to przelicznik punktów.

**Duża grupa:** powyżej ośmiu osób te same trasy są o ćwierć większe i szersze, startuje się w trzech rzędach, a działa wraków sięgają dalej. Lista `ALL` ma najpierw pięć zwykłych tras, a potem pięć dużych, więc wygląd i nazwę daje `placeOf(course)`. Premie za metę rozciągają się na wszystkich (`prizeOf`), ostatni zawsze dostaje zero.

## Co mówi autor

- Autor: „teraz spoko”. Bez obracania pojazdu po trafieniu. Koło ma widocznie odpadać. Działo ma być trudne w trafieniu, ale mocne. Czołg był za szybki i za dobry.

## Pomiar

`npm run sim:rally -- --games 200 --players 8 --first hard`

Wypisuje wyniki z podziałem na pojazdy. `--first grip` nigdy nie wchodzi w poślizg, `slow` się wlecze, a `centre` strzela prosto przed siebie.

Ostatni wynik: lepszy bot wygrywa 52–60% w pięć i sześć osób.
