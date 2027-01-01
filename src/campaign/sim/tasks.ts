import { nextRandom } from '../../sim/rng.ts';
import { CAMPAIGN } from '../data/rules.ts';
import { EASY, HARD, type TaskKey } from '../data/tasks.ts';
import { armyOf, earn, landOf, powers, provincesOf, unitsOf } from './campaign.ts';
import type { CampaignState, Task } from './types.ts';

const tanksOf = (state: CampaignState, player: number): number => state.land.reduce((sum, l) => sum + (l.owner === player ? l.tanks : 0), 0);
const coastOf = (state: CampaignState, player: number): number => landOf(state, player).filter((id) => provincesOf(state)[id]!.coast).length;

/** Liczba do zadania albo null, gdy tego gracza nie ma sensu o to prosić. */
function offer(state: CampaignState, player: number, key: TaskKey): number | null {
  const capital = (id: number) => state.players.some((p) => p.capital === id);
  const left = state.settings.rounds - state.round + 1;
  const weak = state.land.flatMap((l, id) => (l.owner >= 0 && l.owner !== player && !capital(id) ? [l] : []));
  switch (key) {
    case 'factory':
      return weak.some((l) => l.building === 'factory') ? 0 : null;
    case 'leader':
      return weak.length ? 0 : null;
    case 'rival': {
      const rivals = [...new Set(weak.map((l) => l.owner))];
      return rivals.length ? rivals[Math.floor(nextRandom(state) * rivals.length)]! : null;
    }
    case 'hold':
      return left >= 2 ? 2 : null;
    case 'army':
      return isLargest(state, player) ? null : 0;
    case 'coast': {
      const n = coastOf(state, player) + 2;
      return n <= 4 ? n : null;
    }
    case 'tanks': {
      const n = tanksOf(state, player) + 2;
      return n <= 4 ? n : null;
    }
    case 'muster':
      return armyOf(state, player) + 4;
    default:
      return 0;
  }
}

function isLargest(state: CampaignState, player: number): boolean {
  const mine = armyOf(state, player);
  return state.players.every((p) => p.id === player || armyOf(state, p.id) < mine);
}

/** Ile z tego, o co prosi zadanie, gracz ma już teraz. Null, gdy nie ma czego liczyć. */
export function progressOf(state: CampaignState, player: number, { key, kept }: Task): number | null {
  if (key === 'muster') return armyOf(state, player);
  if (key === 'tanks') return tanksOf(state, player);
  if (key === 'coast') return coastOf(state, player);
  return key === 'hold' ? kept : null;
}

/** Losuje nowe zadanie: słabszej połowie łatwe, silniejszej trudne. Nigdy dwa razy z rzędu to samo. */
export function giveTask(state: CampaignState, player: number): void {
  const power = powers(state);
  const place = power.filter((p) => p > power[player]!).length;
  const easy = state.round === 1 || place >= Math.floor(state.players.length / 2);
  const list: readonly TaskKey[] = easy ? EASY : HARD;
  const old = state.players[player]!.task?.key;
  const fit = list.flatMap((key) => {
    const n = key === old ? null : offer(state, player, key);
    return n === null ? [] : [{ key, n }];
  });
  const drawn = fit[Math.floor(nextRandom(state) * fit.length)]!;
  state.players[player]!.task = { ...drawn, since: state.round, kept: 0 };
}

/** Czy po tej rundzie zadanie jest wykonane. `before` to potęga wszystkich przed rozkazami. */
function isDone(state: CampaignState, player: number, task: Task, before: readonly number[]): boolean {
  const battles = state.events.filter((e) => e.type === 'battle');
  const taken = battles.filter((e) => e.won && e.player === player);
  /** Wygrane bitwy, w których po drugiej stronie ktoś stał: moi, cudzy i z kim. */
  const victories = battles.flatMap((e) => {
    if (e.player === player && e.won && unitsOf(e.met)) return [{ mine: e.sent, theirs: e.met, rival: e.owner }];
    return e.owner === player && !e.won ? [{ mine: e.met, theirs: e.sent, rival: e.player }] : [];
  });
  switch (task.key) {
    case 'factory':
      return taken.some((e) => e.owner >= 0 && e.building === 'factory');
    case 'outnumbered':
      return victories.some((v) => unitsOf(v.mine) < unitsOf(v.theirs));
    case 'hold':
      task.kept = battles.some((e) => e.won && e.owner === player) ? 0 : task.kept + 1;
      return task.kept >= task.n;
    case 'leader': {
      const top = Math.max(...before.filter((_, id) => id !== player));
      return victories.some((v) => v.rival >= 0 && before[v.rival] === top);
    }
    case 'army':
      return isLargest(state, player);
    case 'coast':
      return coastOf(state, player) >= task.n;
    case 'rival':
      return taken.some((e) => e.owner === task.n);
    case 'tanks':
      return tanksOf(state, player) >= task.n;
    case 'take':
      return taken.length > 0;
    case 'build':
      return state.events.some((e) => e.type === 'build' && e.player === player);
    case 'muster':
      return armyOf(state, player) >= task.n;
    case 'upper':
      return state.places[player]! <= Math.ceil(state.players.length / 2);
  }
}

/** Wypłaca nagrody za zadania wykonane w tej rundzie. */
export function checkTasks(state: CampaignState, before: readonly number[]): void {
  for (const { id, task, service } of state.players) {
    if (!task || !isDone(state, id, task, before)) continue;
    service.tasks++;
    earn(state.players[id]!, CAMPAIGN.task.pay);
    state.events.push({ type: 'task', player: id, task: { ...task } });
    state.players[id]!.task = null;
  }
}
