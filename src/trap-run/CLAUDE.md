# Tor pułapek

Tor pułapek. W każdym biegu dwie osoby siedzą w wieży (`side: 'tower'`), a reszta biegnie, i każdy trafia do wieży dokładnie raz: pilnuje tego `sitters` w `sim/race.ts`. Tor jest co bieg inny: `trackOf(state.track)` w `sim/build.ts` układa go z ziarna, z odcinków opisanych w `data/track.ts`, a ziarno na następny bieg wpisuje `nextTrack`.

Żeby każdy bieg był podobnie trudny, odcinki mają w `hard` zmierzoną trudność, a jej suma musi się zmieścić w `hardness`. Pora dnia w kolejnych biegach to `TIMES` w `data/look.ts`. Skok wciśnięty równo z lądowaniem idzie od razu i przyspiesza (`rhythm` w `data/rules.ts`), a trzymanie spacji nie działa: po zmianie skoku sprawdź `--first beat` i `hold`.

Na każdym torze są klocki, rowy i belki nad przepaścią, a przed każdym takim miejscem stoi chorągiewka. Dziury i to, na czym się nad nimi stoi, są w `gaps`. Nowy odcinek musi umieć przejść też bot (`hop` i `balance` w `sim/bots.ts`), więc po zmianie sprawdź w `sim:trap-run` wiersz „dobiega według toru”. Pułapka działa raz na bieg: ostrzega, działa i gaśnie, a liczy to `phaseOf` w `sim/track.ts`.

Na torze leżą trzy naboje (`bullets` w torze to miejsca, a w stanie mówi, kto który niesie) i jeden karabin (`gun`), a wszystko o nich liczy `sim/gun.ts`. Kto leży przy karabinie, ma `kneelAt`, a kula leci tam, gdzie mówi `sightOf`, i z tego samego rysuje się celownik. Nosić, strzelać i nie ruszać ma być tak samo dobrze: po zmianie sprawdź `--first picker`, `sniper` i `plain`.

Pierwszy na mecie zaczyna szturm: pułapki stają, a na wieży wszyscy się zrzucają.

**Duża grupa:** biegów nie przybywa, tylko w wieży siedzi więcej osób naraz (`towerSize`, `roundsFor`).

## Co mówi autor

- Po dwóch przeróbkach w stylu Deathruna. Autor chciał: co bieg inny tor, trudne skoki po klockach jak w CS-ie, skok zaraz po skoku, coś do zbierania i bardzo trudny strzał do tego od pułapek. Wszystko jest.

## Pomiar

`npm run sim:trap-run -- --games 200 --first hard`

`--first beat` skacze bez przerwy w rytmie, a `hold` trzyma spację. `picker` nosi naboje na metę, `sniper` z każdego strzela, `plain` ich nie rusza, a `brave` w wieży nie kuca.

Ostatni wynik: lepszy bot wygrywa 36%; dużo zależy od tego, kto kiedy siedzi w wieży. Trafienie z karabinu w jednym biegu na cztery.
