import { GENERALS, type General } from '../../data/generals.ts';
import { BACKS, BUILDS, FACES, FEET, FRONTS, GIRTHS, GLOVES, HAIRS, HATS, MOUSTACHES, NAMES, NOSES, PATTERNS, SKINS, TRIMS, TROUSERS, UNIFORMS, WEAPONS } from './options.ts';

/** Najdłuższe napisy, jakie mieszczą się na pasku z wynikami i w dzienniku. */
export const LIMITS = { name: 12, nameAcc: 15, country: 24 } as const;
export type TextField = keyof typeof LIMITS;

/** Głosy do wyboru: nazwiska generałów z gry. */
export const VOICES: readonly string[] = GENERALS.filter((g) => !g.voice).map((g) => g.name);

/** Litery, cyfry i kilka znaków, które bywają w nazwiskach. Nic, z czego da się złożyć HTML. */
const ALLOWED = /^[\p{L}\p{N}_][\p{L}\p{N}_ .’-]*$/u;

/** Poprawia napis z pola: zbędne odstępy i prosty apostrof. Null, gdy dalej się nie nadaje. */
export function cleanText(field: TextField, value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 200) return null;
  const text = value.normalize('NFC').replace(/'/g, '’').replace(/\s+/g, ' ').trim();
  return text.length <= LIMITS[field] && ALLOWED.test(text) ? text : null;
}

/**
 * Sprawdza zapis z pamięci przeglądarki. Składa generała od nowa tylko ze znanych pól,
 * a gdy choć jedno się nie zgadza, odrzuca całość.
 */
export function checkOwn(raw: unknown): General | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const from = raw as Record<string, unknown>;
  const pick = <T extends string>(field: string, names: Readonly<Record<T, string>>): T | null => {
    const value = from[field];
    return typeof value === 'string' && Object.hasOwn(names, value) ? (value as T) : null;
  };
  const paint = (field: string, colors: readonly (readonly [string, string])[]) => colors.find(([color]) => color === from[field])?.[0] ?? null;
  /** Tych pól nie ma w starszych zapisach. Brak nie psuje zapisu, ale zła wartość już tak. */
  const added = <T>(field: string, first: T, value: () => T | null): T | null => (Object.hasOwn(from, field) ? value() : first);
  const parts = {
    name: cleanText('name', from.name),
    nameAcc: cleanText('nameAcc', from.nameAcc),
    country: cleanText('country', from.country),
    uniform: paint('uniform', UNIFORMS),
    trim: paint('trim', TRIMS),
    hair: paint('hair', HAIRS),
    hat: pick('hat', HATS),
    moustache: pick('moustache', MOUSTACHES),
    girth: GIRTHS.find(([size]) => size === from.girth)?.[0] ?? null,
    nose: pick('nose', NOSES),
    face: pick('face', FACES),
    build: pick('build', BUILDS),
    front: pick('front', FRONTS),
    back: pick('back', BACKS),
    feet: pick('feet', FEET),
    weapon: pick('weapon', WEAPONS),
    pattern: added('pattern', 'none' as const, () => pick('pattern', PATTERNS)),
    skin: added('skin', SKINS[0]![0], () => paint('skin', SKINS)),
    gloves: added('gloves', GLOVES[0]![0], () => paint('gloves', GLOVES)),
    trousers: added('trousers', TROUSERS[0]![0], () => paint('trousers', TROUSERS)),
    voice: VOICES.find((name) => name === from.voice) ?? null,
  };
  if (Object.values(parts).includes(null)) return null;
  return finish(parts as Parts);
}

type Parts = Required<Omit<General, 'role'>>;
export function finish(parts: Parts): General {
  return { ...parts, role: 'Twój własny. Pretensje do siebie.' };
}

/** Losuje wszystko, także nazwisko. */
export function randomOwn(random: () => number): General {
  const any = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)]!;
  const key = <T extends string>(names: Readonly<Record<T, string>>): T => any(Object.keys(names) as T[]);
  const [name, country] = any(NAMES);
  return finish({
    name, nameAcc: guessAccusative(name), country,
    uniform: any(UNIFORMS)[0], trim: any(TRIMS)[0], hair: any(HAIRS)[0],
    hat: key(HATS), moustache: key(MOUSTACHES), girth: any(GIRTHS)[0], nose: key(NOSES), face: key(FACES),
    build: key(BUILDS), front: key(FRONTS), back: key(BACKS), feet: key(FEET), weapon: key(WEAPONS), voice: any(VOICES),
    pattern: key(PATTERNS), skin: any(SKINS)[0], gloves: any(GLOVES)[0], trousers: any(TROUSERS)[0],
  });
}

type Endings = readonly (readonly [ending: RegExp, instead: string])[];
/** Końcówki z „e”, które w bierniku znika: Ogórek, Ogórka. Spółgłoski przed „i” miękną: Maciek, Maćka. */
const FLEETING: Endings = [
  [/ciek$/, 'ćka'], [/niek$/, 'ńka'], [/siek$/, 'śka'], [/ziek$/, 'źka'], [/i?ek$/, 'ka'],
  [/niec$/, 'ńca'], [/i?ec$/, 'ca'], [/eć$/, 'cia'], [/eń$/, 'nia'], [/i?el$/, 'la'], [/i?eł$/, 'ła'],
];
const PLAIN: Endings = [
  [/ki$/, 'kiego'], [/gi$/, 'giego'], [/y$/, 'ego'], [/[ao]$/, 'ę'],
  [/ć$/, 'cia'], [/ń$/, 'nia'], [/ś$/, 'sia'], [/ź$/, 'zia'], [/([^aeiouyąęó])$/i, '$1a'],
];

/** Zgaduje biernik nazwiska: „trafił kogo?”. Gracz i tak może go poprawić. */
export function guessAccusative(name: string): string {
  return name.trim().replace(/\p{L}+/gu, (word) => {
    // W krótkich słowach „e” zostaje: Bek, Beka.
    const long = (word.match(/[aeiouyąęó]+/gi) ?? []).length > 1;
    const rule = [...(long ? FLEETING : []), ...PLAIN].find(([ending]) => ending.test(word));
    return rule ? word.replace(...rule) : word;
  });
}
