import type { MatchState } from '../sim/types.ts';
import type { RunState } from '../trap-run/sim/types.ts';
import type { SwapState } from '../swap/sim/types.ts';
import type { SniperState } from '../snipers/sim/types.ts';
import type { RallyState } from '../rally/sim/types.ts';
import type { CrewState } from '../crew/sim/types.ts';
import type { PlanesState } from '../planes/sim/types.ts';
import type { HeroesState } from '../heroes/sim/types.ts';
import type { Golf } from '../golf/sim/golf.ts';
import type { ScrapState } from '../scrap/sim/types.ts';
import { totalsOf } from '../rally/sim/race.ts';
import { LEFT, RIGHT } from '../planes/data/rules.ts';
import { col, fastest, percent, sheet } from './book.ts';

const accuracy = (title: string) => col('Celność', title, '%', { eligible: (r) => r.get('shots') >= 5 });
export const action = {
  'one-bullet': sheet<MatchState>(
    [
      accuracy('Sokole oko'),
      col('Seria', 'Terminator'),
      col('Rykoszety', 'Profesor geometrii'),
      col('Najdalej', 'Daleki strzał', 'm', { live: true }),
      col('Trafienia', 'Strzelec wyborowy'),
      col('Czapki', 'Kolekcjoner'),
    ],
    (s, rows) => {
      for (const e of s.events) {
        if (e.type === 'shot') {
          const r = rows[e.player]!;
          r.add('shots');
          r.set('x', e.x);
          r.set('y', e.y);
        }
        if (e.type !== 'hit') continue;
        rows[e.victim]!.streak('run', false);
        if (e.shooter === e.victim) continue;
        const r = rows[e.shooter]!;
        r.streak('run', true);
        if (e.bounces) r.add('bank');
        r.max('range', Math.round((Math.hypot(e.x - r.get('x'), e.y - r.get('y')) * 10) / 44) / 10);
      }
    },
    (s, i, r) => {
      const p = s.players[i]!;
      return [percent(p.kills, p.shots), r.get('run'), r.get('bank'), r.get('range') || null, p.kills, p.hats.length];
    },
  ),

  'trap-run': sheet<RunState>(
    [
      fastest('Czas biegu', 'Struś pędziwiatr'),
      col('W pułapkę', 'Sadysta', '', { live: true }),
      col('Z wieży', 'Eksmisja'),
      col('Ukończone', 'Do mety'),
      col('Z karabinu', 'Strzelec'),
      col('Wpadki'),
    ],
    (s, rows) => {
      for (const e of s.events) {
        if (e.type === 'go') rows.forEach((r) => r.set('go', s.tick));
        if (e.type === 'finish') {
          const r = rows[e.player]!;
          r.add('finished');
          r.min('time', s.tick - r.get('go'));
        }
        if (e.type === 'downed') rows[e.player]!.add('shots');
        if (e.type === 'thrown') rows[e.player]?.add('throws');
        if (e.type === 'ditch') rows[e.player]!.add('ditch');
      }
    },
    (s, i, r) => [r.time('time'), s.players[i]!.victims, r.get('throws'), r.get('finished'), r.get('shots'), s.players[i]!.caught + r.get('ditch')],
  ),

  swap: sheet<SwapState>(
    [
      col('Obrażenia', 'Ciężka ręka'),
      col('Zamiany', 'Złodziej ciał'),
      col('Zysk serc', 'Drugie życie'),
      col('Nokauty', 'Mistrz ringu', '', { live: true }),
      col('Wyrzuceni', 'Za drzwi!'),
      col('Upadki'),
    ],
    (s, rows) => {
      for (const e of s.events) {
        if (e.type === 'swap') rows[e.player]!.add('gain', Math.max(0, e.health[1] - e.health[0]));
        if (e.type === 'hit' && e.player !== e.victim) rows[e.player]?.add('damage', e.damage);
        if (e.type === 'knockout' && e.player !== e.victim) rows[e.player]?.add('ko');
        if (e.type === 'out' && e.counted) rows[e.player]?.add('out');
      }
    },
    (s, i, r) => [r.get('damage'), s.players[i]!.swaps, r.get('gain'), r.get('ko'), r.get('out'), s.players[i]!.downs],
  ),

  snipers: sheet<SniperState>(
    [
      col('Najdalej', 'Dalekowidz', 'm', { live: true }),
      accuracy('Chirurg'),
      col('Seria', 'Bez pudła'),
      col('Ruchome cele', 'Na wyprzedzenie'),
      col('Trafienia', 'Łowca celów'),
      col('Strzały'),
    ],
    (s, rows) => {
      for (const e of s.events) {
        if (e.type === 'shot') rows[e.player]!.add('shots');
        if (e.type === 'ground' || e.type === 'cow') rows[e.player]!.streak('run', false);
        if (e.type !== 'hit') continue;
        rows[e.player]!.streak('run', true);
        if (s.targets[e.target]!.cart || e.kind === 'gold') rows[e.player]!.add('moving');
      }
    },
    (s, i, r) => {
      const p = s.players[i]!;
      return [p.farthest || null, percent(p.hits, p.shots), r.get('run'), r.get('moving'), p.hits, p.shots];
    },
  ),

  rally: sheet<RallyState>(
    [
      col('Trafienia', 'Sokole oko', '', { live: true }),
      col('Zrabowane', 'Łowca łupów', 'pkt', { live: true }),
      col('Seria driftu', 'Mistrz driftu', 'pkt', { live: true }),
      col('Drift i łupy', 'Król szosy', 'pkt'),
      col('Meta', 'Lider stawki', 'pkt'),
    ],
    (s, rows) => {
      for (const e of s.events) {
        if (e.type === 'bank') rows[e.player]!.max('series', e.points);
        if (e.type === 'lost' && e.taken) rows[e.by]!.add('loot', e.taken);
      }
    },
    (s, i, r) => {
      const p = s.racers[i]!;
      return [p.hits, r.get('loot'), r.get('series'), Math.round(p.score), p.wreckedAt >= 0 ? 'wrak' : totalsOf(s)[i]! - Math.round(p.score)];
    },
  ),

  crew: sheet<CrewState>(
    [
      col('Blachy', 'Pancerny postrach', '', { live: true }),
      col('Tarany', 'Drogowy terrorysta'),
      fastest('Śr. ładowanie', 'Ekspresowy ładowniczy', (r) => r.get('loadCount') >= 2),
      col('Zniszczone', 'Pogromca czołgów'),
      col('Stracone'),
      col('Szkody', 'Postrach działkowców', 'zł'),
    ],
    (s, rows) => {
      const seats = s.roster[s.round];
      for (const e of s.events) {
        if (e.type === 'hit' && e.ram) rows[seats![e.by]![0]]?.add('rams');
        if (e.type === 'wreck' && e.by !== e.tank) seats?.[e.by]?.forEach((id) => rows[id]?.add('kills'));
        if (e.type === 'go') rows.forEach((r) => r.set('first', 0));
        if (e.type === 'click' || e.type === 'loaded' || e.type === 'back' || e.type === 'drop') {
          const r = rows[seats![e.tank]![1]];
          if (!r) continue;
          if (e.type === 'click') {
            if (!r.get('first')) r.set('first', s.tick);
          } else {
            if (e.type === 'loaded' && r.get('first')) r.sample('load', s.tick - r.get('first'));
            r.set('first', 0);
          }
        }
      }
    },
    (s, i, r) => [s.players[i]!.hits, r.get('rams'), r.average('load'), r.get('kills'), s.players[i]!.downs, s.players[i]!.mess],
  ),

  planes: sheet<PlanesState>(
    [
      col('Zestrzelenia', 'As przestworzy', '', { live: true }),
      col('1 skrzydło', 'Latający złom', 's'),
      col('Wrakiem', 'Ostatnie słowo'),
      col('Części', 'Złomiarz'),
      col('Naprawy', 'Stały klient'),
      col('Najdłuższy lot', 'Szybownik', 's'),
      col('Upadki'),
    ],
    (s, rows) => {
      if (s.phase === 'play')
        s.players.forEach((p, i) => {
          const r = rows[i]!;
          r.streak('flight', p.how === 'fly');
          r.streak('wing', p.how === 'fly' && Boolean(p.hp[LEFT]) !== Boolean(p.hp[RIGHT]));
        });
      for (const e of s.events) if (e.type === 'fix') rows[e.player]!.add('repairs');
    },
    (s, i, r) => {
      const p = s.players[i]!;
      return [p.downs, r.time('wing'), p.rams, p.parts, r.get('repairs'), r.time('flight'), p.falls];
    },
  ),

  heroes: sheet<HeroesState>(
    [
      col('Obrażenia', 'Pięść narodu'),
      col('Ściany', 'Deweloper'),
      col('Odrzut', 'Kosmonauta', 'm', { live: true }),
      col('Pokonani', 'Gladiator'),
      col('Odwety', 'Mściciel'),
      col('Asysty', 'Prawa ręka'),
      col('Porażki'),
    ],
    (s, rows) => {
      for (const e of s.events) if (e.type === 'revenge') rows[e.player]!.add('revenge');
      s.players.forEach((p, i) => {
        const r = rows[i]!;
        const by = rows[p.by];
        if (p.life === r.get('life') && by && p.by !== i && p.byAt === s.tick && p.hp < r.get('hp')) by.add('damage', r.get('hp') - p.hp);
        if (p.how === 'flung' && by && p.by !== i) {
          if (!r.get('flying') || p.since === s.tick) {
            r.set('x', r.get('lastX'));
            r.set('y', r.get('lastY'));
            r.set('z', r.get('lastZ'));
          }
          by.max('distance', Math.round(Math.hypot(p.x - r.get('x'), p.y - r.get('y'), p.z - r.get('z'))));
        }
        r.set('lastX', p.x);
        r.set('lastY', p.y);
        r.set('lastZ', p.z);
        r.set('life', p.life);
        r.set('hp', p.hp);
        r.set('flying', Number(p.how === 'flung'));
      });
    },
    (s, i, r) => {
      const p = s.players[i]!;
      return [Math.round(r.get('damage')), p.walls, r.get('distance') || null, p.kos, r.get('revenge'), p.assists, p.falls];
    },
  ),

  scrap: sheet<ScrapState>(
    [
      col('Obrażenia', 'Ciężka noga'),
      col('Najmocniejszy cios', 'Prasa hydrauliczna', '', { live: true }),
      col('Dobici', 'Kasacja pojazdu'),
      col('Odwety', 'Pamiętliwy'),
      col('Oderwane części', 'Dziupla'),
      col('Maszynami', 'Behapowiec'),
      col('Z dźwigu', 'Z góry na dół'),
      col('Na kołach', 'Nie do zdarcia', 's'),
    ],
    (s, rows) => {
      for (const e of s.events) {
        if (e.type === 'revenge') rows[e.player]!.add('revenge');
        if (e.type !== 'hit' || e.by < 0 || e.by === e.player) continue;
        rows[e.by]!.max('blow', Math.round(e.damage));
        if (e.cause === 'machine') rows[e.by]!.add('machines', e.damage);
      }
      if (s.phase === 'fight') s.players.forEach((p, id) => p.how === 'drive' && rows[id]!.add('alive'));
    },
    (s, i, r) => {
      const p = s.players[i]!;
      return [Math.round(p.dealt), r.get('blow'), p.wrecks, r.get('revenge'), p.torn, Math.round(r.get('machines')), p.crushed, Math.round(r.get('alive') / 60)];
    },
  ),

  golf: sheet<Golf>(
    [
      col('Za 1. razem', 'W punkt'),
      col('Najdalej', 'Balistyk', 'm', { live: true }),
      col('Zestrzelenia', 'Obrona przeciwlotnicza'),
      col('Dołki', 'Do celu'),
      col('Obrócone armaty', 'Sabotażysta'),
      col('Strzały'),
    ],
    (s, rows) => {
      for (const e of s.events)
        if (e.type === 'cup') {
          const p = s.players[e.player]!,
            r = rows[e.player]!;
          if (p.shots === 1) r.add('ace');
          r.max('range', Math.round(Math.hypot(p.fromX - p.x, p.fromY - p.y) * 10) / 10);
        }
    },
    (s, i, r) => {
      const p = s.players[i]!;
      return [r.get('ace'), r.get('range') || null, p.hits, p.finished, p.flips, p.total];
    },
  ),
};
