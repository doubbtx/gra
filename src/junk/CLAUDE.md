# Chowany w graty

Schowani udają graty i wynoszą oknem spirytus, konserwy i kiełbasę generała, a dwie osoby pilnują ze śrutówkami. Wszystko jest w metrach: drzwi są po lewej (`x` ujemne), a `y` rośnie w stronę kamery.

**Duża grupa:** pilnuje co czwarta osoba, najmniej dwie (`RULES.seekers(players)`), więc rund jest zawsze tyle samo. Powyżej ośmiu osób sala jest większa (`HALLS`), ma czwarte okno i więcej gratów. Która to sala, mówi sam numer układu (`stash`, `roomOfStash`).

## Budowa

- **Miejsce i układ.** `stash` w stanie to ziarno razem z numerem miejsca: `placeOf(stash)` oddaje numer z `PLACES` (magazyn, kuchnia, kancelaria, magazyn bez prądu), a `stashOf` w `sim/stash.ts` układa graty. Stan pamięta poza tym tylko rozbite graty (`gone`). Miejsca kolejnych rund są w `route`, a prąd wysiada dopiero w ostatniej.
- **Kto szuka:** `order` po dwie osoby na rundę, pyta się o to `seekersOf` i `seeks`. Przy nieparzystej liczbie ostatni szuka sam i ma więcej czasu.
- **Nowy grat** potrzebuje wpisu w `KINDS`, liczby sztuk w każdym miejscu (`PLACES[…].counts`), bryły w `ui/models.ts`, koloru odłamków w `BITS` i dźwięku w `BREAKS` (`ui/sound.ts`). Nowe miejsce: `PLACES`, kolory w `THEMES` (`data/look.ts`), napisy w `TEXTS.signs`, `places` i `photo`, tło w `SCENES`.
- **Łup** leży w `loot` (przed tickiem `at` jeszcze go nie ma), a niesiony jest w `p.loot`. Podnosi się samym wejściem na niego, punkty daje dopiero okno (`steal`).
- **Strzał** liczy `hitOf`, zmianę w grat `likeAt`, a kopniaka `palAt`. Z tego samego rysują się obwódka i napis. Śrut leci wysoko, więc niski grat trzeba brać z góry.
- **Znaleziony** stoi z rękami w górze, potem jest za oknem (`isOut`: nikt go nie widzi ani nie trafi) i wraca jako inny grat przez okno najdalej od szukających.
- Interfejs nie pokazuje szukającemu podpisów ani butów spod nieruszającego się grata. Łup i okna ze znaczkami widzą tylko schowani.

Kto stoi w miejscu, tego po 9 sekundach słychać (`nextNoise`), a przejście półtora metra liczy czas od nowa. Łup brzęczy w ruchu (`clink`). Gwizd na własne życzenie daje punkt tylko tuż przy szukającym.

## Co mówi autor

- Poprzednia wersja (jedna osoba szuka, reszta stoi): szukanie spoko, ale po dwóch, trzech rundach nuda, a całość za długa. Stąd wybrana przez autora wersja A z kradzieżą, dwoma szukającymi i powrotem przez okno. Partia w osiem osób trwa 4:40 zamiast 6:44.
- Nie wiemy jeszcze, co autor sądzi o nowej wersji.

## Pomiar

`npm run sim:junk -- --games 24 --players 8 --first hard` (około minuty; puść dwa naraz z różnym `--seed`)

Głupie strategie do `--first`: `idle` nic nie robi, `statue` tylko się chowa, `greedy` bierze pełne kieszenie, `single` nosi po jednej rzeczy, `runner` ciągle biega, `kicker` kopie kolegów, `loud` gwiżdże, kiedy się da, a szukając `mad` strzela na oślep, `deaf` nie słucha, `camper` pilnuje okna.

Ostatni wynik, osiem osób: lepszy bot wygrywa 50–63%, zwykły 17%, kto stoi 0%, kto strzela na oślep 8%. Na rundę wypada około 10 znalezionych i 12 wyniesionych rzeczy, szukający zdobywa 14,5 punktu, a schowany 3,5 w każdej z trzech rund.
