# Zamówienie do „Za dużo generałów” • Etapy 11 i 12

Skopiuj wszystko poniżej kreski do czatu od dźwięku.

---

Przygotuj dwa etapy nagrań do gry „Za dużo generałów”. Najpierw sprawdź, co już jest gotowe w `audio/` na gałęzi `dzwieki` i w bieżącym zamówieniu. Zachowaj gotowe nagrania. Jeśli etap 11 już trwa, kontynuuj go bez powtarzania pracy. Każdy etap oddaj osobno.

- Etap 11 to 45 kwestii po polsku, w tym 30 kwestii generałów i 15 komunikatów Halinki.
- Etap 12 to 48 efektów dźwiękowych. Wszystkie są jednorazowe. Bez muzyki i mowy.

## Materiały

Jeśli masz załączone tabele i opisy, użyj ich. W przeciwnym razie pobierz materiały z gałęzi gry.

- [Głosy i tabela na końcu pliku](https://raw.githubusercontent.com/doubbtx/gra/claude/practical-edison-0s1scz/docs/audio/VOICES.md)
- [Lista nagrań](https://raw.githubusercontent.com/doubbtx/gra/claude/practical-edison-0s1scz/docs/audio/files.csv)
- [Efekty etapu 12 na końcu pliku](https://raw.githubusercontent.com/doubbtx/gra/claude/practical-edison-0s1scz/docs/audio/EFFECTS.md)

Wybierz tylko wiersze z `stage` równym `11` lub `12`. Zachowaj dokładne nazwy z kolumny `file`. W etapie 11 czytaj wyłącznie `text`, bez dopowiedzeń, cenzurowania i zmiany szyku. Luki w numeracji są celowe. W etapie 12 pole `text` jest puste. Kolumny `when` i `direction` opisują kontekst i brzmienie. Jeśli brakuje tabeli lub opisu, poproś o komplet zamówienia.

## Obsada i gra w etapie 11

Zachowaj głosy z poprzednich nagrań ElevenLabs Eleven v4. W poprzednim `audio/gotowe.csv` oznaczono je jako Klopsik F, Pompa A, Kartofel A, Ogórek C, Wąsalski B, Guzik C, Trąba B, Kapeć C i Halinka B. Litery są nazwami wybranych wariantów. Użyj zapisanych głosów z poprzedniej sesji. Porównaj barwę z wcześniejszymi nagraniami. Jeśli brakuje ustawień któregoś głosu, zgłoś go przed nagraniem tej postaci i kontynuuj pozostałe. Nie podstawiaj innego głosu i nie klonuj prawdziwych osób.

Generałowie traktują absurdalne rozkazy śmiertelnie poważnie. Brzmią jak ludzie w pracy. Przekleństwa wypowiadają naturalnie, bez podkreślania puenty. Trąba wydaje komendy ze zdartym gardłem. Halinka czyta komunikaty spokojnie i urzędowo. Gdy zaklnie, jest przekonana, że nikt jej nie słyszy. Zachowaj naturalny polski akcent i wyraźne końcówki.

## Pliki głosowe i kontrola

- WAV PCM mono 48 kHz, najlepiej 24 bity, dopuszczalne 16. Zwykle 1–4 sekundy. Maksymalnie 0,1 s ciszy na początku i 0,2 s na końcu.
- Około −16 LUFS, szczyt najwyżej −1,5 dB. Również u Trąby. Czysty głos bez muzyki, pogłosu, efektów i filtra głośnika. Halinki nie ściszaj.
- Użyj narzędzia z licencją na publiczną grę. Jeśli nie możesz potwierdzić licencji, ustal to przed nagrywaniem.
- Sprawdź każdy tekst przez transkrypcję i odsłuch. Porównaj z tabelą, popraw przekręcone lub urwane słowa. Sprawdź nazwy, liczbę, format, głośność i ciszę. Napisz wprost, czego nie udało się sprawdzić.

## Kontrola efektów w etapie 12

Obowiązują zasady z sekcji „Etap 12” w EFFECTS.md. Odsłuchaj ujęcia, sprawdź czas, początek, szczyty i brak przesterów. Potwierdź zgodność licencji z publiczną grą również dla efektów. Podaj wyniki osobno dla każdego etapu.

## Dostawa

Jeżeli masz dostęp do repozytorium `doubbtx/gra`, zapisuj tylko na gałęzi `dzwieki`, bezpośrednio w `audio/`. Zachowaj poprzednie nagrania i wpisy. Dodaj wyłącznie nowe WAV oraz uzupełnij dwa pliki poniżej. Nie dotykaj kodu, ustawień ani innych gałęzi. Nie łącz gałęzi, nie otwieraj pull requestów i nie wypychaj na siłę. Nie publikuj kluczy ani danych konta.

- `gotowe.csv` z kolumnami `file,tool,licence,checked`. Dopisz po jednym wierszu na nowy plik, z wariantem głosu dla kwestii.
- `NOTATKI.md` z podsumowaniem każdego dostarczonego etapu, brakami i uwagami do odsłuchu.

Bez dostępu do repozytorium oddaj ZIP z katalogiem `audio/` zawierającym tylko nową serię i oba raporty. Nie podłączaj nagrań do gry.
