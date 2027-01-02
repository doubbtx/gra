# Łopatą w łeb

Każdy siedzi w swojej dziurze w okopie. Wystawiona głowa zbiera punkty, coraz szybciej, ale liczą się dopiero po schowaniu. Reszta wali łopatami w tych, którzy wystają. Dwie minuty.

- **Czyste ryzyko i nagroda:** pierwsza sekunda daje 2 punkty, a każda następna o 3 więcej (`RULES.peek`). Kto dostanie, oddaje całą pulę temu, kto bił. Przez to najbogatszy jest zawsze najlepszym celem.
- **Łopatę da się zobaczyć.** Leci nad dziurę, zawisa i spada po 27 tickach. Kto na nią spojrzy, zdąży się schować, a bijący stoi potem chwilę na widoku bez osłony. Na dole miga „Łopata!” i zamyka się czerwona obręcz.
- **Bicie się opłaca** (autor: „nie opłaca się bić łopatą”). Kto chowa się przed lecącą łopatą z pulą co najmniej 8 (`swing.fat`, na ekranie robi się żółta), ten gubi połowę. Zbiera ją bijący i nie stoi wtedy za karę po pudle, tylko krótko (`scoop`). Bez progu opłacało się walić w co popadnie. Gdy łopata była, ale nikt nie zebrał, zguba wraca do właściciela.
- **Hełm na kiju (prawy przycisk)** dołożony ponad projekt: udaje głowę z rosnącą pulą. Kto w niego przywali, stoi na widoku najdłużej, a właściciel dostaje 4 punkty. Przynęta ma namalowaną buźkę i nie ma ramion, więc da się ją rozpoznać.
- **Trafienie daje pulę i 4 punkty, a nie same punkty.** Przy stałej nagrodzie granie bez bicia wygrywało 41% partii.
- **Końcówka:** ostatnie 25 sekund razy 2. Gwizdek chowa to, co kto ma na wierzchu.
- Kto oberwał i ile stracił, pokazuje dopiero serwer (`view` w `sim/online.ts`), żeby nikt nie zobaczył trafienia, którego nie było.
- Rzędy stoją na mijankę, a nazwiska nad dziurami się nie ruszają, także gdy dziura jest pusta. Własna dziura jest na dole, bliżej kamery.

## Pomiar

`npm run sim:lopata -- --games 200 --first hard`

2 stycznia, 8 osób, po równo 13%: lepszy wygrywa 84–88%, w 4 osoby 87%, a w 16 osób 12% (po równo 6%). Autor chce, żeby bardzo dobry wygrywał często, więc tak zostaje. Na osobę: około 21 schowanych pul, 33 machnięcia, 10 trafień i 5 pul zebranych po ucieczce. Garnek ze sklepu: 16%.

Głupie strategie: `saint` (nie bije nikogo), `camper` (tylko bije z dziury) i `basher` (wali bez przerwy) wygrywają 0–3%, `tapper` (wychyla się na moment) 5%, a `greedy` (trzyma do oporu) 7%. `wild` bije każdego, kto wystaje: wśród zwykłych botów wygrywa 88%, a wśród uważnych 2%. **Mierz też przez `--skill hard`.** Przed poprawką wśród uważnych botów wygrywał w 100% partii ten, kto nigdy nie bił, a zwykły pomiar tego nie pokazywał.

Boty rozglądają się za wszystkimi łopatami nad sobą naraz. Gdy patrzyły tylko na pierwszą, miejsca z dalszym numerem wygrywały dwa razy częściej.
