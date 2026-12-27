/** Czy głównym wskaźnikiem jest palec, czyli to telefon albo tablet. Poza przeglądarką, na przykład w testach, nigdy. */
export const isTouch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
