import type { Rules, State } from './rules.ts';

/** Co gracz przyniósł ze sklepu na jedną minigrę. `soup` to liczba zepsutych grochówek, którymi poczęstowali go inni. */
export type Kit = { gear: boolean; soup: number };

/** Tyle ticków po starcie stoi ktoś, kto zjadł jedną grochówkę. */
export const SOUP_TICKS = 180;

type Input = Record<string, number | boolean>;

/** Ile ticków gracz ma jeszcze stać. Przed startem tyle, ile będzie stał po nim. `opens` to tick, w którym zwykle zaczyna się granie. */
const stuckFor = <S extends State>(rules: Pick<Rules<S, any>, 'startedAt'>, state: S, kit: Kit | undefined, opens: number): number =>
  kit?.soup ? Math.max(0, kit.soup * SOUP_TICKS - Math.max(0, state.tick - (rules.startedAt?.(state) ?? opens))) : 0;

/**
 * Te same zasady, ale z zakupami: kto ma sprzęt, zaczyna z nim, a kto zjadł grochówkę, ten na początku stoi.
 * Serwer i przeglądarka muszą dostać te same zakupy, bo inaczej policzą dwa różne mecze.
 */
export function equip<S extends State, I extends Input, M>(rules: Rules<S, I, M>, kits: readonly Kit[] = []): Rules<S, I, M> {
  if (!kits.some((k) => k.gear || k.soup)) return rules;
  const opens = rules.create(kits.length, 1).phaseEndsAt;
  return {
    ...rules,
    create(players, seed) {
      const state = rules.create(players, seed);
      kits.forEach((kit, player) => {
        if (kit.gear) rules.outfit(state, player);
        if (kit.soup) rules.sicken?.(state, player, kit.soup);
      });
      return state;
    },
    step: (state, inputs) => rules.step(state, inputs.map((input, id) => (isStuck(rules, state, kits[id], opens) ? rules.idle : input))),
    stuck: (state, player) => stuckFor(rules, state, kits[player], opens),
  };
}

/** Stoi się dopiero od startu, więc wcześniej można na przykład wybrać pojazd. */
function isStuck<S extends State>(rules: Pick<Rules<S, any>, 'startedAt'>, state: S, kit: Kit | undefined, opens: number): boolean {
  return state.tick >= (rules.startedAt?.(state) ?? opens) && stuckFor(rules, state, kit, opens) > 0;
}
