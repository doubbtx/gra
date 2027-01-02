# Czynności rąk · punkt 5

**Podium.** Zwycięzca podnosi obie pięści, a trzeci co chwilę macha.

![Podium](podium.webp)

## Osiem klatek z boku

Każdy ruch ma trzy fazy: zebranie się, uderzenie i powrót. Uderzenie wypada dokładnie wtedy, gdy gra zgłasza zdarzenie.

Zamach, rzut i wyrzucenie skrzyni oburącz:

![Zamach](swing0.webp)
![Rzut](throw2.webp)
![Rzut oburącz](heave0.webp)

Pchnięcie, sięganie i podnoszenie:

![Pchnięcie](shove2.webp)
![Sięganie](reach7.webp)
![Podnoszenie](lift2.webp)

Niesienie i strzał z odrzutem:

![Niesienie w pelerynie](carry16.webp)
![Strzał](shoot7.webp)

## Z gry

**Kapral patrzy i Pętla.** Skrzynki leżą na obu dłoniach nad głową.

![Kapral patrzy](kapral.webp)
![Pętla](petla.webp)

**Warsztat.** Część jest trzymana z boków, a klucz leży w dłoni, także przy zamachu.

![Część w rękach](warsztat.webp)
![Zamach kluczem](zamach.webp)

**Jeden nabój, Przetarg, Kłamca i Okręt.**

![Jeden nabój](naboj.webp)
![Przetarg](przetarg.webp)
![Kłamca](klamca.webp)
![Okręt podwodny](okret.webp)

## Gdzie co jest

| Minigra | Co robią ręce |
|---|---|
| Kapral patrzy | Niesienie, podniesienie, oddanie skrzynek, pchnięcie, ręce w górze po złapaniu, pompki |
| Chowany w graty | Strzał z odrzutem, radość po rundzie |
| Warsztat | Niesienie części, zamach kluczem, rzut, podniesienie, wkładanie, praca obiema rękami |
| Pętla | Niesienie, podniesienie, rzut, pchnięcie |
| Jeden nabój | Strzał z odrzutem, pchnięcie przy szarży, lewa ręka sięga po nabój i czapkę |
| Przetarg | Tabliczka w dłoni, rzut butem, ręce na głowie przy schyleniu |
| Kłamca | Wachlarz w obu rękach, sięganie przy kładzeniu kart, pięść w stół przy „Sprawdzam!” |
| Podium i apel | Pięści w górze |
| Rozbrajanie bomby | Obie dłonie przy bombie |
| Okręt podwodny | Pompowanie i łatanie, wiertło w obu rękach |
| Desant | Pięść do przodu w locie, obie ręce na linkach |

## Czego nie ma

- **Zebrania się przed uderzeniem w grze.** Podłączone minigry zgłaszają zdarzenie bez ostrzeżenia, więc ruch zaczyna się od uderzenia. Pełne zebranie się widać tylko na stronie `/ruchy/`. Silnik je ma: wystarczy podać `lead` w `figure.act`.
- **Podnoszenia łupu w Chowanym.** Kto wynosi łup, jest wtedy gratem, więc nie widać jego rąk.
- **Zamiana i Nadgenerałowie** mają własne ręce do bicia, a Ostatni gwóźdź własny młotek. Golfa, VIP-a i Wojny złomów nie ruszałem. Egzamin i Składanie broni składają model same.

## Dla kolejnego autora

- Ruchy są w `src/ui/moves.ts`: tabela `ACTS`, a do tego `actPose` i `shotPose`. Widok woła `figure.act('swing', tick)` przy zdarzeniu i podaje `act: figure.actAt(now)` w `pose`.
- `hands` ustawia dłonie na stałe: prawą i lewą, w metrach od podeszew. `carry` trzyma rzecz w obu rękach, a samą rzecz wkłada się do `figure.load`. To, co ma leżeć w jednej dłoni, wkłada się do `figure.palms[0]`.
- Dłoń sama odsuwa się od brzucha i fartucha, a łokieć unosi się, gdy ręka idzie na drugą stronę. Pilnuje tego test.
- Przy `holdRight` i przy broni prawa ręka nie słucha czynności. Ogłuszony i leżący ich nie robią. Przy ograniczonym ruchu tułów się nie pochyla, a pięści stoją.
- Ośmiu generałów rysuje się w 62 wywołaniach, a z przedmiotami i bronią najwyżej w 72. Granica to 93.

[Wróć do planu animacji](../../ANIMACJE.md)
