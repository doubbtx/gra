# Zamówienie głosów do „Za dużo generałów” • Etap 11

Skopiuj wszystko poniżej kreski do czatu od dźwięku.

---

Przygotuj tylko **45 nowych nagrań mowy po polsku** do gry „Za dużo generałów”. Etap 11 obejmuje 30 kwestii ośmiu generałów i 15 komunikatów Halinki. Jedna kwestia to jeden WAV w przypisanym głosie. Pomiń wcześniejsze etapy, wycofane nagrania, muzykę i efekty.

## Materiały

Jeśli dostałeś komplet zamówienia z tabelą i opisami głosów, korzystaj z niego. W innym przypadku pobierz oba pliki z gałęzi gry.

- [Głosy i tabela na końcu pliku](https://raw.githubusercontent.com/doubbtx/gra/claude/practical-edison-0s1scz/docs/audio/VOICES.md)
- [Lista nagrań](https://raw.githubusercontent.com/doubbtx/gra/claude/practical-edison-0s1scz/docs/audio/files.csv)

Wybierz wyłącznie wiersze z `stage` równym `11`. Jeśli nie masz tabeli lub brakuje któregoś opisu, poproś o komplet zamówienia. Luki w numeracji są celowe. Czytaj wyłącznie pole `text`, dokładnie po polsku, bez dopowiedzeń, cenzurowania i zmiany szyku. Kolumny `when` i `direction` służą do przygotowania roli.

## Obsada i gra

Zachowaj głosy z poprzednich nagrań ElevenLabs Eleven v4. W poprzednim `audio/gotowe.csv` oznaczono je jako Klopsik F, Pompa A, Kartofel A, Ogórek C, Wąsalski B, Guzik C, Trąba B, Kapeć C i Halinka B. Litery są nazwami wybranych wariantów. Użyj zapisanych głosów z poprzedniej sesji. Porównaj barwę z wcześniejszymi nagraniami. Jeśli brakuje ustawień któregoś głosu, zgłoś go przed nagraniem tej postaci i kontynuuj pozostałe. Nie podstawiaj innego głosu i nie klonuj prawdziwych osób.

Generałowie traktują absurdalne rozkazy śmiertelnie poważnie. Brzmią jak ludzie w pracy. Przekleństwa wypowiadają naturalnie, bez podkreślania puenty. Trąba wydaje komendy ze zdartym gardłem. Halinka czyta komunikaty spokojnie i urzędowo. Gdy zaklnie, jest przekonana, że nikt jej nie słyszy. Zachowaj naturalny polski akcent i wyraźne końcówki.

## Pliki i kontrola

- WAV PCM mono 48 kHz, najlepiej 24 bity, dopuszczalne 16. Zwykle 1–4 sekundy. Maksymalnie 0,1 s ciszy na początku i 0,2 s na końcu.
- Około −16 LUFS, szczyt najwyżej −1,5 dB. Również u Trąby. Czysty głos bez muzyki, pogłosu, efektów i filtra głośnika. Halinki nie ściszaj.
- Użyj narzędzia z licencją na publiczną grę. Jeśli nie możesz potwierdzić licencji, ustal to przed nagrywaniem.
- Sprawdź każdy tekst przez transkrypcję i odsłuch. Porównaj z tabelą, popraw przekręcone lub urwane słowa. Sprawdź nazwy, liczbę, format, głośność i ciszę. Napisz wprost, czego nie udało się sprawdzić.

## Dostawa

Jeżeli masz dostęp do repozytorium `doubbtx/gra`, zapisuj tylko na gałęzi `dzwieki`, bezpośrednio w `audio/`. Zachowaj poprzednie nagrania i wpisy. Dodaj wyłącznie nowe WAV oraz uzupełnij dwa pliki poniżej. Nie dotykaj kodu, ustawień ani innych gałęzi. Nie łącz gałęzi, nie otwieraj pull requestów i nie wypychaj na siłę. Nie publikuj kluczy ani danych konta.

- `gotowe.csv` z kolumnami `file,tool,licence,checked`. Dopisz po jednym wierszu na nowy plik, z wariantem głosu.
- `NOTATKI.md` z podsumowaniem etapu 11, brakami i uwagami do odsłuchu.

Bez dostępu do repozytorium oddaj ZIP z katalogiem `audio/` zawierającym tylko nową serię i oba raporty. Nie podłączaj nagrań do gry.
