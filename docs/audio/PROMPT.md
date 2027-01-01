# Nagrania do „Za dużo generałów” • etapy 11–15

Polecenie dla czatu Claude, który nagrywa dźwięki do gry przez ElevenLabs. To 304 pliki. Poprzednie 1206 jest gotowych i leży w `audio/` na gałęzi `dzwieki`.

| Kolejność | Etap | Co | Plików | Opis |
|---|---|---|---|---|
| 1 | 15 | Koniec czasu: 21 kwestii Halinki, 9 efektów | 30 | [ODLICZANIE-15.md](ODLICZANIE-15.md) |
| 2 | 14 | Dyktando: 88 haseł i 12 zdań Halinki | 100 | [DYKTANDO-14.md](DYKTANDO-14.md) |
| 3 | 12 | Efekty do dziewięciu minigier | 46 | [EFFECTS.md](EFFECTS.md), „Etap 12” |
| 4 | 13 | Efekty do Nadgenerałów i Ostatniego gwoździa | 83 | [EFFECTS.md](EFFECTS.md), „Etap 13” |
| 5 | 11 | 30 kwestii generałów i 15 kwestii Halinki | 45 | [VOICES.md](VOICES.md), „Etap 11” |

Listą plików jest [files.csv](files.csv): bierz wiersze z `stage` od 11 do 15. Opis mówi, jak to ma brzmieć. Gdy plik z takiej listy leży już w `audio/`, pomiń go.

## Gdzie pracować

- Zamówienia czytaj z gałęzi gry `claude/practical-edison-0s1scz`, bo na `dzwieki` są stare wersje.
- Nagrania wypychaj tylko na `dzwieki`, prosto do `audio/`. Najwygodniej zrobić osobny katalog przez `git worktree add`.
- Kodu gry nie zmieniaj i nie podłączaj nagrań. Robi to czat od gry. Nie łącz gałęzi, nie otwieraj pull requestów i nie wypychaj na siłę.
- Kontener znika po przerwie, więc po każdym etapie zrób commit i push. W środku długiego etapu też.

## ElevenLabs

1. **Klucz.** Poproś o niego narzędziem `request_credential`: host `api.elevenlabs.io`, nagłówek `xi-api-key`. Autor wpisuje go w bezpiecznej karcie, a pośrednik sieci sam dokłada go do zapytań. Nigdy nie proś o klucz na czacie i nie zapisuj go w plikach ani w repozytorium. Jeśli narzędzia nie ma, autor doda klucz w ustawieniach środowiska, w „Network secrets”.
2. **Co ma umieć klucz.** Zamiana tekstu na mowę i efekty dźwiękowe, a do tego odczyt głosów, historii i konta. Dobrze ustawić mu też miesięczny limit kredytów.
3. **Sprawdzenie.** Zacznij od `GET /v1/user/subscription`. Zapisz, ile zostało kredytów. Darmowy plan nie daje praw do publicznej gry, więc wtedy zatrzymaj się i powiedz o tym autorowi. Dotąd był Starter.
4. **Dokumentacja** jest na `elevenlabs.io`. Jeśli sieć ją blokuje, wystarczy wyszukiwarka albo prośba o dodanie tego hosta. Nazw modeli i parametrów nie zgaduj: listę daje `GET /v1/models`.

Dotąd używane modele: mowa Eleven v4 (`eleven_v4`), efekty Sound Effects v3 (`eleven_text_to_sound_v3`).

### Te same głosy co wcześniej

To najważniejsza rzecz w całym zamówieniu: gracze znają już te głosy. W `gotowe.csv` nazywają się Klopsik F, Pompa A, Kartofel A, Ogórek C, Wąsalski B, Guzik C, Trąba B, Kapeć C i Halinka B.

1. Poszukaj ich na liście głosów konta.
2. Jeśli nie poznajesz ich po nazwach, przejrzyj historię (`GET /v1/history`). Każdy wpis ma tekst i `voice_id`, a teksty starych kwestii są w `files.csv`. Przykłady: „Nogi razem, jak już leżysz.” to Pompa, „No widzisz, i masz już spokój.” to Kapeć. Weź stamtąd także ustawienia.
3. Porównaj barwę z nagraniami w `audio/`.
4. Gdy jakiegoś głosu nie ma, przygotuj trzy próbki według opisu postaci w `VOICES.md` i zapytaj autora. Sam nie podmieniaj głosu i nie klonuj prawdziwych osób. Resztę w tym czasie nagrywaj dalej.

Zapisz `voice_id`, model i ustawienia w `NOTATKI.md` na gałęzi `dzwieki`, żeby następnym razem nie trzeba było ich szukać. To nie są sekrety.

### Najpierw próbki

Zanim ruszysz z całością, nagraj po jednej kwestii na każdy głos, liczby od dziesięciu do jednego i pięć efektów. Wyślij je autorowi jako jeden plik MP3 i poczekaj na zgodę. Potem rób etapy po kolei, już bez pytania.

### Kredyty

Starter to 30 000 kredytów na miesiąc. Teksty mają razem około 3400 znaków. Efekty kosztowały ostatnio około 40 kredytów za sekundę, jeśli podaje się długość. Całość powinna się zmieścić, ale po próbkach policz to na prawdziwych liczbach. Jeśli nie wystarczy, powiedz autorowi, ile brakuje, i skończ to, co jest wyżej na liście. Nie kupuj kredytów i nie zmieniaj planu.

- Kwestię nagraj raz i powtarzaj tylko wtedy, gdy coś jest nie tak.
- Krótkie efekty rób partiami: jedno nagranie z kilkoma osobnymi uderzeniami i ciszą między nimi daje kilka wariantów po pocięciu.

## Jak mają wyglądać pliki

- WAV PCM, mono, 48 kHz, 24 albo 16 bitów. Nazwa dokładnie taka jak w kolumnie `file`.
- **Głosy:** około −16 LUFS, szczyt najwyżej −1,5 dB, cisza do 0,1 s na początku i do 0,2 s na końcu. Czysty głos, bez pogłosu, muzyki i filtra głośnika.
- **Tekst** czytaj dokładnie tak, jak jest w kolumnie `text`, razem z przekleństwami. Nic nie dopowiadaj. Kolumna `direction` mówi, jak zagrać, i nie wolno jej czytać na głos.
- **Efekty:** długość z kolumny `seconds`, szczyt najwyżej −1,5 dB, początek w pierwszych 5 ms. Bez mowy, muzyki i tła. Generator nie robi tak krótkich dźwięków, więc utnij je z dłuższego nagrania i wygładź koniec.
- **Liczby w odliczaniu** trwają najwyżej 0,7 s i są nagrane jednym ciągiem.

Żart z kwestii działa tylko na poważnie. Generałowie brzmią jak ludzie w pracy i nie podkreślają puenty.

## Kontrola

Sprawdź każdy plik, najlepiej skryptem: nazwa, format, długość, głośność, szczyt i cisza. Głosy zamień z powrotem na tekst (na przykład `faster-whisper`, modele są na `huggingface.co`) i porównaj z tabelą. Gdy transkrypcja różni się tylko pisownią, zostaw nagranie. Gdy różni się słowem, powtórz.

Sam dźwięku nie usłyszysz, więc po każdym etapie wyślij autorowi jeden plik MP3 ze wszystkimi nagraniami po kolei i krótką listę tych, których nie jesteś pewien.

Na gałęzi `dzwieki` uzupełnij:

- `gotowe.csv` (`file,tool,licence,checked`), jeden wiersz na plik, z wariantem głosu,
- `NOTATKI.md`, na górze krótko o każdym nowym etapie: ile plików, czego brakuje i co trzeba odsłuchać.
