import { GENERALS } from '../../data/generals.ts';
import type { OpenMinigame } from '../../game/minigame.ts';
import { openShell } from '../../game/shell.ts';
import { Clicks } from '../../ui/clicks.ts';
import { clockOf } from '../../ui/panel.ts';
import { RULES } from '../data/rules.ts';
import { TEXTS } from '../data/texts.ts';
import { POCZTA } from '../sim/online.ts';
import { canStamp, placesOf } from '../sim/poczta.ts';
import type { Input, PocztaState } from '../sim/types.ts';
import { Hud, type Judge } from './hud.ts';
import { Sound } from './sound.ts';
import css from './style.css?inline';
import { World } from './world.ts';

/** Poczta wojskowa jako część gry. */
export const openPoczta: OpenMinigame = (stage) =>
  openShell<PocztaState, Input>(stage, {
    css,
    save: 'poczta:1',
    key: 'poczta',
    rules: POCZTA,
    act: (canvas, desk) => {
      const world = new World(canvas);
      const controls = new Clicks(canvas);
      const sound = new Sound();
      let own: Hud | null = null;
      const hud = () => (own ??= new Hud(desk.panel().own));
      /** Ile paczek gracz już wziął i ile przykleił serduszek. Podpowiedzi znikają, gdy umie. */
      let taken = 0;
      let stamped = 0;
      /** Punkty wyskakują dopiero wtedy, gdy paczka doleci. */
      let later: { at: number; run: () => void }[] = [];

      const judge = (text: string, tone: Judge['tone'], until: number) => void (hud().judge = { text, tone, until });

      return {
        world,
        controls,
        sound,
        opening: ['poczta'],
        input(state) {
          const { hit, tap } = controls.take();
          world.aim = world.pick(state, controls.cursor.x, controls.cursor.y);
          const at = world.aim & 4095;
          return { grab: hit && at > 0, pick: hit ? at : 0, stamp: tap && at > 0, mark: tap ? at : 0 };
        },
        reset: () => {
          own?.reset();
          taken = stamped = 0;
          later = [];
        },
        onTick(events, state, human, cast) {
          const panel = desk.panel();
          const name = (id: number) => GENERALS[cast[id]!]!.name;
          const { tick } = state;
          for (const it of later.filter((one) => one.at <= tick)) it.run();
          later = later.filter((one) => one.at > tick);
          for (const e of events) {
            if (e.type === 'go') {
              panel.announce(TEXTS.go, true);
              setTimeout(() => panel.announce(''), 800);
            }
            if (e.type === 'shift') {
              panel.announce(TEXTS.shift, true);
              panel.tell(TEXTS.shiftTell, 'good');
              setTimeout(() => panel.announce(''), 1100);
            }
            if (e.type === 'last') {
              panel.announce(TEXTS.lastCall, true);
              panel.tell(TEXTS.lastTell, 'good');
              desk.say('pocztaEnd');
              setTimeout(() => panel.announce(''), 1500);
            }
            if (e.type === 'stamp' && e.player === human) stamped++;
            if (e.type === 'late' && e.player === human) {
              judge(TEXTS.late((Math.max(1, e.late) / 60).toFixed(2).replace('.', ',')), 'bad', tick + 60);
            }
            if (e.type === 'take') {
              const at = tick + RULES.grab.back;
              if (e.player === human) {
                taken++;
                later.push({ at, run: () => {
                  const what = TEXTS.kinds[e.kind];
                  judge(e.points > 0 ? TEXTS.got(what, e.points) : TEXTS.lost(what, -e.points), e.points <= 0 ? 'bad' : e.dark ? 'top' : 'ok', at + 62);
                  if (e.fake >= 0) panel.tell(TEXTS.fooledMe(name(e.fake)), 'bad');
                } });
              } else {
                later.push({ at, run: () => hud().float(e.player, e.points, at + 50) });
                if (e.fake === human) panel.tell(TEXTS.fooled(name(e.player), e.reward), 'good');
              }
            }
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
          panel.hint(state.phase === 'ready' || (playing && taken < 2) ? TEXTS.hints.first : playing && taken < 5 ? TEXTS.hints.wait : playing && stamped < 1 && canStamp(state, me) ? TEXTS.hints.stamp : '');
          hud().update(state, human, cast, world);
        },
        results: (state) => ({
          points: state.players.map((p) => p.points),
          columns: [TEXTS.columns.good, TEXTS.columns.bad, TEXTS.columns.fooled],
          cells: (id) => {
            const p = state.players[id]!;
            return [p.good, p.bad, p.fooled];
          },
        }),
      };
    },
  });
