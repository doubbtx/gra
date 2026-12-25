# Produkt

Gra imprezowa w przeglądarce dla 5–8 znajomych, w duchu Pummel Party. Generałowie wojska, w którym jest więcej generałów niż naboi, grają w krótkie minigry i zajmują za to prowincje.

Status: prototyp. Dwie minigry i mapa działają osobno, z botami. Nie są jeszcze połączone.

## Pętla gry

1. Każdy zaczyna z jedną prowincją.
2. Wszyscy naraz grają minigrę, około 90 sekund. Nikt nie czeka na swoją kolej.
3. Im lepsze miejsce, tym więcej prowincji się zajmuje, także cudzych.
4. Prowincje dają przedmioty, np. tarczę, pułapkę albo wybór następnej minigry.
5. Po 8 rundach, czyli po około 25 minutach, wygrywa największe państwo.

## Ustalone

- Komputer, klawiatura i mysz.
- 5–8 osób. Wolne miejsca zajmują boty.
- Pół na pół: minigrę zwykle wygrywa lepszy, a przedmioty, mapa i rozsypane łupy pozwalają wrócić do gry.
- Przed meczem jest poczekalnia. Tam każdy wybiera i szeroko konfiguruje swojego generała. Robimy ją później, na razie generała wybiera się w menu minigry.
- Każda minigra ma własne miejsce i sposób grania. Jeden nabój jest strzelanką z pierwszej osoby.
- Grafika to kanciaste bryły 3D o zachodzie słońca. Zasady są w `DESIGN.md`.
- Humor jest czarny i wulgarny, zbudowany na stereotypach polskiego wojska.

## Otwarte

- Co dokładnie da się ustawić w generale, np. czapkę, wąsy, mundur, tuszę, dodatki, kwestie. Kształt czapki musi dalej odróżniać graczy.
- Przedmioty z prowincji i zasady zajmowania cudzych ziem.
- Granie przez internet. Pokoje z linkiem wymagają serwera i nowego `SECURITY.md`.
- Nazwa. „gra" jest robocza.

Lista minigier i odłożone pomysły są w `IDEAS.md`.
