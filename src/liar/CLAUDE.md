# Kłamca

Kłamca, karty w kantynie. Karta to numer: 0–2 to stopnie, a `COOK` (3) to kucharz, który pasuje zawsze. Pasuje się do `rank` z tego rozdania, a pyta się o to `fits`. Talię układa `deckOf`: każdego stopnia jest tyle samo, więc z własnych kart da się policzyć, ile prawdziwych mają inni.

Fazy to `deal`, `turn`, `check` i `over`, a przebieg sceny z rewolwerem to ticki w `RULES.check`: z tych samych czyta je widok, światło i dźwięk. Karta wyłożona ma miejsce w ręce puste (-1), więc numery kart się nie przesuwają. `touch` przy graczu to karty, których właśnie dotyka: widzą to wszyscy, a kopniak wybija właśnie tę.

Odkryte karty to `bare`, a kto gra w tym rozdaniu, mówi `isHere` (nie leży pod stołem i nie siedzi po grochówce w latrynie). Punkty za karty liczy `settle` dopiero po rozdaniu, razem z odkryciem wszystkich, bo wcześniej zdradzałyby kłamstwo. Dlatego interfejs w trakcie rozdania nie pokazuje niczego, co wynika z zakrytych kart. Gdy krzykną dwie osoby naraz, pierwsza jest ta bliżej po kolei.

Boty mają dwie części: co kładą (`BOT_SKILLS`), i jak wyceniają podejrzenie (`HABITS`, przez `doubt`). Po zmianie punktów sprawdź `--first honest`, `liar` i `paranoid`: żaden z nich nie może wygrywać wyraźnie częściej niż `hard`.

## Co mówi autor

- Druga wersja, z 28 grudnia. Pierwsza „odstawała”, a jej napisy nie pasowały do reszty.

## Pomiar

`npm run sim:liar -- --games 300 --players 8 --first hard`

Pokazuje też to, jak często się kłamie i sprawdza. `--first honest` kłamie tylko, gdy musi, `liar` kłamie, kiedy się da, `paranoid` sprawdza prawie każdego, `trusting` prawie nikogo, `blind` sprawdza na oślep, `one` kładzie po jednej karcie, a `idle` nic nie robi.

Ostatni wynik: lepszy bot wygrywa 47% (36% w trzy osoby, przy równych 33%); kto kłamie, kiedy się da, wygrywa 49%, kto kłamie tylko z musu, 40%, kto sprawdza prawie każdego, 37%, a na oślep, 24%.
