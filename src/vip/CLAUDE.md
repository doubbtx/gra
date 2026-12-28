# VIP

VIP, ochrona ministra. Kto kiedy broni, mówi `guardsIn` w `sim/vip.ts`. Tłumu (`CROWD`, 60 osób) nie ma w stanie: `sim/crowd.ts` układa go raz na rundę z ziarna, a `personAt` liczy, gdzie kto jest w danym ticku. Stan pamięta tylko tych, których coś spotkało (`bystanders`: powaleni, ci z podrzuconym tortem i ci w cudzym ubraniu).

Trasa ministra jest z góry znana (`planned`), więc tłum schodzi mu z drogi, a przystanki na wycieranie tylko ją opóźniają. Gracz w ataku ma wygląd (`look`) z tych samych numerów co tłum, a `styleOf` w `data/look.ts` mówi, jak je narysować, więc nie da się go odróżnić. Dlatego interfejs podpisuje tylko swoich. Numer wyglądu to trzy cechy: płaszcz, nakrycie głowy i twarz (`traitsOf`).

Dopisuje je po kolei list gończy: `hunt` przy obrońcy mówi, kogo szuka, a `seen` i `known` przy zamachowcu, jaki wygląd zapisał sztab i ile cech z niego już zna. Zamiana ubrań (`changes` w `sim/vip.ts`) przekłada płaszcz i czapkę między graczem a przechodniem, a sztab orientuje się dopiero przy następnym meldunku.

Kształty i kolory mają się różnić z daleka: nowe nakrycie głowy trzeba dopisać w `ui/people.ts` i na rysunku w `ui/poster.ts`. Skok celuje w jedną osobę (`lungeWho`), a gdy leci tort, nikogo nie powala. Tłum rysuje `ui/people.ts` jedną partią brył. Obrona i atak mają zarabiać po równo: po zmianie zasad patrz na wiersz „punkty na osobę i rundę” i sprawdź `--first lazy`, `mad`, `same` i `deaf`.

## Co mówi autor

- **Do zastąpienia „Zamachem na ministra”** (projekt w `docs/IDEAS.md`). Autor chciał prawdziwego zamachu ze snajperami na dachach, a nie tortów.

## Pomiar

`npm run sim:vip -- --games 60 --players 8 --first hard`

Wypisuje wyniki z podziałem na obronę i atak. `--first runner` w ataku zawsze biega, `lazy` w obronie nie skacze, `mad` skacze na każdego, `peaceful` nie rzuca, `sly` ciągle podrzuca torty, `same` nigdy się nie przebiera, `deaf` w obronie nie czyta listu gończego, a `idle` nie robi nic.

Ostatni wynik: lepszy bot wygrywa 47% (60% w pięć osób); obrona 4,4 i atak 3,7 punktu na osobę i rundę.
