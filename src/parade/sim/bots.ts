import { nextRandom } from '../../sim/rng.ts';
import { RULES } from '../data/rules.ts';
import { dutyOf, IDLE_INPUT, meaning } from './parade.ts';
import type { Input, Pose, Show } from './types.ts';

export type BotSkill = {
  /** Po tylu tickach od komendy wciska klawisz. Prawdziwy rekrut rusza się po 20–52. */
  reactFrom: number;
  reactTo: number;
  /** Jak często myli kierunek albo zaśpi. */
  slip: number;
  /** Jak często nabiera się na przekreśloną komendę. */
  fooled: number;
  /** Jaką część cudzych wpadek w ogóle zauważa. */
  notice: number;
  /** Jak często wpadkę widzi, ale zapamiętuje sąsiada. */
  mixup: number;
  /** Tyle podejrzeń musi się zebrać, zanim wskaże. Jedna wyraźna wpadka to około 1. */
  nerve: number;
  /** Tyle ticków celuje. */
  aimTicks: number;
};

/** Wszystko, co bot pamięta. Też daje się zapisać do JSON. */
export type BotMind = {
  rng: number;
  skill: BotSkill;
  order: number;
  /** Jak ma stać teraz jego rekrut. Zmienia to tablica albo oficer. */
  duty: Pose;
  /** Napis kredą, na który już zareagował. */
  chalk: number;
  /** Kiedy sam coś napisze. */
  writeAt: number;
  pose: Pose;
  poseAt: number;
  fixAt: number;
  /** Postawa, w której teraz trzyma swojego rekruta. 0, dopóki w nowym nic nie zrobił. */
  held: Pose;
  seat: number;
  /** Która to defilada. W następnej wszyscy stoją gdzie indziej, więc podejrzenia zaczynają się od zera. */
  part: number;
  /** Podejrzenia wobec każdego rekruta. */
  doubts: number[];
  /** Od kiedy obowiązywała postawa, przy której już kogoś przyłapał. Dzięki temu jednej wpadki nie liczy dwa razy. */
  counted: number[];
  /** Kiedy każdy rekrut ostatnio zmienił postawę. Po tym bot poznaje, że ktoś się właśnie ruszył. */
  moves: number[];
  target: number;
  aimAt: number;
};

/** To, co gracz wie tylko o sobie. */
export type Self = { player: number; seat: number };

/** Kto później wykona komendę, ten się wyróżnia. */
const LATE = 58;
/** Napis kredą widać lepiej niż przekreślenie, więc nabiera rzadziej. */
const BELIEVES = 0.5;
/** Tyle podejrzeń budzi ktoś, kto posłuchał kredy. */
const FOOLED = 1.7;
/** Po tylu komendach podejrzenie słabnie o połowę. */
const FADE = 0.94;

export function createBot(skill: BotSkill, seed: number): BotMind {
  return { rng: seed | 0, skill, order: 0, duty: 0, chalk: 0, writeAt: -1, pose: 0, poseAt: -1, fixAt: -1, held: 0, seat: -1, part: -1, doubts: [], counted: [], moves: [], target: -1, aimAt: 0 };
}

/**
 * Bot dostaje tylko to, co widać na ekranie, i własne miejsce. Nie wie, za kim ktoś się ukrywa.
 * Zgaduje tak jak człowiek: kto się spóźnia, myli i ma czkawkę, ten jest podejrzany.
 */
export function botInput(mind: BotMind, show: Show, self: Self): Input {
  if (show.phase !== 'march') return IDLE_INPUT;
  if (mind.part !== show.part) {
    Object.assign(mind, { part: show.part, order: 0, duty: 0, chalk: 0, pose: 0, poseAt: -1, fixAt: -1, held: 0, target: -1 });
    mind.doubts = show.recruits.map(() => 0);
    mind.moves = show.recruits.map((r) => r.since);
    mind.counted = show.recruits.map(() => -1);
    // Kredę bierze w losowej chwili losowej defilady.
    const start = show.phaseEndsAt - RULES.marchTicks + RULES.chalkFrom;
    const when = Math.floor(nextRandom(mind) * (RULES.marchTicks - RULES.chalkFrom - RULES.chalkUntil - 60));
    mind.writeAt = nextRandom(mind) * (show.kinds.length - show.part) < 1 ? start + when : -1;
  }
  learn(mind, show);
  watch(mind, show, self);
  const aim = decide(mind, show, self);
  const pose = march(mind, show, self);
  const write = show.tick === mind.writeAt;
  return { pose, aim, point: aim >= 0, chalk: write ? ((1 + Math.floor(nextRandom(mind) * 4)) as Pose) : 0, write };
}

/** Co wyszło na jaw, tego nie trzeba już zgadywać. */
function learn(mind: BotMind, show: Show): void {
  for (const e of show.events) {
    if (e.type === 'caught') mind.doubts[e.recruit] = 0;
    // To był prawdziwy rekrut, i to widzieli wszyscy.
    if (e.type === 'wrong') mind.doubts[e.recruit] = -1.6;
    if ((e.type === 'caught' || e.type === 'wrong') && e.recruit === mind.target) mind.target = -1;
    if (e.type === 'hiccup' && nextRandom(mind) < mind.skill.notice * 1.5) suspect(mind, show, e.recruit, 1.1);
  }
}

function suspect(mind: BotMind, show: Show, recruit: number, weight: number): void {
  const seen = nextRandom(mind) < mind.skill.mixup ? Math.min(show.recruits.length - 1, Math.max(0, recruit + (nextRandom(mind) < 0.5 ? 1 : -1))) : recruit;
  mind.doubts[seen]! += weight;
}

function watch(mind: BotMind, show: Show, self: Self): void {
  const { order, chalk, tick } = show;
  const moved = show.recruits.map((r, i) => r.since !== mind.moves[i]);
  mind.moves = show.recruits.map((r) => r.since);
  if (mind.order !== order.number) {
    mind.doubts = mind.doubts.map((d) => d * FADE);
    return;
  }
  for (const [i, r] of show.recruits.entries()) {
    const { right, since } = dutyOf(show, i);
    if (i === self.seat || mind.counted[i] === since || tick <= since) continue;
    const late = tick - since === LATE;
    // Zła postawa rzuca się w oczy od razu, a stanie w starej dopiero, gdy reszta już się ruszyła.
    // Kto rusza się po napisie kredą, ten na pewno nie jest rekrutem.
    const fooled = chalk && since === chalk.at && r.pose === meaning(show.kind, chalk.pose);
    const odd = r.pose === right ? 0 : moved[i] && r.since > since ? (fooled ? FOOLED : 1) : late ? 0.75 : 0;
    if (late || odd) mind.counted[i] = since;
    if (odd && nextRandom(mind) < mind.skill.notice) suspect(mind, show, i, odd);
  }
}

function decide(mind: BotMind, show: Show, self: Self): number {
  const { skill } = mind;
  if (self.seat < 0 || show.tick < show.players[self.player]!.readyAt) {
    mind.target = -1;
    return -1;
  }
  if (mind.target < 0) {
    let best = -1;
    mind.doubts.forEach((d, i) => {
      if (i !== self.seat && d >= skill.nerve && (best < 0 || d > mind.doubts[best]!)) best = i;
    });
    if (best < 0) return -1;
    mind.target = best;
    mind.aimAt = show.tick + Math.floor(skill.aimTicks * (0.7 + nextRandom(mind) * 0.9));
    return -1;
  }
  if (show.tick < mind.aimAt || mind.target === self.seat) return -1;
  const target = mind.target;
  mind.target = -1;
  mind.doubts[target] = 0;
  return target;
}

/** Maszeruje jak człowiek: raz szybciej, raz wolniej, a gdy właśnie celuje, to jeszcze wolniej. */
function march(mind: BotMind, show: Show, self: Self): Pose {
  const { order, chalk, kind, tick } = show;
  const { skill } = mind;
  if (mind.seat !== self.seat) {
    mind.seat = self.seat;
    mind.held = 0;
    if (self.seat >= 0) mind.duty = dutyOf(show, self.seat).right;
  }
  const right = self.seat < 0 ? order.right : dutyOf(show, self.seat).right;
  const written = chalk !== null && chalk.at !== mind.chalk;
  if (mind.order !== order.number || mind.duty !== right || written) {
    const same = mind.duty === right;
    mind.order = order.number;
    mind.duty = right;
    if (written) mind.chalk = chalk.at;
    const busy = mind.target >= 0 ? 14 : 0;
    const react = skill.reactFrom + Math.floor(nextRandom(mind) * (skill.reactTo - skill.reactFrom + 1)) + busy;
    const slips = nextRandom(mind) < skill.slip;
    const chance = nextRandom(mind);
    const fix = 26 + Math.floor(nextRandom(mind) * 34);
    // Napis kredą nie przerywa tego, co bot właśnie robi, chyba że się na niego nabierze.
    if (written && nextRandom(mind) >= skill.fooled * BELIEVES) return hold(mind, right, tick);
    mind.poseAt = tick + react;
    mind.fixAt = -1;
    mind.pose = right;
    if (written || order.trick || same) {
      if (written || nextRandom(mind) < skill.fooled) {
        mind.pose = meaning(kind, written ? chalk.pose : order.pose);
        mind.fixAt = mind.poseAt + fix;
      }
    } else if (slips && chance < 0.55) {
      const others = ([1, 2, 3, 4] as const).filter((p) => p !== right);
      mind.pose = others[Math.floor((chance / 0.55) * others.length)]!;
      mind.fixAt = mind.poseAt + fix;
    } else if (slips) mind.poseAt += fix;
  }
  return hold(mind, right, tick);
}

function hold(mind: BotMind, right: Pose, tick: number): Pose {
  if (mind.poseAt >= 0 && tick >= mind.poseAt) {
    mind.held = mind.pose;
    mind.poseAt = -1;
  }
  if (mind.fixAt >= 0 && tick >= mind.fixAt) {
    mind.held = right;
    mind.fixAt = -1;
  }
  return mind.held;
}
