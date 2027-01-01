/**
 * O ile wygiąć rząd siedzących, żeby przy dużej grupie brzegi nie podjeżdżały pod samą kamerę.
 * Do ośmiu osób wygięcie zostaje takie, jakie jest, a dalej koniec rzędu stoi zawsze w tej samej odległości.
 */
export const bendOf = (bend: number, people: number): number => bend * Math.min(1, (7 / Math.max(1, people - 1)) ** 2);
