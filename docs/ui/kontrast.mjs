// Uruchom z katalogu gry przez node docs/ui/kontrast.mjs (Node 24).
// Statyczne pary sRGB. Brak cieni i obrysów. Do sprawdzenia również w grze.
// Sprawdzamy założenia dotyczące CSS, żeby po zmianie stylu nie raportować starych wyników.
import { readFileSync } from 'node:fs';
import { UNIFORMS } from '../../src/wardrobe/data/options.ts';
import { GENERALS } from '../../src/data/generals.ts';

function rgb(hex) {
  return hex.match(/[0-9a-f]{2}/gi).map(n => parseInt(n, 16));
}
function mix(a, b, weight) {
  return a.map((v, i) => v * weight + b[i] * (1 - weight));
}
function luminance(color) {
  const [r, g, b] = color.map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  return .2126 * r + .7152 * g + .0722 * b;
}
function ratio(a, b) {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x,y) + .05) / (Math.min(x,y) + .05);
}
const css = readFileSync('src/ui/chips.css','utf8');
const parts = css.match(/background-color:\s*color-mix\(in srgb, var\(--c\) ([\d.]+)%, (#[a-f\d]{6})\)/i);
if (!parts || !css.includes('color: #fff;') || !css.includes('.chips li.me span { color: var(--gold); }')) {
  throw Error('Zmieniły się tła lub napisy w chips.css. Zaktualizuj opis i pomiar.');
}
const white=rgb('#ffffff'), ink=rgb('#241f2b'), paper=rgb('#f7eedf'), gold=rgb('#ffbf3a');
const base = rgb(parts[2]);
const rows = UNIFORMS.map(([hex, name]) => {
  const color = rgb(hex), bg = mix(color, base, Number(parts[1])/100);
  const badge = mix(white, color, .85);
  return [name, GENERALS.find(g=>g.uniform===hex)?.name ?? '—', ratio(white,bg),ratio(gold,bg),ratio(white,mix(color,base,.55)),ratio(badge,color)];
});
const num = n=>n.toFixed(2);
console.log('Mundur | Gracz | Biały | Złoty | Biały po zmianie na 55% | Cyfra na próbce Portretu (85% bieli)');
for(const row of rows) console.log(row.map(v=>typeof v==='string'?v:num(v)).join(' | '));
console.log('Poniżej 4,5 dla powyższych czterech kolumn', [2,3,4,5].map(i=>rows.filter(r=>r[i]<4.5).length));
console.log('Stałe pary ze sprawdzanej wersji c8177a6 i przykładowe zamienniki');
for (const [label,fg,bg] of [
  ['papier / atrament',paper,ink],['złoto / atrament',gold,ink],['biel / złoto',white,gold],
  ['papier / czerwień',paper,rgb('#c32633')],['biel / zieleń',white,rgb('#35493f')],
  ['Portret, brakujące',rgb('#1d2334'),rgb('#6d7690')],['Portret, czarny mundur na ścianie',rgb('#2b2a33'),rgb('#33405c')],
  ['Enigma, szara',mix(white,rgb('#a7a0a8'),192/255),rgb('#a7a0a8')],
  ['Enigma, żółta',white,rgb('#dd9a00')],['Enigma, zielona',white,rgb('#2f9e3b')],
  ...['#a7a0a8','#dd9a00','#2f9e3b'].map(hex=>['Atrament na '+hex,ink,rgb(hex)])
]) console.log(label, num(ratio(fg,bg)));
