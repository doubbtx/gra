import { GENERALS } from '../../data/generals.ts';
import type { OpenMinigame } from '../../game/minigame.ts';
import { openShell } from '../../game/shell.ts';
import { RULES, TICKS_PER_SECOND } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { crateWorth, isJailed, placesOf } from '../sim/corporal.ts';
import { CORPORAL } from '../sim/online.ts';
import type { CorporalState, Input } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { Hud } from './hud.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { World } from './world.ts';

/** Na ile sekund przed końcem pani Halinka popędza, a kapral jest już nerwowy. */
const CLOSING = 20;

/** „Kapral patrzy” jako część gry. */
export const openCorporal: OpenMinigame = (stage) =>
  openShell<CorporalState, Input>(stage, {
    css,
    save: 'kapral:1',
    key: 'corporal',
    rules: CORPORAL,
    act: (canvas, desk) => {
      const world = new World(canvas);
      const controls = new Controls(canvas);
      const sound = new Sound();
      let own: Hud | null = null;
      const hud = () => (own ??= new Hud(desk.panel().own));
      return {
        world,
        controls,
        sound,
        opening: ['corporal'],
        input: () => ({ ...controls.steer, sneak: controls.sneak, act: controls.press() }),
        reset: () => own?.reset(),
        clock: (state) => (state.phase === 'play' ? { left: state.phaseEndsAt - state.tick, whole: RULES.playTicks, last: state.night === RULES.nights - 1 } : null),
        onTick(events, state, human, cast, now) {
          const name = (player: number) => GENERALS[cast[player]!]!.name;
          const panel = desk.panel();
          for (const e of events) {
            if (e.type === 'start') panel.announce(TEXTS.go, true);
            if (e.type === 'rest') panel.announce(TEXTS.second);
            if (e.type === 'feint') hud().pop(TEXTS.feint, RULES.guard.x, RULES.guard.y, '', now);
            if (e.type === 'clang') hud().pop(TEXTS.clang, state.buckets[e.bucket]!.x, state.buckets[e.bucket]!.y, 'red', now);
            if (e.type === 'deliver') hud().pop(`+${e.count * crateWorth(state)}`, RULES.home, state.players[e.player]!.y, e.player === human ? 'gold' : '', now);
            if (e.type === 'shove' && e.whom === human) panel.tell(TEXTS.shoved(name(e.player)));
            if (e.type === 'caught' && e.player === human) panel.tell(e.by >= 0 ? TEXTS.bustBy(name(e.by)) : TEXTS.bust);
            if (e.type === 'caught' && e.by === human) panel.tell(TEXTS.tip(name(e.player)));
          }
          if (state.phase === 'play' && state.night === RULES.nights - 1 && state.phaseEndsAt - state.tick === CLOSING * TICKS_PER_SECOND) {
            desk.say('corporalEnd');
            panel.tell(TEXTS.hurry);
          }
          if (state.phase === 'play' && state.tick % (5 * TICKS_PER_SECOND) === 0) desk.announcer.watch(state.players.map((p) => p.points));
          sound.walk(state, human);
        },
        update(state, human, cast, now) {
          const panel = desk.panel();
          const me = state.players[human]!;
          const left = Math.max(0, state.phaseEndsAt - state.tick);
          if (state.phase === 'play' && left < RULES.playTicks - 60) panel.announce('');
          const seconds = state.phase === 'ready' || state.phase === 'rest' ? RULES.playTicks / TICKS_PER_SECOND : Math.ceil(left / TICKS_PER_SECOND);
          panel.time(`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`, seconds <= CLOSING && state.night === RULES.nights - 1);
          panel.score(placesOf(state), state.players.map((p) => p.points), cast, human, (id) => Hud.badge(state, id));
          // Podpowiedzi prowadzą tylko za pierwszym razem.
          const step = me.crates ? 2 : me.x > RULES.shop - 3 ? 1 : 0;
          const fresh = state.night > 0 && (state.phase === 'rest' || (state.phase === 'play' && left > RULES.playTicks - 420));
          panel.hint(fresh ? TEXTS.wet(crateWorth(state)) : state.phase === 'over' || me.delivered || isJailed(state, me) ? '' : TEXTS.hints[step]!);
          hud().update(state, human, cast, world, now);
        },
        results: (state) => ({
          points: state.players.map((p) => p.points),
          columns: [TEXTS.columns.delivered, TEXTS.columns.tips, TEXTS.columns.caught],
          cells: (id) => {
            const p = state.players[id]!;
            return [p.delivered, p.tips, p.caught];
          },
        }),
      };
    },
  });
