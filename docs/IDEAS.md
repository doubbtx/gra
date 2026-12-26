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
| Rajd | Trzy okrążenia wojskowymi pojazdami. W zakręty wchodzi się poślizgiem na spacji, a czyste wyjście daje dopalenie, tym dłuższe, im dłuższy był łuk. Każdy celuje myszką i nic nie naprowadza się samo. Sześć pojazdów różni się poślizgiem i sprzętem: karabinek, wyciąg, rakieta, grochówka, kartofle do rury wydechowej i armata. | Letni poligon o zachodzie słońca | Grywalna z botami |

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

## Uwagi autora po graniu, 26 grudnia 2026

Kolumna „Ocena” to słowa autora. „Propozycja” to nasz pomysł, jak na nie odpowiedzieć. Autor się na nie zgodził, poza Nocną wartą, o której jeszcze nie zdecydował.

| Kolejność | Minigra | Ocena | Dziś | Propozycja |
|---|---|---|---|---|
| 1 | Rajd | Zamysł dobry, ale potrzeba więcej skilla i lepszej jazdy. Może drift. Strzelanie i celowanie myszką | Zrobione: spacja to drift, a dobrze wyprowadzony daje przyspieszenie. Mysz celuje sprzętem każdego pojazdu, bez samonaprowadzania | Czeka na ocenę nowej jazdy |
| 2 | Zamiana | Fajny pomysł, słabe wykonanie, nie ma frajdy | Walka zrobiona od nowa: serie ciosów, chwyt i rzut rywalem, wyrzucanie przez okna i do orkiestronu, cztery rzeczy do rzucania | Czeka na ocenę |
| 3 | Tor pułapek | Słaby | Zrobione od nowa: pułapki odpala się myszką w trakcie biegu, a kto odpadł, dalej psuje innym | Czeka na ocenę. Jeśli to nie pomoże, minigra wypada |
| 4 | Pętla | Spoko, ale ma być dużo przeszkadzania sobie nawzajem | Przeszkadza tylko pchnięcie, i to z pustymi rękami | Kradzież skrzyń z cudzej rampy, rzucanie skrzynią w rywala, zastawianie drogi |
| 5 | Jeden nabój | Spoko, ale mapa musi być większa | Zrobione: plac ma 55 na 30 metrów zamiast 36 na 20, a na nim stołówka, magazyn i dwie ciężarówki | Czeka na ocenę nowej mapy |
| – | Kto tu jest człowiekiem | Fajne | | Zostaje bez zmian |
| – | Minigra w duchu Vampire Survivors | Można przemyśleć | Pierwsza wersja, Nocna warta, jest gotowa na osobnej gałęzi | Nie wchodzi do gry, dopóki autor jej nie obejrzy |

Wspólne dla wszystkich: więcej umiejętności i więcej przeszkadzania sobie nawzajem.
