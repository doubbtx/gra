# Artyleria na ślepo

Noc, duża mapa i każdy sam przy swoim dziale. Nikt nikogo nie widzi. Gdy ktoś strzela, na horyzoncie błyska, a huk przychodzi później: sekunda to jedna kratka. Kto liczy, ten trafia. Kto kogo trafił, wychodzi dopiero na końcu, w odtajnionych aktach.

Autor: „stoimy przy artylerii i jest duża mapa, każdy rozłożony, no i strzelamy, ale nie wiemy, czy trafiliśmy. Wiemy, że ktoś umiera, ale nie wiemy, czy od nas, a pod koniec się dowiadujemy, zamiast widoku z góry”. Poprzednia wersja, z widokiem z góry, mgłą, balonem i krowami, jest w historii repo.

Jedna runda, 2:28. Fazy: `ready` (7 s) → `fight` (1:55) → `calm` (5 s, dolatują ostatnie pociski) → `files` (akta: 15 s powtórki i 6 s podsumowania) → `over`.

## Zasady, których trzeba pilnować

- **Gra nie liczy za gracza.** Autor po pierwszej próbie: „chyba za dużo podpowiedzi w artylerii jest”. Nie ma więc liczników sekund, strzałek, linii do błysków, kółek przy skrzypieniu ani ostrzeżenia o pocisku. Są tylko błysk, żar na horyzoncie, który gaśnie razem z hukiem, a za plecami poświata na brzegu ekranu. Na mapie jest własne działo, lufa z podziałką i kichnięcia. Nie dokładaj tego z powrotem.
- **Nie wolno zdradzić, kto trafił.** Strzelec nie dostaje żadnego znaku, trafiony nie wie od kogo, a na pasku są znaki zapytania w kolejności z pokoju. Halinka i lista po lewej mówią tylko, kto „nie odbiera”. Łuna po własnym wybuchu jest zawsze taka sama.
- **Strzelanie nie może być loterią.** Dlatego cudzy strzał widać (kierunek) i słychać (odległość), a działa stoją tylko na stanowiskach z worków. Kierunek błysku jest rozmyty o ćwierć kratki, więc stanowisko trzeba wybrać samemu.
- **Siedzenie cicho ma przegrywać.** Kto nie strzela 15 sekund, temu szeregowy kicha i na mapie jest dokładnie to miejsce. Cztery sekundy wcześniej jest ostrzeżenie.

## Jak to działa

- **Korby.** Mysz w bok kręci kierunkiem, w górę i w dół odległością. Lufa goni celownik (`crank`), więc duży obrót trwa. Pocisk leci 0,8 sekundy i 0,13 na każdą kratkę.
- **Ładowanie** trwa 5,2 sekundy i przez ten czas działa nie da się ruszyć. Strzał to ryzyko: kto odpowie od razu, ma w co trafić.
- **Pchanie** na sąsiednie stanowisko (W, A, S, D według mapy). Skrzypi i słychać to z trzech kratek, a z Shiftem jedzie się cicho, ale wolniej. Litery klawiszy stoją na mapie.
- **Petarda** błyska i huczy jak działo na innym stanowisku. Kto w nią strzeli, daje właścicielowi punkt, ale na jednej mogą dać się nabrać najwyżej trzy osoby. Nową dostaje się co 25 sekund, a trzyma dwie.
- **Trafiony** wraca po pięciu sekundach z nowym działem gdzie indziej. Nikt nie odpada.
- **Punkty:** 3 za rozwalone działo, 1 za nabranego petardą, −2 za stracone działo. Bez minusa opłacało się stać w miejscu i walić.
- **Mapa** rośnie z liczbą osób (`sizeOf`): 8 na 5 kratek w cztery osoby, 10 na 6 w osiem, 14 na 8 w szesnaście.

## Budowa

- Akta nie są nagraniem. `shots` to spis strzałów, a `steps` spis miejsc dział. `whereAt` i `pointsAt` mówią, co było w danym ticku, a `replayAt`, który tick pokazać.
- `ui/ears.ts` pilnuje, kiedy który huk dochodzi. Korzystają z niego dźwięk, żar na horyzoncie i mapa, więc zawsze mówią to samo. Dzięki żarowi da się grać także bez dźwięku.
- `ui/chart.ts` rysuje mapę, tę przy dziale i tę w aktach. `ui/world.ts` zna tylko własne działo: cudzych na scenie nie ma i nie wolno ich tam dokładać.
- W sieci serwer wysyła całą partię, a tajemnicy pilnuje przeglądarka, tak jak w innych minigrach.
- Dźwięki to [etap 23](../../docs/audio/ARTYLERIA-23.md). Huk ma trzy zestawy, z bliska, średnio i z daleka, a petarda brzmi tak samo jak działo, inaczej nikt by się nie nabrał. Własny pocisk spadający daleko zawsze brzmi tak samo, żeby dźwięk nie zdradzał trafienia.

## Pomiar

`npm run sim:fog -- --games 120 --players 8 --first hard`

Głupie strategie do `--first`: `idle` (nie robi nic), `blind` (strzela w ciemno), `static` (nie ucieka), `deaf` (nie liczy sekund), `loud` (zawsze skrzypi), `runner` (tylko ucieka).

| Osoby | Po równo | `hard` | `static` | `loud` | `deaf` | `blind`, `idle`, `runner` |
|---|---|---|---|---|---|---|
| 4 | 25% | 64% | 12% | | | 0% |
| 8 | 13% | 30% | 9% | 8% | 2% | 0% |
| 16 | 6% | 13% | 7% | | | |

Trafia co trzeci strzał. Na osobę wypada 13 strzałów, 3 petardy i 6 przepchnięć.
