# Pomysły na grę

Kandydaci, z których wybieramy. Zapisany pomysł nie jest jeszcze decyzją.

Czego szukamy: gra competitive w przeglądarce, w której ręka (ruch, refleks) i głowa (plan, czytanie rywala) liczą się po równo. Punkty odniesienia: Hearts of Iron IV i Vampire Survivors.

## Wybrane: gra imprezowa z minigrami i mapą

**Status:** robimy prototyp. Gotowa jest pierwsza minigra, Jeden nabój, na razie z botami.

Gra dla znajomych w duchu Pummel Party. Zamiast planszy z kostką jest mapa państewek:

1. Każdy z graczy zaczyna z jedną prowincją.
2. Wszyscy naraz grają minigrę, około 90 sekund. Nikt nie czeka na swoją kolej.
3. Im lepsze miejsce, tym więcej prowincji się zajmuje, także cudzych.
4. Prowincje dają przedmioty, np. tarczę, pułapkę albo wybór następnej minigry.
5. Po 8 rundach, czyli po około 25 minutach, wygrywa największe państwo.

Ustalone:

- Komputer, klawiatura i mysz.
- 5–8 osób. Wolne miejsca zajmują boty.
- Pół na pół: minigrę zwykle wygrywa lepszy, a przedmioty, mapa i rozsypane łupy pozwalają wrócić do gry.
- Klimat: śmieszni generałowie w za dużych czapkach.
- **Każda minigra wygląda inaczej, ale wszystkie mają jeden styl.** Zmienia się miejsce i kolory otoczenia. Stałe są postacie, czapki, gruby śliwkowy kontur, kroje pisma i pasek z wynikami.

Minigry:

| Minigra | Pomysł | Miejsce (propozycja) | Stan |
|---|---|---|---|
| Jeden nabój | Jeden strzał, po pudle trzeba biec po nabój. Trafiasz, zabierasz czapkę. | Ogród pałacowy | Grywalna z botami |
| Zamiana | Co 15 sekund gracze zamieniają się postaciami, razem z ranami | Sala balowa | Pomysł |
| Kto tu jest człowiekiem | Znajdź żywego gracza w tłumie botów | Rynek w dniu parady | Pomysł |
| Tor pułapek | Wyścig, po każdej rundzie każdy dokłada pułapkę | Zimowa twierdza | Pomysł |
| Pętla | Walczą obok Ciebie Twoje kopie z poprzednich rund | Wieża zegarowa | Pomysł |

Otwarte: przedmioty z prowincji, zasady zajmowania cudzych ziem, granie przez internet. Do pokojów z linkiem potrzebny jest serwer. Szkic mapy jest w `preview/`.

## Survivors na dwóch arenach

**Status:** odłożony, podoba się. Może wrócić jako minigra.

- Dwóch graczy, każdy na własnej arenie, z tymi samymi falami wrogów i tą samą pulą ulepszeń. Broń strzela sama. Mecz trwa około 8 minut i wygrywa ten, kto dłużej przeżyje.
- Przy każdym awansie wybór: wzmocnić siebie albo postawić fabrykę, która po około minucie zaczyna wysyłać wrogów na arenę rywala.
- Ręka: uniki i ryzykowne zbieranie doświadczenia. Głowa: moment postawienia fabryki i kontrowanie buildu rywala.
- Rywalem może być nagranie meczu innego gracza, więc gra działa także przy kilku osobach online. Osobne areny zmniejszają kłopot z opóźnieniami sieci.
- Główne ryzyko: jeśli wysyłanie wrogów będzie za słabe, zostaną dwie osobne gry obok siebie.
- Możliwe dodatki: draft broni przed meczem, wyzwanie dnia ze wspólnym rankingiem, tryb 2 na 2 (jeden walczy, drugi prowadzi fabryki).
- Pierwszy krok: prototyp bez serwera. Jedna arena, kilka broni, fabryki, rywal sterowany przez komputer.
