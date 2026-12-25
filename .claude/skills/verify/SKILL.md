---
name: verify
description: Sprawdza grę w prawdziwej przeglądarce. Użyj po każdej zmianie w src/ui, src/main.ts, index.html lub w zasadach meczu.
---

# Sprawdzenie gry

1. Uruchom `npm run check` i `npm test`.
2. Uruchom serwer w tle: `npx vite --port 5199 --strictPort`.
3. Rozegraj cały mecz skryptem. Trwa to niecałe dwie minuty:

   ```
   node .claude/skills/verify/play.cjs <katalog-na-zrzuty> http://localhost:5199/
   ```

   Skrypt wybiera generała, gra, pauzuje, czeka do wyników i zaczyna od nowa. Na końcu wypisuje JSON. Oczekiwane: `errors` puste, `pausedA` równe `pausedB`, `again` równe `1:30`, `kept` równe `true`.
4. Obejrzyj zrzuty `s1` do `s6`. Sam brak błędów nie wystarczy. Sprawdź, czy:
   - widać, kto ma nabój, a kto nie,
   - naboje i czapki na ziemi odcinają się od tła,
   - stosy czapek nie zasłaniają innych graczy,
   - polskie litery mają ten sam krój co reszta.
5. Zatrzymaj serwer, który uruchomiłeś.

## Czym próbować zepsuć

- Spacja i kliknięcia w ostatniej sekundzie meczu: wyniki muszą zostać na ekranie.
- Przełączenie karty w trakcie biegu: gra pauzuje, a po powrocie postać nie biegnie sama.
- Zmiana rozmiaru okna w trakcie meczu: celownik dalej trafia tam, gdzie wskazuje mysz.
- Strzał z lufą przy murze i strzał w róg.
- Uszkodzony wpis `jeden-naboj:1` w localStorage: gra ma wystartować z domyślnym wyborem.
