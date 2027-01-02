import { GENERALS } from '../../data/generals.ts';
import type { OpenMinigame } from '../../game/minigame.ts';
import { openShell } from '../../game/shell.ts';
import { clockOf } from '../../ui/panel.ts';
import { ITEMS, RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { SUBMARINE } from '../sim/online.ts';
import { beside, openHoles, placesOf } from '../sim/submarine.ts';
import type { Input, SubmarineState } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { Hud, pusher } from './hud.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { World } from './world.ts';

/** Okręt podwodny jako część gry. */
export const openSubmarine: OpenMinigame = (stage) =>
  openShell<SubmarineState, Input>(stage, {
    css,
    save: 'okret:1',
    key: 'submarine',
    rules: SUBMARINE,
    act: (canvas, desk) => {
      const world = new World(canvas);
      const controls = new Controls(canvas);
      const sound = new Sound();
      let own: Hud | null = null;
      const hud = () => (own ??= new Hud(desk.panel().own));
      const names = (cast: readonly number[]) => (id: number) => GENERALS[cast[id]!]!.name;

      /** Jedna rada naraz, ta, która teraz najbardziej się przyda. */
      function hintOf(state: SubmarineState, human: number, cast: readonly number[]): string {
        const name = names(cast);
        const me = state.players[human]!;
        if (state.phase === 'seats') return TEXTS.beside(name(beside(state, human, 0)), name(beside(state, human, 1)));
        if (state.phase !== 'flood') return '';
        if (me.out) return me.drills < 1 ? TEXTS.hints.diver : '';
        if (me.work) return '';
        const by = pusher(state, human);
        if (by >= 0 && me.water > 0.35 && me.returned < 2) return TEXTS.hints.under(name(by));
        if (me.pumps.some((unit) => unit.heat > 0.8)) return TEXTS.hints.heat;
        // Podstaw uczy tylko pierwsza runda.
        if (state.round) return '';
        if (openHoles(me) && me.patches < 3) return TEXTS.hints.leak;
        return me.moved < 0.25 ? TEXTS.hints.pump : '';
      }

      return {
        world,
        controls,
        sound,
        opening: ['start', 'submarine'],
        input: (state, human) => controls.take(state, human),
        reset: () => own?.reset(),
        onTick(events, state, human, cast) {
          const panel = desk.panel();
          const name = names(cast);
          for (const e of events) {
            if (e.type === 'seats') panel.announce(TEXTS.round(e.round + 1, RULES.rounds), true);
            if (e.type === 'seats' && e.round) desk.say('submarineNext');
            if (e.type === 'warn') desk.say('submarineBomb');
            if (e.type === 'score' && state.players.every((p) => p.out)) desk.say('nobody');
            if (e.type === 'go') {
              panel.announce(TEXTS.go, true);
              setTimeout(() => panel.announce(''), 900);
            }
            if (e.type === 'boom' && e.on === human) panel.tell(TEXTS.boom, 'bad');
            if (e.type === 'return' && e.on === human) panel.tell(TEXTS.returned(name(e.player)), 'bad');
            if (e.type === 'return' && e.player === human) panel.tell(TEXTS.returning(name(e.on)), 'good');
            if (e.type === 'patch' && e.player === human) panel.tell(TEXTS.patched(TEXTS.items[ITEMS[e.item]!.key]), 'good');
            if (e.type === 'drill' && e.on === human) panel.tell(TEXTS.drilled(name(e.player)), 'bad');
            if (e.type === 'bonk' && e.on === human) panel.tell(TEXTS.bonked(name(e.player)), 'bad');
            if (e.type === 'drown') {
              if (e.on === human) panel.tell(e.by >= 0 ? TEXTS.drowned(name(e.by)) : TEXTS.alone, 'bad');
              else if (e.by === human) panel.tell(TEXTS.mine(name(e.on)), 'good');
              else panel.tell(TEXTS.drownedOther(name(e.on)));
            }
            if (e.type === 'score') desk.announcer.watch(state.players.map((p) => p.points));
          }
        },
        clock: (state) => (state.phase === 'flood' ? { left: state.phaseEndsAt - state.tick, whole: RULES.flood, last: state.round === RULES.rounds - 1 } : null),
        update(state, human, cast) {
          const panel = desk.panel();
          const left = state.phase === 'flood' ? Math.ceil((state.phaseEndsAt - state.tick) / 60) : RULES.flood / 60;
          panel.time(clockOf(Math.max(0, left)), state.phase === 'flood' && left <= 20);
          panel.score(placesOf(state), state.players.map((p) => p.points), cast, human);
          panel.hint(hintOf(state, human, cast));
          hud().update(state, human, cast, world);
        },
        results: (state) => ({
          points: state.players.map((p) => p.points),
          columns: [TEXTS.columns.kills, TEXTS.columns.patches, TEXTS.columns.returned],
          cells: (id) => {
            const p = state.players[id]!;
            return [p.kills, p.patches, p.returned];
          },
        }),
      };
    },
  });
