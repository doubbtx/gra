import { bubbleTime, spoken } from '../../data/clips.ts';
import { GENERALS, voiceOf } from '../../data/generals.ts';
import { drawBubbles } from '../../ui/bubbles.ts';
import { linesFor, type Moment } from '../data/voices.ts';
import { results } from '../sim/race.ts';
import type { GameEvent, Player, RunState } from '../sim/types.ts';

type Bubble = { player: number; text: string; since: number; until: number };
type Box = { left: number; right: number; top: number; bottom: number };
/** Gdzie na ekranie jest głowa gracza. Null, gdy go nie widać albo widok jest z góry. */
export type HeadOf = (player: number) => { x: number; y: number; scale: number } | null;

/**
 * Generałowie odzywają się tylko w przełomowych chwilach: na starcie jeden, potem gdy wpadnie prowadzący, gdy jedna pułapka
 * łapie kolejnego albo gdy ktoś leci z wieży. Tyle milisekund ciszy mija między jedną kwestią a drugą.
 */
const QUIET_MS = 8000;
/** Więcej dymków naraz zasłoniłoby tor. */
const MOST = 3;
/** Jak często generał mówi coś swojego, a nie wspólnego dla wszystkich. */
const OWN_CHANCE = 0.6;
/** Tyle ostatnich kwestii, kogokolwiek, nie może się powtórzyć. */
const REMEMBERED = 14;

/** Czy biegnie pierwszy, a nikt jeszcze nie dobiegł. */
const leads = (runner: Player, state: RunState) => state.stormAt < 0 && state.players.every((p) => p.side === 'tower' || p.x <= runner.x);

const overlap = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** Dymki nad generałami na torze. Ma własne płótno, które trzeba położyć nad obrazem 3D, a pod napisami. */
export class Speech {
  readonly canvas = document.createElement('canvas');
  calm = false;
  private readonly ctx = this.canvas.getContext('2d')!;
  private readonly onSay: (player: number, text: string) => void;
  private readonly recent: string[] = [];
  private bubbles: Bubble[] = [];
  private size = { width: 1, height: 1, ratio: 1 };
  private drawn = false;
  private spokeAt = -Infinity;

  constructor(onSay: (player: number, text: string) => void) {
    this.onSay = onSay;
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  }

  reset(): void {
    this.bubbles = [];
    this.spokeAt = -Infinity;
  }

  resize(width: number, height: number, ratio: number): void {
    this.size = { width, height, ratio };
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
  }

  /** Do wywołania po każdym ticku, w którym coś się stało. `now` w milisekundach, jak w `draw`. */
  onEvents(events: readonly GameEvent[], state: RunState, cast: readonly number[], human: number, now: number, headOf: HeadOf): void {
    const say = (player: number, moment: Moment) => {
      // Kogo nie widać, ten milczy.
      if (now - this.spokeAt < QUIET_MS || !headOf(player)) return;
      this.say(player, moment, cast, human, now);
    };
    for (const e of events) {
      if (e.type === 'go' && e.round === 0) say(Math.floor(Math.random() * state.players.length), 'start');
      if (e.type === 'caught') {
        const victim = state.players[e.victim]!;
        const catches = state.traps[e.trap]!.caught.length;
        if (leads(victim, state)) say(e.victim, `caught-${e.kind}`);
        else if (catches > 1) say(e.owner, `got-${e.kind}`);
      }
      if (e.type === 'ditch' && leads(state.players[e.player]!, state)) say(e.player, 'own');
      if (e.type === 'thrown' && e.player >= 0) say(e.player, 'threw');
      if (e.type === 'over') {
        this.reset();
        this.say(results(state).places.indexOf(1), 'win', cast, human, now);
      }
    }
  }

  private say(player: number, moment: Moment, cast: readonly number[], human: number, now: number): void {
    this.bubbles = this.bubbles.filter((b) => b.until > now);
    const others = this.bubbles.filter((b) => b.player !== player);
    // Człowiek ma pierwszeństwo, bo jego generał mówi do niego.
    if (others.length >= MOST) {
      if (player !== human) return;
      others.shift();
    }
    const general = GENERALS[cast[player]!]!;
    const voice = voiceOf(general);
    const { own, common } = linesFor(voice, moment);
    const lists = [own, common].map((list) => spoken(voice, list).filter((line) => !this.recent.includes(line)));
    if (Math.random() >= OWN_CHANCE) lists.reverse();
    const fresh = lists.find((list) => list.length);
    if (!fresh) return;
    const line = fresh[Math.floor(Math.random() * fresh.length)]!;
    this.recent.push(line);
    if (this.recent.length > REMEMBERED) this.recent.shift();
    const text = general.loud ? line.toUpperCase() : line;
    const time = moment === 'win' ? 6000 : bubbleTime(voice, line, 1100 + text.length * 28);
    this.bubbles = [...others, { player, text, since: now, until: now + time }];
    this.spokeAt = now;
    this.onSay(player, text);
  }

  /** Miejsce dymku na ekranie i prostokąt, który z grubsza zajmie. Null, gdy generała nie widać. */
  private place(b: Bubble, human: number, headOf: HeadOf) {
    const head = headOf(b.player);
    if (!head) return null;
    const { width, height } = this.size;
    const unit = Math.min(1, width / 1100, height / 620);
    const k = head.scale * Math.max(0.8, unit);
    const long = b.text.length * 9.4;
    const w = (Math.min(176, long) + 30) * k;
    const h = (Math.ceil(long / 160) * 21 + 34) * k;
    // Nad głową człowieka jest tor, który ma przed sobą. Dlatego jego dymek stoi z boku.
    const own = b.player === human;
    const x = own ? head.x + 34 * k : head.x;
    const y = own ? head.y + 58 * k : head.y;
    const left = own ? x + 16 * k : x - w / 2;
    return { x, y, scale: head.scale, unit, right: own, box: { left, right: left + w, top: y - h, bottom: y } };
  }

  /** Do wywołania w każdej klatce, zaraz po narysowaniu świata. */
  draw(now: number, human: number, headOf: HeadOf): void {
    const { width, height, ratio } = this.size;
    this.bubbles = this.bubbles.filter((b) => b.until > now);
    if (!this.bubbles.length && !this.drawn) return;
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.ctx.clearRect(0, 0, width, height);
    const shown: { x: number; y: number; scale: number; text: string; age: number; right: boolean }[] = [];
    const taken: Box[] = [];
    // Najpierw człowiek, potem najświeższe. Dymek, na który nie ma miejsca, znika na dobre, żeby nie migał.
    const order = [...this.bubbles].sort((a, b) => Number(b.player === human) - Number(a.player === human) || b.since - a.since);
    let unit = 1;
    for (const b of order) {
      const spot = this.place(b, human, headOf);
      if (!spot) continue;
      if (taken.some((box) => overlap(box, spot.box))) {
        this.bubbles = this.bubbles.filter((other) => other !== b);
        continue;
      }
      unit = spot.unit;
      taken.push(spot.box);
      shown.push({ x: spot.x, y: spot.y, scale: spot.scale, text: b.text, age: now - b.since, right: spot.right });
    }
    drawBubbles(this.ctx, shown, { width, unit, calm: this.calm });
    this.drawn = shown.length > 0;
  }
}
