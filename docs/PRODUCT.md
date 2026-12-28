# Produkt

Gra imprezowa w przeglądarce dla 5–8 znajomych, w duchu Pummel Party. Generałowie wojska, w którym jest więcej generałów niż naboi, grają w krótkie minigry, a za wygrane pieniądze budują państwo, zbroją się i napadają na siebie nawzajem.

Status: prototyp. Cała pętla działa z botami: dwadzieścia minigier i mapa.

## Pętla gry

1. Każdy zaczyna ze stolicą, dwiema prowincjami i paroma żołnierzami.
2. Wszyscy naraz grają minigrę, około 90 sekund. Nikt nie czeka na swoją kolej.
3. Im lepsze miejsce, tym więcej pieniędzy. Dokładają się do nich fabryki, a duża armia kosztuje.
4. Potem przez 45 sekund wszyscy naraz i po cichu wydają najwyżej trzy rozkazy: budowa, pobór, marsz. Rozkazy wykonują się jednocześnie, a mapa pokazuje, kto kogo napadł.
5. Minigrę losuje się jak z worka: nic się nie powtórzy, dopóki nie zagracie we wszystko, a najpierw wypada po jednej z każdego rodzaju (strzelanie, jazda, pisanie i tak dalej).
6. Po 8 rundach, czyli po około 30 minutach, wygrywa najpotężniejsze państwo. Potęga to ziemia, fabryki, wygrane bitwy, tajne zadania, wygrane minigry i złote medale.

## Ustalone

- Komputer, klawiatura i mysz. Na telefonie też da się grać: w poziomie, palcami, z gałką i przyciskami na ekranie.
- 5–8 osób. Wolne miejsca zajmują boty.
- Pół na pół: minigrę zwykle wygrywa lepszy, a mapa, tajne zadania i rozsypane łupy pozwalają wrócić do gry.
- Generała wybiera się w menu albo składa własnego w przebieralni: czapka, wąsy, włosy, nos, coś na twarz, kolory, przód, plecy, buty, kształt, tusza, broń, głos, nazwisko i państwo. Wygląd nie daje przewagi. Własny generał gra na mapie i w każdej minigrze. Boty to zawsze generałowie z gry.
- Na mapie nikt nie odpada: stolicy nie da się zabrać, a parę złotych co rundę dostaje każdy.
- Dyplomacja jest na Discordzie, a nie w grze. Nie ma sojuszy, traktatów ani przelewów między graczami. Gra ma dawać powody do kłótni, a nie okienka do dogadywania się.
- Ze znajomymi gra się w pokoju z linkiem. W poczekalni każdy ma swojego generała, a wolne miejsca zajmują boty. Gdy ktoś wypadnie, gra za niego bot, aż wróci.
- Serwer pokoi stoi na darmowym planie Render, bez podanej karty. Miesięczny limit wystarcza na około 50 pełnych wojen w osiem osób, a po jego przekroczeniu serwer staje do końca miesiąca.
- Przed wejściem do pokoju podaje się nick, do 12 znaków. Zastępuje nazwisko generała wszędzie: przy punktach, na mapie i nad głową. Serwer pamięta go tylko, dopóki trwa pokój. Dwa takie same nicki dostają numery.
- Gracza poznaje się po nicku i kolorze: przy punktach stoi nick na tle koloru munduru.
- W pokoju kolory się nie powtarzają. Kto przyszedł drugi w tym samym, dostaje inny mundur albo innego generała.
- Każda minigra ma własne miejsce i sposób grania. Jeden nabój jest strzelanką z pierwszej osoby.
- Grafika to kanciaste bryły 3D o zachodzie słońca. Zasady są w `DESIGN.md`.
- Humor jest czarny i wulgarny, zbudowany na stereotypach polskiego wojska.

## Otwarte

- Liczby w Wielkiej wojnie: ceny, siły i punkty potęgi są zmierzone na botach, a autor jeszcze w nią nie grał.
- Wywiad i artyleria: autor chce je dodać. Projekt jest w `IDEAS.md`, czeka na ostatnie „tak”.
- Nazwa. „Za dużo generałów” na ekranie tytułowym i „gra" w repo są robocze.

Lista minigier i odłożone pomysły są w `IDEAS.md`.
