# Dwupłatowce

Dwupłatowce, walka w powietrzu. Wszystko jest w metrach: `x` na wschód, `y` na północ, a `z` w górę. Rozkaz to kierunek, w który pokazuje mysz, a samolot sam tam skręca: `fly` w `sim/planes.ts` liczy skręt w bok i nos osobno, bo najkrótszą drogą do celu za plecami leciałoby się prosto w ziemię. `hp` to pięć części z `PARTS` w `data/rules.ts`, a `BOXES` mówi, gdzie która siedzi na samolocie.

Trafienie liczy `localOf` w układzie samolotu, więc odpada to, w co się naprawdę trafiło, a bryły w `ui/models.ts` mają te same rozmiary. `how` to `fly`, `wreck` (spada i można nim kogoś trafić) albo `gone`. Osie samolotu z przechyłem daje `axesOf`, i z tego samego rysuje się model. Kółko na rywalu, w które trzeba strzelać, liczy `leadOf`.

Za brzegiem (`field`) wiatr zawraca i niesie do środka także tego, kto nie umie już skręcić. Kamera patrzy tam, gdzie mysz, a nie tam, gdzie dziób. Po zmianie zasad patrz na wiersz „życie samolotu”: środek ma być koło 25 sekund, a sprawdź też `--first tame` i `greedy`.

**Duża grupa:** powyżej ośmiu osób niebo jest o jedną trzecią szersze, z sześcioma chmurami, sześcioma balonami i trzema kuchniami (`skyFor`, `skyOf`).

## Co mówi autor

- Druga wersja, z 28 grudnia. Pierwsza „odstawała”, a jej napisy nie pasowały do reszty.

## Pomiar

`npm run sim:planes -- --games 60 --players 8 --first hard`

Pokazuje też to, jak długo żyje samolot i co mu odpada. `--first straight` leci prosto, `circle` kręci się w kółko, `cloud` siedzi w chmurze, `peaceful` nie strzela, `greedy` nie puszcza spustu, a `tame` nigdy nie ucieka.

Ostatni wynik: lepszy bot wygrywa 44% (po równo 13%); lot prosto, w kółko albo w chmurze 0%, bez strzelania 0%, spust bez przerwy 35%, bez uników 45%.
