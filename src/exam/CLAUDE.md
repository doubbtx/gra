# Egzamin na generała

Egzamin na generała, quiz. Pytania są w `data/choices.ts`, `numbers.ts` i `lies.ts`; stan trzyma tylko ich numery, a dobrą odpowiedź dają `rightOf`, `numberOf` i `lieOf`. Pytanie ma być zaskakujące, śmieszne albo podchwytliwe, a nie szkolne. Źródła do 59 pytań drugiego AI są w `docs/QUESTIONS.md`. Nowe musi być pewne i przejść test: osiem zmyśleń pani Halinki, same litery z klawiatury Dyktanda i najwyżej 30 znaków.

Zmyślone odpowiedzi wędrują w kawałkach, tak jak kartka w Dyktandzie (`encode`, `missing`, `sumOf`). `turnOf` numeruje odpowiedzi, a przy fałszywce każdy odpowiada dwa razy: pisze i wybiera. Tablica z pytaniem to HTML liczony od jej rozmiaru, a `SUSPENSE` mówi, po ilu tickach okazania widać, kto miał rację.

Kartki mają się opłacać, ale kłamać i mówić prawdę ma być równie dobrze: sprawdź `--first liar`, `honest` i `silent`.

## Zegar na tablicy

Widok bierze czas z `ui/timing.ts`. Po oddaniu przez co najmniej połowę graczy symulacja może skrócić czas wyboru do 5 s, liczby do 6 s, zmyślania do 11 s i głosowania do 6 s. Komunikat pokaż tylko przy faktycznym skróceniu. Przy pytaniach 4 i 7 zacznij głosowanie z nowym zegarem. Pilnuj miejsca nad trzema rzędami odpowiedzi. [Pomiar i próby](../../docs/AUDYT-CZASU.md#egzamin-na-generała), `node --test test/exam-clock.test.ts`.

## Co mówi autor

- Autor zauważył nagły przeskok czasu i poprosił o licznik oraz wyjaśnienie przy pytaniu.
- Autor chciał dużo pytań, i to „naprawdę zajebistych”.

## Pomiar

`npm run sim:exam -- --games 400 --players 8 --first hard`

`--first rush` klika byle co, `silent` nie podnosi kartek, `liar` zawsze na nich kłamie, `honest` nigdy, `shy` nie strzela, a `lazy` nie pisze fałszywek.
