# Animacje generałów: zlecenie dla drugiego AI

**Wszystkie siedem punktów jest zrobionych.** Nowe zlecenie, do czterech zręcznościówek, jest w [ANIMACJE-ZRECZNOSC.md](ANIMACJE-ZRECZNOSC.md).

Autor chce, żeby modele lepiej się ruszały. Poniżej jest, co widać dziś, co zrobić i w jakiej kolejności. Niczego nie trzeba kupować ani nagrywać. Modele są z brył składanych w kodzie, więc ruch też robimy w kodzie, bez plików z animacjami i bez nowych bibliotek.

Na stronie są już [bieg](animacje/README.md) oraz [skok, upadek i wstawanie](animacje/skok/README.md), a do tego [reakcje na cios i ogłuszenie](animacje/cios/README.md). Punkty 4 i 5 obejmują [ruch głowy](animacje/glowa/README.md) i [czynności rąk](animacje/rece/README.md). **Punkt 6** · [czapki, pióra, ordery i kurz](animacje/detale/README.md). **Punkt 7** · [kapral, szeregowy, krowy i gęsi](animacje/obsada/README.md).

## Stan przed rozpoczęciem prac

Wszyscy generałowie we wszystkich minigrach to jedna klasa: `Figure` w `src/ui/figure.ts`, z brył z `src/ui/model.ts`. Jej `pose()` woła około 25 widoków. Poprawka w tym jednym miejscu poprawia więc prawie całą grę.

- **Ręce się nie ruszają.** Lewa jest zlepiona z tułowiem, prawa to trzy sztywne wersje do podmiany (`armed`, `empty`, `free`). W biegu obie wiszą.
- **Nogi to patyki.** Jeden klocek od biodra do buta, bez kolana. Bieg to dwa wahadła.
- **Głowa jest zlepiona z tułowiem,** więc nikt na nikogo nie patrzy. Oczy nie mrugają.
- **Nie ma skoku, lądowania, hamowania, zwrotu ani wstawania.** W Torze pułapek skaczący wygląda jak stojący, tylko wyżej.
- **Trafiony się tylko kołysze,** zawsze tak samo, niezależnie od strony i siły.
- Zginające się ręce, dłonie i miny istnieją już w `src/ui/gesture.ts`, ale tylko dla pięciu reakcji w poczekalni. To dobry punkt wyjścia.

## Co zrobić, po kolei

Każdy punkt to osobny commit ze zrzutami. **Po punkcie 1 zatrzymaj się i pokaż autorowi bieg.** Reszta dopiero po jego „tak”.

1. **Ciało z ruchomymi częściami i nowy bieg.** Osobno: głowa, ramię, przedramię, dłoń, udo, łydka z butem. W spoczynku generał ma wyglądać dokładnie tak jak dziś. Bieg: ręce przeciwnie do nóg, kolana się zginają, brzuch podskakuje z opóźnieniem, przy ruszaniu pochyla się w przód, przy hamowaniu w tył. To są grubi generałowie: mają biec ciężko i śmiesznie, a nie jak sportowcy.
2. **Skok, lot, lądowanie, upadek, wstawanie.** Przy odbiciu i lądowaniu ciało się krótko spłaszcza i rozciąga. Po upadku generał wstaje przez klęk, a nie przeskakuje do pionu.
3. **Oberwanie.** Głowa i tułów odskakują od strony ciosu, mocniej przy mocnym. Przy ogłuszeniu kolana się uginają, a ręce opadają.
4. **Głowa żyje.** Mruganie co kilka sekund, oczy i głowa skręcają w stronę tego, na kogo generał patrzy, brwi i usta przy ciosie, strachu i radości.
5. **Czynności rąk.** Zamach, rzut, pchnięcie oburącz, niesienie skrzyni, strzał z odrzutem. Dziś przedmiot wisi przed brzuchem.
6. **Drobiazgi.** Czapka podskakuje przy lądowaniu, pióra Pompy i ordery się kołyszą, przy stąpnięciu unosi się kurz.
7. **Reszta postaci,** tylko jeśli zostanie czas: kapral (`corporal/ui/models.ts`, obrót z latarką), szeregowy od gwoździa (`nail`), krowa (`snipers`, `golf`) i gęsi (`airdrop`).

## Jak to podłączyć

- `pose()` zostaje i ma działać ze starymi wywołaniami. Nowe rzeczy to pola, których można nie podać, na przykład:
  `air` (prędkość w pionie, gdy jest w powietrzu), `act: { kind, at }` (zamach, rzut, pchnięcie, strzał), `hit: { x, y, force, at }`, `look: { x, y }`, `carry`.
- Ruchy włóż do nowego pliku `src/ui/moves.ts` jako czyste funkcje: czas i siła na wejściu, kąty na wyjściu. Przejścia między nimi mają być płynne.
- Widok bierze dane ze stanu minigry, który już istnieje. Jeśli czegoś w stanie brakuje, pomiń ten ruch i napisz o tym. Nie dopisuj pól do symulacji.
- Dziś część widoków sięga po prawą rękę przez `getObjectByName('arm')` i sama nią kręci: `bomb`, `airdrop`, `corporal`, `auction`, `nail`, `heroes`, `swap`. `exam` i `assembly` składają model same. Wszystkie mają dalej działać. Zamiana i Nadgenerałowie mają własne ręce do bicia i tych rąk nie ruszaj.
- Najwięcej zyskają, więc zacznij od nich: Tor pułapek, Kapral patrzy, Chowany w graty, Warsztat, Pętla, Jeden nabój, podium.

## Czego nie wolno

- Nie ruszaj zasad, liczb ani botów: niczego w `sim`, `data`, `net` i `server`. Trafianie zależy od symulacji, a nie od tego, gdzie jest ręka na obrazku.
- Nie zmieniaj wyglądu, proporcji ani kolorów generałów, kamery, napisów i dźwięków. Żadnych dymków i nowych kwestii.
- Golfa, VIP-a i Wojny złomów nie ruszaj, pracuje nad nimi drugi czat. Jeśli nowy bieg działa tam sam z siebie, to dobrze.
- Gdy `calm` jest włączone (mniej ruchu), nie ma podskoków, spłaszczania ani kołysania.
- Ruch ma być czytelny z daleka. Jeśli z kamery danej minigry czegoś nie widać, nie rób tego.

## Jak sprawdzić

- Zrób stronę `ruchy/index.html` tylko do pracy (bez dopisywania jej do `scripts/build.ts`): ośmiu generałów w rzędzie, przyciski z ruchami, zwolnione tempo i widok z boku. To na niej ocenia się ruch, nie na pojedynczym zrzucie z gry.
- Do każdego ruchu dołącz pasek ośmiu klatek z boku i jeden zrzut z prawdziwej minigry.
- Stopy nie ślizgają się po ziemi, buty nie wchodzą w podłogę, ręce nie przechodzą przez brzuch. Sprawdź najgrubszego i najchudszego generała oraz strój z przebieralni z pelerynami i rękawicami.
- Zmierz liczbę `renderer.info.render.calls` z ośmioma generałami przed zmianą i po niej. Najwyżej o połowę więcej. Te same części niech mają wspólną geometrię.
- `npm run check`, `npm test`, a przed commitem skill `verify`, w tym cały mecz Jednego naboju.
