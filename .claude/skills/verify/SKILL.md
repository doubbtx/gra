---
name: verify
description: Sprawdza grę w prawdziwej przeglądarce. Użyj po każdej zmianie w src/ui, src/game, src/*/ui, na stronach HTML lub w zasadach.
---

# Sprawdzenie gry

1. Uruchom `npm run check` i `npm test`.
2. Zbuduj grę (`npm run build`) i uruchom w tle `npx vite preview --port 5199 --strictPort`. Serwer deweloperski przeładowałby stronę po każdej edycji i przerwał mecz.
3. Sprawdź całą pętlę, osobno dla każdej minigry. Skrypt sam dobiera wojnę, w której ta minigra wypada pierwsza. Z `quit` na końcu poddaje się po chwili i trwa to około pół minuty, bez niego gra do końca. `błędy` mają być puste, a po powrocie ma ruszyć następna runda:

   ```
   node .claude/skills/verify/whole.cjs <katalog-na-zrzuty> http://localhost:5199/ "Zamiana" quit
   ```

   Po zmianach w mapie albo w medalach przejdź całą wojnę, aż do apelu. To dwie części po około minucie, więc puść je naraz:

   ```
   node .claude/skills/verify/war.cjs <katalog-na-zrzuty> http://localhost:5199/ rozkazy &
   node .claude/skills/verify/war.cjs <katalog-na-zrzuty> http://localhost:5199/ apel & wait
   ```

   Po zmianach w dziwnej rundzie, zakładach albo karcie z zasadami puść `strange.cjs` z tymi samymi argumentami, bez ostatniego. Dochodzi do trzeciej rundy, stawia zakład i gra z utrudnieniem, które wypadło.

   Gra ma działać także w 9–16 osób. `PLAYERS=16` przed `node` rozgrywa wojnę w tylu, a samą minigrę otwiera adres z `?players=16` (`/swap/?players=16`, także w `scripts/shots.cjs`).

   Po zmianach w Jednym naboju rozegraj też cały mecz skryptem. Bez karty graficznej gra zwalnia, więc trwa to kilka minut. Uruchom go w tle:

   ```
   node .claude/skills/verify/play.cjs <katalog-na-zrzuty> http://localhost:5199/one-bullet/
   ```

   Skrypt wybiera generała, gra, pauzuje, czeka do wyników i zaczyna od nowa. Na końcu wypisuje JSON. Oczekiwane: `errors` puste, `locked` równe `true`, `pausedA` równe `pausedB`, `again` równe `2:30`, `kept` równe `true`.
4. Obejrzyj zrzuty `s1` do `s6`, także wszystkie `s3-play*`. Sam brak błędów nie wystarczy. Sprawdź, czy:
   - widać, kto ma nabój, a kto nie,
   - naboje i czapki na ziemi odcinają się od tła,
   - przez mury i płoty nic nie prześwituje,
   - polskie litery mają ten sam krój co reszta.
5. Zatrzymaj serwer, który uruchomiłeś.

## Czym próbować zepsuć

- Spacja i kliknięcia w ostatniej sekundzie meczu: wyniki muszą zostać na ekranie.
- Przełączenie karty w trakcie biegu: gra pauzuje, a po powrocie postać nie biegnie sama.
- Zmiana rozmiaru okna w trakcie meczu: nabój dalej leci w środek celownika.
- Strzał z lufą przy murze i strzał w róg.
- Uszkodzony wpis `jeden-naboj:1` w localStorage: gra ma wystartować z domyślnym wyborem.
