# Składanie broni

Składanie broni. Części są w `data/parts.ts`: `stack` mówi, w które z czterech gniazd korpusu wchodzi rodzaj, `level`, jak daleko od korpusu siedzi, a `move`, którym ruchem się go mocuje. Pierwsze `size` części w `state.parts` to dobra broń, a dalej leżą te z innych (`fake`).

Wszyscy mają te same części i tę samą kolejność na płachcie, a `bench` przy graczu to jego robota, więc obrót stołu tylko zamienia `bench` między sąsiadami. Czy część teraz wejdzie, mówi `fits`, a gdzie jest suwak zamka albo lufy, `slideAt`: z tych samych liczb rysuje się ruch na ekranie. Części liczą się w centymetrach, a świat ma dwie sceny: salę i płachtę z własną kamerą.

Rysunek i instrukcję robi `drawing` z tych samych brył. Co zrobić z częścią w ręku i ile już siedzi, liczy `ui/guide.ts`: z tego są zielony cień ze strzałką, lista części i podpowiedzi. Interfejs nie zdradza, która część jest z innej broni, dopóki ktoś nie strzeli. Gdy ktoś pierwszy złoży, reszcie zostaje `rushTicks`: bez tego opłacało się guzdrać i strzelać na końcu, więc po zmianie zasad sprawdź `--first slow`.

## Co mówi autor

- Autor: „bardzo fajna gierka”. Musi być widać, co i gdzie włożyć i ile już zrobione. Prawy przycisk odkłada część.

## Pomiar

`npm run sim:assembly -- --games 200 --players 8 --first hard`

`--first rush` wciska, co popadnie, `calm` nigdy się nie chowa, `gentle` nie wali w stół, `peaceful` nie strzela, `hider` ciągle siedzi pod stołem, `idle` nie robi nic, a `fast` i `slow` mają tylko szybsze albo wolniejsze ręce.
