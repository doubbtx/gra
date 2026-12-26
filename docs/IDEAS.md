# Pomysły

Zapisany pomysł nie jest jeszcze decyzją. Co już ustalone, jest w `PRODUCT.md`.

## Minigry

| Minigra | Pomysł | Miejsce (propozycja) | Stan |
|---|---|---|---|
| Jeden nabój | FPS. Jeden strzał, po pudle trzeba biec po nabój. Trafiasz, zabierasz czapkę, a stos na głowie zdradza Cię zza muru. | Jednostka wojskowa | Grywalna z botami |
| Zamiana | Bijatyka z góry. Co 15 sekund czapki przeskakują na inne głowy, a rany zostają na ciele. Od początku tury widać, kim się zaraz będzie. Punkty za nokaut i za serca nowego ciała | Sala balowa w kasynie oficerskim | Grywalna z botami |
| Kto tu jest człowiekiem | Generałowie przebrani za rekrutów robią to, co pokazuje tablica. Kto się myli albo spóźnia, tego można wskazać. Prawdziwi rekruci też się czasem mylą, a po pudle dostaje się czkawkę, którą wszyscy widzą. | Defilada | Grywalna z botami |
| Nocna warta | Generałowie na warcie w lesie opędzają się od komarów, dzików i łosia. Broń strzela sama, a konserwy to punkty i awanse. Przy awansie bierze się jedną z trzech kart, a trzecia to zawsze donos, który wysyła dziki na rywala. Kto padnie, sam przez chwilę biega jako dzik i taranuje innych. | Biwak nad jeziorem, noc | Grywalna z botami |
| Tor pułapek | Cztery biegi. Po każdym każdy stawia pułapkę, która zostaje do końca. Punkty za miejsce i za złapanych rywali. | Zimowy poligon | Grywalna z botami |
| Pętla | Sześć zmian noszenia skrzyń. W każdej następnej Twoje tekturowe kopie powtarzają poprzednie. Cudzą kopię można przewrócić. | Magazyn sprzętu | Grywalna z botami |

Mapa prowincji to makieta na stole w sztabie, z generałami jako figurkami. Stąd wchodzi się do minigier i tu wracają ich wyniki. Można też wylosować wynik bez grania. Zasady zajmowania ziem i cztery przedmioty (tarcza, pułapka, desant, rozkaz dzienny) są propozycją i czekają na ocenę. Opisuje je `src/campaign/data/`.

## Survivors na dwóch arenach

**Status:** odłożony, podoba się. Wersja imprezowa, na jednej arenie dla wszystkich, to minigra Nocna warta. Ten opis zostaje jako pomysł na osobną grę dla dwóch osób.

- Dwóch graczy, każdy na własnej arenie, z tymi samymi falami wrogów i tą samą pulą ulepszeń. Broń strzela sama. Mecz trwa około 8 minut i wygrywa ten, kto dłużej przeżyje.
- Przy każdym awansie wybór: wzmocnić siebie albo postawić fabrykę, która po około minucie zaczyna wysyłać wrogów na arenę rywala.
- Ręka: uniki i ryzykowne zbieranie doświadczenia. Głowa: moment postawienia fabryki i kontrowanie buildu rywala.
- Rywalem może być nagranie meczu innego gracza, więc gra działa także przy kilku osobach online. Osobne areny zmniejszają kłopot z opóźnieniami sieci.
- Główne ryzyko: jeśli wysyłanie wrogów będzie za słabe, zostaną dwie osobne gry obok siebie.
- Możliwe dodatki: draft broni przed meczem, wyzwanie dnia ze wspólnym rankingiem, tryb 2 na 2 (jeden walczy, drugi prowadzi fabryki).
- Pierwszy krok: prototyp bez serwera. Jedna arena, kilka broni, fabryki, rywal sterowany przez komputer.
