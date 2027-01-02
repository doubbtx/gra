import type { FieldMood } from '../../ui/field.ts';

/** Noc z księżycem. Ma być ciemno, ale las i wieżę na horyzoncie nadal widać. */
export const NIGHT: FieldMood = {
  top: '#060a1a', middle: '#1b2a50', haze: '#3b5080', sun: '#c3d5ff', power: 1.9, from: [-9, 12, 7], above: '#9db2e6', below: '#39405a', fill: 1.35, peaks: ['#1b2747', '#22315a', '#3a4c7a'],
  grass: ['#4f7350', '#5a8056', '#466a4a', '#648a58'], dirt: '#7a6a4c',
};
