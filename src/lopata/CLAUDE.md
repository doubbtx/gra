# Łopatą w łeb

Każdy siedzi w swojej dziurze w okopie. Wystawiona głowa zbiera punkty, coraz szybciej, ale liczą się dopiero po schowaniu. Reszta wali łopatami w tych, którzy wystają. Dwie minuty.

- **Czyste ryzyko i nagroda:** pierwsza sekunda daje 2 punkty, a każda następna o 3 więcej (`RULES.peek`). Kto dostanie, oddaje całą pulę temu, kto bił. Przez to najbogatszy jest zawsze najlepszym celem.
- **Łopatę da się zobaczyć.** Leci nad dziurę, zawisa i spada po 27 tickach. Kto na nią spojrzy, zdąży się schować, a bijący stoi potem chwilę na widoku bez osłony. Na dole miga „Łopata!” i zamyka się czerwona obręcz.
- **Hełm na kiju (prawy przycisk)** dołożony ponad projekt: udaje głowę z rosnącą pulą. Kto w niego przywali, stoi na widoku najdłużej, a właściciel dostaje 4 punkty. Przynęta ma namalowaną buźkę i nie ma ramion, więc da się ją rozpoznać.
- **Trafienie daje pulę i 4 punkty, a nie same punkty.** Przy stałej nagrodzie granie bez bicia wygrywało 41% partii.
- **Końcówka:** ostatnie 25 sekund razy 2. Gwizdek chowa to, co kto ma na wierzchu.
- Kto oberwał i ile stracił, pokazuje dopiero serwer (`view` w `sim/online.ts`), żeby nikt nie zobaczył trafienia, którego nie było.
- Rzędy stoją na mijankę, a nazwiska nad dziurami się nie ruszają, także gdy dziura jest pusta. Własna dziura jest na dole, bliżej kamery.

## Pomiar

`npm run sim:lopata -- --games 200 --first hard`

2 stycznia, 8 osób: lepszy wygrywa 80%, a zwykły 11%. Autor chce, żeby bardzo dobry wygrywał często, więc tak zostaje. Na osobę: około 21 schowanych pul, 29 machnięć i 11 trafień, a prowadzący przed końcówką przegrywa w połowie partii. Garnek ze sklepu: 16% zamiast 13%. Głupie strategie: `camper` (tylko bije z dziury), `greedy` (trzyma do oporu), `tapper` (wychyla się na moment), `basher` (wali bez przerwy) wygrywają 0–1%, a `saint` (nie bije nikogo) 6%.

**Znany błąd zasad (autor, 2 stycznia: „nie opłaca się bić łopatą”).** Powyższe jest przeciw zwykłym botom, które co trzeciej łopaty nie zauważają. Gdy cała ósemka jest na poziomie `hard`, kto nigdy nie bije, wygrywa 100% partii. Poprawka czeka w `docs/IDEAS.md`, „Po graniu 2 stycznia”.

Boty rozglądają się za wszystkimi łopatami nad sobą naraz. Gdy patrzyły tylko na pierwszą, miejsca z dalszym numerem wygrywały dwa razy częściej.
