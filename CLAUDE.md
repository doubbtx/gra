# Gra

Gra imprezowa w przeglądarce dla 3–16 znajomych (najczęściej 5–8), w duchu Pummel Party. Śmieszni generałowie grają w krótkie minigry, a za wygrane pieniądze każdy rozwija na wspólnej mapie własne państwo: buduje, zbroi się i napada na resztę. Nazwa „gra” jest robocza.

**Stan:** działa cała pętla, dla jednego człowieka z botami i dla znajomych w pokoju: losuje się minigra, wszyscy grają, za miejsca są pieniądze, a potem każdy po cichu wydaje trzy rozkazy i cała mapa rusza naraz. Jest 32 minigry.

## Gdzie szukać

Ten plik wczytuje się zawsze, więc jest krótki. **Opis minigry, mapy, sieci i serwera leży w ich katalogu, w `CLAUDE.md`.** Przeczytaj go przed zmianą. Tylko ten jeden, nie wszystkie.

| Plik | Kiedy |
|---|---|
| `docs/TODO.md` | Na początku. Co robić, w kolejności. Popraw po skończonej pracy |
| `docs/HANDOFF.md` | Jak pracować z autorem, jak wypuszczać wersje i na czym już się potknęliśmy |
| `docs/MINIGAME.md` | Zanim zrobisz nową minigrę albo nowy widok |
| `docs/IDEAS.md` | Projekty tego, co przed nami, i lista „odpadło, nie proponuj” |
| `docs/PRODUCT.md`, `docs/DESIGN.md` | Co jest ustalone. Wygląd i humor |
| `docs/AUDYT-MINIGIER.md` | Które minigry są najsłabsze i co z nimi zrobić. Czeka na decyzje autora |
| `docs/BUGS.md` | Błędy zgłoszone przez drugie AI |
| `docs/SECURITY.md` | Granie przez internet i o co najpierw trzeba zapytać |
| `docs/audio/` | Zamówienie na dźwięki dla kogoś z zewnątrz. Pliki są duże, więc szukaj w nich, zamiast czytać całe |

## Minigry

| Katalog i strona | Nazwa | Co się w niej robi |
|---|---|---|
| `one-bullet` | Jeden nabój | Strzelanka z pierwszej osoby. Kod jest w `src/data`, `src/sim` i `src/ui`, a opis w `src/sim/CLAUDE.md` |
| `swap` | Zamiana | Bijatyka, w której rzut czapką zamienia ciałami |
| `loop` | Pętla | Noszenie skrzyń razem z własnymi kopiami |
| `parade` | Kto tu jest człowiekiem | Udawanie rekruta na defiladzie |
| `rally` | Drift na rozkaz | Dawniej Rajd. Drift, przepychanie i strzelanie z pojazdów |
| `snipers` | Zawody snajperskie | Strzały na daleko, z wiatrem |
| `portrait` | Portret pamięciowy | Składanie twarzy z pamięci |
| `dictation` | Dyktando | Pisanie na maszynie |
| `exam` | Egzamin na generała | Quiz ze zmyślaniem odpowiedzi |
| `crew` | Załoga | Dwie osoby w jednym czołgu |
| `smuggle` | Przemyt | Pakowanie i prześwietlanie walizek |
| `enigma` | Enigma | Łamanie szyfru |
| `assembly` | Składanie broni | Kto pierwszy złoży, ten strzela |
| `vip` | Zamach na ministra | Jedni go pilnują, drudzy zdejmują z okna, bombą albo z bliska |
| `workshop` | Warsztat | Składanie pojazdu z kradzieżą części |
| `auction` | Przetarg | Jedna skrzynia, sześć rzeczy w środku: pakowanie z miną na dnie i licytowanie cudzych dla tajnego klienta |
| `junk` | Chowany w graty | Prop hunt: graty wynoszą łup oknem, dwie osoby pilnują |
| `liar` | Kłamca | Karty, „Sprawdzam!” i rewolwer |
| `bomb` | Rozbrajanie bomby | Bomba w rękach i gruba instrukcja |
| `planes` | Dwupłatowce | Walka samolotów |
| `heroes` | Nadgenerałowie | Bijatyka superbohaterów w mieście, które się rozpada |
| `nail` | Ostatni gwóźdź | Refleks: uderzyć młotkiem, gdy szeregowy puści gwóźdź |
| `scrap` | Wojna złomów | Składanie auta z części i bitwa zza kierownicy |
| `submarine` | Okręt podwodny | Łatanie dziur i pompowanie wody sąsiadowi |
| `fog` | Artyleria na ślepo | Noc przy dziale: liczysz sekundy od błysku do huku i strzelasz, a kto kogo trafił, wychodzi na końcu |
| `palant` | Palant | Odbijanie granatu kijem w kole, kto nie odbije, wylatuje |
| `szlaban` | Szlaban | Skakanie i kucanie na scenie z kręcącymi się szlabanami |
| `poczta` | Poczta wojskowa | Łapanie dobrych paczek ze wspólnej taśmy, zanim zrobi to ktoś inny |
| `lopata` | Łopatą w łeb | Wystawianie głowy z okopu dla punktów i walenie łopatą w cudze |
| `cyrk` | Cyrk garnizonowy | Rzucanie nożami w kręcące się koło, jak najbliżej szeregowego |
| `palki` | Łap pałki | Łapanie pałek, które same spadają z magnesów, jak najwyżej nad ziemią |
| `olimpiada` | Olimpiada | Trzy konkurencje z dwunastu, każda sterowana inaczej, w śmiesznych strojach |

## Polecenia

| Polecenie | Co robi |
|---|---|
| `npm run dev` | Cała gra pod `http://localhost:5173/`, a sama minigra pod nazwą katalogu, np. `/rally/` |
| `bash scripts/check-all.sh` | Typy i wszystkie testy równolegle. Wypisuje tylko to, co nie przeszło |
| `npm run check`, `npm test` | Same typy, same testy |
| `npm run sim:<minigra> -- --games 200 --players 8 --first hard` | Rozgrywa minigrę samymi botami. Głupie strategie do `--first` są w `CLAUDE.md` minigry. Jeden nabój to `npm run sim -- --matches 100 --first hard` (`--arena 1` i `2` to Dworzec i Magazyn, a `3`–`5` duże wersje aren na 9–16 osób), a mapa `sim:campaign` |
| `npm run sim:gear -- --only swap --games 400 --kit gear` | Ile daje rzecz ze sklepu. `--kit soup` mierzy grochówkę, a `none` grę bez zakupów |
| `npm run sim:net -- --only swap` | Ta sama minigra przez udawane, słabe łącze |
| `npm run server` | Serwer pokoi na porcie 8787. Z nim działa „Zagraj ze znajomymi” |
| `npm run build` | Strony do `dist/`. Listę ma `scripts/build.ts` |
| `bash scripts/films.sh <pusty-katalog> [minigra…]` | Film z gry na kartę z zasadami, `public/films`. Powtórz po zmianie wyglądu minigry, tak samo jak zdjęcie (`scripts/photos.sh`) |
| `node scripts/shots.cjs …` | Zrzuty z wybranych sekund jednej minigry. Opis jest w pliku. Adres z `?players=16` otwiera samą minigrę w tyle osób |

Każde wypchnięcie na główną gałąź wystawia grę na https://doubbtx.github.io/gra/, po testach. Strona i repo są publiczne. **Serwer pokoi wdraża się osobno** po każdej zmianie w `net`, `sim`, `data` albo `server`, inaczej nikt nie wejdzie do pokoju (`docs/HANDOFF.md`).

## Budowa

- `src/<minigra>/{data,sim,ui}` i `<minigra>/index.html`: każda minigra osobno. `data` to liczby i teksty, `sim` zasady i boty, `ui` widok.
- `src/campaign/`: mapa prowincji, sklepy, medale i apel.
- `src/game/`: spina wszystko. `main.ts` otwiera mapę i minigry, `minigame.ts` mówi, co minigra dostaje i oddaje, `shell.ts` to wspólna rama minigry, `stages.ts` przejścia między widokami, `alone.ts` sama minigra. `rouse` w `main.ts` usypia najdawniej grane minigry, bo przeglądarka trzyma naraz kilkanaście obrazów 3D.
- `src/net/`, `src/online/`, `server/`: zasady dla sieci, połączenie w przeglądarce i serwer pokoi.
- `src/wardrobe/`: przebieralnia. Co można wybrać, jest w `data/options.ts`, a zapis sprawdza `data/own.ts`.
- `src/data/`, `src/sim/`, `src/ui/`: Jeden nabój i rzeczy wspólne: generałowie, klocki 3D, karty, dźwięk, jakość.

## Reguły, których trzeba pilnować

- **Symulacja nie zna przeglądarki.** Dostaje stan i rozkazy graczy i przesuwa mecz o jeden tick. Interfejs tylko czyta stan. Pilnuje tego `tsconfig.sim.json`, bez typów DOM.
- **Symulacja jest powtarzalna.** To samo ziarno i te same rozkazy dają ten sam mecz. Nie ma w niej `Math.random`, `Date`, potęgowania ani funkcji typu `Math.sin`. `Math.sqrt` jest w porządku. Pilnuje tego test.
- **Nazwisko i państwo wpisuje gracz**, więc do HTML wchodzą tylko przez `plain(...)`.
- **Dźwięków nie generujemy sami**, a na ekranie nie ma dymków z tym, co mówią generałowie. Tak chce autor.
- Telefonów nie rozwijamy. Zostaje, jak jest.

## Sprawdzanie pracy

- Zmiana zasad albo liczb: testy oraz pomiar przed zmianą i po niej. Podaj, co się zmieniło.
- Umiejętności mierzymy przez `--first hard`: lepszy gracz powinien wygrywać co najmniej mniej więcej połowę partii, a głupia strategia ma przegrywać. Górnej granicy nie ma: kto jest bardzo dobry, ma wygrywać często. Tak chce autor, więc nie osłabiaj gry tylko dlatego, że lepszy wygrywa 80%.
- Zmiana w interfejsie: użyj skilla `verify` i obejrzyj zrzuty.
- Naprawa błędu: najpierw test, który go odtwarza.

## Język

Dokumentacja, teksty w grze i commity po polsku. Nazwy w kodzie po angielsku.
