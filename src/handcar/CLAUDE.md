# Drezyna

Każdy jedzie własnym torem, tory leżą obok siebie, a z tyłu goni pancerny pociąg i co jakiś czas zjada ostatniego. Zostaje jeden. Dwie rundy po półtorej minuty, przy czterech osobach i mniej trzy krótsze. Fazy: `ready` → `ride` → `rest` (punkty) → następna runda albo `over`.

Zastąpiła „Na pełnej petardzie”. Autor pisał o tamtej: „nie było frajdy, ani nie było to trudne, bez celu”, a o pompie w Okręcie: „podoba mi się to pompowanie”. Dlatego jest jeden cel (nie być ostatnim) i rytm z Okrętu.

- **Rytm.** Liczy się odstęp między ruchami, nie szybkie wciskanie. Im szybciej jedziesz, tym szybszy takt (`beatOf`). Odstęp podaje ekran gracza (`gap`), a zasady przycinają go do `RULES.pump.late`, tak samo jak w Okręcie.
- **Zakręty.** Każdy ma ograniczenie (`limit`). Za szybko: drezyna się przechyla, a potem leży. Dlatego samo klikanie do taktu nie wystarcza, trzeba wiedzieć, kiedy odpuścić.
- **Zwrotnice.** Łopatą (A, D) wysyła się sąsiada na bocznicę: krowa zatrzymuje, siano spowalnia, kury psują rytm. Da się to zrobić tylko w widełkach `fork.from`–`fork.lock` metrów przed rozjazdem, a sąsiad może odbić (W). Łopata wraca po 7 sekundach, więc ta sama łopata atakuje i broni. Część rozjazdów od razu stoi źle (`bad`), u wszystkich.
- **Złapani grają dalej.** Stoją na pomoście lokomotywy, rzucają węglem i przestawiają zwrotnice. Kto hamuje w chwili trafienia, ten się schyla.
- **Punkty:** ilu osobom się dłużej uciekało i jeden za każdego, kogo pociąg zjadł najwyżej 6 sekund po Twojej łopacie albo węglu (`kill.within`).
- **Doganianie.** Kto jest z przodu, temu wieje (`RULES.drag.wind`, `over`), więc stawka trzyma się razem i ostatni do końca może się zmienić.
- Złapań w rundzie jest najwyżej siedem. W szesnaście osób pociąg bierze po dwie, trzy naraz (`catchesOf`, `countOf`).

## Widok

- Zakręty są tylko na obrazku. W zasadach każdy tor to prosta (`x` wzdłuż, `y` w bok na bocznicę), a `ui/road.ts` układa ją w krzywą. Wszystko, co stoi na świecie, ustawiaj przez `road.place`.
- Lusterko to drugi obraz z kamery patrzącej w tył. Rysuje się tylko w jeździe i co drugą klatkę, a rośnie, gdy pociąg jest blisko.
- Nazwiska znikają za lusterkiem (`World.crown`).
- Ostrzeżenie jest jedno naraz, a o kolejności decyduje `alarmOf` w `ui/hud.ts`.
- Dźwięki to dawne nagrania Petardy (`cart_…`).

## Pomiar

`npm run sim:handcar -- --games 100 --players 8 --first hard`

Głupie strategie do `--first`: `idle`, `masher` (wali jak najszybciej), `reckless` (nie hamuje), `timid` (hamuje za wcześnie), `careless` (nie odbija zwrotnic), `peaceful` (nikomu nie przeszkadza).

2 stycznia, 8 osób (po równo 13%): lepszy bot 41%, `peaceful` 11%, `careless` 6%, `reckless` 5%, a `timid`, `masher` i `idle` 0%. Lepszy bot w pięć osób 52%, w szesnaście 38%, w trzy 83%. Partia trwa 3:27, w pięć osób 2:20. Druga runda w połowie partii zmienia prowadzącego. Ponad połowę osób pociąg bierze zaraz po tym, jak ktoś im przeszkodził. Smar ze sklepu daje 18%, a grochówka 10%.
