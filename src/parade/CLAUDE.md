# Kto tu jest człowiekiem

„Kto tu jest człowiekiem”, defilada. To, kto za kim się ukrywa, jest tylko w `state.hidden`. Boty, kolumna i napisy dostają `Show`, czyli stan bez tej części, więc nie mogą nikogo zdradzić. Partia to trzy defilady po 42 sekundy i każda jest inna (`kindsOf` z ziarna): zwykła, Lustro, Inspekcja albo Dwa naraz. Która teraz idzie, mówi `kind`. Między nimi jest faza `unveil`: wszyscy zdejmują przebranie, a potem chowają się od nowa na innych miejscach. W ostatniej punkty liczą się podwójnie (`lastTimes`), bo bez tego lepszy wygrywał 66% partii i od połowy nie było o co grać.

Jak ma teraz stać dany rekrut, mówi `dutyOf` w `sim/parade.ts`, a nie samo `order.right`, bo kolumna, przy której stoi oficer, zdejmuje czapki zamiast słuchać tablicy. `meaning` zamienia rysunek z tablicy na postawę, także w Lustrze. Napis kredą (`chalk`) nic nie znaczy i rekruci go nie słuchają. Pojawia się tylko w przerwie między prawdziwymi komendami, a kto go napisał, nie wie nikt.

Po zmianie sprawdź wszystkie cztery `--kind`.

## Co mówi autor

- Autor: „spoko, wydaje się trudne, ale spoko”.

## Pomiar

`npm run sim:parade -- --games 400 --first hard`

`--kind 1` mierzy Lustro, `2` Inspekcję, `3` Dwa naraz, a `0` zwykłą defiladę. Bez `--kind` leci prawdziwa mieszanka. `--first blind` wskazuje na oślep, `frozen` nie maszeruje, a `clean` nie pisze kredą.

Ostatni wynik (2 stycznia, trzy defilady): lepszy bot wygrywa 52–56%, prowadzący na 10 sekund przed końcem przegrywa co piątą partię, a `blind` i `frozen` nie wygrywają nigdy.
