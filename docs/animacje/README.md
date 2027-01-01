# Bieg generałów · punkt 1

Klopsik, Kapeć i generał z przebieralni w pelerynie i żółtych rękawicach. Jeden pełny cykl zajmuje w podglądzie dwie sekundy, w grze przy tej prędkości około 0,47 s.

![Trzy sylwetki w zwolnionym tempie](bieg.webp)

## Ruszanie, bieg i hamowanie

Osiem klatek z boku. W czasie ruszania i hamowania odstęp wynosi 85 ms. W biegu klatki dzielą cykl na osiem równych odcinków.

**Ruszanie**

![Klopsik pochyla się przy ruszaniu](start0.webp)

**Bieg**

![Pełny cykl Klopsika](run0.webp)

**Hamowanie**

![Klopsik odchyla się i wraca do pozycji wyjściowej](stop0.webp)

## Różne sylwetki

**Kartofel**

![Najszerszy generał w fartuchu](run2.webp)

**Kapeć**

![Najwęższy generał w kapciach](run7.webp)

**Przebieralnia**

![Generał w pelerynie i rękawicach](run8.webp)

## Widok w grze

**Tor pułapek** · 6,4 s od rozpoczęcia próby

![Klopsik pod strzałką przed pierwszą przeszkodą](tor.webp)

**Kapral patrzy** · 5,2 s od rozpoczęcia próby

![Bieg w stronę sklepu nocnego](kapral.webp)

## Jak powtórzyć próbę

Po uruchomieniu `npm run dev` otwórz [próbę ruchu](http://localhost:5173/ruchy/). Na ekranie widać ósemkę. Z listy można wybrać każdego z 16 generałów lub własny strój. Można wstrzymać animację, zmienić tempo i kierunek widoku, obejrzeć postać z przebieralni oraz zapisać pasek PNG. Strona służy wyłącznie do pracy. Produkcyjny spis minigier pozostaje bez zmian.

Pomiar w Chromium na tej samej scenie z ośmioma generałami, bez tła i cieni. Kamera ortograficzna obejmowała wszystkie postacie. Liczba wywołań `renderer.info.render.calls` dotyczy jednej klatki.

| Ósemka | Przed | Po |
|---|---:|---:|
| Bez broni, w spoczynku i biegu | 62 | 62 |
| Z bronią, w spoczynku i biegu | 70 | 70 |

W próbie z bronią co drugi generał miał nabój. Porównanie dwóch obrazów spoczynku 1960 × 320 z odpowiednimi kadrami sprzed zmiany dało po 0 różnych pikseli. Ten pomiar nie określa liczby klatek na sekundę.

Po rozszerzeniu obsady do 16 osób sprawdziłem też pozycje i kolory wierzchołków w spoczynku względem wersji `8d816e5`. Dla każdego generała porównałem trzy warianty (wolne ręce, broń pusta i naładowana). W 48 porównaniach największa różnica wyniosła mniej niż 10⁻¹⁵.

`node test/moves.test.ts` sprawdza podporę przy stałej prędkości, zgięcie kolan, przebieg ruszania i hamowania, pauzę, ograniczenie ruchu oraz odległość dłoni od brzucha. Osobna próba sprawdza składanie nieruchomego kierowcy w Rajdzie. Współdzielona geometria powstaje w `src/ui/model.ts` i `kit.ts`. Każdy generał ma osobny szkielet w `rig.ts`. Przebieg kroku liczy `moves.ts`, a `Figure.pose()` przekłada wynik na stawy. W widokach korzystających z jednostek placu pole `pace` przelicza prędkość na metry modelu na sekundę. Pole `holdRight` wyłącza wymach prawej ręki, gdy jest już zajęta.
