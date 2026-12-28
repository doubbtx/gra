# Rozbrajanie bomby

Rozbrajanie bomby. Bomby i instrukcję układa z ziarna `sim/make.ts`: `bombOf(ziarno, n)` to n-ta bomba, taka sama dla wszystkich, a `manualOf(ziarno)` to strony w losowej kolejności, ze spisem treści na początku. Stan pamięta tylko, która to bomba (`bomb`) i co już zrobiono (`solved`, `cut` i `pressed`, w bitach boków i kabli). Jedyną dobrą odpowiedź na klapkę daje `answerTo` i z niej korzystają symulacja oraz boty.

Każda klapka ma dwie strony, po jednej na wzór bomby z tabliczki, a strony mówią też o bateriach, numerze, naklejce i kontrolce, które są na różnych bokach (`strips`). Nowy rodzaj klapki to wpis w `KINDS`, strona i odpowiedź w `make.ts`, bryła z polami do klikania w `ui/case.ts`, obsługa w `ui/controls.ts` i zdania w `ui/manual.ts`.

Kręcenie, wajchy i trzymanie guzika żyją tylko w `Grip` w przeglądarce, a do symulacji idzie dopiero gotowa próba (`act`, `part`, `value`) z numerem bomby, żeby spóźniona nie trafiła w następną. Guzik wysyła cyfrę, którą gracz widział, bo przez internet zegar mógł już przeskoczyć. Znaki w `ui/signs.ts` rysują się z tych samych ścieżek na guzikach i w instrukcji. Kable, które różnią się kolorem, mają też inne paski.

Miejsce na bombę i napisy dzieli `frame` w `ui/world.ts`, a rywale siadają od brzegu do brzegu ekranu, więc nic się nie rozciąga. Trzy psikusy (`PRANKS`) mają być podobnie mocne: po zmianie liczb sprawdź `--first thief`, `ripper` i `dimmer`, a także `skim`, bo nieczytanie wyjątków ma przegrywać z czytaniem.

## Co mówi autor

- Druga wersja, z 28 grudnia. Pierwsza „odstawała”, a jej napisy nie pasowały do reszty.

## Pomiar

`npm run sim:bomb -- --games 150 --players 8 --first hard`

Pokazuje też to, ile kto rozbraja i wybucha. `--first rush` klika byle co, `skim` nie czyta wyjątków, `slow` czyta dwa razy dłużej, `peaceful` nie robi psikusów, `thief`, `ripper` i `dimmer` robią tylko jeden rodzaj, a `idle` nie robi nic.

Ostatni wynik: lepszy bot wygrywa 54% (64% w pięć osób, przy równych 20%); klikanie byle czego 1%, bez czytania wyjątków 43%, bez psikusów 50%, psikusy jednego rodzaju 60–70% przy ostatnim wspólnym pomiarze, w którym zwykły `hard` miał 66%.
