import { GENERALS } from '../../data/generals.ts';
import type { OpenMinigame } from '../../game/minigame.ts';
import { openShell } from '../../game/shell.ts';
import { clockOf } from '../../ui/panel.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { isLast, placesOf } from '../sim/lopata.ts';
import { LOPATA } from '../sim/online.ts';
import type { Input, LopataState } from '../sim/types.ts';
import { Controls } from './controls.ts';
import { Hud, type Judge } from './hud.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { World } from './world.ts';

const secs = (ticks: number) => (Math.max(1, ticks) / 60).toFixed(2).replace('.', ',');

/** Łopatą w łeb jako część gry. */
export const openLopata: OpenMinigame = (stage) =>
  openShell<LopataState, Input>(stage, {
    css,
    save: 'lopata:1',
    key: 'lopata',
    rules: LOPATA,
    act: (canvas, desk) => {
      const world = new World(canvas);
      const controls = new Controls(canvas);
      const sound = new Sound();
      let own: Hud | null = null;
      const hud = () => (own ??= new Hud(desk.panel().own));
      /** Ile pul gracz już schował i ile razy machnął. Podpowiedzi znikają, gdy umie. */
      let banked = 0;
      let swung = 0;

      const judge = (text: string, tone: Judge['tone'], until: number) => void (hud().judge = { text, tone, until });

      return {
        world,
        controls,
        sound,
        opening: ['lopata'],
        input() {
          const got = controls.take();
          world.aim = world.pick(controls.cursor.x, controls.cursor.y);
          return { ...got, hit: got.hit && world.aim >= 0, aim: got.hit ? Math.max(0, world.aim) : 0 };
        },
        reset: () => {
          own?.reset();
          banked = swung = 0;
        },
        onTick(events, state, human, cast) {
          const panel = desk.panel();
          const name = (id: number) => GENERALS[cast[id]!]!.name;
          const { tick } = state;
          for (const e of events) {
            if (e.type === 'go') {
              panel.announce(TEXTS.go, true);
              setTimeout(() => panel.announce(''), 800);
            }
            if (e.type === 'last') {
              panel.announce(TEXTS.lastCall, true);
              panel.tell(TEXTS.lastTell, 'good');
              desk.say('lopataEnd');
              setTimeout(() => panel.announce(''), 1500);
            }
            if (e.type === 'bank' && e.player === human) {
              banked++;
              if (e.dropped) judge(TEXTS.dropped(e.points, e.dropped), 'bad', tick + 60);
              else judge(TEXTS.banked(e.points), e.points >= 15 ? 'top' : 'ok', tick + 50);
            }
            if (e.type === 'swing' && e.player === human) swung++;
            if (e.type === 'scoop' && e.player === human) judge(TEXTS.scoop(e.points), 'top', tick + 60);
            if (e.type === 'scoop' && e.target === human) panel.tell(TEXTS.scooped(name(e.player), e.points), 'bad');
            if (e.type === 'bonk' && e.player === human) judge(TEXTS.hit(e.stolen), 'top', tick + 60);
            if (e.type === 'bonk' && e.target === human) {
              judge(TEXTS.bonk(e.lost), 'bad', tick + 80);
              if (e.lost) panel.tell(TEXTS.by(name(e.player)), 'bad');
            }
            if (e.type === 'miss' && e.player === human) judge(e.late >= 0 ? TEXTS.late(secs(e.late)) : TEXTS.miss, 'bad', tick + 40);
            if (e.type === 'fooled' && e.player === human) judge(TEXTS.decoyed, 'bad', tick + 70);
            if (e.type === 'fooled' && e.target === human) panel.tell(TEXTS.fooled(name(e.player), RULES.decoy.reward * (isLast(state) ? RULES.last.times : 1)), 'good');
            if (e.type === 'helmet' && e.player === human) judge(TEXTS.clang, 'bad', tick + 60);
            if (e.type === 'helmet' && e.target === human) judge(TEXTS.helmet, 'top', tick + 60);
            if (e.type === 'over') desk.announcer.watch(state.players.map((p) => p.points));
          }
        },
        clock: (state) => (state.phase === 'play' ? { left: state.phaseEndsAt - state.tick, whole: RULES.time, last: true } : null),
        update(state, human, cast) {
          const panel = desk.panel();
          const me = state.players[human]!;
          const playing = state.phase === 'play';
          const left = playing ? Math.ceil((state.phaseEndsAt - state.tick) / 60) : 0;
          panel.time(playing ? clockOf(left) : '', playing && left <= 20);
          panel.score(placesOf(state), state.players.map((p) => p.points), cast, human);
          panel.hint(state.phase === 'ready' || (playing && !banked && !me.pot) ? TEXTS.hints.peek : playing && banked < 2 && me.pot > 2 ? TEXTS.hints.hide : playing && banked > 1 && !swung ? TEXTS.hints.hit : '');
          hud().update(state, human, cast, world);
        },
        results: (state) => ({
          points: state.players.map((p) => p.points),
          columns: [TEXTS.columns.hits, TEXTS.columns.bonked, TEXTS.columns.best],
          cells: (id) => {
            const p = state.players[id]!;
            return [p.hits, p.bonked, p.best];
          },
        }),
      };
    },
  });
