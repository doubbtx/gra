import { GENERALS } from '../../data/generals.ts';
import type { OpenMinigame } from '../../game/minigame.ts';
import { openShell } from '../../game/shell.ts';
import { clockOf } from '../../ui/panel.ts';
import { TEXTS } from '../data/texts.ts';
import { aliveOf, isClear, placesOf } from '../sim/fog.ts';
import { FOG } from '../sim/online.ts';
import type { FogState, Input } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { Hud } from './hud.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { World } from './world.ts';

/** Artyleria na ślepo jako część gry. */
export const openFog: OpenMinigame = (stage) =>
  openShell<FogState, Input>(stage, {
    css,
    save: 'artyleria:1',
    key: 'fog',
    rules: FOG,
    act: (canvas, desk) => {
      const world = new World(canvas);
      const controls = new Controls(canvas);
      const sound = new Sound();
      let own: Hud | null = null;
      const hud = () => (own ??= new Hud(desk.panel().own));
      /** Co gracz już umie. Podpowiedź znika, gdy raz to zrobi. */
      let knows = { fire: 0, move: 0, trick: 0, flare: 0 };

      function hintOf(state: FogState, human: number): string {
        const me = state.players[human]!;
        if (state.phase === 'ready') return TEXTS.look;
        if (state.phase !== 'fight') return '';
        if (me.out) return knows.flare < 1 ? TEXTS.hints.balloon : '';
        if (knows.fire < 2) return TEXTS.hints.fire;
        if (knows.move < 90) return TEXTS.hints.scoot;
        return knows.trick < 1 && me.crackers && !isClear(state) ? TEXTS.hints.trick : '';
      }

      return {
        world,
        controls,
        sound,
        opening: ['start'],
        input: (state, human) => controls.take(state.players[human]!, state.tick, world.ground(controls.cursor.x, controls.cursor.y)),
        reset: () => {
          own?.reset();
          knows = { fire: 0, move: 0, trick: 0, flare: 0 };
        },
        onTick(events, state, human, cast) {
          const panel = desk.panel();
          const name = (id: number) => GENERALS[cast[id]!]!.name;
          const me = state.players[human]!;
          hud().onEvents(events, me, human);
          // Podpowiedź o petardzie znika sama po kilku sekundach, bo nie każdy chce jej używać.
          if (state.phase === 'fight' && !me.out && knows.move >= 90) knows.trick += 1 / 330;
          if (knows.fire && !me.out && Math.abs(me.vx) + Math.abs(me.vy) > 0.02) knows.move++;
          for (const e of events) {
            if (e.type === 'ready') {
              // Napis nie może zasłonić własnego działa, bo właśnie się go szuka.
              panel.own.parentElement!.style.setProperty('--big', me.y < state.h * 0.45 ? '60%' : '15%');
              panel.announce(TEXTS.round(e.round + 1, state.rounds), true);
            }
            if (e.type === 'go' || e.type === 'clear') {
              panel.announce(e.type === 'go' ? TEXTS.go : aliveOf(state).length === 2 ? TEXTS.duel : TEXTS.clear, true);
              setTimeout(() => panel.announce(''), e.type === 'go' ? 900 : 1500);
            }
            if (e.type === 'shot' && e.by === human) knows.fire++;
            if (e.type === 'throw' && e.by === human) knows[e.what === 'cracker' ? 'trick' : 'flare']++;
            if (e.type === 'sneeze' && e.by === human) panel.tell(TEXTS.sneezed, 'bad');
            if (e.type === 'fooled' && e.by === human) panel.tell(TEXTS.fooled(name(e.on)), 'good');
            if (e.type === 'take') panel.tell(e.by === human ? TEXTS.took(TEXTS.loot[e.kind]) : TEXTS.tookOther, e.by === human ? 'good' : '');
            if (e.type === 'cow' && e.by === human) panel.tell(TEXTS.cow);
            if (e.type === 'paid' && e.by === human) panel.tell(TEXTS.paid(name(e.on)), 'good');
            if (e.type === 'sack' && e.on >= 0) {
              if (e.on === human) panel.tell(TEXTS.sackMe(name(e.by)), 'bad');
              else if (e.by === human) panel.tell(TEXTS.sack(name(e.on)), 'good');
            }
            if (e.type === 'graze') {
              if (e.on === human) panel.tell(TEXTS.grazedMe, 'bad');
              else if (e.by === human) panel.tell(TEXTS.grazed(name(e.on)), 'good');
            }
            if (e.type === 'kill') {
              if (e.on === human) panel.tell(e.by === human ? TEXTS.self : TEXTS.killedMe(name(e.by)), 'bad');
              else if (e.by === human) panel.tell(TEXTS.killed(name(e.on)), 'good');
              else panel.tell(e.by === e.on ? TEXTS.fell(name(e.on)) : TEXTS.kill(name(e.by), name(e.on)));
            }
            if (e.type === 'score') desk.announcer.watch(state.players.map((p) => p.points));
          }
        },
        clock: (state) => (state.phase === 'fight' ? { left: state.phaseEndsAt - state.tick, whole: state.phaseEndsAt - state.phaseAt, last: state.round === state.rounds - 1 } : null),
        update(state, human, cast) {
          const panel = desk.panel();
          const left = state.phase === 'fight' ? Math.ceil((state.phaseEndsAt - state.tick) / 60) : 0;
          panel.time(state.phase === 'fight' ? clockOf(Math.max(0, left)) : '', state.phase === 'fight' && left <= 15);
          panel.score(placesOf(state), state.players.map((p) => p.points), cast, human);
          panel.hint(hintOf(state, human));
          hud().update(state, human, cast, world);
        },
        results: (state) => ({
          points: state.players.map((p) => p.points),
          columns: [TEXTS.columns.kills, TEXTS.columns.grazes, TEXTS.columns.fooled],
          cells: (id) => {
            const p = state.players[id]!;
            return [p.kills, p.grazes, p.fooled];
          },
        }),
      };
    },
  });
