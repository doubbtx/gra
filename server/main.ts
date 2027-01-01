// Serwer pokoi. U siebie: npm run server. W internecie stoi na Renderze, ustawienia są w render.yaml.
// Ustawienia: PORT (domyślnie 8787), ORIGINS, czyli adresy stron po przecinku, z których wolno się łączyć,
// i BEHIND_PROXY=1, gdy przed serwerem stoi pośrednik hostingu.
import { randomBytes, randomInt } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { pathToFileURL } from 'node:url';
import { WebSocketServer, type WebSocket } from 'ws';
import { readClient, type FromClient, type FromServer, type Refusal } from '../src/net/messages.ts';
import { Room, type Seat } from '../src/net/room.ts';
import { Relay } from './reactions.ts';
import type { Signal } from '../src/online/reactions.ts';
import { LIMITS } from './limits.ts';
import { rulesVersion } from './version.ts';

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const STEP_MS = 5;

/**
 * Za pośrednikiem wszystkie połączenia mają jego adres, więc prawdziwy bierzemy z nagłówka. Da się go podrobić,
 * ale wtedy omija się tylko limit na adres, a limit wszystkich połączeń dalej działa.
 */
type Settings = { origins: readonly string[]; behindProxy?: boolean; limits?: Partial<Record<keyof typeof LIMITS, number>> };

/** Trzyma pokoje w pamięci i przekłada wiadomości. Niczego nie zapisuje. */
export function openServer({ origins, behindProxy = false, limits }: Settings): { http: Server; stop(): void } {
  const max = { ...LIMITS, ...limits };
  const version = rulesVersion();
  const relay = new Relay();
  const rooms = new Map<string, Room>();
  const perAddress = new Map<string, number>();

  const http = createServer((request, response) => {
    response.writeHead(request.url === '/health' ? 200 : 404, { 'content-type': 'text/plain' }).end(request.url === '/health' ? 'ok' : '');
  });
  const sockets = new WebSocketServer({ noServer: true, maxPayload: max.messageBytes, perMessageDeflate: false });

  http.on('upgrade', (request, socket, head) => {
    const forwarded = behindProxy ? String(request.headers['x-forwarded-for'] ?? '').split(',')[0]!.trim() : '';
    const address = forwarded || (request.socket.remoteAddress ?? '');
    const refuse = (status: string) => socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`);
    if (!origins.includes(request.headers.origin ?? '')) return refuse('403 Forbidden');
    if (sockets.clients.size >= max.connections || (perAddress.get(address) ?? 0) >= max.perAddress) return refuse('503 Service Unavailable');
    sockets.handleUpgrade(request, socket, head, (ws) => {
      perAddress.set(address, (perAddress.get(address) ?? 0) + 1);
      ws.on('close', () => {
        const left = perAddress.get(address)! - 1;
        if (left) perAddress.set(address, left);
        else perAddress.delete(address);
      });
      welcome(ws);
    });
  });

  function newCode(): string {
    let code: string;
    do code = Array.from({ length: 6 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
    while (rooms.has(code));
    return code;
  }

  function welcome(ws: WebSocket): void {
    let room: Room | null = null;
    let seat: Seat | null = null;
    let tries = 0;
    let tokens: number = max.burst;
    let filledAt = performance.now();
    let alive = true;

    const send = (message: FromServer | Signal | unknown[]) => {
      if (ws.readyState !== ws.OPEN) return;
      if (ws.bufferedAmount > max.unsentBytes) return ws.terminate();
      ws.send(JSON.stringify(!Array.isArray(message) && message.t === 'room' ? { ...message, reactions: true } : message));
    };
    relay.listeners.set(send, send);
    const no = (why: Refusal) => {
      send({ t: 'no', why });
      if (++tries >= max.tries) ws.close();
    };

    function hello(message: Extract<FromClient, { t: 'hello' }>): void {
      if (seat) return;
      if (message.version !== version) return no('version');
      const wanted = message.code ? rooms.get(message.code) : undefined;
      if (message.code && !wanted) return no('missing');
      if (!wanted && rooms.size >= max.rooms) return no('busy');
      const target = wanted ?? new Room(newCode(), performance.now(), Math.random);
      const got = target.join(message.look, message.nick, message.key ?? randomBytes(16).toString('hex'), send, message.key !== undefined);
      rooms.set(target.code, target);
      [room, seat] = [target, got];
    }

    const late = setTimeout(() => !seat && ws.close(), max.helloMs);
    const heartbeat = setInterval(() => {
      if (!alive) return ws.terminate();
      alive = false;
      ws.ping();
    }, max.heartbeatMs);
    ws.on('pong', () => (alive = true));
    // Bez tego zbyt długa wiadomość wywróciłaby cały serwer.
    ws.on('error', () => ws.terminate());
    ws.on('close', () => {
      clearTimeout(late);
      clearInterval(heartbeat);
      if (room && seat) room.leave(seat, send);
    });
    ws.on('message', (data, binary) => {
      const now = performance.now();
      tokens = Math.min(max.burst, tokens + ((now - filledAt) / 1000) * max.messagesPerSecond) - 1;
      filledAt = now;
      if (tokens < 0 || binary) return ws.close();
      let raw: unknown;
      try {
        raw = JSON.parse(String(data));
      } catch {
        return ws.close();
      }
      if (Array.isArray(raw)) {
        if (room && seat) room.order(seat, raw);
        return;
      }
      if (raw && typeof raw === 'object' && 't' in raw && raw.t === 'reaction') {
        if (room && seat && 'gesture' in raw) relay.receive(room, seat, send, raw.gesture, now);
        return;
      }
      const message = readClient(raw);
      if (!message) return;
      if (message.t === 'hello') return hello(message);
      const [here, mine] = [room, seat];
      if (here && mine) guard(here, () => here.receive(mine, message));
    });
  }

  /** Błąd w jednym pokoju nie może zabrać gry innym. Bez danych graczy w dzienniku. */
  function guard(room: Room, act: () => void): void {
    try {
      act();
    } catch (error) {
      console.error(`Pokój padł na etapie ${room.stage}:`, error);
      try {
        room.rescue();
      } catch {
        rooms.delete(room.code);
      }
    }
  }

  const clock = setInterval(() => {
    const now = performance.now();
    for (const [code, room] of rooms) {
      guard(room, () => room.tick(now));
      if (room.dead) rooms.delete(code);
    }
  }, STEP_MS);
  const stop = () => {
    clearInterval(clock);
    for (const ws of sockets.clients) ws.terminate();
    http.close();
  };
  return { http, stop };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT ?? 8787);
  const origins = (process.env.ORIGINS ?? 'http://localhost:5173').split(',');
  openServer({ origins, behindProxy: process.env.BEHIND_PROXY === '1' }).http.listen(port, () => console.log(`Serwer pokoi słucha na porcie ${port}. Wpuszcza ze stron: ${origins.join(', ')}`));
}
