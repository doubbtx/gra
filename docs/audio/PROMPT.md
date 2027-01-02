# Nagrania do „Za dużo generałów” • etap 24

Polecenie dla czatu Claude, który nagrywa dźwięki do gry przez ElevenLabs. Etapy 1–23 są gotowe: 2882 nagrania leżą w `audio/` na gałęzi `dzwieki`.

**Teraz etap 24: 196 plików** do trzech nowych minigier, Cyrku garnizonowego, Łap pałki i Olimpiady. To 161 odgłosów, 3 tła i 32 kwestie Halinki. Opis każdego dźwięku jest w [TRZY-GRY-24.md](TRZY-GRY-24.md), a lista w [files.csv](files.csv): bierz wiersze z `stage` równym 24. Gdy plik leży już w `audio/`, pomiń go.

Kolejność: Cyrk, Łap pałki, Halinka, Olimpiada, tła. Po każdej części commit i push, bo gry wychodzą po kolei.

Starsze zamówienia ([VOICES.md](VOICES.md), [EFFECTS.md](EFFECTS.md), [EFEKTY-16.md](EFEKTY-16.md), [GLOSY-19.md](GLOSY-19.md), [ODLICZANIE-15.md](ODLICZANIE-15.md), [DYKTANDO-14.md](DYKTANDO-14.md), [ZRECZNOSC-22.md](ZRECZNOSC-22.md), [ARTYLERIA-23.md](ARTYLERIA-23.md)) są zrobione. Zaglądaj do nich tylko po wzór brzmienia.

## O co pytać autora

Autor nie chce oceniać setek plików, więc zapytaj tylko raz, na początku. Wyślij jeden plik MP3 z sześcioma próbkami: `cyrk_near_1`, `cyrk_ouch_1`, `palki_catch_1`, `olimp_flop_1`, `olimp_neigh_1` i `narrator_cyrk_2`. Po zgodzie zrób resztę bez pytania.

Jeśli autor skreśli którąś kwestię Halinki, nie zastępuj jej własną. Wpisz ją do `audio/NOTATKI.md`.

## Gdzie pracować

- Zamówienia czytaj z gałęzi gry `claude/practical-edison-0s1scz`, bo na `dzwieki` są stare wersje.
- Nagrania wypychaj tylko na `dzwieki`, prosto do `audio/`. Najwygodniej zrobić osobny katalog przez `git worktree add`.
- Kodu gry nie zmieniaj i nie podłączaj nagrań. Robi to czat od gry. Nie łącz gałęzi, nie otwieraj pull requestów i nie wypychaj na siłę.
- Kontener znika po przerwie, więc po każdym etapie zrób commit i push. W środku długiego etapu też.

## ElevenLabs

1. **Klucz.** Poproś o niego narzędziem `request_credential`: host `api.elevenlabs.io`, nagłówek `xi-api-key`. Autor wpisuje go w bezpiecznej karcie, a pośrednik sieci sam dokłada go do zapytań. Nigdy nie proś o klucz na czacie i nie zapisuj go w plikach ani w repozytorium. Jeśli narzędzia nie ma, autor doda klucz w ustawieniach środowiska, w „Network secrets”.
2. **Co ma umieć klucz.** Zamiana tekstu na mowę i efekty dźwiękowe, a do tego odczyt głosów, historii i konta. Dobrze ustawić mu też miesięczny limit kredytów.
3. **Sprawdzenie.** Zacznij od `GET /v1/user/subscription`. Zapisz, ile zostało kredytów. Dotąd był to plan Creator. Jeśli konto pokazuje co innego albo brakuje kredytów, zatrzymaj się i powiedz o tym autorowi.
4. **Dokumentacja** jest na `elevenlabs.io`. Jeśli sieć ją blokuje, wystarczy wyszukiwarka albo prośba o dodanie tego hosta. Nazw modeli i parametrów nie zgaduj: listę daje `GET /v1/models`.

Dotąd używane modele: mowa Eleven v4 (`eleven_v4`), efekty Sound Effects v3 (`eleven_text_to_sound_v3`). Proś o najlepszy format, na jaki pozwala plan, i zamień go na WAV.

### Te same głosy co wcześniej

Gracze znają te głosy, więc nie podmieniaj ich i nie klonuj prawdziwych osób. `voice_id`, model i ustawienia każdej postaci są w `audio/NOTATKI.md` na gałęzi `dzwieki`, w części „Głosy i ustawienia”. W etapie 24 mówi tylko Halinka (Halinka B).

### Kredyty

Etap 24 to najwyżej około 220 sekund odgłosów i tła oraz 1510 znaków mowy. Przy 40 kredytach za sekundę daje to około 11 tysięcy, a z poprawkami nie powinno przekroczyć 20 tysięcy. Po etapie 23 zostało około 58 tysięcy.

- Sprawdź stan konta przed startem. Gdy nie starczy, powiedz, ile brakuje. Nie kupuj kredytów i nie zmieniaj planu.
- Warianty rób jednym nagraniem: osobne uderzenia z ciszą między nimi, a potem potnij. To najważniejsza oszczędność.
- Kwestię nagraj raz i powtarzaj tylko wtedy, gdy coś jest nie tak.

## Jak mają wyglądać pliki

- WAV PCM, mono, 48 kHz, 24 albo 16 bitów. Nazwa dokładnie taka jak w kolumnie `file`.
- **Głosy:** około −16 LUFS, szczyt najwyżej −1,5 dB, cisza do 0,1 s na początku i do 0,2 s na końcu. Czysty głos, bez pogłosu, muzyki i filtra głośnika.
- **Odgłosy bez słów** (`kind` równe `grunt`): ten sam głos co kwestie, długość z kolumny `seconds`.
- **Muzyka i tła**: stereo, bez mowy. Pętla zamyka się bez kliknięcia.
- **Tekst** czytaj dokładnie tak, jak jest w kolumnie `text`, razem z przekleństwami. Nic nie dopowiadaj. Kolumna `direction` mówi, jak zagrać, i nie wolno jej czytać na głos.
- **Efekty:** długość z kolumny `seconds`, szczyt najwyżej −1,5 dB, początek w pierwszych 5 ms. Bez mowy, muzyki i tła. Najkrótszych generator nie robi, więc utnij je z dłuższego nagrania i wygładź koniec. Autor słyszy, gdy ogon jest ucięty, dlatego dłuższy dźwięk, który ładnie wybrzmiewa, jest lepszy niż zmieszczony na siłę w kolumnie `seconds`. Wyjątkiem są huki Artylerii: mogą być dłuższe, ale muszą się zacząć od razu.

Żart z kwestii działa tylko na poważnie. Generałowie brzmią jak ludzie w pracy i nie podkreślają puenty.

## Kontrola

Sprawdź każdy plik, najlepiej skryptem: nazwa, format, długość, głośność, szczyt i cisza. Głosy zamień z powrotem na tekst (na przykład `faster-whisper`, modele są na `huggingface.co`) i porównaj z tabelą. Gdy transkrypcja różni się tylko pisownią, zostaw nagranie. Gdy różni się słowem, powtórz.

Sam dźwięku nie usłyszysz, więc po każdym etapie wyślij autorowi jeden plik MP3 ze wszystkimi nagraniami po kolei i krótką listę tych, których nie jesteś pewien.

Na gałęzi `dzwieki` uzupełnij:

- `audio/gotowe.csv` (`file,tool,licence,checked`), jeden wiersz na plik,
- `audio/NOTATKI.md`, na górze krótko o każdym nowym etapie: ile plików, czego brakuje i co trzeba odsłuchać.
