# Golf armatni

Na prośbę autora zrobiony według projektu z IDEAS. Na stronie /golf/ i w losowaniu. Wszyscy równocześnie wystrzeliwują się do trzech dołków po maksymalnie 60 s. Kolejność daje 5, 3, 2 i 1 pkt, as daje +2, odwrócenie armaty +1. Przy remisie najpierw licz dołki, potem mniej strzałów. Trafienia w tym samym ticku są równorzędne.

- Mysz zmienia kierunek i kąt. Lewy przycisk nabija proch, puszczenie strzela. R obraca na dołek. Przytrzymaj Q, aby zobaczyć trasę z góry. Zamiast myszy działają też strzałki i spacja. Po trafieniu raz można przesunąć flagę o 2 m.
- W sim/golf.ts x rośnie na wschód, y w głąb pola, z w górę, w metrach. Wiatr to przyspieszenie wzdłuż x. Z velocity korzystają lot i kropki nad lufą. Siłę liczy gra w tickach trzymania, fire to pojedyncze puszczenie.
- Dołki są bez powtórzeń w partii. Przeszkody z LAYOUTS w data/rules.ts są wspólne dla lądowania i makiety w ui/models.ts. Lód ślizga, krowa i siano odbijają, mina wyrzuca dalej, błoto zatrzymuje. Magnes ze sklepu dodaje 32 cm do promienia trafienia. Po lądowaniu armata sama patrzy w stronę dołka.
- Nagrania są z istniejącej puli. Nie ma nowych kwestii.

## Pomiar

npm run sim:golf -- --games 200 --players 8 --first hard

W ośmiu lepszy bot wygrał 54%, równy 14%, a strzelający zawsze z pełną mocą (--first full) 0%. Partia z jednym lepszym botem trwała średnio 121 s. --first idle nic nie robi.

## Trasy

Autor zwrócił uwagę, że początkowe trasy wyglądały jak jeden tor w różnych kolorach. Każda ma mieć własną geometrię, cel i sposób gry. Wymiary w LAYOUTS są wspólne dla kolizji i widoku. Uderzenie w budynek, lód wystający z jeziora albo upadek w przepaść cofają do ostatniej armaty.

- Poligon ma bunkry w trzech liniach, flagę po prawej i wieże.
- Wieś to krótki dołek w lewo za stodołami, ze stogami i krowami.
- Zamarznięte jezioro wymaga uwzględnienia poślizgu i ominięcia lodowych bloków.
- Pole minowe to pięć skał nad przepaścią. Zasięg zwykłego strzału jest za mały na jeden skok. Boty celują w pośrednią półkę.
