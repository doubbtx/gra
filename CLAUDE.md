# Gra

Gra imprezowa w przeglądarce dla 5–8 znajomych, w duchu Pummel Party. Śmieszni generałowie grają w krótkie minigry, a wyniki decydują, kto zajmuje prowincje na wspólnej mapie. Nazwa „gra" jest robocza.

**Stan:** prototyp. Działa jedna minigra, Jeden nabój, dla jednego człowieka i siedmiu botów. Mapy, przedmiotów i gry przez internet jeszcze nie ma. Ustalenia i lista minigier są w `docs/IDEAS.md`.

`docs/PRODUCT.md` i `docs/DESIGN.md` opisują poprzedni pomysł, czyli zwykłą strategię. Nie traktuj ich jako zasad tej gry. `docs/SECURITY.md` obowiązuje, dopóki gra działa w całości w przeglądarce. Przed pierwszym kodem sieciowym trzeba go napisać od nowa.

## Polecenia

| Polecenie | Co robi |
|---|---|
| `npm run dev` | Gra pod `http://localhost:5173/`, podgląd stylu i szkic mapy pod `/preview/` |
| `npm test` | Testy symulacji |
| `npm run check` | Sprawdzenie typów |
| `npm run sim -- --matches 100 --first hard` | Rozgrywa mecze botów w terminalu i wypisuje statystyki |
| `npm run build` | Cała gra w jednym pliku `dist/index.html` |

## Budowa

- `src/data/`: liczby, arena, generałowie, boty i wszystkie teksty. Balans i treść zmieniaj tutaj.
- `src/sim/`: symulacja meczu i boty.
- `src/ui/`: rysowanie, sterowanie, dźwięk i ekrany.

Dwie reguły, których trzeba pilnować:

- **Symulacja nie zna przeglądarki.** Dostaje stan i rozkazy graczy i przesuwa mecz o jeden tick. Interfejs tylko czyta stan. Pilnuje tego osobny `tsconfig.sim.json`, bez typów DOM.
- **Symulacja jest powtarzalna.** To samo ziarno i te same rozkazy dają ten sam mecz. Dlatego nie ma w niej `Math.random`, `Date`, potęgowania ani funkcji typu `Math.sin`, które mogą dawać różne wyniki w różnych przeglądarkach. `Math.sqrt` jest w porządku. Pilnuje tego test.

Dzięki temu balans sprawdzamy bez przeglądarki, a granie przez internet nie będzie wymagało przepisywania zasad.

## Sprawdzanie pracy

- Zmiana zasad albo liczb: `npm test` oraz `npm run sim` przed zmianą i po niej. Podaj, co się zmieniło.
- „Pół na pół" mierzymy przez `--first hard`: lepszy gracz powinien wygrywać mniej więcej 50–65% meczów.
- Zmiana w interfejsie: użyj skilla `verify` i obejrzyj zrzuty.
- Naprawa błędu: najpierw test, który go odtwarza.

## Język

Dokumentacja, teksty w grze i commity po polsku. Nazwy w kodzie po angielsku.
