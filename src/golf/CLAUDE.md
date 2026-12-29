# Golf armatni

Na /golf/ i w losowaniu. Autor chciał wyraźnie różnych tras, ruchomych przeszkód, ciekawszego lotu, przyrządów przy armacie i zajęcia po trafieniu. Każdy z trzech dołków trwa do 42 s. Gdy przynajmniej połowa trafi, zostaje najwyżej 14 s. Kolejność daje 5, 3, 2 i 1 pkt, as daje +2, pierwsze odwrócenie armaty na polu +1. Przy remisie najpierw licz dołki, potem mniej strzałów. Trafienia w tym samym ticku są równorzędne.

- Mysz zmienia kierunek i kąt. Lewy przycisk nabija proch, puszczenie strzela. R obraca na dołek. Przytrzymaj Q, aby zobaczyć trasę. Zamiast myszy działają też strzałki i spacja. Wiatr jest przyspieszeniem wzdłuż x. Na obrotowej tarczy kierunek zależy od ustawienia kamery.
- Po trafieniu widok z góry. Klik w czerwony okrąg strąca lecącego generała. R przesuwa flagę o 2 m w stronę celownika raz na dołek. Ostrzał nie daje punktów. Przeładowanie trwa 3 s. Kto już raz dostał na tym dołku, jest bezpieczny. Ochrona obejmuje też lot nisko nad ziemią i ostatnie 6 m od flagi. Na 5 s przed końcem blokujemy ostrzał i przesuwanie dołka.
- W sim/golf.ts x rośnie na wschód, y w głąb pola, z to wysokość nad poziomem odniesienia w metrach. Nie odejmuj gruntu drugi raz. Z velocity korzystają lot i kropki nad lufą. Siłę liczy gra w tickach trzymania, fire to pojedyncze puszczenie albo przesunięcie flagi. Osobny rozkaz blast niesie współrzędne ax i ay. W widoku z góry guardView w ui/world.ts daje rozmiar i środek dla kamery i celownika.
- Dołki są bez powtórzeń w partii. LAYOUTS w data/rules.ts i sim/course.ts opisują teren dla symulacji i makiety. Ruchome części w ui/mechanisms.ts mają ten sam zegar co kolizje. Wiatrak liczony bez sinusa. Magnes ze sklepu dodaje 32 cm do promienia trafienia. Po lądowaniu armata sama patrzy w stronę dołka.
- Nagrania są z istniejącej puli. Nie ma nowych kwestii.

## Trasy

- Poligon. Brama pomiędzy bunkrami i flaga 9 m ponad startem.
- Wieś. Start 6 m nad wsią, wiatrak na torze lotu, stodoły, odbijające siano i krowy.
- Zamarznięte jezioro. Start 8 m nad taflą, rozpęd na lodzie i przejeżdżający pociąg.
- Pole minowe. Pięć skał, od 4 m poniżej startu do 17 m nad nim. Miny wyrzucają dalej. Boty celują w pośrednią półkę.

## Pomiar

npm run sim:golf -- --games 200 --players 8 --first hard

W ośmiu lepszy bot wygrał 62% (przed zmianami 54%). Partia trwała średnio 103 s (wcześniej 121 s). Dołki kończyło odpowiednio 85%, 85%, 88% i 83% graczy. --first full zawsze strzela z pełną mocą, --first idle nic nie robi, --first peaceful nie strzela do innych ani nie przesuwa flagi.

W pozostałych próbach po 200 partii na ośmiu graczy zwykły bot wygrał 11,5%, grający bez ostrzału i przesuwania flagi 17,5%, a strzelający wyłącznie z pełną mocą 0%.
