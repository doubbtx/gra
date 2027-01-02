import type { Difficulty } from '../../data/bots.ts';

export type BotSkill = {
  /** Ile ticków przygląda się paczce, zanim wie, co w niej jest. */
  look: number;
  /** Jak często pomyli się co do paczki, której jeszcze nie prześwietlono. */
  blind: number;
  /** Ile ticków mija od decyzji do kliknięcia, najmniej i najwięcej. */
  hand: readonly [number, number];
  /** Jak często bierze w ciemno, zamiast czekać na prześwietlarkę. */
  dare: number;
  /** Jak często stempluje, gdy może. */
  stamp: number;
  /** Jak często nabiera się na fałszywy stempel. */
  naive: number;
  way?: 'idle' | 'masher';
};

export const BOT_SKILLS = {
  easy: { look: 66, blind: 0.24, hand: [33, 66], dare: 0.4, stamp: 0.3, naive: 0.8 },
  normal: { look: 54, blind: 0.14, hand: [27, 54], dare: 0.45, stamp: 0.6, naive: 0.6 },
  hard: { look: 50, blind: 0.12, hand: [26, 51], dare: 0.5, stamp: 0.85, naive: 0.4 },
  /** Głupie strategie do pomiaru: nic, łapanie wszystkiego jak leci, tylko w ciemno, tylko po prześwietleniu i bez stempli. */
  idle: { look: 0, blind: 0, hand: [0, 0], dare: 0, stamp: 0, naive: 0, way: 'idle' },
  masher: { look: 0, blind: 0, hand: [10, 20], dare: 0, stamp: 0, naive: 0, way: 'masher' },
  blind: { look: 54, blind: 0.14, hand: [27, 54], dare: 1, stamp: 0.6, naive: 0.6 },
  patient: { look: 54, blind: 0.14, hand: [27, 54], dare: 0, stamp: 0.6, naive: 0.6 },
  honest: { look: 54, blind: 0.14, hand: [27, 54], dare: 0.45, stamp: 0, naive: 0.6 },
} satisfies Record<Difficulty | 'idle' | 'masher' | 'blind' | 'patient' | 'honest', BotSkill>;
