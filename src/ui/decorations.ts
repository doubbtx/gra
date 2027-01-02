import { stride, type Pace } from './moves.ts';

/** Punkty mocowania na mundurze. Numery kości zaczynają się po stawach twarzy. */
export type Mount = { kind: 'medal' | 'wing'; x: number; y: number; z: number; angle: number };

const tau = Math.PI * 2;
const pulse = (t: number) => t > 0 && t < 1 ? Math.sin(t * Math.PI) ** 2 : 0;

/** Najpierw czapka siada na głowie, potem podskakuje i osiada po małym odbiciu. */
export function trimmings(pace: Pace, landed: number, calm: boolean) {
  const phase = tau * pace.phase;
  const weight = calm ? 0 : pace.power;
  const bounce = calm || landed >= 1 ? 0 : pulse((landed - 0.06) / 0.62) + 0.22 * pulse((landed - 0.68) / 0.32);
  const lag = calm ? 0 : pulse(landed / 0.5) - 0.45 * pulse((landed - 0.5) / 0.5);
  return {
    lift: 0.145 * bounce,
    tip: -0.115 * bounce,
    flex: 0.09 * weight * Math.sin(2 * phase - 1.1) - 0.13 * lag,
    sway: 0.065 * weight * Math.sin(phase - 0.65),
    swing: 0.45 * weight * Math.sin(phase - 1.1) + 0.28 * lag,
    out: 0.36 * (weight * (0.5 + 0.5 * Math.sin(2 * phase - 1.4)) + bounce),
  };
}

/** Przejście przez początek podporu z legPose. Zero przy pauzie i podczas rozbiegu w miejscu. */
export function contact(before: Pace, after: Pace, speed: number): number | null {
  if (speed < 1.2 || before.phase === after.phase || after.power < 0.2) return null;
  const lead = 0.26 * Math.sqrt(after.power) / stride(speed);
  const a = before.phase + lead;
  const b = after.phase + lead + (before.phase > after.phase ? 1 : 0);
  const step = Math.floor(b * 2);
  return Math.floor(a * 2) === step ? null : step % 2;
}
