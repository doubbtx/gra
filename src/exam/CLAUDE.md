# Egzamin na generała

Egzamin na generała, quiz. Pytania są w `data/choices.ts`, `numbers.ts` i `lies.ts`; stan trzyma tylko ich numery, a dobrą odpowiedź dają `rightOf`, `numberOf` i `lieOf`. Pytanie ma być zaskakujące, śmieszne albo podchwytliwe, a nie szkolne. Nowe musi być pewne i przejść test: osiem zmyśleń pani Halinki, same litery z klawiatury Dyktanda i najwyżej 30 znaków.

Zmyślone odpowiedzi wędrują w kawałkach, tak jak kartka w Dyktandzie (`encode`, `missing`, `sumOf`). `turnOf` numeruje odpowiedzi, a przy fałszywce każdy odpowiada dwa razy: pisze i wybiera. Tablica z pytaniem to HTML liczony od jej rozmiaru, a `SUSPENSE` mówi, po ilu tickach okazania widać, kto miał rację.

Kartki mają się opłacać, ale kłamać i mówić prawdę ma być równie dobrze: sprawdź `--first liar`, `honest` i `silent`.

## Co mówi autor

- Autor chciał dużo pytań, i to „naprawdę zajebistych”.

## Pomiar

`npm run sim:exam -- --games 400 --players 8 --first hard`

`--first rush` klika byle co, `silent` nie podnosi kartek, `liar` zawsze na nich kłamie, `honest` nigdy, `shy` nie strzela, a `lazy` nie pisze fałszywek.
