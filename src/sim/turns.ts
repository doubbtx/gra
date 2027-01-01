/**
 * Czyja kolej w tej rundzie, gdy każdy ma ją mieć raz. Gdy nie dzieli się równo, pierwsze rundy biorą o jedną osobę więcej.
 */
export function turnOf(order: readonly number[], rounds: number, round: number): number[] {
  const each = Math.floor(order.length / rounds);
  const extra = order.length % rounds;
  const from = round * each + Math.min(round, extra);
  return order.slice(from, from + each + (round < extra ? 1 : 0));
}
