# Produkt

Zasady, według których rozstrzygamy, co wchodzi do gry i jak ma działać. Jeśli pomysł kłóci się z zasadą, zmieniamy pomysł albo świadomie zmieniamy zasadę w tym pliku.

Status: szkic. Rzeczy oznaczone **[założenie]** są propozycją, nie decyzją. Lista jest na końcu.

## Co robimy

Wielka strategia wojenna w przeglądarce, z rdzeniem w duchu Hearts of Iron. Gracz prowadzi całe państwo: ustawia gospodarkę, produkuje sprzęt, buduje armię i planuje działania na frontach. Czas płynie i można go w każdej chwili zatrzymać.

Od dużych gier tego typu różni nas próg wejścia i długość: gra otwiera się z linku, a kampania mieści się w jednym wieczorze.

**Dla kogo:** dla kogoś, kto lubi planować wojnę bardziej niż klikać jednostki, ale nie ma 40 godzin na naukę i 20 na jedną partię.

## Rdzeń

```
fabryki → sprzęt → dywizje → front → prowincje → fabryki
             ↑                  ↓
        zaopatrzenie  ←  straty i zużycie
```

Najważniejsze w tej pętli jest **opóźnienie**. Decyzja o fabrykach podjęta dziś rozstrzyga bitwę za kilka miesięcy gry. Napięcie bierze się z tego, że gracz zgaduje, jakiej armii będzie potrzebował, zanim się o tym przekona.

## Zasady

1. **Wojnę wygrywa gospodarka, a front wystawia rachunek.** Każda mechanika bojowa musi prowadzić z powrotem do produkcji, zaopatrzenia albo ludzi. Jeśli nie prowadzi, nie wchodzi do gry.
2. **Gracz dowodzi, nie klika.** Rozkazy wydaje się armiom i frontom. Dywizję można przesunąć ręcznie, ale na normalnym poziomie trudności nigdy nie jest to potrzebne do wygranej.
3. **Każdy wybór coś kosztuje.** Fabryka czołgów to fabryka, która nie robi dział. Jeśli jedna opcja jest zawsze najlepsza, to błąd balansu.
4. **Przegraną da się wyjaśnić.** Gracz, który stracił front, ma móc dojść po śladach do przyczyny: brak paliwa, bo stracona linia kolejowa, bo brak rezerw. Losowość dodaje niepewności, ale sama nie rozstrzyga wojen.
5. **Głębia bierze się z połączeń, nie z liczby systemów.** Nowy system musi wpływać na co najmniej dwa istniejące. Wolimy pięć systemów, które się zazębiają, niż piętnaście osobnych ekranów.
6. **Komputer gra według tych samych reguł.** Jeśli na wyższym poziomie dostaje premię, gracz widzi ją przed startem.
7. **Od linku do pierwszej decyzji mija mniej niż minuta.** Bez konta, instalacji i obowiązkowego samouczka. Gra uczy w trakcie.
8. **Zamknięcie karty niczego nie psuje.** Stan zapisuje się sam. Stare zapisy działają po aktualizacji gry albo gra jasno mówi, że nie może ich wczytać. Nigdy nie kasujemy ich po cichu.
9. **Świat to dane, nie kod.** Mapa, państwa, jednostki i wydarzenia są w plikach danych. Nowy scenariusz nie wymaga zmian w silniku.

## Pierwsza grywalna wersja

Ma odpowiedzieć na jedno pytanie: **czy gracz czuje na froncie skutki tego, jak ustawił fabryki kilka miesięcy wcześniej?** Jeśli nie, poprawiamy rdzeń, zanim cokolwiek dołożymy.

| Wchodzi | Czeka |
|---|---|
| Dwa państwa, jeden front, około 30 prowincji | Większa mapa, sojusze, dyplomacja |
| Trzy rodzaje sprzętu: broń piechoty, artyleria, czołgi | Lotnictwo, flota |
| Przydział fabryk do linii produkcyjnych | Handel i surowce |
| Własny skład dywizji (prosty szablon) | Badania, drzewko celów narodowych |
| Zaopatrzenie po drogach i kolei | Okupacja, partyzantka |
| Linia frontu i rozkaz natarcia | Generałowie, doktryny |
| Przeciwnik sterowany przez komputer | Gra wieloosobowa |
| Pauza, prędkości, automatyczny zapis | Edytor scenariuszy |

Cel: jedna partia trwa 20–30 minut, a po przegranej chce się spróbować innego ustawienia gospodarki.

Kolumna „Czeka" to kolejka, nie obietnica. Każda pozycja przechodzi przez zasadę 5.

## Czego nie robimy

- Nie kopiujemy Hearts of Iron. Inspirujemy się mechaniką, ale nazwy, grafiki, teksty, ikony, układ ekranów i dane mapy są nasze. Nazwy tamtej gry nie używamy w tytule ani w promocji.
- Nie robimy gry zręcznościowej ani RTS-a. Refleks nie daje przewagi.
- Nie robimy mechanik, które karzą za nieobecność: energii, odliczania, codziennych nagród.
- Nie gonimy za realizmem. Jeśli realistyczne rozwiązanie jest nudne albo niezrozumiałe, wygrywa prostsze.
- Zbrodni wojennych nie zamieniamy w mechanikę z premiami. Symboli reżimów totalitarnych nie używamy.

## Otwarte decyzje

Dopóki decyzja nie zapadnie, pracujemy według założenia. Po decyzji poprawiamy treść pliku i usuwamy wiersz.

| Pytanie | Założenie | Dlaczego tak | Kiedy trzeba rozstrzygnąć |
|---|---|---|---|
| Jaki świat? | Fikcyjny kontynent, technika lat 30. i 40. | Mapę można zbalansować od zera, bez zbierania danych historycznych i bez problemu z symbolami. Koszt: tracimy „a co, gdyby Polska…", czyli dużą część uroku gatunku. | Przed rysowaniem docelowej mapy. Pierwsza wersja działa na dowolnej. |
| Jeden gracz czy wielu? | Jeden | Nie trzeba serwera, kont ani stałych kosztów. Powtarzalna symulacja (patrz `CLAUDE.md`) zostawia otwartą drogę do gry wieloosobowej. | Przed pierwszą linią kodu sieciowego |
| Jak długa kampania? | 2–3 godziny | Mieści się w wieczorze i odróżnia nas od dużych gier | Po testach pierwszej wersji |
| Na jakie urządzenia? | Komputer, potem tablet. Telefon bez obietnic. | Mapa z frontami potrzebuje miejsca | Przed projektem docelowego interfejsu |
| W jakim języku? | Polski, teksty trzymane poza kodem | Angielski dokładamy później bez przeróbek | Przed publicznym pokazaniem |
| Za darmo czy na sprzedaż? | Za darmo, bez reklam | Na razie sprawdzamy, czy gra jest dobra | Po testach pierwszej wersji |
| Jaka nazwa? | Robocza: „gra" | | Przed publicznym pokazaniem |
