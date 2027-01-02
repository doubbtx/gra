# Załoga

Załoga, czołgi na ogródkach działkowych. Wszystko jest w metrach. Kto z kim siedzi w każdej rundzie, układa `rosterOf` w `sim/crew.ts`: co rundę ktoś inny, a w dwóch kolejnych raz się prowadzi i raz strzela. Wolne miejsce zajmuje rekrut (`RECRUIT`), który nie jest graczem i nie ma punktów. Gdzie kto teraz siedzi, mówi `seatOf`.

Każda rola umie tylko swoje i widzi tylko swoje: mapkę ma kierowca, a kreski celownika i klawisze do ładowania działonowy. Lufa patrzy tam, gdzie mówi `barrelOf`, razem z bujaniem w ruchu (`rock`), a lot pocisku liczy `heightAt`. Z tych samych liczb `ui/overlay.ts` rysuje celownik, więc zawsze się zgadzają.

Ogródki układa z ziarna `gardenOf` w `sim/garden.ts` z działek opisanych w `data/lots.ts`, a stan pamięta tylko, co już rozjechano (`broken`). Do jakiej wysokości coś zatrzymuje pocisk, mówi `HEIGHTS`. Po zmianie zasad sprawdź `--first parked` i `peaceful`, bo obie role mają być potrzebne.

**Duża grupa:** ogródki mają tyle kolumn, ile jest czołgów, od trzech do ośmiu.

## Co mówi autor

- Autor chciał trudnego prowadzenia i strzelania, żeby podział na role miał sens.

## Pomiar

`npm run sim:crew -- --games 200 --players 8 --first hard`

`--first parked` nie rusza się z miejsca, `peaceful` nie strzela, a `ghost` nie robi nic.
