/** Wszystkie teksty Defilady. Kwestie generałów są wspólne dla całej gry, w src/data/voices.ts. */
export const TEXTS = {
  title: 'Kto tu jest człowiekiem',
  lead: 'Jesteś generałem przebranym za rekruta, więc rób to, co pokazuje tablica.',
  scoring: 'Kto się myli albo spóźnia, pewnie też jest generałem: kliknij go i masz 2 punkty. Wpadka i pudło kosztują po punkcie, a po pudle dostajesz czkawkę, którą wszyscy widzą.',
  controls: [
    { keys: ['W', 'A', 'S', 'D'], text: 'postawa z tablicy, chyba że jest przekreślona' },
    { keys: ['Klik'], text: 'wskazanie podejrzanego' },
    { keys: ['Spacja'], text: 'i kierunek: raz na partię piszesz kredą fałszywą komendę' },
  ],
  no3d: 'Ta przeglądarka nie pokazuje grafiki 3D. Włącz akcelerację sprzętową w jej ustawieniach albo użyj innej.',
  soundOff: 'Dźwięk wyłączony',
  soundOn: 'Dźwięk włączony',
  /** Napisy na tablicy, po kolei dla postaw z sim/types.ts. Zero to zwykły marsz. */
  board: ['Równaj krok', 'Przechył', 'Przechył', 'Czapka', 'Przysiad'],
  trick: 'Bez zmian',
  /** Kreda robi błędy. Po tym też można ją poznać. */
  chalk: ['', 'Pszechył', 'Pszechył', 'Czabka', 'Pszysiat'],
  /** Rodzaje defilady, po kolei z sim/types.ts: nazwa, zasada i pasek pod komendą. */
  kinds: [
    { name: 'Defilada', rule: 'Rób to, co na tablicy', strip: '' },
    { name: 'Lustro', rule: 'Rób odwrotnie niż na tablicy', strip: 'Lustro: rób odwrotnie' },
    { name: 'Inspekcja', rule: 'Przy oficerze zdejmij czapkę', strip: 'Oficer obok? Zdejmij czapkę' },
    { name: 'Dwa naraz', rule: 'Najpierw jedynka, potem dwójka', strip: '' },
  ],
  hats: 'CZAPKA!',
  hintMirror: 'Lustro: w lewo znaczy w prawo, a czapka to przysiad.',
  hintInspection: 'Oficer stanął przy Twojej kolumnie? Wciśnij W, a potem wróć do tablicy.',
  hintPairs: 'Dwie komendy naraz. Drugą zrób dopiero, gdy się zaświeci.',
  hintChalk: 'Napis kredą to czyjś żart. Kto się ruszy, ten jest generałem.',
  chalkReady: 'kreda: fałszywa komenda',
  chalkPick: 'Co piszesz? Wciśnij kierunek',
  chalkDone: 'Napisane. Zaraz trafi na tablicę, więc patrz, kto się nabierze.',
  you: 'Ty',
  fix: 'Źle stoisz!',
  go: 'Marsz!',
  hintYou: 'Złota obwódka to Ty. Widzisz ją tylko Ty.',
  hintMarch: 'Rób to, co na tablicy: W, A, S, D albo strzałki.',
  hintFind: 'Ktoś myli się drugi raz? Kliknij go.',
  hintTrick: 'Przekreślona komenda to zmyłka. Nie ruszaj się.',
  caught: (by: string) => `Wpadka! Wskazuje Cię ${by}`,
  wrong: 'To był prawdziwy rekrut. Masz czkawkę!',
  excused: 'To był prawdziwy rekrut. Ratuje Cię zaświadczenie od lekarza.',
  hiccup: 'hyk!',
  columns: { catches: 'Trafienia', caught: 'Wpadki', wrong: 'Pudła' },
  /** Szyldy na kamienicach: nazwa i dopisek. */
  shops: [['FRYZJER', 'jeden fason'], ['KINO', 'film się urwał'], ['BIURO PODRÓŻY', 'do Radomia'], ['SKUP BUTELEK', 'pełne też'], ['APTEKA', 'są plastry'], ['MEBLE', 'zapisy na 1987']],
  banner: ['NIECH ŻYJE', '(tu wpisać kto)'],
} as const;
