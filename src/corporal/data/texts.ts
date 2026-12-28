/** Wszystkie teksty minigry „Kapral patrzy”. Kwestie generałów są wspólne dla całej gry, w src/data/voices.ts. */
export const TEXTS = {
  title: 'Kapral patrzy',
  lead: 'Wymykasz się po ciszy nocnej do sklepu. Gdy kapral świeci latarką, stój jak wryty albo schowaj się w cieniu.',
  scoring: 'Przynieś do koszar jak najwięcej skrzynek. Naraz weźmiesz trzy, ale im więcej niesiesz i im szybciej biegniesz, tym dłużej hamujesz. Skrzynka to 2 punkty, a wpadka rywala, którego popchniesz, 1 punkt.',
  controls: [
    { keys: ['W', 'A', 'S', 'D'], text: 'bieg' },
    { keys: ['Shift'], text: 'skradanie: stajesz prawie od razu' },
    { keys: ['Spacja'], text: 'popchnij najbliższego albo kopnij wiadro, żeby kapral się odwrócił' },
  ],
  go: 'Po cichu!',
  hints: ['Biegnij do sklepu po prawej, dopóki kapral stoi tyłem', 'Stań przy skrzynkach i weź, ile chcesz', 'Wracaj z nimi do koszar po lewej'],
  freeze: 'Stój!',
  hidden: 'W cieniu',
  clang: 'Brzdęk!',
  feint: 'Udawał',
  shoved: (who: string) => `Popycha Cię ${who}!`,
  tip: (who: string) => `${who} wpada przez Ciebie. +1`,
  bust: 'Wpadka! Robisz pompki',
  bustBy: (who: string) => `Wpadka! Podziękuj: ${who}`,
  hurry: 'Kapral robi się nerwowy',
  crates: 'Skrzynki',
  shove: 'Pchnięcie',
  columns: { delivered: 'Skrzynki', tips: 'Wrobieni', caught: 'Wpadki' },
  /** Napisy na placu. */
  shop: 'SKLEP NOCNY',
  barracks: 'KOSZARY',
  quiet: 'CISZA NOCNA',
} as const;
