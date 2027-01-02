# Palant

Wszyscy stoją w kole i odbijają do siebie granaty kijem. Kto nie odbije, wylatuje w powietrze i traci życie. Około dwóch minut. Autor chciał krótkich gier na zręczność jak w Pummel Party („walenie baseballem”).

- **Jedna umiejętność: wyczucie chwili.** Obręcz na ziemi zamyka się przy nogach i w tej chwili trzeba kliknąć. `RULES.swing`: do 2 ticków w punkt, do 5 dobrze, do 8 czubkiem. Im równiej, tym szybciej granat leci dalej.
- **Mysz wybiera osobę** najbliżej kursora, a nie punkt na ziemi. Złote groty pokazują kogo.
- **Prawy przycisk to podbicie nad własną głowę.** W projekcie była zmyłka, czyli zamach bez uderzenia, ale nikt na nią nie patrzył, bo każdy patrzy na granat. Podbicie zmienia rytm, a następne odbicie leci szybciej.
- **Granaty:** jeden na 3,5 osoby, a w drugiej minucie dochodzą następne. Dwa nie dolecą do tej samej osoby w odstępie krótszym niż `gap`.
- **Kto odpadł,** dorzuca granaty zza worków. Za wysadzenie kogoś raz wraca do gry z jednym życiem.
- Od dziesięciu osób są dwa życia zamiast trzech, bo partia trwałaby cztery minuty.
- **Trafienie liczy ekran gracza,** tak jak w Gwoździu: `off` mówi, o ile ticków się pomylił. Serwer przycina to do `RULES.swing.weak`. Wybuch u siebie widać dopiero, gdy potwierdzi go serwer (`view` w `sim/online.ts`).
- Mysz i dwa przyciski obsługuje wspólne `src/ui/clicks.ts`, a łąkę z lasem i namiotami rysuje `src/ui/field.ts`. Korzystają z nich też Szlaban, Poczta i Łopatą w łeb.

## Pomiar

`npm run sim:palant -- --games 200 --first hard`

2 stycznia, 8 osób: lepszy wygrywa 56–61%, partia trwa 120 s, na osobę wypada 48 odbić i prawie trzy wybuchy. Prowadzący po minucie przegrywa w 47% partii. Kij ze sklepu podnosi wygrane z 13% do 20%. Głupie strategie: `idle`, `masher` (wali bez przerwy) i `early` (zawsze za wcześnie) są ostatnie. `tapper` ciągle podbija, a `plain` nigdy.
