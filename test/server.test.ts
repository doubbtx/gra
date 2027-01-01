import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { after, test } from 'node:test';
import { WebSocket } from 'ws';
import type { FromServer } from '../src/net/messages.ts';
import { openServer } from '../server/main.ts';
import { rulesVersion } from '../server/version.ts';

const ORIGIN = 'http://gra.test';
const VERSION = rulesVersion();
const servers: ReturnType<typeof openServer>[] = [];
after(() => servers.forEach((s) => s.stop()));

async function serve(limits = {}, behindProxy = false): Promise<number> {
  const server = openServer({ origins: [ORIGIN], limits, behindProxy });
  servers.push(server);
  server.http.listen(0, '127.0.0.1');
  await once(server.http, 'listening');
  return (server.http.address() as AddressInfo).port;
}

async function connect(port: number, origin = ORIGIN, headers = {}) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}`, { origin, headers });
  const inbox: FromServer[] = [];
  let wake = () => {};
  ws.on('message', (data) => {
    inbox.push(JSON.parse(String(data)) as FromServer);
    wake();
  });
  const closed = new Promise<void>((done) => ws.on('close', () => done()));
  await once(ws, 'open');
  const say = (message: unknown) => ws.send(typeof message === 'string' ? message : JSON.stringify(message));
  async function next<T extends FromServer['t']>(t: T): Promise<Extract<FromServer, { t: T }>> {
    for (;;) {
      const at = inbox.findIndex((m) => m.t === t);
      if (at >= 0) return inbox.splice(0, at + 1).at(-1) as Extract<FromServer, { t: T }>;
      await new Promise<void>((done) => (wake = done));
    }
  }
  return { ws, say, next, closed };
}
const hello = (more = {}) => ({ t: 'hello', version: VERSION, look: 0, ...more });

test('dwie osoby spotykają się w pokoju przez kod, a po zerwaniu wraca się kluczem', { timeout: 10_000 }, async () => {
  const port = await serve();
  const a = await connect(port);
  a.say(hello());
  const mine = await a.next('room');
  assert.match(mine.code, /^[A-HJ-NP-Z2-9]{6}$/);
  const b = await connect(port);
  b.say(hello({ code: mine.code, look: 1 }));
  const yours = await b.next('room');
  assert.equal(yours.me, 1);
  assert.equal((await a.next('room')).guests.length, 2);
  assert.notEqual(yours.key, mine.key);
  a.say({ t: 'options', options: { bots: true, players: 8, level: 1 } });
  a.say({ t: 'start' });
  await b.next('campaign');
  b.ws.terminate();
  await a.next('room');
  const again = await connect(port);
  again.say(hello({ code: mine.code, key: yours.key }));
  assert.equal((await again.next('campaign')).me, 1);
  // Cudzy klucz nic nie daje: kto przychodzi w trakcie gry, siada na miejscu bota.
  const stranger = await connect(port);
  stranger.say(hello({ code: mine.code, key: '0'.repeat(32) }));
  assert.equal((await stranger.next('campaign')).me, 2);
});

test('serwer nie wpuszcza obcych stron ani starej gry', { timeout: 10_000 }, async () => {
  const port = await serve();
  await assert.rejects(connect(port, 'http://zla.strona'));
  const a = await connect(port);
  a.say(hello({ version: VERSION - 1 }));
  assert.equal((await a.next('no')).why, 'version');
  a.say(hello({ code: 'ZZZZZZ' }));
  assert.equal((await a.next('no')).why, 'missing');
});

test('zalewanie, wielkie wiadomości i zgadywanie kodów kończą się rozłączeniem', { timeout: 10_000 }, async () => {
  const port = await serve({ burst: 50, helloMs: 300, perAddress: 4, rooms: 1 });
  const big = await connect(port);
  big.say(JSON.stringify({ t: 'hello', junk: 'x'.repeat(5000) }));
  await big.closed;
  const broken = await connect(port);
  broken.say('{');
  await broken.closed;
  const guesser = await connect(port);
  for (let i = 0; i < 5; i++) guesser.say(hello({ code: 'ZZZZZZ' }));
  await guesser.closed;
  const silent = await connect(port);
  await silent.closed;
  const owner = await connect(port);
  owner.say(hello());
  await owner.next('room');
  const second = await connect(port);
  second.say(hello());
  assert.equal((await second.next('no')).why, 'busy');
  for (let i = 0; i < 80; i++) owner.say({ t: 'ping', at: i });
  await owner.closed;
  // Zwolnione miejsca wracają do puli, a piąte połączenie z tego samego adresu nie wchodzi.
  await second.closed;
  const crowd = await Promise.all([1, 2, 3, 4].map(() => connect(port)));
  await assert.rejects(connect(port));
  crowd.forEach((c) => c.ws.terminate());
});

test('za pośrednikiem limit liczy się dla każdego gracza osobno', { timeout: 10_000 }, async () => {
  const port = await serve({ perAddress: 1 }, true);
  const from = (address: string) => connect(port, ORIGIN, { 'x-forwarded-for': `${address}, 10.0.0.1` });
  const all = [await from('1.1.1.1'), await from('2.2.2.2')];
  await assert.rejects(from('1.1.1.1'));
  all.forEach((c) => c.ws.terminate());
});
