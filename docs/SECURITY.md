# Bezpieczeństwo

Model zagrożeń: co chronimy, przed kim i czego świadomie nie chronimy. Druga część jest równie ważna, bo zabezpieczenia przed nieistniejącym zagrożeniem kosztują czas i komplikują kod.

Status: obowiązuje dla gry **dla jednego gracza w przeglądarce i dla pokoi ze znajomymi przez własny serwer, bez kont i bez zapisów na serwerze**. Serwer stoi na darmowym planie Render, za zgodą autora gry z 26 grudnia 2026. Wpuszcza tylko ze strony `https://doubbtx.github.io`.

## Jak to działa

- Gracz zakłada pokój i wysyła znajomym link. Kto ma link, ten wchodzi.
- Przeglądarki łączą się tylko z serwerem, nigdy ze sobą. Dzięki temu gracze nie poznają nawzajem swoich adresów IP.
- Rozkazy na mapie (budowa, pobór, marsz) serwer sprawdza dwa razy: `checkOrders` pilnuje kształtu, a `legalOrders` tego, czy gracza na to stać i czy ma kogo wysłać. Cudze tajne zadania są w stanie wojny, który ma każda przeglądarka. Kto umie do niego zajrzeć, ten je pozna. Gra jest dla znajomych, więc na razie tak zostaje.
- Serwer sam rozgrywa mecz z rozkazów graczy i rozsyła te rozkazy wszystkim. Przeglądarka liczy to samo u siebie, ale o wyniku decyduje serwer.

## Co chronimy

| Co | Przed czym | Jak |
|---|---|---|
| Przeglądarkę gracza | Obcym kodem uruchomionym na naszej stronie | Zasady dla danych z zewnątrz poniżej, polityka CSP bez obcych skryptów |
| Serwer | Zalaniem wiadomościami, ogromnymi danymi i tysiącem pokoi | Limity poniżej. Zła wiadomość jest pomijana, a uparte połączenie rozłączane |
| Mecz | Zmyślonymi wynikami i ruchami niezgodnymi z zasadami | Gracz wysyła tylko rozkazy. Serwer sprawdza każdy i sam liczy skutki |
| Pokój | Wejściem kogoś obcego | Losowy kod w linku. Zgadywania pilnuje limit prób |
| Miejsce gracza w pokoju | Podszyciem się pod niego po zerwaniu połączenia | Losowy klucz powrotu, który zna tylko jego przeglądarka |
| Zapisy gry | Utratą i uszkodzeniem | Zapis z numerem wersji, sprawdzany przy wczytaniu |
| Publikowaną wersję gry | Podmianą przez przejęte konto albo zależność | Logowanie dwuskładnikowe na GitHubie, plik blokady wersji, mało zależności |
| Prywatność gracza | Zbieraniem danych bez wiedzy | Serwer nie zapisuje niczego na dysku ani w dziennikach. Pokój znika z pamięci, gdy wszyscy wyjdą |

## Czemu ufamy

- **Ufamy:** kodowi i plikom danych z tego repozytorium.
- **Serwer nie ufa** przeglądarkom: każda wiadomość może być spreparowana.
- **Przeglądarka nie ufa** temu, co pochodzi od innych graczy, nawet gdy przyszło z serwera. Dotyczy to też zapisów w pamięci przeglądarki i danych z adresu strony.

Zasady dla danych z zewnątrz:

1. Sprawdzamy schemat i rozmiar przed użyciem. Wiadomość składamy od nowa tylko ze znanych pól.
2. Złe dane odrzucamy w całości. Nie zgadujemy i nie nadpisujemy nimi działającego zapisu.
3. Teksty od gracza, na przykład nazwisko i państwo własnego generała, wstawiamy jako zwykły tekst, nigdy jako HTML. W szablonach HTML służy do tego `plain` z `src/ui/plain.ts`. Serwer sprawdza je tą samą funkcją `checkOwn`, co przeglądarka.
4. Dane nigdy nie są wykonywane. Nie używamy `eval` ani `new Function`.

## Limity serwera

Liczby są w `server/limits.ts`, a testy pilnują, że działają.

- Rozmiar jednej wiadomości i liczba wiadomości na sekundę z jednego połączenia.
- Liczba pokoi naraz oraz liczba osób w pokoju.
- Liczba prób wejścia do pokoju z jednego połączenia.
- Połączenie przyjmujemy tylko ze stron z listy dozwolonych adresów.
- Strona i serwer muszą mieć te same zasady gry. Numer liczy się z plików, więc nikt nie musi o nim pamiętać.
- Za pośrednikiem hostingu (`BEHIND_PROXY=1`) adres gracza bierzemy z nagłówka, który da się podrobić. Omija się tak tylko limit na adres, a limit wszystkich połączeń zostaje.
- Pokój, w którym nic się nie dzieje, zamyka się sam.

## Czego nie chronimy

- **Celowania za gracza.** Program, który celuje i strzela sam, wysyła zwykłe rozkazy. Gra jest dla znajomych, więc tego nie szukamy.
- **Podglądania.** Przeglądarka zna cały stan meczu, więc uparty gracz zobaczy, kto stoi za murem. To samo dotyczy minigier z ukrywaniem się: na ekranie nie ma żadnej podpowiedzi, ale kto otworzy narzędzia przeglądarki, ten znajdzie odpowiedź. Między znajomymi to wystarczy.
- **Zachowania w pokoju.** Nazwiska mogą być wulgarne, tak jak cała gra. Kto ma link, ten jest znajomym.
- **Kopiowania kodu.** Wszystko, co trafia do przeglądarki, jest jawne. Dlatego w kodzie gry nie ma żadnych kluczy ani haseł.
- **Dostępu do komputera gracza.** Kto ma dostęp do jego przeglądarki, ma dostęp do zapisów. Nie szyfrujemy ich.

## Zasady pracy

- Nowa zależność musi oszczędzać więcej pracy, niż dokłada ryzyka. Sprawdzamy, czy jest utrzymywana i ile sama pociąga za sobą.
- Kroje pisma, grafiki i skrypty serwujemy sami, bez zewnętrznych serwerów.
- Sekrety potrzebne do publikacji trzymamy w ustawieniach GitHuba albo hostingu, nigdy w repozytorium.
- Strony pod tym samym adresem współdzielą pamięć przeglądarki, więc inny projekt obok miałby dostęp do zapisów. Dlatego docelowo gra ma mieć własną domenę.

**Można robić bez pytania:** wszystko w symulacji, interfejsie, danych gry i na serwerze uruchamianym lokalnie, o ile trzyma się zasad powyżej.

**Najpierw trzeba zapytać:** o zmianę hostingu, planu albo limitów na Renderze, każdy koszt, zbieranie danych, konta, płatności, wczytywanie kodu z zewnątrz i zmiany w procesie publikacji.

**Jeśli zagrożenia nie ma w tym pliku:** nie dodawaj zabezpieczeń po cichu. Zaproponuj dopisanie go tutaj.

## Kiedy ten model przestaje działać

| Zmiana | Co się pojawia |
|---|---|
| Pokoje z obcymi ludźmi | Oszukiwanie i zachowanie graczy stają się prawdziwym problemem: zgłaszanie, wyrzucanie z pokoju, moderacja nazwisk |
| Konta lub zapisy w chmurze | Dane osobowe, logowanie, RODO, kopie zapasowe, usuwanie danych na żądanie |
| Rozmowy głosowe | Nagrywanie, zgody i dostęp do mikrofonu |
| Statystyki użycia | Zgoda gracza oraz decyzja, co i jak długo przechowujemy |
| Płatności | Zewnętrzny operator. Danych kart nie dotykamy sami |
