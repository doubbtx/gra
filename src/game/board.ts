import type { MinigameKey } from '../campaign/data/minigames.ts';
import { GENERALS } from '../data/generals.ts';
import type { Rules } from '../net/rules.ts';
import { Art, portraits } from '../ui/figure.ts';
import { Synth } from '../ui/synth.ts';
import type { OpenMinigame } from './minigame.ts';
import { openShell } from './shell.ts';
import css from '../ui/panel.css?inline';
import { idle, type Match, type Input } from '../net/board.ts';
import { Screen } from './screen.ts';
export type Brush = {
  name: (i: number) => string;
  ctx: CanvasRenderingContext2D;
  box: (x: number, y: number, w: number, h: number, color: string, action?: number) => void;
  label: (t: string | number, x: number, y: number, size?: number, color?: string, w?: number) => void;
  face: (id: number, x: number, y: number, size: number) => void;
};
export function board<S extends Match, M>(
  key: MinigameKey,
  rules: Rules<S, Input, M>,
  draw: (b: Brush, s: S, h: number) => void,
  columns: string[],
  make?: (screen: Screen) => (brush: Brush, state: S, h: number) => void,
): OpenMinigame {
  return (stage) =>
    openShell<S, Input>(stage, {
      css: css + ' :root{--wall:#30241d}',
      save: key + ':1',
      key,
      rules,
      act(canvas, desk) {
        const ctx = canvas.getContext('2d')!,
          art = new Art();
        const screen = make ? new Screen(canvas, art) : null;
        const render = screen && make ? make(screen) : draw;
        let cast: readonly number[] = [],
          heads: HTMLImageElement[] = [],
          buttons: number[][] = [],
          order = { ...idle };
        const controls = {
          active: false,
          onRelease() {},
          capture() {},
          clear() {
            order = { ...idle };
          },
          release() {
            this.active = false;
            this.clear();
          },
          reset() {
            this.clear();
          },
        };
        function move(e: PointerEvent) {
          const r = canvas.getBoundingClientRect(),
            x = ((e.clientX - r.left) * 1200) / r.width,
            y = ((e.clientY - r.top) * 720) / r.height;
          order.x = Math.max(-1, Math.min(1, (x - 600) / 400));
          order.y = Math.max(-1, Math.min(1, (360 - y) / 260));
          return buttons.find(([a = 0, b = 0, w = 0, h = 0]) => x >= a && x < a + w && y >= b && y < b + h)?.[4];
        }
        canvas.onpointermove = (e) => {
          canvas.style.cursor = move(e) ? 'pointer' : key === 'planes' ? 'crosshair' : 'default';
        };
        canvas.onpointerdown = (e) => {
          if (!controls.active) return;
          order.fire = true;
          const a = move(e);
          if (a) {
            order.action = a;
            order.press = true;
          }
        };
        addEventListener('pointerup', () => (order.fire = false));
        addEventListener('keydown', (e) => {
          if (!controls.active || key !== 'planes') return;
          if (e.code === 'KeyW') order.gas = 1;
          if (e.code === 'KeyS') order.gas = -1;
          if (!e.repeat && ['Space', 'KeyF'].includes(e.code)) {
            order.action = e.code === 'Space' ? 1 : 2;
            order.press = true;
          }
        });
        addEventListener('keyup', (e) => {
          if (['KeyW', 'KeyS'].includes(e.code)) order.gas = 0;
        });
        const brush: Brush = {
          name: (i) => GENERALS[cast[i]!]!.name,
          ctx,
          box(x, y, w, h, color, a) {
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.roundRect(x, y, w, h, Math.min(10, h / 4));
            ctx.fill();
            if (a) buttons.push([x, y, w, h, a]);
          },
          label(t, x, y, size = 22, color = '#fff2ca', w = 1150) {
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = color;
            ctx.font = '800 ' + size + 'px Rubik, sans-serif';
            ctx.fillText(String(t), x, y, w);
          },
          face(i, x, y, size) {
            const id = cast[i]!,
              pic = heads[id];
            if (pic?.naturalWidth) ctx.drawImage(pic, x - size / 2, y - size / 2, size, size);
            brush.label(GENERALS[id]?.name ?? '', x, y + size / 2 + 10, 16, 'white', 132);
          },
        };
        const audio = new Synth();
        return {
          controls,
          opening: ['start'],
          sound: Object.assign(audio, {
            onEvents(events: S['events'], h: number) {
              for (const e of events)
                if (e.player === h || e.player < 0)
                  audio.effect(
                    e.type === 'hit' ? 'shot' : e.type === 'bad' ? 'exam_wrong' : e.type === 'ok' ? 'exam_right' : 'paper_pull',
                    0.52,
                  );
            },
          }),
          world: {
            art,
            calm: false,
            resize(w, h, r) {
              screen?.renderer.setSize(w * Math.min(1.5, r), h * Math.min(1.5, r), false);
              canvas.width = w * r;
              canvas.height = h * r;
            },
            reset(ids) {
              cast = ids;
              screen?.seat(ids);
              heads = portraits(art).heads.map((src) => {
                const img = new Image();
                img.src = src;
                return img;
              });
            },
            onEvents() {},
            render({ state, eye }) {
              buttons = [];
              ctx.setTransform(canvas.width / 1200, 0, 0, canvas.height / 720, 0, 0);
              ctx.clearRect(0, 0, 1200, 720);
              render(brush, state, Math.max(0, eye));
              screen?.renderer.render(screen.scene, screen.camera);
            },
          },
          input() {
            const result = { ...order };
            order.press = false;
            order.action = 0;
            return result;
          },
          onTick() {},
          update(s, h, ids) {
            desk.panel().time(String(Math.ceil((s.phaseEndsAt - s.tick) / 60)));
            desk.panel().score(
              rules.places(s),
              s.players.map((p) => p.points),
              ids,
              h,
            );
          },
          results: (s) => ({ points: s.players.map((p) => p.points), columns, cells: (i) => [s.players[i]!.hits, s.players[i]!.falls] }),
        };
      },
    });
}
