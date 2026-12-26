/**
 * Napis od gracza do wstawienia w HTML, zawsze jako zwykły tekst.
 * Nazwisko i państwo własnego generała wpisuje gracz, więc przechodzą tędy w każdym szablonie.
 */
export const plain = (text: string): string => text.replace(/[&<>"'`]/g, (sign) => `&#${sign.charCodeAt(0)};`);
