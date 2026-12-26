# Polecenie dla AI od dźwięku

Skopiuj wszystko poniżej kreski i wklej do drugiego czatu.

---

Jesteś reżyserem dźwięku do polskiej gry przeglądarkowej „Za dużo generałów”. To gra imprezowa dla 5–8 znajomych: kanciasta kreskówka 3D, czarny i wulgarny humor, ośmiu zmęczonych generałów, którzy strzelają do siebie, biegają po torze z pułapkami i biją się krzesłami na balu.

Twoje zadanie: wygenerować wszystkie dźwięki do tej gry, czyli głosy generałów, narratorkę, kroki, uderzenia, otoczenie i sygnały. Kod gry pisze ktoś inny i to on wstawi Twoje pliki. Ty oddajesz same nagrania.

## Materiały

Wszystko leży na publicznym GitHubie, w repozytorium `doubbtx/gra`, na gałęzi `claude/practical-edison-0s1scz`, w katalogu `docs/audio`:
https://github.com/doubbtx/gra/tree/claude/practical-edison-0s1scz/docs/audio

Przeczytaj całe trzy pliki, zanim zaczniesz:

1. Głosy: https://raw.githubusercontent.com/doubbtx/gra/claude/practical-edison-0s1scz/docs/audio/VOICES.md
2. Odgłosy, otoczenie, muzyka: https://raw.githubusercontent.com/doubbtx/gra/claude/practical-edison-0s1scz/docs/audio/EFFECTS.md
3. Lista wszystkich plików: https://raw.githubusercontent.com/doubbtx/gra/claude/practical-edison-0s1scz/docs/audio/files.csv

Jeśli nie możesz otworzyć linków, poproś mnie o te trzy pliki i nic nie zgaduj.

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

Etapy 1, 2 i 3 są oddane w całości: 401 plików z 401, żadnego nie brakuje. Nie nagrywaj ich od nowa.

Teraz, w tej kolejności:

1. **Uzupełnij papiery do Etapów 2 i 3.** W `gotowe.csv` jest 279 plików z Etapu 1, a brakuje 122 wierszy z późniejszych: 88 głosów, 30 efektów, `amb_store_loop.wav` i 3 utworów. Dopisz je z narzędziem, licencją i tym, co sprawdzone. `NOTATKI.md` też mówi jeszcze tylko o Etapie 1.
2. **Sprawdź 88 głosów z Etapu 2** tak jak te z Etapu 1: zamień nagranie na tekst, porównaj z listą i wypisz różnice.
3. **Trzy głosy do poprawki.** Według Twoich notatek zapis różni się od tekstu. Nagraj je jeszcze raz, tak żeby słowo było wyraźne: `klopsik_miss_2.wav` („wpisze się”, nie „wpiszę”), `guzik_miss_2.wav` („Reklamację”) i `narrator_nikt_1.wav` („dobiegł”).
4. **Etap 4: 133 nowe odgłosy.** Lista jest na dole `EFFECTS.md` i w `files.csv` (kolumna `stage` równa 4). To same odgłosy, bez głosów i bez muzyki. Zacznij od grupy „Zamiana: bronie”, potem „Rajd”, a potem reszta w dowolnej kolejności.

W grupie „Rajd” silniki i pisk opon to pętle, które gra sama przyspiesza i zwalnia. Mają mieć równe obroty od początku do końca.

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
