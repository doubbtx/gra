# Audyt minigier

2 stycznia 2027. Autor: „zrób audyt całej gry, które będą najgorsze według ciebie, potem ja je zagram i postanowimy, co zrobić”.

To opinia Claude poparta pomiarem na botach. **Nic stąd nie robić bez decyzji autora.** Po graniu wpisz ją w ostatnią kolumnę, a zrobione rzeczy przenieś do `src/<minigra>/CLAUDE.md`.

## Najsłabsze, od najgorszej

| | Minigra | Co jest nie tak | Na co patrzeć przy graniu | Propozycja | Decyzja autora |
|---|---|---|---|---|---|
| 1 | Desant | Jedna decyzja na skok: kiedy otworzyć. Resztę czasu się spada. Autor: „nie czuję, jakbym chciał, żeby mi się to wylosowało” | Czy w trakcie spadania jest co robić | Przerobić na „za mało spadochronów” (opis w `IDEAS.md`) albo wyrzucić | **Usunięta.** „wyjebać” |
| 2 | [Enigma](https://doubbtx.github.io/gra/enigma/) | Trzy i pół minuty cichego myślenia, każdy nad swoją kartką. Kto nie lubi łamigłówek, ten siedzi | Czy ktokolwiek przy stole coś mówi | Wyrzucić. Gdyby żal: dwa szyfry zamiast trzech i zegar na dwie minuty | **Zostaje bez zmian.** „2 nie” |
| 3 | [Przetarg](https://doubbtx.github.io/gra/auction/) | Trzy licytacje naraz i dużo czytania. Lepszy gracz wygrywa tylko 26% partii, więc wynik wygląda na przypadkowy | Czy wiadomo, kto kogo oszukał | Jedna skrzynia naraz, na środku, wszyscy licytują tę samą, a sprzedawca siedzi obok niej | **Przerobić:** „jedna skrzynia, ale dużo w niej przedmiotów?” Projekt w `IDEAS.md` |
| 4 | [Portret pamięciowy](https://doubbtx.github.io/gra/portrait/) | Każdy gra sam, a cudzych portretów się nie rusza, bo tak chciał autor | Czy trzecia runda różni się czymś od pierwszej | Zostawić, ale w ostatniej rundzie szpieg przebiega przez bramę, zamiast stać | **Zostaje bez zmian.** „4 nie” |
| 5 | [Kapral patrzy](https://doubbtx.github.io/gra/corporal/) | Trzecia gra o wynoszeniu rzeczy, a Chowany robi to ciekawiej. Lepszy wygrywa 37% | Czy ludzie się popychają, czy każdy biega osobno | Skrzynka przechodzi na tego, kto kogoś wepchnął w światło. Jeśli dalej nudno, wyrzucić | Nie odpowiedział. Zapytać |
| 6 | [Zamach na ministra](https://doubbtx.github.io/gra/vip/) | Najdłuższa ze wszystkich, 5:12, i najwięcej zasad. Dobry pomysł, za dużo naraz | Czy w pierwszej rundzie wiadomo, co robić | Dwie rundy zamiast czterech, po jednej na stronę. Wtedy około 2:40 | **Zrobione:** dwie rundy, 2:42 |
| 7 | [Kłamca](https://doubbtx.github.io/gra/liar/) | W ośmiu czeka się na swoją kolej po 20 sekund, a w szesnastu dużo dłużej | Ile razy ktoś sięgnie po telefon | Od siedmiu osób dwa stoły naraz, a na koniec wspólny | **Zrobione:** osobne stoły od siedmiu osób, 7 ruchów na osobę zamiast 3,6 |
| 8 | [Przemyt](https://doubbtx.github.io/gra/smuggle/) | Była nudna, jest po przeróbce, ale autor jeszcze o niej nie napisał | Czy po drugiej walizce dalej chce się grać | Nic, dopóki autor nie zagra | „muszę potestować ze znajomymi”. Nic nie robić |

Decyzje są z 2 stycznia. Kolejność prac jest w `TODO.md`. Tabela z pomiarami na dole jest sprzed tych zmian.

## Nikt z ludzi jeszcze nie grał

[Drezyna](https://doubbtx.github.io/gra/handcar/) i [Artyleria na ślepo](https://doubbtx.github.io/gra/fog/). Boty mówią, że są równe, ale nie powiedzą, czy bawią. Artylerię autor chce przerobić na widok przy dziale (`IDEAS.md`), a o Drezynie nic nie pisał. Obie grają pożyczonymi dźwiękami i zamówienie dla nich ma sens dopiero, gdy autor powie, że zostają. Palant, Szlaban, Poczta i Łopatą w łeb autorowi się podobają. Najbardziej niepewna jest Artyleria: we mgle mało widać i łatwo się zgubić.

## Dobre gry, w których coś nie gra

- **Drift na rozkaz:** kto prowadzi w połowie, wygrywa trzy partie na cztery, a lepszy kierowca tylko jedną na cztery. O wyniku decyduje start. Można dać goniącym lepszą broń z pudełek.
- **Wojna złomów:** lepszy wygrywa 26%. Częściowo to wina losowych części, ale warto sprawdzić, czy umiejętność jazdy w ogóle czuć.

## Czego pomiar nie pokazał

W Łopacie autor zauważył, że nie opłaca się bić. Boty tego nie pokazały, bo co trzeciej łopaty w ogóle nie zauważały. Gdy cała ósemka gra uważnie, ten, kto nigdy nie bije, wygrywa **100% partii**. Przy następnych grach głupie strategie trzeba puszczać także przeciw lepszym botom, a nie tylko przeciw zwykłym.

## Pomiar

Osiem osób: siedem zwykłych botów i jeden lepszy, po kilkadziesiąt do kilkuset partii. „Prowadzi” mówi, jak często wygrywa ten, kto prowadził w połowie. „Bez ruchu” to część sekund, w których bot nic nie robi, a „przerwa” to najdłuższa taka chwila. W grach z czytaniem i myśleniem człowiek w tym czasie coś robi, tylko tego nie widać, więc porównuj je między sobą. W grach na drużyny lepszy gracz z natury wygrywa rzadziej.

| Minigra | Czas | Lepszy wygrywa | Prowadzi i wygrywa | Bez ruchu | Przerwa |
|---|---|---|---|---|---|
| Enigma | 3:30 | 58% | 27% | 97% | 49 s |
| Rozbrajanie bomby | 2:30 | 67% | 66% | 90% | 22 s |
| Egzamin na generała | 2:26 | 56% | 50% | 83% | 14 s |
| Ostatni gwóźdź | 1:49 | 63% | 42% | 81% | 14 s |
| Przetarg | 2:11 | 26% | 34% | 78% | 22 s |
| Kłamca | 3:01 | 21% | 47% | 76% | 22 s |
| Portret pamięciowy | 2:05 | 48% | 44% | 74% | 19 s |
| Palant | 2:04 | 64% | 51% | 57% | 11 s |
| Przemyt | 3:08 | 56% | 45% | 56% | 5 s |
| Chowany w graty | 4:40 | 50% | 40% | 54% | 16 s |
| Kto tu jest człowiekiem | 2:25 | 67% | 48% | 51% | 7 s |
| Desant | 1:55 | 58% | 52% | 51% | 17 s |
| Dyktando | 2:10 | 48% | 34% | 50% | 6 s |
| Poczta wojskowa | 1:50 | 46% | 41% | 44% | 6 s |
| Szlaban | 2:01 | 47% | 37% | 44% | 10 s |
| Zamach na ministra | 5:12 | 40% | 50% | 43% | 16 s |
| Składanie broni | 3:32 | 48% | 29% | 35% | 13 s |
| Kapral patrzy | 2:20 | 37% | 33% | 35% | 6 s |
| Artyleria na ślepo | 2:36 | 46% | 54% | 30% | 9 s |
| Drezyna | 3:27 | 48% | 52% | 30% | 13 s |
| Warsztat | 2:46 | 47% | 55% | 28% | 10 s |
| Załoga | 2:57 | 63% | 43% | 27% | 8 s |
| Zawody snajperskie | 2:16 | 54% | 44% | 23% | 4 s |
| Łopatą w łeb | 1:55 | 83% | 68% | 22% | 3 s |
| Pętla | 1:51 | 50% | 54% | 19% | 4 s |
| Zamiana | 1:38 | 62% | 51% | 18% | 3 s |
| Okręt podwodny | 2:30 | 46% | 45% | 18% | 9 s |
| Jeden nabój | 2:33 | 86% | 75% | 16% | 2 s |
| Nadgenerałowie | 2:48 | 55% | 48% | 14% | 5 s |
| Wojna złomów | 3:36 | 26% | 50% | 9% | 5 s |
| Drift na rozkaz | 2:11 | 24% | 73% | 8% | 6 s |
| Dwupłatowce | 1:44 | 38% | 58% | 5% | 3 s |
