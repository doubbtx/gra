# Gra

Gra imprezowa w przeglądarce dla 5–8 znajomych, w duchu Pummel Party. Śmieszni generałowie grają w krótkie minigry, a wyniki decydują, kto zajmuje prowincje na wspólnej mapie. Nazwa „gra" jest robocza.

**Stan:** prototyp. Działają dwie minigry dla jednego człowieka i siedmiu botów. Jeden nabój to strzelanka z pierwszej osoby. Tor pułapek (`src/trap-run/`) to wyścig, na razie na prostych klockach. Mapa prowincji (`src/campaign/`) to osobna strona z całą kampanią, ale wyniki minigier losuje, bo nie są jeszcze podłączone. Gry przez internet nie ma.

- `docs/PRODUCT.md`: co robimy i co jest ustalone.
- `docs/DESIGN.md`: wygląd i humor.
- `docs/IDEAS.md`: lista minigier i odłożone pomysły.
- `docs/SECURITY.md`: obowiązuje, dopóki gra działa w całości w przeglądarce. Przed pierwszym kodem sieciowym trzeba go napisać od nowa.

## Polecenia

| Polecenie | Co robi |
|---|---|
| `npm run dev` | Jeden nabój pod `http://localhost:5173/`, Tor pułapek pod `/trap-run/`, mapa pod `/campaign/` |
| `npm test` | Testy symulacji |
| `npm run check` | Sprawdzenie typów |
| `npm run sim -- --matches 100 --first hard` | Rozgrywa mecze botów w terminalu i wypisuje statystyki |
| `npm run sim:trap-run -- --games 200 --first hard` | To samo dla Toru pułapek |
| `npm run sim:campaign -- --campaigns 1000 --players 8 --first 6` | To samo dla mapy. `--first` to siła pierwszego gracza, reszta ma 1 |
| `npm run build` | Każda strona w jednym pliku: `dist/index.html`, `dist/trap-run/index.html`, `dist/campaign/index.html`. Listę stron ma `scripts/build.ts` |

Każde wypchnięcie na główną gałąź wystawia grę na GitHub Pages: https://doubbtx.github.io/gra/, a pod nim `trap-run/` i `campaign/`. Robi to `.github/workflows/pages.yml`, po testach. Strona i repo są publiczne.

## Budowa

- `src/data/`: liczby, arena, generałowie, boty i wszystkie teksty, także przekleństwa (`voices.ts`). Balans i treść zmieniaj tutaj.
- `src/sim/`: symulacja meczu i boty.
- `src/ui/`: świat 3D (three.js), nakładka z celownikiem i dymkami, sterowanie, dźwięk i ekrany. `kit.ts` to klocki do budowania brył, `model.ts` generałowie, czapki i broń, `figure.ts` ruszający się generał ze stosem czapek, `bubbles.ts` dymki, `synth.ts` dźwięki, `yard.ts` jednostka wojskowa, `world.ts` światło, ruch i kamera.

Każda następna część gry ma własny katalog z takim samym podziałem i własną stronę, np. `src/trap-run/{data,sim,ui}` i `trap-run/index.html`. Z `src/ui/` i `src/data/` bierze generałów, klocki i kroje pisma, ale ich nie zmienia przy okazji.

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
