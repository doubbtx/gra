# Przegląd interfejsu: zlecenie

Dla drugiego AI. Autor, 2 stycznia: „są jakieś komunikaty, które zaczynają się od wykrzyknika, a tak nie powinno być”, „żeby nic na siebie nie nachodziło”.

**Cel: nic na siebie nie nachodzi, nic nie wychodzi za ekran i każdy napis da się przeczytać.** To poprawianie tego, co jest. Nie dodawaj nowych napisów, ramek, ikon ani plakietek. Gdy coś można usunąć zamiast przesuwać, usuń.

## Czego nie ruszać

- Zasad, liczb, botów i tekstów: nic w `sim`, `data`, `net` i `server`. Gdy napis jest za długi, najpierw popraw układ. Jeśli to nie wystarczy, wpisz go do [BUGS.md](BUGS.md).
- Minigier, które się zmienią: **Desant, Przetarg, Artyleria na ślepo i Kłamca**. Pomiń je.
- Plików `ui/world.ts` i `ui/models.ts` w Łopacie, Palancie, Szlabanie i Poczcie. Tam może pracować czat od animacji. `ui/hud.ts` i `ui/style.css` są Twoje.
- Telefonów. Liczy się komputer z myszą.
- Kolorów i ogólnego wyglądu. Autor je lubi, a ich znaczenie opisuje [standard UI](UI-PC.md#standard-ui-dla-wszystkich-minigier).

## 1. Wykrzykniki na początku

Dokleja je styl, a nie tekst. Są trzy miejsca:

| Plik | Gdzie to widać | Co zrobić |
|---|---|---|
| `src/ui/ending.css`, `.ending span:not(:empty)::before` | Pasek „Zostało 20 sekund”, we wszystkich minigrach i na mapie | Usunąć |
| `src/ui/duel.css`, `.warn.bad::before` | Ostrzeżenia w Nadgenerałach i Wojnie złomów | Usunąć |
| `src/assembly/ui/style.css`, `.chips li.armed::after` | Kółko z „!” przy kimś, kto złożył broń | Zamienić na mały rysunek naboju albo usunąć, jeśli czerwona ramka wystarcza |

Znak „!” nad kapralem w „Kapral patrzy” zostaje. To znak, że coś zauważył, a nie początek zdania. Wykrzyknik na końcu zdania też jest w porządku.

W standardzie UI stoi, że kolor trzeba uzupełnić słowem albo symbolem. Tu słowo już jest, więc symbol niczego nie dodaje.

## 2. Skrypt, który sam znajduje nachodzenie

Oglądanie zrzutów nie wystarczy przy tylu grach. Napisz `scripts/overlaps.cjs` na wzór `scripts/shots.cjs`. W wybranych sekundach gry ma zebrać wszystkie widoczne elementy z tekstem i wypisać:

- dwa napisy, które na siebie nachodzą (bez rodzica i dziecka),
- napis, który wychodzi za ekran albo jest ucięty,
- napis mniejszy niż 13 pikseli.

Przepuść przez niego kartę z zasadami, początek, środek, ostatnie 20 sekund, wyniki i pauzę. Dwa rozmiary okna: 1366×768 i 1920×1080. Trzy liczby osób: 3, 8 i 16 (`?players=16`). Nazwiska mają być najdłuższe, jakie przyjmuje gra. To samo zrób dla menu, pokoju, mapy z rozkazami i apelu.

Podpisy nad głowami generałów, którzy stoją obok siebie, mogą się na chwilę zetknąć. Nie mogą zasłaniać zegara, punktów ani celownika.

## 3. Naprawianie

Kolejność: najpierw to, co wspólne (`src/ui`, `src/game`), bo jedna poprawka załatwia wiele gier. Potem gry od tych z największą liczbą trafień. Zrób listę w tym pliku, pod spodem: gra, co nachodzi, przy jakim oknie i ilu osobach, czy poprawione.

**Po wspólnych poprawkach i trzech pierwszych grach zatrzymaj się i pokaż autorowi zrzuty przed i po.** Resztę rób po jego „tak”, każdą grę w osobnym commicie.

## 4. Przed wypchnięciem

`npm run check`, `npm test`, `npm run build` i skill `verify` dla zmienionych gier. Każde wypchnięcie od razu trafia na stronę, na której grają znajomi. Zrób `git fetch` i `git merge`, nigdy `--force`, bo równolegle pracują inne czaty.

## Znalezione

| Gdzie | Co | Okno i liczba osób | Stan |
|---|---|---|---|
