# Animacje i stroje do trzech nowych gier: zlecenie

Olimpiada, Cyrk garnizonowy i Łap pałki. Autor: „generałowie ubierają się w jakieś stroje, żeby śmiesznie wyglądało, dawaj i od razu, jak trzeba, to zamówienia na animacje i dźwięki”.

Zasady pracy są te same co w [ANIMACJE-ZRECZNOSC.md](ANIMACJE-ZRECZNOSC.md): ruch w kodzie, bez plików z animacjami i nowych bibliotek, duży i czytelny z daleka, nigdy spóźniony za zasadami. Generałowie są grubi i robią wszystko całym ciałem.

**Zacznij od Olimpiady.** Jej zasady i widok robi w tym samym czasie czat od gry, więc dostajesz dwa własne pliki, których on nie rusza. Cyrk i Łap pałki zrób dopiero, gdy te gry będą na gałęzi.

## Olimpiada: o co chodzi

Dwanaście sportów, na partię losują się trzy, każdy po około 20 sekund. Gra się dwoma klawiszami, lewym i prawym. Przed każdym sportem generałowie przebierają się w jego strój. Poważne zawody na biednym garnizonowym stadionie, a stroje są dziecięce albo z demobilu.

### 1. Stroje i sprzęt: `src/olimpiada/ui/costumes.ts`

Plik już jest, z pustymi funkcjami `suit` i `propModel`. Nazwy i typy zostają. Peleryny i dodatki w Nadgenerałach zakłada `dress` w `src/heroes/ui/costume.ts`, a rzeczy na głowę metoda `wear` w `Figure`. Nie zdejmuj munduru, tylko zakładaj strój na wierzch, tak żeby było widać brzuch i kolor gracza.

| Sport | Strój | Sprzęt |
|---|---|---|
| `sprint` Sto metrów | Opaska na czole, za mała koszulka z numerem startowym, spodenki | |
| `walk` Chód sportowy | Daszek przeciwsłoneczny, numer na plecach, podkolanówki | |
| `horse` Jeździectwo | Tekturowy koń na szelkach: głowa z przodu, zad i ogon z tyłu, a pośrodku generał i jego własne nogi | W rękach dwie połówki kokosa |
| `vault` Skok o tyczce | Kostium w panterkę na jedno ramię | Antena telewizyjna jako tyczka. Ma się giąć: funkcja przyjmuje zgięcie od 0 do 1 |
| `hammer` Rzut kotłem | Kilt z koca wojskowego, rękawice kuchenne | Kocioł z grochówką na łańcuchu |
| `lift` Ciężary | Skórzany pas, trykot w paski, talk na dłoniach | Sztanga z kół od ciężarówki |
| `bike` Kolarstwo | Żółta koszulka, kask z połówki arbuza | Dziecięcy składak z dzwonkiem i chorągiewką. Korba i koła osobno, żeby się kręciły |
| `ski` Skoki narciarskie | Czapka z pomponem, gogle, obcisły kombinezon | Narty ze sztachet |
| `swim` Pływanie | Czepek w kwiatki, okularki, dmuchana kaczka na brzuchu | |
| `dive` Skoki do wody | Strój kąpielowy w paski sprzed stu lat, rękawki do pływania | |
| `ribbon` Wstążka | Tutu, opaska z piórkiem | Kijek ze wstążką. Wstążka ma iść za kijkiem jak peleryna w Nadgenerałach |
| `fence` Szermierka | Pikowany kaftan z kołdry, durszlak na głowie jako maska | Szpada z anteny samochodowej |

Kolor gracza (`uniform` i `trim` z `GENERALS`) ma być widoczny w każdym stroju, bo w biegu po nim się rozpoznaje ludzi.

### 2. Ruchy: `src/olimpiada/ui/poses.ts`

Plik też już jest. Każda funkcja działa, ale oddaje najprostszą pozę. Podmień środek, a nazwy, argumenty i typ `Move` zostaw. Co znaczą argumenty, jest w komentarzach. Najważniejsze żarty:

- **Chód:** biodra chodzą na boki jak dzwon, twarz śmiertelnie poważna. Przy dużym `strain` cały się trzęsie.
- **Koń:** kopyta robi sam kokosami, nad przeszkodą nogi podkurcza, a przód konia leci wyżej niż zad.
- **Tyczka:** na końcu wisi chwilę w powietrzu, orientuje się, gdzie jest, i dopiero spada.
- **Kocioł:** im szybciej się kręci, tym bardziej kocioł kręci nim. Po puszczeniu robi jeszcze dwa obroty.
- **Ciężary:** kolana drżą, policzki i twarz się nadymają, przy przechyle drepcze w bok.
- **Składak:** kolana koło uszu.
- **Narty:** w locie pochylony jak kłoda, przy lądowaniu telemark z rękami na boki.
- **Pływanie:** kaczka trzyma go na powierzchni, więc nogi i głowa są wyżej niż brzuch.
- **Wstążka:** pełna gracja na grubych nogach, stopa do góry, a zaplątany zostaje owinięty jak szynka.
- **Szermierka:** trafiony w durszlak ma zeza (`cross` w `pose`).

Do tego dwie pozy na koniec sportu, w tym samym pliku: `medalPose(place, seconds)` na podium (złoto całuje medal, srebro udaje, że się cieszy, brąz naprawdę się cieszy) i `lostPose(seconds)` dla reszty.

### Czego nie ruszać

Katalogów `data` i `sim`, `src/olimpiada/ui/main.ts`, `world.ts`, `hud.ts`, kamery, napisów i dźwięków. Jeśli czegoś brakuje w argumentach, napisz o tym, zamiast zmieniać wywołanie.

## Cyrk garnizonowy (`src/cyrk`), gdy gra będzie na gałęzi

- **Rzut:** zamach zza ucha, wykrok i palec wskazujący za nożem. Kliknięcie to puszczenie noża, a nie początek zamachu. Czekając, waży nóż w dłoni i mruży jedno oko.
- **Po rzucie:** w punkt strzepuje niewidzialny pył z ramienia, a gdy trafi w szeregowego, chowa ręce za plecy i patrzy w sufit.
- **Szeregowy na kole:** ślini się na jabłko, zezuje na nóż wbity obok głowy, podciąga palce u nóg, gdy nóż wbija się blisko. Model jest w `src/cyrk/ui/models.ts`, a jego szerokość na wysokości noży musi zostać, bo zgadza się z zasadami.

## Łap pałki (`src/palki`), gdy gra będzie na gałęzi

- **Czekanie:** ugięte kolana, rozstawione ręce, palce się ruszają, wzrok skacze po pałkach.
- **Złapanie:** wysoko to wyskok z ręką nad głowę, w połowie szybki chwyt z boku, a nisko szpagat albo rzut na kolana.
- **Pudło:** dłoń zaciska się na powietrzu, a on patrzy najpierw na nią, potem na podłogę.
- **Złapane pałki** zbierają się pod pachą i coraz trudniej je utrzymać.
- **Granat złapany zamiast pałki:** chwila dumy, spojrzenie w dół, wybuch.

## Jak sprawdzić

- Strona do prób `ruchy/index.html`: dodaj wybór sportu, stroju i zwolnione tempo. Paski klatek do `docs/animacje/olimpiada/`.
- Sprawdź najgrubszego (Kartofel), najchudszego (Kapeć) i strój z peleryną, a ubrania z przebieralni mają nie przebijać przez kostium.
- Strój to najwyżej trzy rysowania na generała, bo na ekranie jest ich do szesnastu. Sklejaj przez `bake`.
- Przy włączonym „mniej ruchu” (`calm`) nie ma podskoków, drżenia i obrotów całego ciała, poza tymi, które robi gra.
- `bash scripts/check-all.sh`, a przed commitem skill `verify`.
- **Po strojach zatrzymaj się i pokaż autorowi jeden obrazek ze wszystkimi dwunastoma.** Ruchy rób po jego „tak”.
