# Enigma

Enigma, łamanie szyfru. Szyfry są w `ciphers` w `data/rules.ts`, a odpowiedź maszyny liczy `compare` w `sim/enigma.ts`. Kolory na literach (`marks`) widzi tylko ten, kto nadał próbę, a reszta ma same kropki: gdyby kolory było widać u wszystkich, szyfr byłby gotowy po jednej kolejce. Próba pamięta dwie odpowiedzi: `truth` to prawda, a `shown` to, co widzą inni.

Różnią się tylko w fałszywym meldunku (`isFake`), więc interfejs pokazuje innym `shown`, a `truth` dopiero podczas okazania. Kto złamał, tego ostatniej próby nie widać, bo to gotowa odpowiedź. Kogo ktoś nabrał, mówi `victimsOf`: liczy się następna próba po kłamstwie, jeśli pasuje do kłamstwa. Boty nie zaglądają do `code`, tylko szukają szyfru, który najlepiej zgadza się z tym, co pamiętają.

Kłamstwo ma się opłacać tylko trochę: po zmianie punktów albo czekania sprawdź `--first honest` i `liar`, a także `wait` i `solo`, bo samo podglądanie ma przegrywać tak samo jak niepatrzenie na innych.

## Co mówi autor

- Autor: za trudna. Stąd kolory jak w Wordle, ale tylko na własnych próbach.

## Pomiar

`npm run sim:enigma -- --games 250 --players 8 --first hard`

`--first rush` od razu nadaje byle co, `solo` nie patrzy na cudze próby, `honest` nigdy nie kłamie, `liar` kłamie od razu, a `wait` czeka, aż inni nadadzą po dwie próby.

Ostatni wynik: lepszy bot wygrywa 59%.
