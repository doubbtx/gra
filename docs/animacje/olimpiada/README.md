# Olimpiada: stroje i ruchy

Próby są na `ruchy/index.html`: lista „Olimpiada” wybiera sport, lista „Strój” przebiera osobno, a „Tempo ×0,25” zwalnia.
Zbiorczy obrazek to `stroje.webp`. Paski mają po osiem klatek, od góry:

| Plik | Wiersze |
|---|---|
| `biegi.webp` | Sprint, chód na granicy kartki, koń nad przeszkodą, składak |
| `rzuty.webp` | Tyczka od biegu do leżenia, kocioł, ciężary |
| `woda-i-snieg.webp` | Skok narciarski z telemarkiem, kraul, skok do wody |
| `gracja.webp` | Wstążka, zaplątany, szermierka, trafiony w durszlak |
| `koniec.webp` | Złoto, srebro, brąz, bez medalu |

## Jak to podłączyć

```ts
const worn = suit(figure, general, sport, seat); // off() zdejmuje i oddaje czapkę
if (worn.prop) scene.add(worn.prop);             // ten sam rodzic co figure.root
// co klatkę, gdy root już stoi:
figure.pose({ ...reszta, hands, body, legs, ...faceOf({ sport, stage, k, force }) });
holdProp(figure, sport, worn.prop, { turn, bend, way });
trailRibbon(worn.prop, dt, figure.root, tangled); // tylko wstążka
```

- `holdProp` kładzie w dłonie szpadę, kijek, sztangę, kocioł i antenę, a składak i narty stawia pod generałem. Bez `bend` antena jest niesiona w biegu, a z `bend` stoi dolnym końcem w dołku. Wolną antenę i rzucony kocioł gra prowadzi sama.
- `way` dają `fenceWay(stage, since)` i `ribbonWay(side, since, tangled)`.
- `hammerSpin(thrown)` to dwa obroty po puszczeniu kotła. `Move` nie ma obrotu wokół własnej osi, więc trzeba go dodać do `root.rotation.y`.
- `liftPose` ma na końcu dodatkowe `seconds`. Bez niego kolana nie drżą i nie ma dreptania.
- `vaultPose('fall')` przez pierwsze `HANG` etapu wisi i się rozgląda, więc gra powinna wtedy wstrzymać spadanie.
- `swimPose` kładzie go na kaczce, a nie na brzuchu: woda ma sięgać do połowy kaczki.
- `giveMedal(figure, general, place)` daje medal na podium, a `off()` go zabiera.

Strój to najwyżej trzy rysowania, a sprzęt najwyżej dwa (składak pięć, bo kręcą się koła i korba). Pilnuje tego `test/olimpiada-ui.test.ts`.
