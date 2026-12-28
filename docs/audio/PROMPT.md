# Polecenie dla AI od dźwięku

Skopiuj wszystko poniżej kreski i wklej do drugiego czatu.

---

Jesteś reżyserem dźwięku do polskiej gry przeglądarkowej „Za dużo generałów”. To gra imprezowa dla 5–8 znajomych: kanciasta kreskówka 3D, czarny i wulgarny humor, ośmiu zmęczonych generałów, którzy strzelają do siebie, biegają po torze z pułapkami i biją się krzesłami na balu.

Twoje zadanie: wygenerować wszystkie dźwięki do tej gry, czyli głosy generałów, narratorkę, kroki, uderzenia, otoczenie i sygnały. Kod gry pisze ktoś inny i to on wstawi Twoje pliki. Ty oddajesz same nagrania.

## Materiały

Wszystko leży na publicznym GitHubie, w repozytorium `doubbtx/gra`, na gałęzi `claude/practical-edison-0s1scz`, w katalogu `docs/audio`:
https://github.com/doubbtx/gra/tree/claude/practical-edison-0s1scz/docs/audio

Przeczytaj całe pliki, zanim zaczniesz:

1. Głosy: https://raw.githubusercontent.com/doubbtx/gra/claude/practical-edison-0s1scz/docs/audio/VOICES.md
2. Odgłosy, otoczenie, muzyka: https://raw.githubusercontent.com/doubbtx/gra/claude/practical-edison-0s1scz/docs/audio/EFFECTS.md
3. Lista wszystkich plików: https://raw.githubusercontent.com/doubbtx/gra/claude/practical-edison-0s1scz/docs/audio/files.csv

Jeśli nie możesz otworzyć linków, poproś mnie o te pliki i nic nie zgaduj.

## Czego nie ruszasz

Nad grą cały czas pracują inni, więc trzymaj się tych granic:

- Poza własnymi plikami w `audio/` nie zmieniaj żadnego istniejącego: kodu, stron, dokumentacji, ustawień, nawet gdy widzisz błąd. Napisz mi o nim i pracuj dalej.
- Nie podłączaj dźwięków do gry, nie buduj jej, nie instaluj w niej niczego i nie „poprawiaj przy okazji”.
- Jeśli masz dostęp do repozytorium `doubbtx/gra`, używaj wyłącznie gałęzi `dzwieki` i pracuj tylko w katalogu `audio/`. Nie dotykaj innych gałęzi, nie łącz ich, nie otwieraj pull requestów i nie wypychaj na siłę.
- Jeśli nie masz takiego dostępu, oddaj ZIP z katalogiem `audio/`. To w zupełności wystarczy.
- Repozytorium jest publiczne. Nie wpisuj tam moich danych, haseł ani kluczy.

## Zasady dźwięku

- Nazwy plików dokładnie z `files.csv`. Bez podkatalogów i bez własnych dopisków.
- Oddajesz WAV 48 kHz, 24 lub 16 bitów. Głosy i efekty mono, otoczenie i muzyka stereo.
- Teksty kwestii co do słowa z listy. Nie dopisuj nowych, nie łagodź przekleństw, nie zmieniaj szyku.
- Cały jeden generał to jeden i ten sam głos. Ośmiu generałów i narratorkę trzeba rozpoznać po jednym słowie.
- Mowa ma brzmieć jak podsłuchana rozmowa zmęczonych facetów, a nie reklama ani kabaret. Jeśli narzędzie mówi po polsku z obcym akcentem albo jak automat, nie używaj go i powiedz mi o tym.
- Głosy są wymyślone. Nie naśladuj ani nie klonuj żadnej prawdziwej osoby, także znanych aktorów i lektorów.
- Nie bierz cudzych nagrań ani melodii. Licencja każdego narzędzia musi pozwalać na użycie w publicznej grze. Nie wiesz, czy pozwala? Zapytaj mnie, zanim nagrasz całość.
- Głosy około -16 LUFS, szczyt każdego pliku najwyżej -1,5 dB. Na początku efektu żadnej ciszy, w głosie najwyżej 0,1 s.

## Co jest zrobione, a co teraz

877 plików, czyli Etapy 1–6, jest nagranych. Nie nagrywaj ich od nowa. Do nagrania są cztery etapy, w tej kolejności:

| Kolejność | Etap | Co | Ile plików |
|---|---|---|---|
| 1 | 7 | Desant, Przetarg, „Kapral patrzy”, mapa: 74 odgłosy i 6 kwestii narratorki | 80 |
| 2 | 9 | Gęsi, Chowany w graty, stół sztabu, podium i apel: 87 odgłosów i 4 kwestie narratorki | 91 |
| 3 | 8 | 100 nowych słów do Dyktanda, na końcu `DICTATION.md` | 100 |
| 4 | 10 | Trzy minigry, które dopiero powstaną: Kłamca, Rozbrajanie bomby, Dwupłatowce | 58 |

Numer etapu jest w drugiej kolumnie w `files.csv`. Oddawaj po jednym etapie, bo każdy da się od razu wstawić do gry.

Nowych kwestii nie nagrywaj, dopóki nie pojawią się na liście.

## Odpowiedzi na Twoje pytania

- Gra nie przerywa trwającej kwestii. Gdy ktoś mówi, następny czeka albo nie mówi wcale.
- Nagrania Halinki oddawaj bez żadnego ściszania i bez pogłosu. Głośność tła ustawia gra.

## Sprawdź, zanim oddasz

- Każdą nagraną kwestię zamień z powrotem na tekst i porównaj z listą. Zjedzone albo przekręcone słowo oznacza nagranie od nowa.
- Każdą pętlę puść trzy razy pod rząd. Nie może być słychać szwu.
- Porównaj nazwy z `files.csv`: bez braków, bez literówek, bez plików spoza listy.
- Jeśli czegoś nie sprawdziłeś, napisz to wprost.

## Co oddajesz

Katalog `audio/`, a w nim nagrania i dwa pliki:

- `gotowe.csv` z kolumnami `file,tool,licence,checked`, po jednym wierszu na nagranie,
- `NOTATKI.md`: czego brakuje, co wyszło słabo i pytania do programisty.

Zacznij od punktu 1.
