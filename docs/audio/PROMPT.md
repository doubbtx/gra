# Nagrania do „Za dużo generałów” • etapy 11–21

Polecenie dla czatu Claude, który nagrywa dźwięki do gry przez ElevenLabs. To **komplet: 1419 plików**, po którym gra nie pożycza już żadnego odgłosu. Poprzednie 1206 jest gotowych i leży w `audio/` na gałęzi `dzwieki`.

Rób w tej kolejności. Na górze jest to, co najszybciej słychać w grze, a na dole to, co najłatwiej odłożyć.

| Kolejność | Etap | Co | Plików | Opis |
|---|---|---|---|---|
| 1 | 15 | Koniec czasu: odliczanie Halinki i dzwonki | 30 | [ODLICZANIE-15.md](ODLICZANIE-15.md) |
| 2 | 14 | Dyktando: 88 haseł i 12 zdań Halinki | 100 | [DYKTANDO-14.md](DYKTANDO-14.md) |
| 3 | 12 | Efekty do dziewięciu minigier | 46 | [EFFECTS.md](EFFECTS.md), „Etap 12” |
| 4 | 13 | Efekty do Nadgenerałów i Ostatniego gwoździa | 83 | [EFFECTS.md](EFFECTS.md), „Etap 13” |
| 5 | 16 | Golf, Wojna złomów, walka i wykończenia Nadgenerałów, Zamach i nieme chwile | 373 | [EFEKTY-16.md](EFEKTY-16.md) |
| 6 | 11 | 30 kwestii generałów i 15 kwestii Halinki | 45 | [VOICES.md](VOICES.md), „Etap 11” |
| 7 | 17 | Dwie nowe minigry: Okręt podwodny i Na pełnej petardzie | 136 | [EFEKTY-16.md](EFEKTY-16.md) |
| 8 | 19 | Zapowiedzi Halinki do minigier, mapy i pokoju | 51 | [GLOSY-19.md](GLOSY-19.md) |
| 9 | 18 | Mapa, pokój, menu, wspólne sygnały i tła | 153 | [EFEKTY-16.md](EFEKTY-16.md) |
| 10 | 20 | Głosy ośmiu nowych generałów i odgłosy bez słów dla wszystkich | 380 | [GLOSY-19.md](GLOSY-19.md) |
| 11 | 21 | Muzyka i krótkie sygnały orkiestry | 22 | [EFEKTY-16.md](EFEKTY-16.md) |

Listą plików jest [files.csv](files.csv): bierz wiersze z `stage` od 11 do 21. Opis mówi, jak to ma brzmieć. Gdy plik z takiej listy leży już w `audio/`, pomiń go.

## O co pytać autora

Autor nie chce oceniać setek plików, więc pytaj tylko trzy razy, a resztę rób bez pytania:

1. **Próbki na początku**: stare głosy, odliczanie i pięć efektów w jednym pliku MP3.
2. **Nowe teksty i nowe głosy**, najlepiej w jednej wiadomości: 51 kwestii Halinki z etapu 19, 64 własne kwestie nowych generałów z etapu 20 i po trzy próbki głosu na każdego z ośmiu. Autor mówi, co skreślić i który głos bierze. Zapytaj o to zaraz po próbkach, a w oczekiwaniu rób efekty.
3. **Jeden utwór muzyczny**, zanim zrobisz pozostałe.

Skreślonej kwestii nie zastępuj własną. Wpisz ją do `audio/NOTATKI.md`.

## Gdzie pracować

- Zamówienia czytaj z gałęzi gry `claude/practical-edison-0s1scz`, bo na `dzwieki` są stare wersje.
- Nagrania wypychaj tylko na `dzwieki`, prosto do `audio/`. Najwygodniej zrobić osobny katalog przez `git worktree add`.
- Kodu gry nie zmieniaj i nie podłączaj nagrań. Robi to czat od gry. Nie łącz gałęzi, nie otwieraj pull requestów i nie wypychaj na siłę.
- Kontener znika po przerwie, więc po każdym etapie zrób commit i push. W środku długiego etapu też.

## ElevenLabs

1. **Klucz.** Poproś o niego narzędziem `request_credential`: host `api.elevenlabs.io`, nagłówek `xi-api-key`. Autor wpisuje go w bezpiecznej karcie, a pośrednik sieci sam dokłada go do zapytań. Nigdy nie proś o klucz na czacie i nie zapisuj go w plikach ani w repozytorium. Jeśli narzędzia nie ma, autor doda klucz w ustawieniach środowiska, w „Network secrets”.
2. **Co ma umieć klucz.** Zamiana tekstu na mowę, efekty dźwiękowe, muzyka i tworzenie głosów, a do tego odczyt głosów, historii i konta. Dobrze ustawić mu też miesięczny limit kredytów.
3. **Sprawdzenie.** Zacznij od `GET /v1/user/subscription`. Zapisz, ile zostało kredytów. Autor przechodzi na plan Creator. Jeśli konto nadal pokazuje darmowy plan albo Starter bez kredytów, zatrzymaj się i powiedz o tym autorowi.
4. **Dokumentacja** jest na `elevenlabs.io`. Jeśli sieć ją blokuje, wystarczy wyszukiwarka albo prośba o dodanie tego hosta. Nazw modeli i parametrów nie zgaduj: listę daje `GET /v1/models`.

Dotąd używane modele: mowa Eleven v4 (`eleven_v4`), efekty Sound Effects v3 (`eleven_text_to_sound_v3`). Muzykę robi Eleven Music, a głosy nowych generałów Voice Design z promptu. Proś o najlepszy format, na jaki pozwala plan, i zamień go na WAV.

### Te same głosy co wcześniej

To najważniejsza rzecz w całym zamówieniu: gracze znają już te głosy. W `audio/gotowe.csv` nazywają się Klopsik F, Pompa A, Kartofel A, Ogórek C, Wąsalski B, Guzik C, Trąba B, Kapeć C i Halinka B.

1. Poszukaj ich na liście głosów konta.
2. Jeśli nie poznajesz ich po nazwach, przejrzyj historię (`GET /v1/history`). Każdy wpis ma tekst i `voice_id`, a teksty starych kwestii są w `files.csv`. Przykłady: „Nogi razem, jak już leżysz.” to Pompa, „No widzisz, i masz już spokój.” to Kapeć. Weź stamtąd także ustawienia.
3. Porównaj barwę z nagraniami w `audio/`.
4. Gdy jakiegoś głosu nie ma, przygotuj trzy próbki według opisu postaci w `VOICES.md` i zapytaj autora. Sam nie podmieniaj głosu i nie klonuj prawdziwych osób. Resztę w tym czasie nagrywaj dalej.

Zapisz `voice_id`, model i ustawienia w `audio/NOTATKI.md` na gałęzi `dzwieki`, żeby następnym razem nie trzeba było ich szukać. To nie są sekrety.

### Najpierw próbki

Zanim ruszysz z całością, nagraj po jednej kwestii na każdy głos, liczby od dziesięciu do jednego i pięć efektów. Wyślij je autorowi jako jeden plik MP3 i poczekaj na zgodę. Potem rób etapy po kolei. O co jeszcze zapytać, mówi „O co pytać autora”.

### Kredyty

Creator to 121 000 kredytów na miesiąc. Szacunek na całość to 90–110 tysięcy: efekty po około 40 kredytów za sekundę, muzyka około 900 za minutę, mowa 1 za znak. To ciasno, więc:

- Użycie przez API bywa liczone w dolarach z limitu planu, a nie w kredytach. Sprawdź to na koncie.
- Po próbkach policz zużycie na prawdziwych liczbach i powiedz autorowi, czy starczy. Potem podawaj stan po każdym etapie.
- Kilka krótkich wariantów rób jednym nagraniem: osobne uderzenia z ciszą między nimi, a potem potnij. To najważniejsza oszczędność.
- Kwestię nagraj raz i powtarzaj tylko wtedy, gdy coś jest nie tak.
- Gdyby miało zabraknąć, skończ to, co jest wyżej na liście, i powiedz, ile brakuje. Nie kupuj kredytów i nie zmieniaj planu.

## Jak mają wyglądać pliki

- WAV PCM, mono, 48 kHz, 24 albo 16 bitów. Nazwa dokładnie taka jak w kolumnie `file`.
- **Głosy:** około −16 LUFS, szczyt najwyżej −1,5 dB, cisza do 0,1 s na początku i do 0,2 s na końcu. Czysty głos, bez pogłosu, muzyki i filtra głośnika.
- **Odgłosy bez słów** (`kind` równe `grunt`): ten sam głos co kwestie, długość z kolumny `seconds`.
- **Muzyka i tła**: stereo, bez mowy. Pętla zamyka się bez kliknięcia.
- **Tekst** czytaj dokładnie tak, jak jest w kolumnie `text`, razem z przekleństwami. Nic nie dopowiadaj. Kolumna `direction` mówi, jak zagrać, i nie wolno jej czytać na głos.
- **Efekty:** długość z kolumny `seconds`, szczyt najwyżej −1,5 dB, początek w pierwszych 5 ms. Bez mowy, muzyki i tła. Generator nie robi tak krótkich dźwięków, więc utnij je z dłuższego nagrania i wygładź koniec.
- **Liczby w odliczaniu** trwają najwyżej 0,7 s i są nagrane jednym ciągiem.

Żart z kwestii działa tylko na poważnie. Generałowie brzmią jak ludzie w pracy i nie podkreślają puenty.

## Kontrola

Sprawdź każdy plik, najlepiej skryptem: nazwa, format, długość, głośność, szczyt i cisza. Głosy zamień z powrotem na tekst (na przykład `faster-whisper`, modele są na `huggingface.co`) i porównaj z tabelą. Gdy transkrypcja różni się tylko pisownią, zostaw nagranie. Gdy różni się słowem, powtórz.

Sam dźwięku nie usłyszysz, więc po każdym etapie wyślij autorowi jeden plik MP3 ze wszystkimi nagraniami po kolei i krótką listę tych, których nie jesteś pewien.

Na gałęzi `dzwieki` uzupełnij:

- `audio/gotowe.csv` (`file,tool,licence,checked`), jeden wiersz na plik, z wariantem głosu,
- `audio/NOTATKI.md`, na górze krótko o każdym nowym etapie: ile plików, czego brakuje i co trzeba odsłuchać.
