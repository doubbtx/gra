# Projekt interfejsu

Zasady wyglądu i obsługi. Główny problem gatunku to nie brak informacji, tylko jej nadmiar, więc większość zasad mówi o tym, co pokazać najpierw.

Status: szkic. Zasady obsługi można stosować od razu. Kierunek wizualny jest propozycją do sprawdzenia na jednym ekranie.

## Zasady obsługi

1. **Mapa jest ekranem.** Panele leżą na mapie i jej nie zastępują. Naraz otwarty jest jeden duży panel, a front pozostaje widoczny.
2. **Trzy poziomy szczegółu.**
   - *Rzut oka:* kształt, kolor i grubość linii mówią, czy jest dobrze, czy źle.
   - *Wskazanie:* jedna liczba i jedno zdanie.
   - *Otwarcie:* pełne rozbicie.

   Nie przenosimy danych z niższego poziomu na wyższy tylko dlatego, że jest na nie miejsce.
3. **Każda liczba się tłumaczy.** Po wskazaniu widać, z czego się składa: „Siła natarcia 42 = 60 bazowo, −12 brak paliwa, −6 teren". Liczba bez rozbicia jest niedokończona.
4. **Rozkazy rysuje się na mapie.** Front to linia, natarcie to strzałka. Zanim gracz potwierdzi, widzi przewidywany skutek, na przykład gdzie skończy się zaopatrzenie.
5. **Czas należy do gracza.** Spacja zatrzymuje grę. Podczas pauzy działa wszystko, co działa w ruchu. Gracz sam wybiera, przy jakich wydarzeniach gra ma się zatrzymać.
6. **Gra woła tylko po decyzję.** Alert pojawia się wtedy, gdy gracz może coś zrobić, i prowadzi prosto do miejsca, gdzie to zrobi. Reszta trafia do dziennika. W trakcie gry nie wyskakują okna, które trzeba zamknąć.
7. **Pomyłka nie kosztuje kampanii.** Rozkaz wydany podczas pauzy można cofnąć, dopóki czas nie ruszy. Decyzje nieodwracalne, takie jak wypowiedzenie wojny, najpierw pokazują skutki.
8. **Najechanie myszą nigdy nie jest jedyną drogą.** Wszystko, co widać po najechaniu, da się też otworzyć kliknięciem lub dotknięciem i z klawiatury.

## Kolor i czytelność

- Kolory państw służą tylko do pokazywania przynależności. Przyciski i panele ich nie używają.
- Kolor alarmowy oznacza wyłącznie „tu trzeba decyzji". Jeśli świeci się stale, przestaje znaczyć cokolwiek.
- Sam kolor nigdy nie niesie informacji. Towarzyszy mu kształt, wzór albo tekst, żeby osoby z zaburzeniami widzenia barw mogły grać normalnie.
- Kontrast tekstu wynosi co najmniej 4,5:1, także na mapie.
- Cyfry w tabelach mają równą szerokość, a kolumny liczb są wyrównane do prawej.
- Krój pisma ma pełny zestaw polskich znaków.

## Kierunek wizualny [założenie]

**Mapa sztabowa w trakcie pracy.** Papierowa mapa topograficzna, a na niej plany gracza kreślone ołówkiem: linie frontów, strzałki, skreślenia. To, co należy do świata, wygląda na wydrukowane. To, co jest zamiarem gracza, wygląda na narysowane ręką. Dzięki temu styl od razu odróżnia stan od planu.

Unikamy:

- ciemnych paneli ze złotymi ramkami i metalowych tekstur, czyli wyglądu, z którym ten gatunek już się kojarzy,
- wojskowych krojów szablonowych w tekście użytkowym,
- ozdób, które zajmują miejsce mapie.

Sprawdzian: jeden ekran z frontem, otwartym panelem produkcji i alertem. Jeśli po zmrużeniu oczu nadal widać, gdzie jest front i gdzie jest problem, kierunek działa.

## Teksty

Gra mówi jak dobry meldunek: krótko, konkretnie, z miejscem i skutkiem.

| Zamiast | Piszemy |
|---|---|
| Uwaga: niski poziom paliwa | 3. Armia ma paliwo na 4 dni |
| Operacja nie powiodła się | Natarcie na Brzeg zatrzymane. Zabrakło artylerii. |
| Nie można wykonać akcji | Za mało fabryk: potrzeba 5, wolne są 3 |

Ta sama rzecz ma wszędzie tę samą nazwę.

## Płynność

- Przesuwanie i przybliżanie mapy działa w 60 klatkach na sekundę na przeciętnym laptopie, także przy najwyższej prędkości gry.
- Obliczenia symulacji nie blokują interfejsu.
- Animacja pokazuje zmianę stanu. Przy włączonym w systemie ograniczeniu ruchu zmiana następuje od razu.
