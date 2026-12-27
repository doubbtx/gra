import { freshSeed, type Past } from '../net/fresh.ts';
import type { AnyRules } from '../net/rules.ts';

const SAVED = 'gra-past:1';

function load(): Past {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(SAVED) ?? '{}');
    const past: Past = {};
    if (raw && typeof raw === 'object') for (const [key, list] of Object.entries(raw)) if (Array.isArray(list)) past[key] = list.filter((topic) => Number.isInteger(topic));
    return past;
  } catch {
    // Uszkodzony zapis: gra zapomina, co było.
    return {};
  }
}

/** Ziarno partii bez internetu: pamięta w przeglądarce, jakie słowa, pytania i areny były ostatnio. */
export function newSeed(rules: AnyRules, players: number, first: number): number {
  const past = load();
  let rolled = false;
  const seed = freshSeed(rules, players, past, () => (rolled ? Math.floor(Math.random() * 2 ** 31) : ((rolled = true), first)));
  try {
    if (rules.fresh) localStorage.setItem(SAVED, JSON.stringify(past));
  } catch {
    // Bez pamięci przeglądarki najwyżej coś się powtórzy.
  }
  return seed;
}
