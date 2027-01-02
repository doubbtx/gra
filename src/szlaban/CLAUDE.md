# Szlaban

Okrągła scena, a wokół środka pędzą szlabany. Nad niskim się skacze, pod wysokim kuca. Trzy rundy, razem około dwóch minut. To jedyna minigra na skakanie i kucanie, wzorowana na tej z Pummel Party, którą autor lubi.

- **Każdy stoi w miejscu** i ma dwa przyciski. Scena obraca się w widoku tak, że gracz jest zawsze na dole.
- **Kolor mówi wszystko:** biało-czerwony jest niski, żółto-czarny wysoki. Cień pod ramieniem ma ten sam kolor i leży przed nim, więc widać, ile jeszcze zostało.
- **Sztuczki:** szlaban zawraca, szarpie albo zmienia wysokość. Zapowiedź miga `RULES.trick.warn` ticków (0,6 s), a dwie sztuczki nigdy nie idą jedna za drugą bliżej niż `gap`.
- **Kto odpadł, siada przy korbie** i robi te same sztuczki pozostałym. Za kogoś, kto przez to odpadnie, jest punkt. Przy korbie czeka się średnio 10 s.
- **Skok ma przebieg:** nogi są wysoko dopiero po 6 tickach. Kucnięcie w powietrzu ściąga na ziemię, więc da się poprawić błąd. Skok wciśnięty tuż przed lądowaniem jeszcze się liczy.
- **Punkty** są za każdego, kogo się przetrwało, i po jednym za unik na styk (`RULES.close`). Stąd pokusa, żeby skakać w ostatniej chwili.
- Od kąta do pozycji na scenie przechodzi tylko widok. Zasady trzymają kąty jako ułamki obrotu, bo w symulacji nie ma sinusów.
- `hitAt` większe od zera znaczy „odpadł”. Zero na starcie, bo inaczej wszyscy zaczynali przy korbach.

## Pomiar

`npm run sim:szlaban -- --games 200 --first hard`

2 stycznia, 8 osób: lepszy wygrywa 46–50% i jest średnio drugi (1,9), partia trwa 119 s, w pierwszych 10 sekundach rundy odpada 9%. Prowadzący po drugiej rundzie przegrywa w 60% partii. Kask ze sklepu: 20% zamiast 13%. Głupie strategie: `idle`, `hopper` (tylko skacze) i `ducker` (tylko kuca). `daring` zawsze czeka na ostatnią chwilę, a `careful` nigdy.
