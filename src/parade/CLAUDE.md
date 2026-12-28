# Kto tu jest człowiekiem

„Kto tu jest człowiekiem”, defilada. To, kto za kim się ukrywa, jest tylko w `state.hidden`. Boty, kolumna i napisy dostają `Show`, czyli stan bez tej części, więc nie mogą nikogo zdradzić. Która to defilada, mówi `kind` (`kindOf` z ziarna): zwykła, Lustro, Inspekcja albo Dwa naraz.

Jak ma teraz stać dany rekrut, mówi `dutyOf` w `sim/parade.ts`, a nie samo `order.right`, bo kolumna, przy której stoi oficer, zdejmuje czapki zamiast słuchać tablicy. `meaning` zamienia rysunek z tablicy na postawę, także w Lustrze. Napis kredą (`chalk`) nic nie znaczy i rekruci go nie słuchają. Pojawia się tylko w przerwie między prawdziwymi komendami, a kto go napisał, nie wie nikt.

Po zmianie sprawdź wszystkie cztery `--kind`.

## Co mówi autor

- Autor: „spoko, wydaje się trudne, ale spoko”.

## Pomiar

`npm run sim:parade -- --games 400 --first hard`

`--kind 1` mierzy Lustro, `2` Inspekcję, `3` Dwa naraz, a `0` zwykłą defiladę. `--first blind` wskazuje na oślep, `frozen` nie maszeruje, a `clean` nie pisze kredą.
