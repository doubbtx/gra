/** Słowa i zdania, które dyktuje pani Halinka, w kolejności nagrań: `dictation_001.wav` to `WORDS[0]`. Lista jest też w `docs/audio/DICTATION.md`. */
export const WORDS: readonly string[] = [
  // Łatwe.
  'żołd', 'rozkaz', 'żołdak', 'sierżant', 'chorąży', 'hasło',
  'herbata', 'huragan', 'hamak', 'hulajnoga', 'chleb', 'chrzan',
  'kucharz', 'lekarz', 'marzec', 'kałuża', 'burza', 'rzodkiewka',
  'ogórek', 'wróbel', 'jaskółka', 'żółw', 'późno', 'krótko',
  'podróż', 'strzał', 'grzyb', 'krzak', 'wąsy', 'mąka',
  'zęby', 'gołąb', 'łabędź', 'skórka', 'powtórka', 'próba',
  // Średnie.
  'grochówka', 'menażka', 'przepustka', 'strzelnica', 'żołnierz', 'dowództwo',
  'warzywniak', 'harmonogram', 'hipopotam', 'harcerz', 'chorągiew', 'chrząszcz',
  'przedszkole', 'wstążka', 'wziąć', 'pięćdziesiąt', 'rzeżucha', 'wierzba',
  'kołnierz', 'półbuty', 'spółdzielnia', 'próchnica', 'jarzębina', 'żurawina',
  'pożyczka', 'książka', 'krzesło', 'przeciąg', 'wyrzutnia', 'wyżymaczka',
  'huśtawka', 'skrzydło', 'łyżwiarz', 'brzuch', 'niedźwiedź', 'ćwikła',
  // Trudne.
  'gżegżółka', 'dżdżownica', 'chrząstka', 'źdźbło', 'piegża', 'żółtodziób',
  'rozżarzony', 'zważywszy', 'wewnątrz', 'zewsząd', 'naprzeciwko', 'przedwczoraj',
  'znienacka', 'wskutek', 'hochsztapler', 'hałastra', 'chuchro', 'hucpa',
  'bohaterstwo', 'współrzędne', 'wszechmogący', 'nadwerężyć', 'półszlachetny', 'przyrzeczenie',
  'ćwierćnuta', 'zgrzebło', 'rżysko', 'niezbędnik', 'zhańbić', 'czyhać',
  'wahadło', 'przysposobienie', 'pięćdziesięciogroszówka', 'wstrząsnąć', 'sześćset', 'podporządkować',
  // Całe rozkazy.
  'Grochówka jest za zimna, ale jest.',
  'Kto zjadł żelazną rację, ten dyżuruje.',
  'Proszę nie karmić generała.',
  'Hełm służy do ochrony, nie do zupy.',
  'Urlopów nie ma i nie będzie.',
  'Żółte błoto przed kuchnią to nie błoto.',
  'Chór wojskowy zawieszono za fałsz.',
  'Kto ukradł krzesło, niech usiądzie.',
  'Rozkaz odwołano, zanim ktoś go zrozumiał.',
  'Czołg nie mieści się w garażu.',
  'Próżniaków proszę o powrót z łazienki.',
  'Warta śpi, proszę nie hałasować.',
];

export type Level = 'easy' | 'medium' | 'hard' | 'sentence';
/** Skąd dokąd w `WORDS` sięga każdy poziom. */
export const LEVELS: Record<Level, readonly [from: number, to: number]> = { easy: [0, 36], medium: [36, 72], hard: [72, 108], sentence: [108, 120] };
