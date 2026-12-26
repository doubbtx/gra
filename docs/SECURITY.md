# Bezpieczeństwo

Model zagrożeń: co chronimy, przed kim i czego świadomie nie chronimy. Druga część jest równie ważna, bo zabezpieczenia przed nieistniejącym zagrożeniem kosztują czas i komplikują kod.

Status: obowiązuje przy założeniu, że gra jest **dla jednego gracza, działa w całości w przeglądarce i nie ma własnego serwera ani kont**. Jeśli to się zmieni, najpierw przepisujemy ten plik (patrz „Kiedy ten model przestaje działać").

## Co chronimy

| Co | Przed czym | Jak |
|---|---|---|
| Przeglądarkę gracza | Obcym kodem uruchomionym na naszej stronie | Zasady dla danych z zewnątrz poniżej, polityka CSP bez obcych skryptów |
| Zapisy gry | Utratą i uszkodzeniem | Zapis z numerem wersji, zachowana poprzednia kopia, eksport do pliku |
| Publikowaną wersję gry | Podmianą przez przejęte konto albo zależność | Logowanie dwuskładnikowe na GitHubie, plik blokady wersji, mało zależności |
| Prywatność gracza | Zbieraniem danych bez wiedzy | Nie zbieramy niczego |

## Czemu ufamy

- **Ufamy:** kodowi i plikom danych z tego repozytorium.
- **Nie ufamy:** wszystkiemu, co gracz może dostać od kogoś innego. Są to wczytywane pliki zapisu, scenariusze spoza repozytorium oraz dane z adresu strony.

Zasady dla danych z zewnątrz:

1. Sprawdzamy schemat i rozmiar przed użyciem. Przy plikach skompresowanych limit dotyczy też rozmiaru po rozpakowaniu.
2. Zły plik odrzucamy w całości, ze zrozumiałym komunikatem. Nie zgadujemy i nie nadpisujemy nim działającego zapisu.
3. Teksty od gracza i z pliku, na przykład nazwisko i państwo własnego generała, wstawiamy jako zwykły tekst, nigdy jako HTML. W szablonach HTML służy do tego `plain` z `src/ui/plain.ts`.
4. Dane nigdy nie są wykonywane. Nie używamy `eval` ani `new Function`, a scenariusze nie zawierają skryptów.

## Czego nie chronimy

- **Oszukiwania.** Gracz może zmienić swój zapis albo podejrzeć ukryte dane w narzędziach przeglądarki. To jego gra. Nie podpisujemy zapisów, nie zaciemniamy kodu i nie szukamy oszustów.
- **Kopiowania kodu.** Wszystko, co trafia do przeglądarki, jest jawne. Dlatego w kodzie gry nie ma żadnych kluczy ani haseł.
- **Dostępu do komputera gracza.** Kto ma dostęp do jego przeglądarki, ma dostęp do zapisów. Nie szyfrujemy ich.

## Zasady pracy

- Nowa zależność musi oszczędzać więcej pracy, niż dokłada ryzyka. Sprawdzamy, czy jest utrzymywana i ile sama pociąga za sobą.
- Kroje pisma, grafiki i skrypty serwujemy sami, bez zewnętrznych serwerów.
- Sekrety potrzebne do publikacji trzymamy w ustawieniach GitHuba, nigdy w repozytorium.
- Grę publikujemy pod osobną domeną lub subdomeną. Strony pod tym samym adresem współdzielą pamięć przeglądarki, więc inny projekt obok miałby dostęp do zapisów.

**Można robić bez pytania:** wszystko w symulacji, interfejsie i danych gry, o ile trzyma się zasad powyżej.

**Najpierw trzeba zapytać:** o wysyłanie czegokolwiek na zewnątrz, zbieranie danych, konta, płatności, wczytywanie kodu z zewnątrz i zmiany w procesie publikacji.

**Jeśli zagrożenia nie ma w tym pliku:** nie dodawaj zabezpieczeń po cichu. Zaproponuj dopisanie go tutaj.

## Kiedy ten model przestaje działać

| Zmiana | Co się pojawia |
|---|---|
| Gra wieloosobowa | Oszukiwanie staje się prawdziwym zagrożeniem. Rozkazy trzeba sprawdzać poza przeglądarką gracza, a mgła wojny działa tylko wtedy, gdy klient w ogóle nie dostaje ukrytych danych. |
| Konta lub zapisy w chmurze | Dane osobowe, logowanie, RODO, kopie zapasowe, usuwanie danych na żądanie |
| Scenariusze od graczy | Moderacja treści i dużo częstszy kontakt z obcymi plikami |
| Statystyki użycia | Zgoda gracza oraz decyzja, co i jak długo przechowujemy |
| Płatności | Zewnętrzny operator. Danych kart nie dotykamy sami. |
