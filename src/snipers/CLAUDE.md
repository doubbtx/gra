# Zawody snajperskie

Zawody snajperskie. Wszystko jest w metrach: `x` w bok, `y` w głąb łąki, `z` w górę, a celowanie w metrach na metr. Partia trwa 2:12 i ma trzy części, a w każdej wszyscy strzelają z innej broni (`rearm`): pięć broni jest w `data/guns.ts`, a `gunOf(state)` mówi, którą się teraz strzela. Krzywą lufę z przetargu losuje `bend`.

Lot pocisku, wiatr, bujanie lunety i krowy liczy `sim/flight.ts`: pocisk hamuje na powietrzu, więc lot z każdej broni jest policzony z góry i daje go `flightOf`. W lunecie są same kreski, bez cyfr i bez odległości, bo to ma się wyczuć. Nie dopisuj ich. Wygląd lunet jest w `SCOPES` w `data/look.ts`. Lunetę podnosi tylko interfejs, symulacja o niej nie wie. Cel z `cart` jeździ na wózku.

Beczka i dzwon to cele na złość. Każde stoi najwyżej raz na każdą broń: trafione wraca dopiero po następnym `rearm`. Dym trwa 2,5 s dla wszystkich tak samo, a krowy są dwie i przebiegają w 5,5 s. Krowa zatrzymuje pocisk, ale nic nie kosztuje.

Rysowany pocisk liczy `ui/tracer.ts`, osobno od zasad. W zasadach wychodzi z oka i po jednym ticku jest kilkanaście metrów dalej, więc na ekranie przeskakiwałby od razu pod krzyż. Na rysunku wychodzi z wylotu lufy (`muzzleOf`, a w lunecie spod dolnej krawędzi szkła), pierwsze metry widać wolniej, a przed najbliższym celem jest już tam, gdzie w zasadach. Odrzut i bujanie po strzale narastają łagodnie (`KICK_PEAK` w `ui/world.ts`, `calmed` w `ui/main.ts`), bo szarpnięcie w klatce strzału wyglądało jak przeskok pocisku. Pilnuje tego `test/tracer.test.ts`.

Dalekie rzędy łatwo robią się zbyt opłacalne: po zmianie punktów, broni albo powrotów celów sprawdź `--first near` i `far`, a także `stiff`, który nie uczy się broni. `--gun 3` mierzy jedną broń.

## Co mówi autor

- Autor: za łatwo, gdy wie się, na ile strzelać. Dlatego co partię inna broń i kreski bez cyfr. Pocisk wylatuje z lufy, leci tam, gdzie się celuje, i dopiero potem opada i skręca. Nie może przeskakiwać.
- „znerfić te krowy i dym jeszcze bardziej, bo to wkurwia tylko”. Wcześniej krowy i dym zajmowały razem około 100 ze 132 sekund strzelania, a teraz około 24. Nie wydłużaj ich.

## Pomiar

`npm run sim:snipers -- --games 400 --players 8 --first hard`

`--first near` i `far` strzelają tylko do najbliższych albo najdalszych celów, `calm` nie patrzy na wiatr, `stiff` nie uczy się broni, a `spite` woli beczki i dzwony.

Ostatni wynik (trzy bronie w partii): lepszy bot wygrywa 66% w osiem osób, a `spite` 16%, bo sama złośliwość daje niewiele. Na partię wypadają trzy dymy i trzy przebiegi krów.
