import type { MinigameKey } from '../campaign/data/minigames.ts';
import type { Twist } from '../campaign/data/twists.ts';
import type { Rules, State } from './rules.ts';

type Input = Record<string, number | boolean>;

/** O tyle szybciej idzie zegar na kursie przyspieszonym. */
const TEMPO = 1.25;
/** Po imieninach: na jaki bok znosi idącego (tangens kąta), jak mocno ciągnie kierownicę i co ile ticków wraca na tę samą stronę. */
const SWAY = { walk: 0.8, wheel: 0.5, period: 260, apart: 97 };
/** Mokra podłoga: jaką część różnicy między tym, czego chcesz, a tym, jak jedziesz, nadrabia się w jednym ticku. */
const GRIP = 0.05;
/** Wolniej niż tyle już się nie jedzie, tylko stoi. */
const STILL = 0.04;

/**
 * Którymi polami rozkazu się chodzi. `look` mówi, gdzie patrzy gracz: wtedy lewo i prawo liczy się względem wzroku, a nie ekranu.
 * `wheel` to kierownica, `pair` dwie gąsienice, a `keys` dwa przyciski.
 */
type Legs = { walk: [x: string, y: string]; look?: [x: string, y: string] } | { wheel: string } | { pair: [string, string] } | { keys: [string, string] };
const LEGS: Partial<Record<MinigameKey, Legs>> = {
  'one-bullet': { walk: ['moveX', 'moveY'], look: ['lookX', 'lookY'] },
  workshop: { walk: ['moveX', 'moveY'], look: ['lookX', 'lookY'] },
  junk: { walk: ['moveX', 'moveY'], look: ['lookX', 'lookY'] },
  swap: { walk: ['moveX', 'moveY'] },
  loop: { walk: ['moveX', 'moveY'] },
  fog: { walk: ['moveX', 'moveY'] },
  corporal: { walk: ['x', 'y'] },
  airdrop: { walk: ['x', 'y'] },
  rally: { wheel: 'steer' },
  scrap: { wheel: 'steer' },
  submarine: { wheel: 'move' },
  crew: { pair: ['left', 'right'] },
  handcar: { keys: ['left', 'right'] },
};

/** Zamienia lewo z prawem. Zrobione dwa razy oddaje to samo. */
export function mirrored<I extends Input>(legs: Legs, input: I): I {
  const swap = ([a, b]: [string, string]): I => ({ ...input, [a]: input[b], [b]: input[a] });
  if ('wheel' in legs) return { ...input, [legs.wheel]: -Number(input[legs.wheel]) };
  if ('pair' in legs) return swap(legs.pair);
  if ('keys' in legs) return swap(legs.keys);
  const [x, y] = legs.walk;
  const [mx, my] = [Number(input[x]), Number(input[y])];
  const [lx, ly] = legs.look ? legs.look.map((name) => Number(input[name])) as [number, number] : [0, 1];
  const size = lx * lx + ly * ly;
  if (!size) return input;
  // Odbicie względem linii wzroku: do przodu zostaje do przodu, a krok w bok zmienia stronę.
  const along = (2 * (mx * lx + my * ly)) / size;
  return { ...input, [x]: along * lx - mx, [y]: along * ly - my };
}

/** Od -1 do 1 i z powrotem, każdego w innym momencie. */
function sway(tick: number, player: number): number {
  const at = ((tick + player * SWAY.apart) % SWAY.period) / SWAY.period;
  return at < 0.5 ? at * 4 - 1 : 3 - at * 4;
}

function staggering<I extends Input>(legs: Legs, input: I, tick: number, player: number): I {
  const off = sway(tick, player);
  if ('wheel' in legs) return { ...input, [legs.wheel]: Math.max(-1, Math.min(1, Number(input[legs.wheel]) + off * SWAY.wheel)) };
  if (!('walk' in legs)) return input;
  const [x, y] = legs.walk;
  const [mx, my] = [Number(input[x]), Number(input[y])];
  const turn = off * SWAY.walk;
  const size = Math.sqrt(1 + turn * turn);
  return { ...input, [x]: (mx - my * turn) / size, [y]: (my + mx * turn) / size };
}

/** Pamięć śliskiej podłogi: dokąd kto jeszcze jedzie. Leży w stanie partii, więc idzie przez sieć razem z nim. */
type Wet = { slide?: number[] };

/**
 * Te same zasady z utrudnieniem. Zmienia tylko rozkazy, zanim dostanie je minigra, więc działa wszędzie tak samo.
 * Serwer i przeglądarka muszą dostać to samo utrudnienie, bo inaczej policzą dwa różne mecze.
 */
export function bend<S extends State, I extends Input, M>(key: MinigameKey, rules: Rules<S, I, M>, twist: Twist | null | undefined): Rules<S, I, M> {
  if (twist === 'fast') return { ...rules, tempo: TEMPO };
  const legs = LEGS[key];
  if (!legs) return rules;
  if (twist === 'mirror') {
    return {
      ...rules,
      step: (state, inputs) => rules.step(state, inputs.map((input) => mirrored(legs, input))),
      // Bot nie czyta regulaminu. Dostaje odwrócony rozkaz, więc po odwróceniu idzie tam, gdzie chciał.
      think: (mind, state, player) => mirrored(legs, rules.think(mind, state, player)),
    };
  }
  if (twist === 'drunk') return { ...rules, step: (state, inputs) => rules.step(state, inputs.map((input, id) => staggering(legs, input, state.tick, id))) };
  if (twist !== 'wet' || !('walk' in legs)) return rules;
  const [x, y] = legs.walk;
  return {
    ...rules,
    create(players, seed) {
      const state = rules.create(players, seed);
      (state as Wet).slide = Array.from({ length: players * 2 }, () => 0);
      return state;
    },
    step(state, inputs) {
      const slide = (state as Wet).slide!;
      rules.step(state, inputs.map((input, id) => {
        const [to, was] = [[Number(input[x]), Number(input[y])], [slide[id * 2]!, slide[id * 2 + 1]!]];
        const [sx, sy] = was.map((v, i) => v + (to[i]! - v) * GRIP) as [number, number];
        const stands = !to[0] && !to[1] && sx * sx + sy * sy < STILL * STILL;
        [slide[id * 2], slide[id * 2 + 1]] = stands ? [0, 0] : [sx, sy];
        return { ...input, [x]: slide[id * 2], [y]: slide[id * 2 + 1] };
      }));
    },
  };
}
