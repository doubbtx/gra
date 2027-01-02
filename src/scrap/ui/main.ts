import { GENERALS } from '../../data/generals.ts';
import type { OpenMinigame } from '../../game/minigame.ts';
import { openShell } from '../../game/shell.ts';
import { portraits } from '../../ui/figure.ts';
import { clockOf } from '../../ui/panel.ts';
import { REAR } from '../data/parts.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { SCRAP } from '../sim/online.ts';
import { placesOf, wholeOf } from '../sim/scrap.ts';
import type { Input, ScrapState } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { Hud, slotName } from './hud.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { World } from './world.ts';

/** Kto składa auto, ten ma własny zegar, a kto skończył, ten widzi, kiedy rusza reszta. */
const clockEnd = (state: ScrapState, human: number): number => {
  const me = state.players[human]!;
  return state.phase === 'build' && !me.done && state.tick < me.lockAt ? me.lockAt : state.phaseEndsAt;
};

/** Wojna złomów jako część gry. */
export const openScrap: OpenMinigame = (stage) =>
  openShell<ScrapState, Input>(stage, {
    css,
    save: 'wojna-zlomow:1',
    key: 'scrap',
    rules: SCRAP,
    act: (canvas, desk) => {
      const world = new World(canvas);
      const controls = new Controls(canvas);
      const sound = new Sound();
      let own: Hud | null = null;
      const hud = () => (own ??= new Hud(desk.panel().own, portraits(world.art), (tile) => controls.pick(tile), () => controls.ready()));
      let points = 0;
      let drawn = 0;
      return {
        world,
        controls,
        sound,
        opening: ['start', 'scrap'],
        reset: () => {
          own?.reset();
          points = 0;
        },
        input(state, human) {
          const me = state.players[human]!;
          const half = wholeOf(state);
          controls.sit(state.phase === 'build' ? 'build' : me.how === 'drive' ? 'drive' : 'crane', { x: me.x / half, y: me.y / half });
          return controls.read(me);
        },
        clock(state, human) {
          const { phase } = state;
          if (phase === 'build') return { left: clockEnd(state, human) - state.tick, whole: state.battle ? RULES.swapTicks : RULES.buildTicks };
          return phase === 'fight' ? { left: state.phaseEndsAt - state.tick, whole: RULES.fightTicks, last: state.battle === RULES.battles - 1 } : null;
        },
        onTick(events, state, human, cast, now) {
          const name = (player: number) => GENERALS[cast[player]!]!.name;
          const me = state.players[human]!;
          const panel = desk.panel();
          for (const e of events) {
            if (e.type === 'hit' && e.by === human && e.player !== human) hud().hit(now);
            if (e.type === 'hit' && e.player === human) hud().blow(e.x, e.y, e.damage, now);
            if (e.type === 'tear' && e.player === human) panel.tell(e.slot === REAR ? TEXTS.myTank : TEXTS.lost(slotName(me.car, e.slot)), 'bad');
            if (e.type === 'tear' && e.by === human && e.slot === REAR && e.player !== human) panel.tell(TEXTS.tank(name(e.player)), 'good');
            if (e.type === 'wreck' && e.by === human) panel.tell(TEXTS.wreck(name(e.player)), 'good');
            if (e.type === 'revenge' && e.player === human) panel.tell(TEXTS.revenge(name(e.whom)), 'good');
            if (e.type === 'wreck' && e.player === human) panel.tell(e.by < 0 ? TEXTS.wrecked : TEXTS.wreckedBy(name(e.by), RULES.points.revenge), 'bad');
            if (e.type === 'fix' && e.player === human) panel.tell(e.slot < 0 ? TEXTS.patched : TEXTS.fixed(slotName(me.car, e.slot)), 'good');
            if (e.type === 'squeeze') panel.tell(TEXTS.squeeze);
            if (e.type === 'squeeze') desk.say('scrapPress');
            if (e.type === 'rest') desk.say('scrapRest');
            if (e.type === 'alive' && e.player === human) panel.tell(TEXTS.alive, 'good');
          }
          if (me.points > points) hud().pop(`+${me.points - points}`, now);
          points = me.points;
        },
        update(state, human, cast, now) {
          const panel = desk.panel();
          const me = state.players[human]!;
          controls.settle(Math.min(0.1, (now - drawn) / 1000));
          drawn = now;
          world.gaze = { turn: controls.turn, pitch: controls.pitch };
          world.aim = controls.spot;
          const { phase } = state;
          panel.announce(phase === 'ready' ? TEXTS.battle(state.battle + 1, RULES.battles) : phase === 'rest' ? TEXTS.rest : '', true);
          const left = clockEnd(state, human) - state.tick;
          const clock = phase === 'fight' || phase === 'build' ? left : phase === 'ready' ? RULES.fightTicks : 0;
          panel.time(clockOf(Math.max(0, Math.ceil(clock / 60))), (phase === 'fight' && left < RULES.yard.squeezeTicks) || (phase === 'build' && left < 300));
          panel.score(placesOf(state), state.players.map((p) => p.points), cast, human);
          const gone = RULES.fightTicks - left;
          panel.hint(phase !== 'fight' || state.battle || me.how !== 'drive' ? '' : gone < 300 ? TEXTS.button : gone < 620 ? TEXTS.rear : '');
          sound.engines(state, human);
          hud().update(state, human, cast, world, now);
        },
        results: (state) => ({
          points: state.players.map((p) => p.points),
          columns: [TEXTS.columns.dealt, TEXTS.columns.wrecks, TEXTS.columns.torn, TEXTS.columns.survived],
          cells: (id) => {
            const p = state.players[id]!;
            return [Math.round(p.dealt), p.wrecks, p.torn, p.survived];
          },
        }),
      };
    },
  });
