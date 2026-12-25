# Gra

Wielka strategia wojenna w przeglądarce, z rdzeniem w duchu Hearts of Iron: gospodarka, produkcja, zaopatrzenie, fronty, czas rzeczywisty z pauzą.

**Stan:** kierunek jest znów otwarty. Zwykłą strategię, którą opisują ten plik i pozostałe pliki w `docs/`, odłożyliśmy. Kandydaci są w `docs/IDEAS.md`. Po wyborze przepisujemy resztę. Kodu jeszcze nie ma, a nazwa „gra" jest robocza.

## Zanim zaczniesz

| Robisz | Przeczytaj |
|---|---|
| Mechanikę, balans, zakres, nową funkcję | `docs/PRODUCT.md` |
| Ekran, interakcję, tekst w grze, grafikę | `docs/DESIGN.md` |
| Wczytywanie plików, zapis, zależności, sieć, publikację | `docs/SECURITY.md` |

- Gdy zadanie kłóci się z zasadą, powiedz to i zaproponuj, co zmienić: zadanie czy zasadę.
- W „Otwartych decyzjach" w `docs/PRODUCT.md` pracuj według założenia. Nie rozstrzygaj ich po cichu w kodzie.
- Gdy zapada decyzja, popraw odpowiedni plik w tym samym commicie.

## Założenia techniczne

- TypeScript.
- **Symulacja jest oddzielona od przeglądarki.** Nie zna DOM-u, rysowania ani zegara. Przyjmuje stan i rozkazy, zwraca nowy stan. Interfejs tylko czyta stan i wysyła rozkazy.
- **Symulacja jest powtarzalna.** Ten sam stan początkowy, ziarno losowe i rozkazy dają zawsze ten sam wynik. W symulacji nie ma `Math.random` ani `Date.now`. Potęgowanie (`Math.pow`, `**`) oraz funkcje takie jak `Math.exp` i `Math.sin` mogą dawać różne wyniki w różnych przeglądarkach, więc też ich tam nie używamy.
- Mapa, państwa, jednostki i teksty są w plikach danych, nie w kodzie.
- Zapis gry ma numer wersji. Zmiana formatu wymaga migracji starych zapisów i testu, który ją sprawdza.

Dzięki dwóm pogrubionym regułom całą kampanię można rozegrać bez przeglądarki, w terminalu. Tak sprawdzamy mechanikę i balans.

## Sprawdzanie pracy

- Zmiana w mechanice: test plus rozegrane kampanie komputer kontra komputer. Podaj, co się zmieniło w wynikach.
- Zmiana w interfejsie: uruchom grę w przeglądarce, przejdź zmienioną ścieżkę i obejrzyj zrzut ekranu.
- Naprawa błędu: najpierw test, który go odtwarza.

Gdy pojawi się pierwszy działający kod, dopisz tu polecenia do uruchamiania i testów oraz dodaj skill `verify` w `.claude/skills/verify/SKILL.md`: jak uruchomić grę, co przejść i czym próbować ją zepsuć.

## Język

Dokumentacja, teksty w grze i commity po polsku. Nazwy w kodzie po angielsku.
