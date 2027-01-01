# Golf armatni

Każdy strzela sobą z armaty do flagi. Gdzie spadnie, tam stoi jego następna armata. Cztery dołki, każdy na innym polu i w losowej kolejności, po 60 s. Gdy połowa jest w dołku, zostaje 20 s i gra o tym mówi.

Punkty: 8, 6, 5, 4, 3, 2, 1, 1 za kolejność, +3 za pierwszy strzał, +1 raz na dołek za odwrócenie cudzej armaty. Ostatni dołek liczy się podwójnie, żeby dało się odrobić. Przy remisie najpierw liczą się dołki, potem mniej strzałów.

## Strzał

- Mysz obraca lufę i ją podnosi. Trzymany przycisk przesuwa miejsce lądowania równo o pół metra na tick, do końca zasięgu i z powrotem (`reachOf`). Puszczenie strzela. Krótkie kliknięcie nic nie robi, prawy przycisk odkłada proch.
- Zielona obręcz i tarcza z metrami pokazują lądowanie **bez wiatru i ruchomych przeszkód** (`landing`). Poprawka na wiatr należy do gracza i to jest tu cała sztuka. Czerwona obręcz to mur, przepaść albo koniec pola.
- Klik w locie otwiera parasol, raz na lot. Hamuje i zrzuca w białą obręcz (`dropping`). Tak poprawia się za długi strzał albo ucieka przed ostrzałem.
- Po strzale nad tarczą z metrami wisi kartka: o ile za krótko, o ile w bok i ile dołożył wiatr (`missOf`).
- Mur odbija, na płaskim dachu się staje, ze stodoły się zjeżdża. Siano i mina wyrzucają dalej, krowa oddaje. W błocie armata rusza później. Kto stoi na torach, tego zabiera pociąg. Kto wypadnie z pola, wraca do ostatniej armaty.

## Po trafieniu

Widok z góry. Klik wysyła pocisk, który wybucha po 0,7 s, więc trzeba celować przed lecącego. Cel widzi czerwony słup i słyszy gwizd. Jeden lot można zestrzelić raz. R przesuwa flagę o 3 m, raz na dołek, a flaga idzie tam powoli. W ostatnich 5 sekundach ostrzału nie ma.

## Kod

- `sim/flight.ts` to fizyka lotu. Tej samej funkcji `advance` używa gra, podgląd i bot, więc obręcz nie kłamie.
- `sim/course.ts` i `LAYOUTS` w `data/rules.ts` opisują teren dla symulacji i makiety. x rośnie na wschód, y w głąb pola, z to wysokość w świecie. Nie odejmuj gruntu drugi raz.
- `reach` idzie przez sieć razem z `fire`, więc strzał leci tak daleko, jak gracz widział, nawet przy opóźnieniu.
- Na początku dołka kamera leci od flagi do własnej armaty (`R.ready`), a przy nabijaniu idzie w górę.

## Co mówi autor

- Chciał różnych tras, ruchomych przeszkód, ciekawszego lotu, przyrządów przy armacie i zajęcia po trafieniu.
- 1 stycznia o poprzedniej wersji: „wciąż mnie nie zadowolił”. Żeby trafić za pierwszym razem, trzeba było puścić przycisk z dokładnością do 33–50 ms, po pudle nic się nie wiedziało, a ostrzał spadał bez zapowiedzi.

## Pomiar

`npm run sim:golf -- --games 200 --players 8 --first hard`. Głupie strategie: `full` (zawsze pełna moc), `windless` (nie poprawia na wiatr), `peaceful` (nie strzela z dołka), `idle`.

Ostatni wynik: lepszy bot wygrywa 52% w ośmiu i 65% w pięciu, `full` 0%, `windless` 4%, `peaceful` 15% (po równo 13%). Dołek kończy 91–94% graczy, za pierwszym razem trafia co czwarty, na Polu minowym nikt, bo są tam co najmniej dwa skoki. Partia botów trwa 2:30. Okno na trafienie przy dobrej poprawce na wiatr ma 120–230 ms.
