# Pomysły

Zapisany pomysł nie jest jeszcze decyzją. Co już ustalone, jest w `PRODUCT.md`.

## Minigry

| Minigra | Pomysł | Miejsce (propozycja) | Stan |
|---|---|---|---|
| Jeden nabój | FPS. Jeden strzał, po pudle trzeba biec po nabój. Trafiasz, zabierasz czapkę, a stos na głowie zdradza Cię zza muru. | Jednostka wojskowa | Grywalna z botami |
| Zamiana | Bijatyka z góry: serie ciosów, chwyt i rzut rywalem, okna i orkiestron, przez które się wylatuje, i cztery rzeczy do rzucania. Co 15 sekund czapki przeskakują na inne głowy, a rany zostają na ciele. Od początku tury widać, kim się zaraz będzie. Punkty za nokaut, wyrzucenie z sali i serca nowego ciała | Sala balowa w kasynie oficerskim | Grywalna z botami |
| Kto tu jest człowiekiem | Generałowie przebrani za rekrutów robią to, co pokazuje tablica. Kto się myli albo spóźnia, tego można wskazać. Prawdziwi rekruci też się czasem mylą, a po pudle dostaje się czkawkę, którą wszyscy widzą. | Defilada | Grywalna z botami |
| Tor pułapek | W każdym biegu dwie osoby siedzą w wieży i odpalają pułapki, a reszta biegnie. Każdy raz trafia do wieży. Jedenaście pułapek, każda działa raz na bieg: pole minowe, lód, zapadnie, bale, most nad rozpadliną i kotły na dźwigu. Złapany wraca pod chorągiewkę. Pierwszy na mecie zaczyna szturm: pułapki gasną, a na wieży wszyscy zrzucają się nawzajem. Punkty za metę, złapanych i zrzuconych. | Zimowy poligon | Grywalna z botami |
| Pętla | Sześć zmian noszenia skrzyń. W każdej następnej Twoje tekturowe kopie powtarzają poprzednie. Cudzą kopię można przewrócić. | Magazyn sprzętu | Grywalna z botami |
| Rajd | Trzy okrążenia wojskowymi pojazdami. Tył zrywa się od puszczonego gazu, za szybkiego wejścia albo ręcznego, a trzyma się go gazem i kontrą. Za drift lecą punkty, kolejny bez przerwy podbija mnożnik, a wał, bączek albo trafienie kasuje niezapisane. O miejscu decyduje suma punktów i premii za metę. Każdy celuje myszką i nic nie naprowadza się samo. Sześć pojazdów różni się prowadzeniem, przelicznikiem punktów i sprzętem: karabinek, wyciąg, rakieta, grochówka, kartofle do rury wydechowej i armata. | Letni poligon o zachodzie słońca | Grywalna z botami |

Mapa prowincji to makieta na stole w sztabie, z generałami jako figurkami. Stąd wchodzi się do minigier i tu wracają ich wyniki. Można też wylosować wynik bez grania. Zasady zajmowania ziem i cztery przedmioty (tarcza, pułapka, desant, rozkaz dzienny) są propozycją i czekają na ocenę. Opisuje je `src/campaign/data/`.

## Sklepy na mapie

**Status:** pomysł autora z 26 grudnia 2026. Zapisany, czeka na decyzję. W kodzie nic nie ma.

**Pomysł autora:** na mapie stoi kilka sklepów. Dochodzi się do nich, wygrywając minigry, i kupuje rzeczy, które pomagają w następnych minigrach i w zajmowaniu ziem: lepsze auto, wytrzymałość, mocniejsze ciosy, szybszy bieg.

**Co w tym dobre:** dziś wszystkie prowincje są takie same, poza tymi ze skrzynią. Sklep daje powód, żeby iść w konkretną stronę i bić się o konkretne miejsce.

**Co może popsuć grę i jak to obejść:**

| Kłopot | Propozycja |
|---|---|
| Kto wygrywa, ten kupuje, więc wygrywa jeszcze częściej. Po trzech rundach reszta nie ma szans | Zakup działa w jednej, najbliższej minigrze, a potem znika. Nic nie zostaje na stałe |
| Jest sześć minigier, a gra się osiem rund. Lepsze auto może się nie przydać ani razu | Najpierw losuje się minigra, a dopiero potem otwiera się sklep. Leżą w nim rzeczy właśnie do niej |
| Ostatni w tabeli nie ma pieniędzy, więc nie ma też po co iść do sklepu | Żołd dostaje każdy po każdej minigrze: pierwszy najwięcej, ale ostatni niewiele mniej |
| Duża przewaga zabiera sens umiejętnościom | Zakup daje około 10% i ma wadę. Widać go na generale, więc reszta wie, na kogo uważać |

**Jak by to działało:**

1. Na mapie są trzy sklepy, każdy na innej prowincji. Kupować może ten, kto ma sklep albo z nim sąsiaduje.
2. Kto ma sklep, ten bierze haracz od zakupów innych. Dlatego warto go zdobyć i warto go odbić.
3. Kolejność rundy: losowanie minigry, zakupy, minigra, ataki.
4. Kupić można jedną rzecz na rundę, żeby zakupy trwały kilkanaście sekund.

**Co na półkach (do wyboru):**

| Minigra | Rzecz | Pomaga | Wada |
|---|---|---|---|
| Rajd | Blachy z czołgu | Pojazd wytrzymuje więcej uderzeń | Wolniej przyspiesza |
| Zamiana | Kastet | Mocniej odrzuca | Wolniejsze ciosy. Po zamianie dostaje go nowy właściciel ciała |
| Tor pułapek, Pętla | Buty bez dziur | Szybszy bieg | Dłużej się zatrzymuje |
| Jeden nabój | Drugi nabój w kieszeni | Druga szansa po pudle | Brzęczy, więc słychać, gdzie jesteś |
| Kto tu jest człowiekiem | Zaświadczenie od lekarza | Pierwsza pomyłka uchodzi na sucho | Tylko jedna |
| Mapa | Tarcza, pułapka, desant, rozkaz dzienny | Te same przedmioty, które dziś są w skrzyniach | Zajmują miejsce w kieszeni |

**Pomysł na dokładkę:** kupuje się nie tylko sobie, ale też rywalowi na złość, na przykład zepsutą grochówkę: wybrany generał zaczyna minigrę trzy sekundy później. To pasuje do gry lepiej niż same wzmocnienia, bo ma być dużo przeszkadzania.

**Pierwszy krok:** sklepy, żołd i po jednej rzeczy do Rajdu i Zamiany, sprawdzone na botach: kto prowadzi po trzeciej rundzie, nie może wygrywać częściej niż dziś.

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

Kolumny z ocenami to słowa autora. „Propozycja” to nasz pomysł, jak na nie odpowiedzieć. Wszystkie oceny są z 26 grudnia 2026: pierwsza z rana, druga z popołudnia, trzecia z wieczora, po nowym Rajdzie i nagranych głosach.

| Minigra | Pierwsza ocena | Druga ocena | Trzecia ocena | Propozycja |
|---|---|---|---|---|
| Jeden nabój | Spoko, ale mapa musi być większa | Bez zmian | Mapa do poprawy, są na niej jakieś niewidzialne rzeczy | Przyczyna znaleziona, opis niżej. Naprawa jest mała, czeka na zgodę |
| Zamiana | Fajny pomysł, słabe wykonanie, nie ma frajdy | Już jest lepiej | Usunąć powiadomienia przy biciu i w ogóle wszystkie dymki | Opis niżej, czeka na zgodę |
| Rajd | Zamysł dobry, ale potrzeba więcej skilla. Może drift. Strzelanie i celowanie myszką | Ma być bardziej realistycznie, a za drift mają być punkty | Teraz spoko. Punktacja do poprawy: można jechać bardzo wolno i zmieniać kierunek w kółko, a mnożnik rośnie. Dodać przepychanie, stopniowe psucie się pojazdu i całkowitą eliminację | Opis niżej, czeka na zgodę |
| Głosy generałów | | | To, co gadają, wydaje się trochę cringe, ale nie ma jeszcze wszystkich nagrań | Wracamy do tego, gdy dojdzie reszta: jest 97 ze 185 kwestii. Do tego czasu nic nie zmieniamy |
| Tor pułapek | Słaby | Dalej średni. Bardzo prosty koncept i nie ma frajdy, potrzebna całkowita przeróbka | | Zrobione od nowa, opis niżej. Czeka na ocenę |
| Pętla | Spoko, ale ma być dużo przeszkadzania sobie nawzajem | Też spoko | | Kradzież skrzyń z cudzej rampy, rzucanie skrzynią w rywala, zastawianie drogi. Uzgodnione, jeszcze niezrobione |
| Kto tu jest człowiekiem | Fajne | Spoko, wydaje się trudne, ale spoko | | Zasady bez zmian. Można złagodzić sam początek: wolniejsze pierwsze komendy i późniejsze zmyłki |
| Minigra w duchu Vampire Survivors | Można przemyśleć | | | Pierwsza wersja, Nocna warta, jest gotowa na osobnej gałęzi. Nie wchodzi do gry, dopóki autor jej nie obejrzy |

Wspólne dla wszystkich: więcej umiejętności i więcej przeszkadzania sobie nawzajem.

### Jeden nabój: niewidzialne worki (zrobione)

- Worki z piaskiem są narysowane o pół swojej długości obok miejsca, w którym naprawdę stoją. Dlatego kula i generał zatrzymują się na pustym placu, a przez widoczne worki da się przejść. Dotyczy to wszystkich ośmiu stert.
- Powód: `sandbags` w `src/ui/yard.ts` przesuwa stertę na środek, a `buildSolid` zaraz potem nadpisuje to przesunięcie.
- Z próby 1200 losowych strzałów 91 stanęło na czymś, czego nie widać, z tego 66 na workach. Reszta to drobne różnice przy pomniku, ciężarówkach i budkach, które warto przy okazji dociąć.
- Po naprawie ta sama próba powinna wejść do testów albo do skilla `verify`.

### Zamiana: czysty ekran (zrobione)

- Znikają słowa wyskakujące przy ciosach, napisy z punktami nad postaciami i dymki z kwestiami.
- Zostaje to, bez czego nie da się grać: kim się zaraz będzie, ile zostało do zamiany i serca. Punkty widać na pasku u góry.
- Cios mają czuć ręce i uszy: odrzut, błysk i dźwięk, które już są.
- Do ustalenia z autorem: czy dymki mają zniknąć tylko tutaj, czy we wszystkich minigrach.

### Rajd: punkty za prawdziwą jazdę, przepychanie i wraki

Dziś drift liczy się już od 29 km/h, a każda zmiana kierunku po 9 metrach podbija mnożnik, aż do ×5. Boty jeżdżą średnio na ×1,5, więc wężyk na wolnym biegu bardzo się opłaca.

- Drift płaci dopiero od mniej więcej połowy prędkości pojazdu, a im szybciej, tym wyraźnie więcej.
- Mnożnik rośnie za długi poślizg w zakręcie, a nie za samo machnięcie w drugą stronę. Wężyk na prostej go nie podbija.
- Premia za metę jest większa, więc powolna jazda się nie zwraca.
- Przepychanie: cięższy i szybszy wypycha lżejszego, najlepiej w wał albo z drogi. Kto wypchnie, zabiera część niezapisanych punktów, tak jak dziś za trafienie.
- Każdy pojazd ma stan. Uderzenia, wał i trafienia go psują, a to widać i czuć: odpadają części, leci dym, spada prędkość i skręt.
- Przy zerze zostaje wrak i koniec jazdy. Punkty zapisane do tej pory zostają, ale nie ma premii za metę.
- Do ustalenia z autorem: co robi ten, kto odpadł. Propozycja: siada do działa przy torze i strzela do reszty, żeby nikt nie czekał bezczynnie.

### Rajd: prawdziwy poślizg i punkty (zrobione)

- Poślizg bierze się z jazdy, a nie z klawisza. Tył ucieka, gdy ktoś wejdzie w zakręt za szybko, odejmie gaz albo mocno go doda. Utrzymuje się go gazem i kontrą.
- Spacja to hamulec ręczny. Pomaga zerwać przyczepność w ciasnym zakręcie, ale trzymana cały czas tylko hamuje.
- Czuć ciężar: pojazd nurkuje przy hamowaniu i przechyla się w łuku, a droga, trawa i błoto trzymają inaczej.
- Punkty lecą w trakcie poślizgu: im większy kąt, prędkość i długość, tym więcej. Kolejne poślizgi bez przerwy podbijają mnożnik, a jazda tuż przy bandzie daje premię.
- Bączek albo uderzenie w bandę kasuje punkty, które jeszcze nie są zapisane. Trafienie rywala w trakcie poślizgu kasuje jego punkty, więc strzelanie ma sens.
- O miejscu decyduje suma punktów za drift i premii za kolejność na mecie. Dopalenie po poślizgu znika.

### Tor pułapek: jedni biegną, drudzy sterują torem (zrobione)

- W każdym biegu dwie osoby siedzą w wieży i sterują pułapkami, a reszta biegnie. Potem jest zmiana, aż każdy raz posiedzi w wieży. To trzy albo cztery krótkie biegi, razem około trzech minut.
- Każda pułapka działa tylko raz na bieg. Wieża czeka, aż wbiegnie jak najwięcej osób, a biegnący udają, że wchodzą, cofają się i wypychają kogoś przodem.
- Pułapki są duże i widowiskowe: toczące się bale, ciężar na dźwigu, zapadający się most, pole minowe. Każdą da się przeżyć, jeśli ktoś dobrze zareaguje.
- W kilku miejscach jest wybór: droga krótka i groźna albo długa i bezpieczniejsza.
- Kto dobiegnie, wpada do wieży i wyrzuca z niej sterujących za dodatkowe punkty.
- Za złapanego są 2 punkty, za kolejność na mecie od 8 do 1, za zrzucenie sterującego 3, a biegnącego 2.
- Zostaje zimowy poligon, modele i część pułapek. Zasady, tor i boty są od nowa.
