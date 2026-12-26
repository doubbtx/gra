# Pomysły

Zapisany pomysł nie jest jeszcze decyzją. Co już ustalone, jest w `PRODUCT.md`.

## Minigry

| Minigra | Pomysł | Miejsce (propozycja) | Stan |
|---|---|---|---|
| Jeden nabój | FPS. Jeden strzał, po pudle trzeba biec po nabój. Trafiasz, zabierasz czapkę, a stos na głowie zdradza Cię zza muru. | Jednostka wojskowa | Grywalna z botami |
| Zamiana | Bijatyka z góry: serie ciosów, chwyt i rzut rywalem, okna i orkiestron, przez które się wylatuje, i cztery rzeczy do rzucania. Co 15 sekund czapki przeskakują na inne głowy, a rany zostają na ciele. Od początku tury widać, kim się zaraz będzie. Punkty za nokaut, wyrzucenie z sali i serca nowego ciała | Sala balowa w kasynie oficerskim | Grywalna z botami |
| Kto tu jest człowiekiem | Generałowie przebrani za rekrutów robią to, co pokazuje tablica. Kto się myli albo spóźnia, tego można wskazać. Prawdziwi rekruci też się czasem mylą, a po pudle dostaje się czkawkę, którą wszyscy widzą. | Defilada | Grywalna z botami |
| Tor pułapek | Trzy biegi. Szesnaście pułapek stoi na torze od początku, a odpala je każdy, wskazując je myszką. Pierwsze trafienie zabiera czapkę, drugie wyrzuca z biegu, a kto odpadł albo dobiegł, dalej odpala i ładuje się dwa razy szybciej. Punkty za miejsce i za złapanych rywali. | Zimowy poligon | Grywalna z botami |
| Pętla | Sześć zmian noszenia skrzyń. W każdej następnej Twoje tekturowe kopie powtarzają poprzednie. Cudzą kopię można przewrócić. | Magazyn sprzętu | Grywalna z botami |
| Rajd | Trzy okrążenia wojskowymi pojazdami. Tył zrywa się od puszczonego gazu, za szybkiego wejścia albo ręcznego, a trzyma się go gazem i kontrą. Za drift lecą punkty, kolejny bez przerwy podbija mnożnik, a wał, bączek albo trafienie kasuje niezapisane. O miejscu decyduje suma punktów i premii za metę. Każdy celuje myszką i nic nie naprowadza się samo. Sześć pojazdów różni się prowadzeniem, przelicznikiem punktów i sprzętem: karabinek, wyciąg, rakieta, grochówka, kartofle do rury wydechowej i armata. | Letni poligon o zachodzie słońca | Grywalna z botami |

Mapa prowincji to makieta na stole w sztabie, z generałami jako figurkami. Stąd wchodzi się do minigier i tu wracają ich wyniki. Można też wylosować wynik bez grania. Zasady zajmowania ziem i cztery przedmioty (tarcza, pułapka, desant, rozkaz dzienny) są propozycją i czekają na ocenę. Opisuje je `src/campaign/data/`.

## Survivors na dwóch arenach

**Status:** odłożony, podoba się. Może wrócić jako minigra.

- Dwóch graczy, każdy na własnej arenie, z tymi samymi falami wrogów i tą samą pulą ulepszeń. Broń strzela sama. Mecz trwa około 8 minut i wygrywa ten, kto dłużej przeżyje.
- Przy każdym awansie wybór: wzmocnić siebie albo postawić fabrykę, która po około minucie zaczyna wysyłać wrogów na arenę rywala.
- Ręka: uniki i ryzykowne zbieranie doświadczenia. Głowa: moment postawienia fabryki i kontrowanie buildu rywala.
- Rywalem może być nagranie meczu innego gracza, więc gra działa także przy kilku osobach online. Osobne areny zmniejszają kłopot z opóźnieniami sieci.
- Główne ryzyko: jeśli wysyłanie wrogów będzie za słabe, zostaną dwie osobne gry obok siebie.
- Możliwe dodatki: draft broni przed meczem, wyzwanie dnia ze wspólnym rankingiem, tryb 2 na 2 (jeden walczy, drugi prowadzi fabryki).
- Pierwszy krok: prototyp bez serwera. Jedna arena, kilka broni, fabryki, rywal sterowany przez komputer.

## Uwagi autora po graniu

Kolumny z ocenami to słowa autora. „Propozycja” to nasz pomysł, jak na nie odpowiedzieć. Pierwsza ocena jest z rana, a druga z popołudnia 26 grudnia 2026, już po przeróbkach.

| Kolejność | Minigra | Pierwsza ocena | Druga ocena | Propozycja |
|---|---|---|---|---|
| 1 | Rajd | Zamysł dobry, ale potrzeba więcej skilla. Może drift. Strzelanie i celowanie myszką | Ma być bardziej realistycznie. Drift tylko na spacji jest bez sensu, a za drift mają być punkty, jak w innych grach | Zrobione: nowa jazda i punkty za drift, opis niżej. Czeka na ocenę |
| 2 | Tor pułapek | Słaby | Dalej średni. Bardzo prosty koncept i nie ma frajdy, potrzebna całkowita przeróbka | Zupełnie nowe zasady, opis niżej. Zatwierdzone, następne w kolejce |
| 3 | Pętla | Spoko, ale ma być dużo przeszkadzania sobie nawzajem | Też spoko | Kradzież skrzyń z cudzej rampy, rzucanie skrzynią w rywala, zastawianie drogi. Uzgodnione, jeszcze niezrobione |
| 4 | Kto tu jest człowiekiem | Fajne | Spoko, wydaje się trudne, ale spoko | Zasady bez zmian. Można złagodzić sam początek: wolniejsze pierwsze komendy i późniejsze zmyłki |
| – | Zamiana | Fajny pomysł, słabe wykonanie, nie ma frajdy | Już jest lepiej | Nowa walka zostaje. Następne zmiany dopiero po konkretnej uwadze |
| – | Jeden nabój | Spoko, ale mapa musi być większa | Bez zmian | Większa mapa zostaje, nic nie ruszamy |
| – | Minigra w duchu Vampire Survivors | Można przemyśleć | | Pierwsza wersja, Nocna warta, jest gotowa na osobnej gałęzi. Nie wchodzi do gry, dopóki autor jej nie obejrzy |

Wspólne dla wszystkich: więcej umiejętności i więcej przeszkadzania sobie nawzajem.

### Rajd: prawdziwy poślizg i punkty

- Poślizg bierze się z jazdy, a nie z klawisza. Tył ucieka, gdy ktoś wejdzie w zakręt za szybko, odejmie gaz albo mocno go doda. Utrzymuje się go gazem i kontrą.
- Spacja to hamulec ręczny. Pomaga zerwać przyczepność w ciasnym zakręcie, ale trzymana cały czas tylko hamuje.
- Czuć ciężar: pojazd nurkuje przy hamowaniu i przechyla się w łuku, a droga, trawa i błoto trzymają inaczej.
- Punkty lecą w trakcie poślizgu: im większy kąt, prędkość i długość, tym więcej. Kolejne poślizgi bez przerwy podbijają mnożnik, a jazda tuż przy bandzie daje premię.
- Bączek albo uderzenie w bandę kasuje punkty, które jeszcze nie są zapisane. Trafienie rywala w trakcie poślizgu kasuje jego punkty, więc strzelanie ma sens.
- O miejscu decyduje suma punktów za drift i premii za kolejność na mecie. Dopalenie po poślizgu znika.

### Tor pułapek: jedni biegną, drudzy sterują torem

- W każdym biegu dwie osoby siedzą w wieży i sterują pułapkami, a reszta biegnie. Potem jest zmiana, aż każdy raz posiedzi w wieży. To trzy albo cztery krótkie biegi.
- Każda pułapka działa tylko raz na bieg. Wieża czeka, aż wbiegnie jak najwięcej osób, a biegnący udają, że wchodzą, cofają się i wypychają kogoś przodem.
- Pułapki są duże i widowiskowe: toczące się bale, ciężar na dźwigu, zapadający się most, pole minowe. Każdą da się przeżyć, jeśli ktoś dobrze zareaguje.
- W kilku miejscach jest wybór: droga krótka i groźna albo długa i bezpieczniejsza.
- Kto dobiegnie, wpada do wieży i wyrzuca z niej sterujących za dodatkowe punkty.
- Wieża dostaje punkty za każdego złapanego, a biegnący za dotarcie do końca i kolejność.
- Zostaje zimowy poligon, modele i część pułapek. Zasady, tor i boty są od nowa.
