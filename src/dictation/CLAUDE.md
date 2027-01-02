# Dyktando

Dyktando. Słowa są w `data/words.ts` w kolejności nagrań: numer słowa to numer pliku w `public/words/`, więc nowe dopisuje się na końcu. Losują się tylko te do `RECORDED`, czyli już nagrane: po włożeniu nagrań trzeba podnieść tę liczbę, o czym przypomina test. Partia bierze gotowy zestaw słów (`wordsOf`), a sąsiednie zestawy nie mają wspólnych.

Trudne miejsca w pisowni zna `data/spelling.ts` i z nich korzystają boty, ściąga i poprawne słowo na okazaniu. Kartka to pole tekstowe na ekranie, a symulacja ma jej kopię w kawałkach po kilka liter (`chunks`). Rozkaz niesie zawsze jeden kawałek, więc zgubiony wraca sam. Razem z Enterem idzie suma kontrolna całej kartki i dopiero gdy się zgadza, maszyna ocenia słowo: bez tego byk brałby się ze zgubionego pakietu.

Litery służą do pisania, więc minigra nie ma skrótów na literach. Po zmianie punktów sprawdź `--first typist`, bo same szybkie palce mają nie wystarczać.

## Co mówi autor

- Autor chciał więcej słów i trochę trudniejszych. Jest 320 nagranych, z czego losuje się 284.

## Pomiar

`npm run sim:dictation -- --games 400 --players 8 --first hard`

`--first typist` pisze szybko i byle jak, `careful` wolno i dokładnie, `kind` nie rzuca kleksami, a `guess` od razu oddaje byle co.
