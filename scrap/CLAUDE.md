# Wojna złomów

Samodzielna gra dla jednej osoby z siedmioma botami pod `/scrap/`. Pierwotny pomysł autora to budowa auta i bijatyka. Autor odrzucił widok z góry i zaakceptował kamerę za autem, budżet, samodzielne celowanie i utratę części. Chce dopracowanej grafiki oraz UI. Nie przywracać starego pliku HTML z historii.

## Jak grać

- W ciągu 20 s można dowolnie przebudować startowe auto za 16 śrub. Wybierz podwozie lub część i jedno z ośmiu miejsc. Na przykład dwie piły na lewym boku zaatakują przy ocieraniu się o rywala lewą stroną. „Usuń” zwraca koszt. Przeciągnij palcem po aucie, by je obrócić.
- Wspólny los obejmuje po trzy podwozia, części kontaktowe, bronie i urządzenia. Dodatkowo każdy ma do wyboru młot. W grze jest 17 części. Lekki pojazd mocniej reaguje na odrzut. Młot na zbyt lekkim podwoziu przewraca również atakującego.
- Po montażu jest czterosekundowa prezentacja samochodów. Trzy bitwy trwają po 45 s lub do pozostania jednego sprawnego auta. Na Placu pras zjedź z czerwonego pasa, na Składzie opon walcz o naprawę, w Zgniatarce wykorzystaj przeciwbieżne taśmy. W ostatnich 20 s czerwone obrzeża zabierają blachę.
- WASD prowadzi auto, przeciąganie lub Q i F zmienia kierunek luf do 45 stopni na każdą stronę, R ustawia je prosto. Spacja uruchamia wszystkie bronie, E sprzęt. Na telefonie służą do tego gałka, przeciąganie i dwa przyciski. Zielony celownik oznacza auto na linii strzału.
- Atak z boku może urwać koło, odsłonięty tył to ryzyko uszkodzenia silnika. Broń odpada po uszkodzeniu zajmowanego przez nią miejsca. Rozbity gracz steruje chwytakiem i zrzuca złom z sekundowym ostrzeżeniem, co 5 sekund.
- Co 20 zadanych obrażeń jest 1 punkt, za rozbicie 2, za przetrwanie 4. Przy remisie gracze dzielą miejsce. Między bitwami auto wraca do pełnej sprawności, można zmienić jedno miejsce. Pierwsze 8 s wybierają pozostali, ostatnie 4 s gracze z najniższym wynikiem. Przy pełnym remisie wszyscy mają 12 s.

## Budowa i pomiary

Strona korzysta z otwarcia, kart, pauzy, podium, nagrań, modeli generałów i sterowania z głównej gry. Rejestruje wpis tylko podczas otwarcia własnej strony. Kod w katalogu strony, poza rejestrem rozgrywek w pokojach, nie zmienia wersji serwera. Przy dołączeniu do kampanii trzeba przenieść zasady do src, podłączyć losowanie, ekwipunek, testy sieciowe i zgrać wdrożenie z serwerem pokoi.

`data/parts.ts` zawiera ofertę, koszt i masę. `sim/game.ts` opisuje bitwy i montaż. Współrzędne symulacji x i y odpowiadają x i −z w scenie. `ui/models.ts` buduje auta, `ui/scenery.ts` otoczenie, `ui/world.ts` ustawia kamerę, animuje i rysuje scenę. W `ui/main.ts` są sterowanie, dźwięk i interfejs. `sim/online.ts` zawiera boty i opis reguł dla wspólnej pętli.

`node test/scrap.test.ts` sprawdza m.in. budżet, celowanie, zestawy, dźwig, uszkodzenia, zmianę wyposażenia i powtarzalność partii. `npm run sim:scrap -- 200` mierzy każdego z pięciu graczy testowych przeciwko siedmiu zwykłym botom na tych samych 200 ziarnach. Wspólne pierwsze miejsce liczy się jako wygrana.

| Pierwszy gracz | Wygrane | Średni czas | Obrażenia |
|---|---:|---:|---:|
| Lepszy | 59% | 109 s | 701 |
| Zwykły | 5% | 112 s | 404 |
| Losowy montaż | 6,5% | 112 s | 395 |
| Bez sterowania | 0% | 119 s | 84 |
| Tylko taranowanie | 0% | 113 s | 240 |

W pierwszej próbie lepszy bot wygrał 20% z 50 partii. Po dopracowaniu doboru broni i zachowywania jej między bitwami mieści się w celu 50–65%. Sam pomiar nie potwierdza przewagi zwykłego montażu nad losowym. Lepszy bot inaczej też jeździ i strzela.

Hala, drzwi i stanowiska pochodzą z Warsztatu. Podwozia i kierowcy pochodzą z Rajdu. Klucze jeep, tank, tow i launcher są bazą czterech konstrukcji bez ich oryginalnej broni. Miniatury z tych samych modeli powstają przez `node scripts/scrap-parts.cjs` przy działającym Vite.

## Historia projektu

### Przebieg partii według pierwotnego projektu

1. **Budowa · 20 sekund.** Wszyscy dostają ten sam losowy wybór. W każdej z czterech kategorii są trzy propozycje. Gracz wybiera podwozie, przód, dach i tył. Im cięższy zestaw, tym wolniej jedzie i tym trudniej go zepchnąć.
2. **Pierwsza bitwa · do 45 sekund.** Wszyscy walczą na dużej arenie. Trafienia mogą urywać części jak w Rajdzie. Po rozbiciu auta gracz przejmuje dźwig i zrzuca złom na pozostałych.
3. **Przebudowa.** Każdy widzi auta rywali i może wymienić jedną część. Ostatni w tabeli wybiera na końcu, więc widzi też zmiany przeciwników.
4. **Druga bitwa, kolejna wymiana i finał.** Łącznie trzy bitwy po 45 sekund i dwie okazje do zmiany zestawu.

### Jak części współpracują

Efekt ma wynikać z działania obu części. Przykładowo olej zostaje na ziemi, więc można go podpalić, a rywal może zgasić pożar. Samo zamontowanie pary nie daje ukrytej premii.

| Połączenie | Co daje | Co na to pomaga |
|---|---|---|
| Rozlewacz oleju i miotacz ognia | Płonąca kałuża | Armatka wodna |
| Armatka wodna i prądnica | Mokrego kopie dwa razy mocniej | Olej: po nim woda spływa |
| Magnes i piła | Złapany nie ucieka spod piły | Klin i rakieta |
| Klin i rakieta | Przewraca na dach | Ciężkie podwozie |
| Działo i lekkie podwozie | Odrzut robi za napęd | Harpun |
| Harpun i kolce | Wciąga na kolce | Magnes: wyrywa harpun |

### Co sprawdzić przed przyjęciem zasad

- **Ocena.** Najmocniejszym elementem projektu jest wymiana jednej części po obejrzeniu aut rywali. Gracz, którego w pierwszej bitwie harpun wciągnął na kolce, może w drugiej zamontować magnes, jeśli jest w puli. Widać wtedy, czego nauczył się z porażki.
- **Ryzyko.** Wspólne losowanie daje wszystkim równe możliwości, ale może zabraknąć odpowiedzi na silny zestaw. W pomiarach warto rozróżnić partie z dostępną obroną i bez niej.
- **Cele pomiarów na botach.** Sprawdzić osobno każdą część i każdą parę. Przy ośmiu równych graczach szansa wygranej wynosi 12,5%. Dobre połączenie powinno osiągać około 18,75% (1,5 raza tyle), pojedyncza część najwyżej 15,625% (1,25 raza tyle). Losowe składanie auta powinno przegrywać ze świadomym wyborem. To cele, nie wyniki testów.
- **Losowanie minigier.** Rozdzielać Wojnę złomów, Rajd, Załogę i Warsztat, żeby gry z pojazdami nie następowały po sobie.

### Archiwum usuniętego prototypu

Poniższe szczegóły opisują dawną wersję z botami pod `/scrap/`. Nie są zatwierdzonymi zasadami nowej wersji. Prototyp nie był podłączony do serwera pokoi.

#### Katalog 16 części

Z czterech części w każdej kategorii losowano trzy na całą partię. Liczby w tabeli oznaczają masę w tonach.

| Część | Masa | Działanie w prototypie |
|---|---:|---|
| **Podwozie** | | |
| Buggy | 1 | Szybkie, silnie reaguje na odrzut |
| Gąsienice | 6 | Chronią przed ogłuszeniem przez klin z rakietą |
| Terenówka | 3 | Zachowuje przyczepność na oleju |
| Furgon | 4 | Daje 8 dodatkowych punktów blachy |
| **Przód** | | |
| Piła | 3 | Tnie przy kontakcie, także na postoju |
| Klin | 2 | Z rakietą odrzuca i ogłusza zamiast przewrócić auto na dach |
| Kolce | 2 | Ranią również na postoju |
| Pług | 4 | Odpycha i zmniejsza obrażenia od przodu o około 30% |
| **Dach** | | |
| Miotacz ognia | 3 | Podpala kałuże oleju |
| Armatka wodna | 2 | Moczy, odpycha i gasi ogień |
| Działo | 5 | Odpycha oba auta w przeciwnych kierunkach |
| Harpun | 2 | Przyciąga cel do zderzaka |
| **Tył** | | |
| Rozlewacz oleju | 2 | Zostawia śliską kałużę i chroni przed zmoczeniem |
| Prądnica | 4 | Zadaje pobliskim autom 6 obrażeń, mokrym 12 |
| Magnes | 3 | Przyciąga auta i zrywa harpun |
| Rakieta | 2 | Przyspiesza w kierunku jazdy i wzmacnia uderzenie |

#### Areny

Pierwszą arenę losowano, potem przechodzono do kolejnych w podanej kolejności, po trzeciej wracając do pierwszej. Każda pojawiała się raz. Przez ostatnie 20 sekund bitwy strefa przy krawędziach rosła i zadawała 6 obrażeń co pół sekundy.

- **Plac pras.** Co 5 sekund prasa uderzała w oznaczony czerwienią pas. Trafione auto traciło 22 punkty blachy i na chwilę przestawało reagować.
- **Skład opon.** Zielony klucz na środku naprawiał 25 punktów blachy. Pojawiał się po 4 sekundach i wracał 8 sekund po użyciu.
- **Zgniatarka.** Dwie taśmy przesuwały auta w przeciwnych kierunkach.

#### Uszkodzenia, dźwig i wynik

- Auto zaczynało każdą bitwę ze 155 punktami blachy plus ewentualne dodatki. Po spadku do 40 lub mniej odpadała jedna część z przodu, dachu albo tyłu. Miejsce utraty nie zależało od kierunku trafienia. Przed następną bitwą auto odzyskiwało część i pełną wytrzymałość.
- Po rozbiciu pierwszy zrzut był dostępny po sekundzie, kolejne co 5 sekund. Złom spadał sekundę po wskazaniu miejsca, zadawał 15 obrażeń i na chwilę ogłuszał.
- Bitwa kończyła się po 45 sekundach albo gdy zostawało najwyżej jedno sprawne auto. Każdy ocalały zdobywał **4 pkt**, rozbicie rywala dawało **2 pkt**, a każde 20 obrażeń zadanych rywalom w całej partii dawało **1 pkt**. Liczyły się też trafienia z dźwigu. Przy równej sumie gracze dzielili miejsce.
- Wymiana trwała 12 sekund. Pierwsze 8 sekund należało do graczy powyżej ostatniego miejsca, ostatnie 4 do wszystkich zajmujących ostatnie miejsce. Przy pełnym remisie wszyscy mogli wybierać przez 12 sekund.

#### Sterowanie i informacje na ekranie

- W garażu kliknięcie albo strzałki i Enter montowały część. Gracz widział masę, prędkość, blachę, podpowiedź do zestawu oraz opis areny. Przy wymianie widział też zestawy rywali.
- WASD lub strzałki kierowały autem albo dźwigiem. Przód działał przy kontakcie. Spacja uruchamiała broń dachową z automatycznym wyborem najbliższego celu w zasięgu albo zrzut złomu. E włączało tylny sprzęt.
- Na ekranie dotykowym były wybór części palcem, gałka i przyciski sprzętu. Na padzie Xbox A służyło do montażu, prawy spust do broni lub dźwigu, lewy do tylnego sprzętu.
- Podsumowanie pokazywało punkty, zadane obrażenia, rozbite auta i liczbę przetrwanych bitew.

[Projekt pierwotny](https://github.com/doubbtx/gra/commit/ab22bc4) · [Prototyp z botami](https://github.com/doubbtx/gra/commit/b70f2b8) · [Usunięcie prototypu](https://github.com/doubbtx/gra/commit/14e4621)
