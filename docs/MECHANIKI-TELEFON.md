# Audyt minigier

> **Tor pułapek usunięty 1 stycznia 2027.** Zastąpiła go [Na pełnej petardzie](../src/downhill/CLAUDE.md). To, co jest o nim niżej, zostaje jako zapis.

**26 gier · 20 mechanik · 78 partii botów**

[Wybierz grę](#gry) · [Mechaniki](#mechaniki) · [Wnioski](#wnioski) · [Pomiary](#pomiary)

**W 12 z 20 przypadków przynajmniej jedna minigra realizuje główny pomysł. Siedem ma tylko częściowe odpowiedniki. Nie znalazłem narzędzia, które po zdobyciu pozwala wrócić do wcześniej niedostępnych miejsc (19).**

Najczęściej potwierdzone są współdziałanie zasad (22 gry) i ryzyko z nagrodą (20). Samodzielne zabezpieczenie rosnącej puli, premia za idealny moment, pełna pętla kontr, kurcząca się strefa, rzadka nagroda, duch rekordu i ukryty skrót mają tylko częściowe odpowiedniki.

[Post Gogny](https://x.com/gognaa/status/2137959034422776174) · [Pełna tabela i odnośniki do kodu](MECHANIKI.md)

## Gry

[Jeden nabój](#gra-one-bullet)

[Tor pułapek](#gra-trap-run)

[Zamiana](#gra-swap)

[Pętla](#gra-loop)

[Kto tu jest człowiekiem](#gra-parade)

[Rajd](#gra-rally)

[Zawody snajperskie](#gra-snipers)

[Portret pamięciowy](#gra-portrait)

[Dyktando](#gra-dictation)

[Egzamin na generała](#gra-exam)

[Załoga](#gra-crew)

[Przemyt](#gra-smuggle)

[Enigma](#gra-enigma)

[Składanie broni](#gra-assembly)

[VIP](#gra-vip)

[Warsztat](#gra-workshop)

[Desant](#gra-airdrop)

[Przetarg](#gra-auction)

[Kapral patrzy](#gra-corporal)

[Kłamca](#gra-liar)

[Rozbrajanie bomby](#gra-bomb)

[Dwupłatowce](#gra-planes)

[Nadgenerałowie](#gra-heroes)

[Ostatni gwóźdź](#gra-nail)

[Golf armatni](#gra-golf)

[Chowany w graty](#gra-junk)

## Wnioski

**Najpierw pokaż, ile zabrakło · 13.** W Portrecie widać pomyłki cecha po cesze. W Golfie po wyjściu poza pole ginie pozycja pudła. W Dyktandzie podkreślane są typowe pułapki, nawet jeśli gracz pomylił się gdzie indziej. Po próbie poproś o wskazanie jednej konkretnej poprawki.

**Potem sprawdź czas na reakcję · 9.** Tor pułapek odróżnia ostrzeżenie od trafienia. W Golfie ostrzał działa od razu. W próbie z ośmioma osobami sprawdź, czy cel rozumie przyczynę upadku i miał czas na reakcję. Osobno zmierz wyniki kończących dołek z ostrzałem i bez niego.

**Sprawdź długość i przerwy · 18.** Przy ośmiu botach mediana czasu 26 minigier wyniosła 2 min 12 s. Sześć partii przekroczyło 3 min. W Chowanym w graty osiem rund po 12 s ukrywania, 35 s szukania i 3,5 s odsłonięcia dało 6 min 44 s. Zmierz, ile czasu po znalezieniu gracz nadal ma wpływ na wynik.

**Dwa małe eksperymenty · 2 i 4.** W Rajdzie porównaj automatyczny zapis z możliwością wcześniejszego zamknięcia puli. W Warsztacie porównaj zwykłe trafienie młotkiem z krótką premią za środek. Zmieniaj jedną rzecz naraz. Sprawdź, czy obie opcje pozostają używane i czy premia nie zależy od jakości łącza.

Numer 19 zostawiłbym poza krótkimi minigrami. Odkrycie niedostępnego przejścia, zdobycie narzędzia i powrót lepiej pasują do dłuższej kampanii. W grze imprezowej pierwszeństwo mają czytelna decyzja i szybka informacja o skutkach.

## Mechaniki

[1. Ryzyko i nagroda](#m1)

[2. Zabrać pulę czy grać dalej](#m2)

[3. Mnożnik serii](#m3)

[4. Idealny moment](#m4)

[5. Jedna z trzech](#m5)

[6. Synergia](#m6)

[7. Wzajemne kontry](#m7)

[8. Jeden zasób, dwa użycia](#m8)

[9. Zapowiedź zagrożenia](#m9)

[10. Chwilowa przewaga](#m10)

[11. Szansa na odrobienie straty](#m11)

[12. Kurcząca się przestrzeń](#m12)

[13. Ile zabrakło](#m13)

[14. Natychmiastowa powtórka](#m14)

[15. Niespodziewana nagroda](#m15)

[16. Wyścig z własnym rekordem](#m16)

[17. Ukryty skrót](#m17)

[18. Napięcie i oddech](#m18)

[19. Narzędzia otwierające świat](#m19)

[20. Współdziałające zasady](#m20)

<a name="m1"></a>

### 1. Ryzyko i nagroda

*Risk and Reward*

Daj bezpieczną drogę i trudniejszy wariant z wyższą wypłatą. Gracz ma widzieć stawkę i zagrożenie przed decyzją. Autor podaje potrójną nagrodę jako przykład.

**Pytanie do testu**<br>
Czy po poznaniu zasad gracze nadal wybierają oba warianty?

**Działa (20)**<br>
[Tor pułapek](#gra-trap-run) · [Pętla](#gra-loop) · [Kto tu jest człowiekiem](#gra-parade) · [Rajd](#gra-rally) · [Zawody snajperskie](#gra-snipers) · [Portret pamięciowy](#gra-portrait) · [Dyktando](#gra-dictation) · [Egzamin na generała](#gra-exam) · [Załoga](#gra-crew) · [Przemyt](#gra-smuggle) · [Enigma](#gra-enigma) · [Składanie broni](#gra-assembly) · [Warsztat](#gra-workshop) · [Desant](#gra-airdrop) · [Przetarg](#gra-auction) · [Kapral patrzy](#gra-corporal) · [Kłamca](#gra-liar) · [Dwupłatowce](#gra-planes) · [Nadgenerałowie](#gra-heroes) · [Chowany w graty](#gra-junk)

**Częściowo (5)**<br>
[Jeden nabój](#gra-one-bullet) · [Zamiana](#gra-swap) · [VIP](#gra-vip) · [Ostatni gwóźdź](#gra-nail) · [Golf armatni](#gra-golf)

[↑ Mechaniki](#mechaniki) · [Gry](#gry)

<a name="m2"></a>

### 2. Zabrać pulę czy grać dalej

*Press Your Luck*

Każdy sukces zwiększa niezabezpieczoną pulę. Gracz może ją zachować albo zaryzykować utratę całości przy kolejnej próbie. Automatyczny zapis osłabia wybór.

**Pytanie do testu**<br>
Czy potrafię wskazać chwilę, w której świadomie zabezpieczyłem wynik?

**Częściowo (6)**<br>
[Rajd](#gra-rally) · [Przemyt](#gra-smuggle) · [Desant](#gra-airdrop) · [Przetarg](#gra-auction) · [Kapral patrzy](#gra-corporal) · [Kłamca](#gra-liar)

[↑ Mechaniki](#mechaniki) · [Gry](#gry)

<a name="m3"></a>

### 3. Mnożnik serii

*The Combo Meter*

Kolejny sukces odnawia krótki czas i podnosi mnożnik. Pokaż wygasanie na pasku i zmieniaj brzmienie. Zacznij próby od 2 s.

**Pytanie do testu**<br>
Czy bezmyślne powtarzanie jednego ruchu podtrzymuje serię bez końca?

**Działa (1)**<br>
[Rajd](#gra-rally)

**Częściowo (1)**<br>
[Nadgenerałowie](#gra-heroes)

**Pomysł do testu (1)**<br>
[Dyktando](#gra-dictation)

[↑ Mechaniki](#mechaniki) · [Gry](#gry)

<a name="m4"></a>

### 4. Idealny moment

*Perfect Timing*

Zwykła próba nadal się udaje. Węższe okno daje dodatkową nagrodę oraz wyraźny sygnał. Na planszy to 80–120 ms i przykładowo trzykrotny efekt.

**Pytanie do testu**<br>
Czy umiem rozróżnić wynik zwykły, idealny i spóźniony również przy opóźnieniu sieci?

**Częściowo (4)**<br>
[Składanie broni](#gra-assembly) · [Warsztat](#gra-workshop) · [Rozbrajanie bomby](#gra-bomb) · [Ostatni gwóźdź](#gra-nail)

[↑ Mechaniki](#mechaniki) · [Gry](#gry)

<a name="m5"></a>

### 5. Jedna z trzech

*Pick One of Three*

W przerwie pokaż trzy różne ulepszenia zmieniające styl gry. Gracz zatrzymuje jedno, pozostałe przepadają.

**Pytanie do testu**<br>
Czy ten sam gracz zmienia wybór zależnie od sytuacji?

**Działa (1)**<br>
[Nadgenerałowie](#gra-heroes)

**Częściowo (2)**<br>
[Zamiana](#gra-swap) · [Rajd](#gra-rally)

[↑ Mechaniki](#mechaniki) · [Gry](#gry)

<a name="m6"></a>

### 6. Synergia

*Synergy*

Połączenie dwóch efektów daje więcej niż prosta suma. Autor proponuje oznaczyć cechy przedmiotów i pozwolić im wzajemnie się wzmacniać.

**Pytanie do testu**<br>
Co daje każdy efekt samodzielnie, a co dopiero w parze?

**Działa (2)**<br>
[Desant](#gra-airdrop) · [Nadgenerałowie](#gra-heroes)

**Częściowo (2)**<br>
[Rajd](#gra-rally) · [Załoga](#gra-crew)

[↑ Mechaniki](#mechaniki) · [Gry](#gry)

<a name="m7"></a>

### 7. Wzajemne kontry

*Hard Counters*

Każda silna opcja ma czytelną słabość. Wzorzec to trzy typy w pętli przewag, które można rozpoznać i skontrować w trakcie gry.

**Pytanie do testu**<br>
Czy po wyborze przeciwnika wciąż mogę zmienić taktykę?

**Częściowo (4)**<br>
[Zamiana](#gra-swap) · [VIP](#gra-vip) · [Dwupłatowce](#gra-planes) · [Nadgenerałowie](#gra-heroes)

[↑ Mechaniki](#mechaniki) · [Gry](#gry)

<a name="m8"></a>

### 8. Jeden zasób, dwa użycia

*One Resource, Two Uses*

Dwa przydatne działania zużywają ten sam ograniczony zapas. Najlepiej, gdy gracz odzyskuje go dzięki udanej akcji.

**Pytanie do testu**<br>
Z czego muszę zrezygnować, kiedy wydam ostatni ładunek?

**Działa (5)**<br>
[Pętla](#gra-loop) · [Zawody snajperskie](#gra-snipers) · [VIP](#gra-vip) · [Warsztat](#gra-workshop) · [Rozbrajanie bomby](#gra-bomb)

**Częściowo (1)**<br>
[Kłamca](#gra-liar)

[↑ Mechaniki](#mechaniki) · [Gry](#gry)

<a name="m9"></a>

### 9. Zapowiedź zagrożenia

*Telegraphed Danger*

Najpierw rozpoznawalny ruch lub dźwięk, potem szybki atak, na końcu chwila na odpowiedź. Przykładowy zamach trwa 0,6 s.

**Pytanie do testu**<br>
Czy po sygnale da się zareagować i czy wiadomo, co nadchodzi?

**Działa (5)**<br>
[Tor pułapek](#gra-trap-run) · [Zamiana](#gra-swap) · [VIP](#gra-vip) · [Przetarg](#gra-auction) · [Kapral patrzy](#gra-corporal)

**Częściowo (7)**<br>
[Składanie broni](#gra-assembly) · [Desant](#gra-airdrop) · [Rozbrajanie bomby](#gra-bomb) · [Nadgenerałowie](#gra-heroes) · [Ostatni gwóźdź](#gra-nail) · [Golf armatni](#gra-golf) · [Chowany w graty](#gra-junk)

**Pomysł do testu (1)**<br>
[Dwupłatowce](#gra-planes)

[↑ Mechaniki](#mechaniki) · [Gry](#gry)

<a name="m10"></a>

### 10. Chwilowa przewaga

*The Power Spike*

Po okresie presji daj krótki czas dominacji i pokaż, kiedy minie. Przykład to 10 s mocy i ostrzeżenie przez ostatnie 3 s.

**Pytanie do testu**<br>
Czy po obu stronach widać, kiedy role znów się odwrócą?

**Działa (1)**<br>
[Nadgenerałowie](#gra-heroes)

**Częściowo (1)**<br>
[Dwupłatowce](#gra-planes)

[↑ Mechaniki](#mechaniki) · [Gry](#gry)

<a name="m11"></a>

### 11. Szansa na odrobienie straty

*The Comeback*

Uzależnij pomoc od straty do prowadzącego. Niech wygasa przy wyrównaniu i wymaga umiejętnego użycia. Unikaj jawnego spowalniania lidera.

**Pytanie do testu**<br>
Czy gracz z tyłu musi sam wykorzystać szansę? Czy warto specjalnie zostać w tyle?

**Działa (1)**<br>
[Rajd](#gra-rally)

**Częściowo (4)**<br>
[Jeden nabój](#gra-one-bullet) · [Zamiana](#gra-swap) · [Zawody snajperskie](#gra-snipers) · [Załoga](#gra-crew)

**Pomysł do testu (1)**<br>
[Golf armatni](#gra-golf)

[↑ Mechaniki](#mechaniki) · [Gry](#gry)

<a name="m12"></a>

### 12. Kurcząca się przestrzeń

*The Closing Space*

Stopniowo ograniczaj bezpieczny obszar. Uprzedzaj o kolejnej granicy i zostaw czas, żeby do niej dotrzeć.

**Pytanie do testu**<br>
Czy finał zbliża graczy, czy eliminuje ich sama strefa?

**Częściowo (1)**<br>
[Tor pułapek](#gra-trap-run)

**Pomysł do testu (2)**<br>
[Zamiana](#gra-swap) · [Nadgenerałowie](#gra-heroes)

[↑ Mechaniki](#mechaniki) · [Gry](#gry)

<a name="m13"></a>

### 13. Ile zabrakło

*So Close*

Po porażce pokaż uczciwą odległość od celu. Zestaw próbę, najlepszy wynik i cel w jednym widoku.

**Pytanie do testu**<br>
Czy po jednej porażce wiem, co i o ile poprawić?

**Działa (4)**<br>
[Portret pamięciowy](#gra-portrait) · [Egzamin na generała](#gra-exam) · [Enigma](#gra-enigma) · [Ostatni gwóźdź](#gra-nail)

**Częściowo (2)**<br>
[Dyktando](#gra-dictation) · [Desant](#gra-airdrop)

**Pomysł do testu (8)**<br>
[Jeden nabój](#gra-one-bullet) · [Tor pułapek](#gra-trap-run) · [Pętla](#gra-loop) · [Kto tu jest człowiekiem](#gra-parade) · [Zawody snajperskie](#gra-snipers) · [Warsztat](#gra-workshop) · [Rozbrajanie bomby](#gra-bomb) · [Golf armatni](#gra-golf)

[↑ Mechaniki](#mechaniki) · [Gry](#gry)

<a name="m14"></a>

### 14. Natychmiastowa powtórka

*Instant Retry*

Pozwól ponowić tę samą próbę w mniej niż sekundę, bez menu i ponownego ładowania. Przywróć porównywalny stan blisko błędu.

**Pytanie do testu**<br>
Ile czasu mija od błędu do odzyskania kontroli? Wspólny mecz nie powinien się cofać.

**Działa (5)**<br>
[Załoga](#gra-crew) · [Składanie broni](#gra-assembly) · [Warsztat](#gra-workshop) · [Ostatni gwóźdź](#gra-nail) · [Golf armatni](#gra-golf)

**Częściowo (6)**<br>
[Jeden nabój](#gra-one-bullet) · [Tor pułapek](#gra-trap-run) · [Zamiana](#gra-swap) · [Zawody snajperskie](#gra-snipers) · [Dyktando](#gra-dictation) · [Rozbrajanie bomby](#gra-bomb)

[↑ Mechaniki](#mechaniki) · [Gry](#gry)

<a name="m15"></a>

### 15. Niespodziewana nagroda

*The Surprise Reward*

Zwykle drobna zdobycz, sporadycznie duża, zawsze coś. Autor sugeruje krótkie odsłonięcie, około 5% dużych wygranych i gwarancję po 30 próbach.

**Pytanie do testu**<br>
Czy niespodzianka jest darmowa i nie rozstrzyga meczu przez sam los?

**Częściowo (1)**<br>
[Przetarg](#gra-auction)

[↑ Mechaniki](#mechaniki) · [Gry](#gry)

<a name="m16"></a>

### 16. Wyścig z własnym rekordem

*Race Your Ghost*

Zapisz najlepszy przejazd, np. 20 próbek na sekundę. Odtwarzaj go bez kolizji na tej samej trasie, z różnicą czasu na żywo.

**Pytanie do testu**<br>
Czy porównuję ten sam układ i warunki, bez wpływu ducha na fizykę?

**Częściowo (1)**<br>
[Pętla](#gra-loop)

**Pomysł do testu (1)**<br>
[Rajd](#gra-rally)

[↑ Mechaniki](#mechaniki) · [Gry](#gry)

<a name="m17"></a>

### 17. Ukryty skrót

*The Hidden Shortcut*

Daj subtelną wskazówkę i szybsze przejście wymagające wprawy. Autor proponuje oszczędność 10–15% czasu.

**Pytanie do testu**<br>
Czy ktoś odkrywa skrót bez podpowiedzi i potrafi powtórzyć zysk?

**Częściowo (2)**<br>
[Tor pułapek](#gra-trap-run) · [Golf armatni](#gra-golf)

[↑ Mechaniki](#mechaniki) · [Gry](#gry)

<a name="m18"></a>

### 18. Napięcie i oddech

*Tension and Release*

Przeplataj wymagające odcinki chwilami bez presji. Zachowaj najmocniejszy moment na koniec. Autor proponuje 20–30 s spokoju po dużej walce.

**Pytanie do testu**<br>
Czy w krótkiej rundzie przerwa pomaga zrozumieć wynik i przygotować ruch?

**Działa (9)**<br>
[Pętla](#gra-loop) · [Zawody snajperskie](#gra-snipers) · [Portret pamięciowy](#gra-portrait) · [Dyktando](#gra-dictation) · [Przemyt](#gra-smuggle) · [Przetarg](#gra-auction) · [Kapral patrzy](#gra-corporal) · [Ostatni gwóźdź](#gra-nail) · [Chowany w graty](#gra-junk)

**Częściowo (12)**<br>
[Tor pułapek](#gra-trap-run) · [Kto tu jest człowiekiem](#gra-parade) · [Egzamin na generała](#gra-exam) · [Załoga](#gra-crew) · [Enigma](#gra-enigma) · [Składanie broni](#gra-assembly) · [VIP](#gra-vip) · [Desant](#gra-airdrop) · [Kłamca](#gra-liar) · [Rozbrajanie bomby](#gra-bomb) · [Nadgenerałowie](#gra-heroes) · [Golf armatni](#gra-golf)

[↑ Mechaniki](#mechaniki) · [Gry](#gry)

<a name="m19"></a>

### 19. Narzędzia otwierające świat

*Tools That Open the World*

Pokaż miejsce początkowo niedostępne. Później daj narzędzie użyteczne w kilku miejscach i poprowadź gracza z powrotem.

**Pytanie do testu**<br>
Czy nowe narzędzie zmienia poruszanie się także poza pierwszą przeszkodą?

Brak potwierdzonego odpowiednika w 26 minigrach.

[↑ Mechaniki](#mechaniki) · [Gry](#gry)

<a name="m20"></a>

### 20. Współdziałające zasady

*Systems That Collide*

Kilka stałych reguł wpływa na siebie i prowadzi do sytuacji, których nie trzeba osobno reżyserować. Zachowaj pomysłowe rozwiązania, jeśli są uczciwe.

**Pytanie do testu**<br>
Czy da się powtórzyć łańcuch przyczyn i wyjaśnić go innemu graczowi?

**Działa (22)**<br>
[Jeden nabój](#gra-one-bullet) · [Tor pułapek](#gra-trap-run) · [Zamiana](#gra-swap) · [Pętla](#gra-loop) · [Kto tu jest człowiekiem](#gra-parade) · [Rajd](#gra-rally) · [Zawody snajperskie](#gra-snipers) · [Egzamin na generała](#gra-exam) · [Załoga](#gra-crew) · [Przemyt](#gra-smuggle) · [Składanie broni](#gra-assembly) · [VIP](#gra-vip) · [Warsztat](#gra-workshop) · [Desant](#gra-airdrop) · [Przetarg](#gra-auction) · [Kapral patrzy](#gra-corporal) · [Kłamca](#gra-liar) · [Rozbrajanie bomby](#gra-bomb) · [Dwupłatowce](#gra-planes) · [Nadgenerałowie](#gra-heroes) · [Golf armatni](#gra-golf) · [Chowany w graty](#gra-junk)

**Częściowo (2)**<br>
[Portret pamięciowy](#gra-portrait) · [Enigma](#gra-enigma)

[↑ Mechaniki](#mechaniki) · [Gry](#gry)

<a name="gra-one-bullet"></a>

## Jeden nabój

**Czas partii z botami**<br>
5 graczy · 1 min 33 s<br>
6 graczy · 1 min 33 s<br>
8 graczy · 1 min 33 s

### Pomysły do testu

**[13. Ile zabrakło](#m13)**<br>
Po trafieniu pokaż, ile czapek oddano i jak zmieniła się strata do prowadzącego.

### Działa

**[20. Współdziałające zasady](#m20)**<br>
Rykoszet może trafić strzelca. Wysokość pocisku decyduje, czy strąci czapki, czy wyeliminuje gracza.

### Częściowo

**[1. Ryzyko i nagroda](#m1)**<br>
Po trafieniu można zbierać czapki, ale wysoki stos powiększa cel. Brakuje jawnego wyboru dwóch stawek.

**[11. Szansa na odrobienie straty](#m11)**<br>
Wysoki stos łatwiej strącić i oddaje część czapek. Działa na posiadacza stosu, bez pomiaru straty ścigającego.

**[14. Natychmiastowa powtórka](#m14)**<br>
Powrót wymaga co najmniej 150 kroków symulacji i wolnego naboju.

### Brak potwierdzenia

[2. Zabrać pulę czy grać dalej](#m2) · [3. Mnożnik serii](#m3) · [4. Idealny moment](#m4) · [5. Jedna z trzech](#m5) · [6. Synergia](#m6) · [7. Wzajemne kontry](#m7) · [8. Jeden zasób, dwa użycia](#m8) · [9. Zapowiedź zagrożenia](#m9) · [10. Chwilowa przewaga](#m10) · [12. Kurcząca się przestrzeń](#m12) · [15. Niespodziewana nagroda](#m15) · [16. Wyścig z własnym rekordem](#m16) · [17. Ukryty skrót](#m17) · [18. Napięcie i oddech](#m18) · [19. Narzędzia otwierające świat](#m19)

[↑ Wybierz grę](#gry) · [Mechaniki](#mechaniki)

<a name="gra-trap-run"></a>

## Tor pułapek

**Czas partii z botami**<br>
5 graczy · 2 min 23 s<br>
6 graczy · 2 min 31 s<br>
8 graczy · 3 min 17 s

### Pomysły do testu

**[13. Ile zabrakło](#m13)**<br>
Gdy skończy się czas, pokaż odległość do mety po trasie i ostatnią miniętą chorągiewkę.

### Działa

**[1. Ryzyko i nagroda](#m1)**<br>
Gracz wybiera śnieg albo szybszą odśnieżoną drogę z dwiema zapadniami.

**[9. Zapowiedź zagrożenia](#m9)**<br>
Od odpalenia do działania jest 22–38 kroków na reakcję. Widok odróżnia ostrzeganie od działania.

**[20. Współdziałające zasady](#m20)**<br>
Pchnięcie może odebrać nabój i zmienić, kto będzie mógł strzelać do wieży.

### Częściowo

**[12. Kurcząca się przestrzeń](#m12)**<br>
Most i palety mogą zniknąć do końca biegu. Ubytek podłoża jest lokalny, bez wspólnej zwężającej się strefy.

**[14. Natychmiastowa powtórka](#m14)**<br>
Powrót do chorągiewki zajmuje 78 kroków, czyli 1,3 s.

**[17. Ukryty skrót](#m17)**<br>
Szybszy wariant istnieje, ale rozwidlenie jest jawne. Brak pomiaru zysku i potwierdzenia, że to sekret.

**[18. Napięcie i oddech](#m18)**<br>
Biegi rozdziela przerwa, lecz nie ma gwarancji najmocniejszego finału.

### Brak potwierdzenia

[2. Zabrać pulę czy grać dalej](#m2) · [3. Mnożnik serii](#m3) · [4. Idealny moment](#m4) · [5. Jedna z trzech](#m5) · [6. Synergia](#m6) · [7. Wzajemne kontry](#m7) · [8. Jeden zasób, dwa użycia](#m8) · [10. Chwilowa przewaga](#m10) · [11. Szansa na odrobienie straty](#m11) · [15. Niespodziewana nagroda](#m15) · [16. Wyścig z własnym rekordem](#m16) · [19. Narzędzia otwierające świat](#m19)

[↑ Wybierz grę](#gry) · [Mechaniki](#mechaniki)

<a name="gra-swap"></a>

## Zamiana

**Czas partii z botami**<br>
5 graczy · 1 min 38 s<br>
6 graczy · 1 min 37 s<br>
8 graczy · 1 min 38 s

### Pomysły do testu

**[12. Kurcząca się przestrzeń](#m12)**<br>
Wypróbuj na dachu zapowiedziane zamknięcie jednej krawędzi pod koniec. Sprawdź liczbę upadków bez kontaktu z rywalem.

### Działa

**[9. Zapowiedź zagrożenia](#m9)**<br>
Dłuższy zamach widać i słychać. Po ciosie broń musi odpocząć.

**[20. Współdziałające zasady](#m20)**<br>
Wymiana ciał przenosi zdrowie i broń. Odrzut, zderzenia i krawędź areny zmieniają wartość tej wymiany.

### Częściowo

**[1. Ryzyko i nagroda](#m1)**<br>
Silna broń wymaga zamachu. Spudłowanie albo atak w pokrywę daje rywalowi czas na odpowiedź.

**[5. Jedna z trzech](#m5)**<br>
Gracz wybiera broń z dostępnej puli. Nie losuje trzech ulepszeń.

**[7. Wzajemne kontry](#m7)**<br>
Pokrywa odbija ciosy od przodu, uderzenie z góry omija blok. To konkretne kontry, bez zamkniętego trójkąta przewag.

**[11. Szansa na odrobienie straty](#m11)**<br>
Przy ostatnim sercu można przejąć zdrowe ciało. Każdy ma tę możliwość niezależnie od miejsca.

**[14. Natychmiastowa powtórka](#m14)**<br>
Po nokaucie gracz wraca w tym meczu, ale samo leżenie trwa 2 s.

### Brak potwierdzenia

[2. Zabrać pulę czy grać dalej](#m2) · [3. Mnożnik serii](#m3) · [4. Idealny moment](#m4) · [6. Synergia](#m6) · [8. Jeden zasób, dwa użycia](#m8) · [10. Chwilowa przewaga](#m10) · [13. Ile zabrakło](#m13) · [15. Niespodziewana nagroda](#m15) · [16. Wyścig z własnym rekordem](#m16) · [17. Ukryty skrót](#m17) · [18. Napięcie i oddech](#m18) · [19. Narzędzia otwierające świat](#m19)

[↑ Wybierz grę](#gry) · [Mechaniki](#mechaniki)

<a name="gra-loop"></a>

## Pętla

**Czas partii z botami**<br>
5 graczy · 1 min 51 s<br>
6 graczy · 1 min 51 s<br>
8 graczy · 1 min 51 s

### Pomysły do testu

**[13. Ile zabrakło](#m13)**<br>
Na końcu zmiany pokaż oddzielnie dostawy gracza, kopii i wartość utraconych skrzyń.

### Działa

**[1. Ryzyko i nagroda](#m1)**<br>
Za ciężką skrzynię są 3 punkty zamiast 1, ale tempo spada do 70% zamiast 92%.

**[8. Jeden zasób, dwa użycia](#m8)**<br>
Trzymaną skrzynię można dostarczyć albo rzucić w przeciwnika. Po rzucie trzeba odzyskać ładunek.

**[18. Napięcie i oddech](#m18)**<br>
Kolejne zmiany rozdzielają przerwy. Z każdą zmianą przybywa kopii na tej samej powierzchni.

**[20. Współdziałające zasady](#m20)**<br>
Nagrany ruch przechodzi przez aktualny stan magazynu. Można przewrócić kopię lub ukraść jej dostawę.

### Częściowo

**[16. Wyścig z własnym rekordem](#m16)**<br>
Kopia odtwarza poprzednią zmianę i punktuje. Może zostać przewrócona. Nie odtwarza najlepszego czasu ani różnicy do niego.

### Brak potwierdzenia

[2. Zabrać pulę czy grać dalej](#m2) · [3. Mnożnik serii](#m3) · [4. Idealny moment](#m4) · [5. Jedna z trzech](#m5) · [6. Synergia](#m6) · [7. Wzajemne kontry](#m7) · [9. Zapowiedź zagrożenia](#m9) · [10. Chwilowa przewaga](#m10) · [11. Szansa na odrobienie straty](#m11) · [12. Kurcząca się przestrzeń](#m12) · [14. Natychmiastowa powtórka](#m14) · [15. Niespodziewana nagroda](#m15) · [17. Ukryty skrót](#m17) · [19. Narzędzia otwierające świat](#m19)

[↑ Wybierz grę](#gry) · [Mechaniki](#mechaniki)

<a name="gra-parade"></a>

## Kto tu jest człowiekiem

**Czas partii z botami**<br>
5 graczy · 1 min 20 s<br>
6 graczy · 1 min 20 s<br>
8 graczy · 1 min 20 s

### Pomysły do testu

**[13. Ile zabrakło](#m13)**<br>
Po zakończeniu pokaż, przy której komendzie gracz się zdradził. W trakcie nie ujawniaj ról.

### Działa

**[1. Ryzyko i nagroda](#m1)**<br>
Wskazanie podejrzanego daje 2 punkty za trafienie, a pudło kosztuje punkt i zdradza pozycję czkawką. Można poczekać.

**[20. Współdziałające zasady](#m20)**<br>
Fałszywa komenda kredą może sprowokować innych do ruchu i ujawnić ich przed oskarżeniem.

### Częściowo

**[18. Napięcie i oddech](#m18)**<br>
Komendy przyspieszają i dochodzą zmyłki. Między komendami nadal trzeba obserwować pozostałych.

### Brak potwierdzenia

[2. Zabrać pulę czy grać dalej](#m2) · [3. Mnożnik serii](#m3) · [4. Idealny moment](#m4) · [5. Jedna z trzech](#m5) · [6. Synergia](#m6) · [7. Wzajemne kontry](#m7) · [8. Jeden zasób, dwa użycia](#m8) · [9. Zapowiedź zagrożenia](#m9) · [10. Chwilowa przewaga](#m10) · [11. Szansa na odrobienie straty](#m11) · [12. Kurcząca się przestrzeń](#m12) · [14. Natychmiastowa powtórka](#m14) · [15. Niespodziewana nagroda](#m15) · [16. Wyścig z własnym rekordem](#m16) · [17. Ukryty skrót](#m17) · [19. Narzędzia otwierające świat](#m19)

[↑ Wybierz grę](#gry) · [Mechaniki](#mechaniki)

<a name="gra-rally"></a>

## Rajd

**Czas partii z botami**<br>
5 graczy · 2 min 27 s<br>
6 graczy · 2 min 17 s<br>
8 graczy · 2 min 24 s

### Pomysły do testu

**[16. Wyścig z własnym rekordem](#m16)**<br>
W treningu zapisz najlepsze czyste okrążenie dla tej samej trasy i pojazdu. Duch bez kolizji, różnica czasu przy punktach kontrolnych.

### Działa

**[1. Ryzyko i nagroda](#m1)**<br>
Drift przy krawędzi zwiększa wypłatę. Premia przy przepaści jest większa niż przy ścianie.

**[3. Mnożnik serii](#m3)**<br>
Co 22 m driftu w zakręcie mnożnik rośnie do ×5. Pasek wygasa po 60 krokach, a kolejne stopnie słychać.

**[11. Szansa na odrobienie straty](#m11)**<br>
Im dalsze miejsce na drodze, tym szybsze ładowanie sprzętu. Ostatni ma do 50% większe tempo ładowania. To kolejność na trasie, nie punkty.

**[20. Współdziałające zasady](#m20)**<br>
Uszkodzenia zmieniają jazdę, a przepchnięcie może przejąć część niezapisanej puli.

### Częściowo

**[2. Zabrać pulę czy grać dalej](#m2)**<br>
Można ryzykować niezapisane punkty, ale ich zapis następuje automatycznie po wygaśnięciu serii.

**[5. Jedna z trzech](#m5)**<br>
Garaż zmienia styl jazdy i sprzęt. Wybór pojazdu nie jest losowaniem trzech ulepszeń.

**[6. Synergia](#m6)**<br>
Prędkość, kąt i ryzyko przy krawędzi mnożą wynik. To zależność punktacji, bez łączenia zdobytych ulepszeń.

### Brak potwierdzenia

[4. Idealny moment](#m4) · [7. Wzajemne kontry](#m7) · [8. Jeden zasób, dwa użycia](#m8) · [9. Zapowiedź zagrożenia](#m9) · [10. Chwilowa przewaga](#m10) · [12. Kurcząca się przestrzeń](#m12) · [13. Ile zabrakło](#m13) · [14. Natychmiastowa powtórka](#m14) · [15. Niespodziewana nagroda](#m15) · [17. Ukryty skrót](#m17) · [18. Napięcie i oddech](#m18) · [19. Narzędzia otwierające świat](#m19)

[↑ Wybierz grę](#gry) · [Mechaniki](#mechaniki)

<a name="gra-snipers"></a>

## Zawody snajperskie

**Czas partii z botami**<br>
5 graczy · 1 min 34 s<br>
6 graczy · 1 min 34 s<br>
8 graczy · 1 min 34 s

### Pomysły do testu

**[13. Ile zabrakło](#m13)**<br>
Przy pudle w proponowanym treningu pokaż, gdzie pocisk minął płaszczyznę zamierzonego celu. Nie zgaduj celu w zwykłym meczu.

### Działa

**[1. Ryzyko i nagroda](#m1)**<br>
Bliskie cele są łatwiejsze i mniej warte. Daleki cel wymaga poprawki na lot i wiatr.

**[8. Jeden zasób, dwa użycia](#m8)**<br>
Jeden strzał można przeznaczyć na cel punktowy albo na beczkę lub dzwon utrudniające grę rywalom.

**[18. Napięcie i oddech](#m18)**<br>
W połowie jest przerwa na wymianę broni, a w ostatnich 20 s pojawia się złoty cel za 16 punktów.

**[20. Współdziałające zasady](#m20)**<br>
Dzwon wypuszcza krowy, które przecinają tor pocisku i mogą kosztować strzelca punkty.

### Częściowo

**[11. Szansa na odrobienie straty](#m11)**<br>
Dym trwa od 8,5 s dla pierwszego do 4 s dla ostatniego. Różnicuje karę i obciąża lidera, zamiast dawać słabszemu narzędzie.

**[14. Natychmiastowa powtórka](#m14)**<br>
Wiatrówka ładuje się 52 kroki, inne modele nawet 180. Kolejny strzał nie gwarantuje tego samego celu.

### Brak potwierdzenia

[2. Zabrać pulę czy grać dalej](#m2) · [3. Mnożnik serii](#m3) · [4. Idealny moment](#m4) · [5. Jedna z trzech](#m5) · [6. Synergia](#m6) · [7. Wzajemne kontry](#m7) · [9. Zapowiedź zagrożenia](#m9) · [10. Chwilowa przewaga](#m10) · [12. Kurcząca się przestrzeń](#m12) · [15. Niespodziewana nagroda](#m15) · [16. Wyścig z własnym rekordem](#m16) · [17. Ukryty skrót](#m17) · [19. Narzędzia otwierające świat](#m19)

[↑ Wybierz grę](#gry) · [Mechaniki](#mechaniki)

<a name="gra-portrait"></a>

## Portret pamięciowy

**Czas partii z botami**<br>
5 graczy · 2 min 05 s<br>
6 graczy · 2 min 09 s<br>
8 graczy · 2 min 12 s

### Działa

**[1. Ryzyko i nagroda](#m1)**<br>
Oddanie portretu wcześniej umożliwia podmianę u rywala i premię za szybki komplet. Po oddaniu nie poprawisz wyboru.

**[13. Ile zabrakło](#m13)**<br>
Przy odsłanianiu widać osobno każdą zgodną i błędną cechę. Brakuje jedynie odniesienia do rekordu.

**[18. Napięcie i oddech](#m18)**<br>
Po składaniu jest okazanie. Finał daje dwóch szpiegów i podwójną stawkę.

### Częściowo

**[20. Współdziałające zasady](#m20)**<br>
Podmiana wpływa na zgodność i premię rywala. To jedna zaprogramowana interakcja.

### Brak potwierdzenia

[2. Zabrać pulę czy grać dalej](#m2) · [3. Mnożnik serii](#m3) · [4. Idealny moment](#m4) · [5. Jedna z trzech](#m5) · [6. Synergia](#m6) · [7. Wzajemne kontry](#m7) · [8. Jeden zasób, dwa użycia](#m8) · [9. Zapowiedź zagrożenia](#m9) · [10. Chwilowa przewaga](#m10) · [11. Szansa na odrobienie straty](#m11) · [12. Kurcząca się przestrzeń](#m12) · [14. Natychmiastowa powtórka](#m14) · [15. Niespodziewana nagroda](#m15) · [16. Wyścig z własnym rekordem](#m16) · [17. Ukryty skrót](#m17) · [19. Narzędzia otwierające świat](#m19)

[↑ Wybierz grę](#gry) · [Mechaniki](#mechaniki)

<a name="gra-dictation"></a>

## Dyktando

**Czas partii z botami**<br>
5 graczy · 2 min 12 s<br>
6 graczy · 2 min 11 s<br>
8 graczy · 2 min 12 s

### Pomysły do testu

**[3. Mnożnik serii](#m3)**<br>
Sprawdź w treningu serię bezbłędnych słów. Jej czas powinien stać podczas dyktowania i odsłaniania.

### Działa

**[1. Ryzyko i nagroda](#m1)**<br>
Wczesne wysłanie daje szansę na premię i kleks, a błąd zacina maszynę oraz odbiera premię za czyste słowo.

**[18. Napięcie i oddech](#m18)**<br>
Po każdym zadaniu jest odsłonięcie odpowiedzi. Ostatnie zdanie liczy się podwójnie.

### Częściowo

**[13. Ile zabrakło](#m13)**<br>
Pokazywana jest poprawna pisownia z typowymi pułapkami. Gra nie zestawia ich z konkretnymi błędami gracza.

**[14. Natychmiastowa powtórka](#m14)**<br>
Można poprawić to samo słowo, lecz zacięcie trwa zwykle 2 s.

### Brak potwierdzenia

[2. Zabrać pulę czy grać dalej](#m2) · [4. Idealny moment](#m4) · [5. Jedna z trzech](#m5) · [6. Synergia](#m6) · [7. Wzajemne kontry](#m7) · [8. Jeden zasób, dwa użycia](#m8) · [9. Zapowiedź zagrożenia](#m9) · [10. Chwilowa przewaga](#m10) · [11. Szansa na odrobienie straty](#m11) · [12. Kurcząca się przestrzeń](#m12) · [15. Niespodziewana nagroda](#m15) · [16. Wyścig z własnym rekordem](#m16) · [17. Ukryty skrót](#m17) · [19. Narzędzia otwierające świat](#m19) · [20. Współdziałające zasady](#m20)

[↑ Wybierz grę](#gry) · [Mechaniki](#mechaniki)

<a name="gra-exam"></a>

## Egzamin na generała

**Czas partii z botami**<br>
5 graczy · 2 min 19 s<br>
6 graczy · 2 min 20 s<br>
8 graczy · 2 min 21 s

### Działa

**[1. Ryzyko i nagroda](#m1)**<br>
Za szybką poprawną odpowiedź jest dodatek, za błędną kara. Gracz ma powód, by się zastanowić.

**[13. Ile zabrakło](#m13)**<br>
Przy szacowaniu liczby widać odpowiedzi na wspólnej osi oraz właściwą wartość. Można ocenić odchylenie.

**[20. Współdziałające zasady](#m20)**<br>
Pokazana kartka może wpłynąć na późniejsze głosy. Przy zmyślaniu autor zdobywa punkty dzięki cudzym wyborom.

### Częściowo

**[18. Napięcie i oddech](#m18)**<br>
Odpowiedzi przeplatają się z ujawnieniem wyniku. Skrócenie czasu po głosach połowy graczy nie zapewnia narastającego finału.

### Brak potwierdzenia

[2. Zabrać pulę czy grać dalej](#m2) · [3. Mnożnik serii](#m3) · [4. Idealny moment](#m4) · [5. Jedna z trzech](#m5) · [6. Synergia](#m6) · [7. Wzajemne kontry](#m7) · [8. Jeden zasób, dwa użycia](#m8) · [9. Zapowiedź zagrożenia](#m9) · [10. Chwilowa przewaga](#m10) · [11. Szansa na odrobienie straty](#m11) · [12. Kurcząca się przestrzeń](#m12) · [14. Natychmiastowa powtórka](#m14) · [15. Niespodziewana nagroda](#m15) · [16. Wyścig z własnym rekordem](#m16) · [17. Ukryty skrót](#m17) · [19. Narzędzia otwierające świat](#m19)

[↑ Wybierz grę](#gry) · [Mechaniki](#mechaniki)

<a name="gra-crew"></a>

## Załoga

**Czas partii z botami**<br>
5 graczy · 2 min 57 s<br>
6 graczy · 2 min 57 s<br>
8 graczy · 2 min 57 s

### Działa

**[1. Ryzyko i nagroda](#m1)**<br>
Flankowanie daje szansę zerwania dwóch blach od tyłu zamiast jednej od przodu, kosztem zmiany pozycji.

**[14. Natychmiastowa powtórka](#m14)**<br>
Po błędzie ładowania można zacząć sekwencję od nowa po 0,7 s. Dotyczy ładowania, nie powrotu po zniszczeniu czołgu.

**[20. Współdziałające zasady](#m20)**<br>
Zderzenia, niszczenie przeszkód i kierunek pancerza łączą manewr kierowcy z wynikiem obu członków załogi.

### Częściowo

**[6. Synergia](#m6)**<br>
Kierowca ustawia czołg do ataku od tyłu, a działonowy wykorzystuje premię. To współpraca ról, bez zestawów ulepszeń.

**[11. Szansa na odrobienie straty](#m11)**<br>
Za rozbicie czołgu lidera jest dodatkowy punkt. Każdy może go zdobyć, pomoc nie rośnie wraz ze stratą.

**[18. Napięcie i oddech](#m18)**<br>
Przerwa i zmiana siedzeń rozdzielają walki. Ostatnie starcie nie ma osobnego stopnia trudności.

### Brak potwierdzenia

[2. Zabrać pulę czy grać dalej](#m2) · [3. Mnożnik serii](#m3) · [4. Idealny moment](#m4) · [5. Jedna z trzech](#m5) · [7. Wzajemne kontry](#m7) · [8. Jeden zasób, dwa użycia](#m8) · [9. Zapowiedź zagrożenia](#m9) · [10. Chwilowa przewaga](#m10) · [12. Kurcząca się przestrzeń](#m12) · [13. Ile zabrakło](#m13) · [15. Niespodziewana nagroda](#m15) · [16. Wyścig z własnym rekordem](#m16) · [17. Ukryty skrót](#m17) · [19. Narzędzia otwierające świat](#m19)

[↑ Wybierz grę](#gry) · [Mechaniki](#mechaniki)

<a name="gra-smuggle"></a>

## Przemyt

**Czas partii z botami**<br>
5 graczy · 2 min 19 s<br>
6 graczy · 2 min 32 s<br>
8 graczy · 3 min 12 s

### Działa

**[1. Ryzyko i nagroda](#m1)**<br>
Można odpuścić podejrzaną walizkę. Trafiona kontrola daje pieniądze, a pusta kosztuje dwa razy tyle.

**[18. Napięcie i oddech](#m18)**<br>
Pakowanie, skanowanie i werdykty dzielą rozgrywkę. Trzecia runda ma podwójną stawkę.

**[20. Współdziałające zasady](#m20)**<br>
Ułożenie przedmiotów i zakłócenie obrazu wpływają na decyzję rywali. Pusta kontrola może zarobić pieniądze dla właściciela.

### Częściowo

**[2. Zabrać pulę czy grać dalej](#m2)**<br>
Więcej butelek zwiększa stawkę i ryzyko konfiskaty. Po rozpoczęciu kontroli nie można wycofać części zarobku.

### Brak potwierdzenia

[3. Mnożnik serii](#m3) · [4. Idealny moment](#m4) · [5. Jedna z trzech](#m5) · [6. Synergia](#m6) · [7. Wzajemne kontry](#m7) · [8. Jeden zasób, dwa użycia](#m8) · [9. Zapowiedź zagrożenia](#m9) · [10. Chwilowa przewaga](#m10) · [11. Szansa na odrobienie straty](#m11) · [12. Kurcząca się przestrzeń](#m12) · [13. Ile zabrakło](#m13) · [14. Natychmiastowa powtórka](#m14) · [15. Niespodziewana nagroda](#m15) · [16. Wyścig z własnym rekordem](#m16) · [17. Ukryty skrót](#m17) · [19. Narzędzia otwierające świat](#m19)

[↑ Wybierz grę](#gry) · [Mechaniki](#mechaniki)

<a name="gra-enigma"></a>

## Enigma

**Czas partii z botami**<br>
5 graczy · 4 min 04 s<br>
6 graczy · 3 min 52 s<br>
8 graczy · 3 min 24 s

### Działa

**[1. Ryzyko i nagroda](#m1)**<br>
Fałszywy meldunek daje szansę na dodatkowy punkt kosztem 15 s oczekiwania zamiast 3 s.

**[13. Ile zabrakło](#m13)**<br>
Oznaczenia prób pokazują zgodność z celem. Za wynik o jeden znak od rozwiązania przewidziano punkt.

### Częściowo

**[18. Napięcie i oddech](#m18)**<br>
Między zadaniami jest odsłonięcie wyniku. Sama przerwa nie przesądza o narastaniu napięcia.

**[20. Współdziałające zasady](#m20)**<br>
Cudzy meldunek i reakcja na niego zmieniają wynik. To ograniczone połączenie informacji z punktacją.

### Brak potwierdzenia

[2. Zabrać pulę czy grać dalej](#m2) · [3. Mnożnik serii](#m3) · [4. Idealny moment](#m4) · [5. Jedna z trzech](#m5) · [6. Synergia](#m6) · [7. Wzajemne kontry](#m7) · [8. Jeden zasób, dwa użycia](#m8) · [9. Zapowiedź zagrożenia](#m9) · [10. Chwilowa przewaga](#m10) · [11. Szansa na odrobienie straty](#m11) · [12. Kurcząca się przestrzeń](#m12) · [14. Natychmiastowa powtórka](#m14) · [15. Niespodziewana nagroda](#m15) · [16. Wyścig z własnym rekordem](#m16) · [17. Ukryty skrót](#m17) · [19. Narzędzia otwierające świat](#m19)

[↑ Wybierz grę](#gry) · [Mechaniki](#mechaniki)

<a name="gra-assembly"></a>

## Składanie broni

**Czas partii z botami**<br>
5 graczy · 3 min 42 s<br>
6 graczy · 3 min 34 s<br>
8 graczy · 3 min 33 s

### Działa

**[1. Ryzyko i nagroda](#m1)**<br>
Szybki montaż daje szansę oddania strzału przed rywalami, ale użycie fałszywej części grozi awarią.

**[14. Natychmiastowa powtórka](#m14)**<br>
Po nietrafieniu w środek zamka gra przyjmie kolejną próbę po 24 krokach, czyli 0,4 s.

**[20. Współdziałające zasady](#m20)**<br>
Schowanie się chroni przed strzałem i przeszkadzaniem w montażu. Wyeliminowany może wytrącić część innemu graczowi.

### Częściowo

**[4. Idealny moment](#m4)**<br>
Przy zamku liczy się trafienie w środek. Brakuje dodatkowej premii wewnątrz poprawnego okna.

**[9. Zapowiedź zagrożenia](#m9)**<br>
Podnoszenie broni daje czas na schowanie się. Nie każdy cel ma osobną zapowiedź i okazję do kontry.

**[18. Napięcie i oddech](#m18)**<br>
Oglądanie schematu poprzedza montaż, a pierwsza ukończona broń skraca czas pozostałym.

### Brak potwierdzenia

[2. Zabrać pulę czy grać dalej](#m2) · [3. Mnożnik serii](#m3) · [5. Jedna z trzech](#m5) · [6. Synergia](#m6) · [7. Wzajemne kontry](#m7) · [8. Jeden zasób, dwa użycia](#m8) · [10. Chwilowa przewaga](#m10) · [11. Szansa na odrobienie straty](#m11) · [12. Kurcząca się przestrzeń](#m12) · [13. Ile zabrakło](#m13) · [15. Niespodziewana nagroda](#m15) · [16. Wyścig z własnym rekordem](#m16) · [17. Ukryty skrót](#m17) · [19. Narzędzia otwierające świat](#m19)

[↑ Wybierz grę](#gry) · [Mechaniki](#mechaniki)

<a name="gra-vip"></a>

## VIP

**Czas partii z botami**<br>
5 graczy · 4 min 22 s<br>
6 graczy · 3 min 55 s<br>
8 graczy · 4 min 13 s

### Działa

**[8. Jeden zasób, dwa użycia](#m8)**<br>
Ten sam zapas dwóch tortów można zużyć na rzut lub podłożenie tortu osobie w tłumie.

**[9. Zapowiedź zagrożenia](#m9)**<br>
Wyjęcie tortu jest widoczne i zwykle trwa 1,1 s. Po rzucie trzeba poczekać przed następnym.

**[20. Współdziałające zasady](#m20)**<br>
Podłożony tort zmienia zachowanie tłumu, a ochrona może zatrzymać niewłaściwą osobę.

### Częściowo

**[1. Ryzyko i nagroda](#m1)**<br>
Wyjęcie tortu na oczach ochrony daje szansę trafienia ministra i ryzyko przechwycenia przez obstawę. Brak bezpiecznej wersji rzutu z mniejszą wypłatą.

**[7. Wzajemne kontry](#m7)**<br>
Ochrona zatrzymuje napastnika, a podrzucony tort może ją zmylić. To zależność między rolami, bez pełnej pętli przewag.

**[18. Napięcie i oddech](#m18)**<br>
Kolejne rundy rozdziela planowanie i zmiana ról. Brak wyraźnie mocniejszego ostatniego ataku.

### Brak potwierdzenia

[2. Zabrać pulę czy grać dalej](#m2) · [3. Mnożnik serii](#m3) · [4. Idealny moment](#m4) · [5. Jedna z trzech](#m5) · [6. Synergia](#m6) · [10. Chwilowa przewaga](#m10) · [11. Szansa na odrobienie straty](#m11) · [12. Kurcząca się przestrzeń](#m12) · [13. Ile zabrakło](#m13) · [14. Natychmiastowa powtórka](#m14) · [15. Niespodziewana nagroda](#m15) · [16. Wyścig z własnym rekordem](#m16) · [17. Ukryty skrót](#m17) · [19. Narzędzia otwierające świat](#m19)

[↑ Wybierz grę](#gry) · [Mechaniki](#mechaniki)

<a name="gra-workshop"></a>

## Warsztat

**Czas partii z botami**<br>
5 graczy · 2 min 54 s<br>
6 graczy · 2 min 56 s<br>
8 graczy · 2 min 49 s

### Pomysły do testu

**[13. Ile zabrakło](#m13)**<br>
Na koniec pokaż, których części brakowało i co było już założone, ale niedokręcone.

### Działa

**[1. Ryzyko i nagroda](#m1)**<br>
Można zdobyć część w hali albo ryzykować kradzież u rywala. Po dokręceniu część jest zabezpieczona.

**[8. Jeden zasób, dwa użycia](#m8)**<br>
Część można zamontować albo rzucić nią w przeciwnika, tracąc ją z ręki.

**[14. Natychmiastowa powtórka](#m14)**<br>
Pudło młotkiem zostawia gracza przy naprawie. Ponowienie jest możliwe po 0,55 s.

**[20. Współdziałające zasady](#m20)**<br>
Ogłuszenie, upuszczenie, rzucanie częściami i kradzież wpływają na dostępność tych samych przedmiotów.

### Częściowo

**[4. Idealny moment](#m4)**<br>
Trafienie w strefę młotka zalicza postęp. Trafienie w sam środek nie daje większej premii.

### Brak potwierdzenia

[2. Zabrać pulę czy grać dalej](#m2) · [3. Mnożnik serii](#m3) · [5. Jedna z trzech](#m5) · [6. Synergia](#m6) · [7. Wzajemne kontry](#m7) · [9. Zapowiedź zagrożenia](#m9) · [10. Chwilowa przewaga](#m10) · [11. Szansa na odrobienie straty](#m11) · [12. Kurcząca się przestrzeń](#m12) · [15. Niespodziewana nagroda](#m15) · [16. Wyścig z własnym rekordem](#m16) · [17. Ukryty skrót](#m17) · [18. Napięcie i oddech](#m18) · [19. Narzędzia otwierające świat](#m19)

[↑ Wybierz grę](#gry) · [Mechaniki](#mechaniki)

<a name="gra-airdrop"></a>

## Desant

**Czas partii z botami**<br>
5 graczy · 1 min 48 s<br>
6 graczy · 1 min 57 s<br>
8 graczy · 1 min 50 s

### Działa

**[1. Ryzyko i nagroda](#m1)**<br>
Niższe otwarcie może poprawić miejsce. Rozbicie zeruje skok, a lądowanie w kole podwaja wynik.

**[6. Synergia](#m6)**<br>
Celne lądowanie mnoży łączną wartość odwagi i łupu. Zebrane puszki opłacają się bardziej w połączeniu z kołem.

**[20. Współdziałające zasady](#m20)**<br>
Kopnięcie potrafi przenieść gęś na rywala. Zmienia to warunki otwarcia spadochronu i końcową punktację.

### Częściowo

**[2. Zabrać pulę czy grać dalej](#m2)**<br>
Można dłużej spadać z łupem. Otwarcie nie zabezpiecza wyniku natychmiast, bo trzeba jeszcze wylądować.

**[9. Zapowiedź zagrożenia](#m9)**<br>
Ostrzeżenia dotyczą m.in. gęsi i szarpania linki. Nie są pełnym cyklem zapowiedzi i odpowiedzi na każdy atak.

**[13. Ile zabrakło](#m13)**<br>
Gracz widzi wysokość udanych otwarć i swój najlepszy wynik. Przy rozbiciu tabela nie pokazuje, ile zabrakło.

**[18. Napięcie i oddech](#m18)**<br>
Kolejne skoki rozdziela tabela wyników. Szczyt ryzyka przypada na końcówkę każdego spadania.

### Brak potwierdzenia

[3. Mnożnik serii](#m3) · [4. Idealny moment](#m4) · [5. Jedna z trzech](#m5) · [7. Wzajemne kontry](#m7) · [8. Jeden zasób, dwa użycia](#m8) · [10. Chwilowa przewaga](#m10) · [11. Szansa na odrobienie straty](#m11) · [12. Kurcząca się przestrzeń](#m12) · [14. Natychmiastowa powtórka](#m14) · [15. Niespodziewana nagroda](#m15) · [16. Wyścig z własnym rekordem](#m16) · [17. Ukryty skrót](#m17) · [19. Narzędzia otwierające świat](#m19)

[↑ Wybierz grę](#gry) · [Mechaniki](#mechaniki)

<a name="gra-auction"></a>

## Przetarg

**Czas partii z botami**<br>
5 graczy · 1 min 34 s<br>
6 graczy · 1 min 44 s<br>
8 graczy · 1 min 42 s

### Działa

**[1. Ryzyko i nagroda](#m1)**<br>
Dłuższe trzymanie podnosi cenę i ryzyko przepłacenia, a przedostatni otrzymuje prowizję.

**[9. Zapowiedź zagrożenia](#m9)**<br>
Lecący but można ominąć schyleniem. Lot i ponowny rzut mają własne czasy.

**[18. Napięcie i oddech](#m18)**<br>
Po presji rosnącej ceny jest otwarcie i czas na wskazówki. Ostatnia skrzynia liczy się podwójnie.

**[20. Współdziałające zasady](#m20)**<br>
But może wyeliminować licytującego i przez to zmienić nabywcę oraz odbiorcę prowizji.

### Częściowo

**[2. Zabrać pulę czy grać dalej](#m2)**<br>
Można wycofać się z licytacji, ale wypłata zależy od kolejności rezygnacji. Nie ma pewnej puli do zabezpieczenia.

**[15. Niespodziewana nagroda](#m15)**<br>
Zawartość jest niespodzianką i jest moment odsłonięcia. To licytacja o różnej opłacalności, bez gwarantowanej wypłaty i cyklu rzadkich nagród.

### Brak potwierdzenia

[3. Mnożnik serii](#m3) · [4. Idealny moment](#m4) · [5. Jedna z trzech](#m5) · [6. Synergia](#m6) · [7. Wzajemne kontry](#m7) · [8. Jeden zasób, dwa użycia](#m8) · [10. Chwilowa przewaga](#m10) · [11. Szansa na odrobienie straty](#m11) · [12. Kurcząca się przestrzeń](#m12) · [13. Ile zabrakło](#m13) · [14. Natychmiastowa powtórka](#m14) · [16. Wyścig z własnym rekordem](#m16) · [17. Ukryty skrót](#m17) · [19. Narzędzia otwierające świat](#m19)

[↑ Wybierz grę](#gry) · [Mechaniki](#mechaniki)

<a name="gra-corporal"></a>

## Kapral patrzy

**Czas partii z botami**<br>
5 graczy · 1 min 33 s<br>
6 graczy · 1 min 33 s<br>
8 graczy · 1 min 33 s

### Działa

**[1. Ryzyko i nagroda](#m1)**<br>
Dodatkowe skrzynie zwiększają wypłatę, ale wydłużają hamowanie i narażają na złapanie.

**[9. Zapowiedź zagrożenia](#m9)**<br>
Obrót kaprala poprzedza kontrolę. Po niej odwraca się i znów można biec.

**[18. Napięcie i oddech](#m18)**<br>
Okresy obserwacji przeplatają się z ruchem. Pod koniec maleje czas spokoju.

**[20. Współdziałające zasady](#m20)**<br>
Ciężar wpływa na hamowanie i hałas. Pchnięcie w światło może skończyć się utratą ładunku, który ktoś inny podniesie.

### Częściowo

**[2. Zabrać pulę czy grać dalej](#m2)**<br>
Można wrócić z jedną skrzynią lub zabrać do trzech. Wpadka odbiera niesiony ładunek. Wypłata jest liniowa i wymaga powrotu.

### Brak potwierdzenia

[3. Mnożnik serii](#m3) · [4. Idealny moment](#m4) · [5. Jedna z trzech](#m5) · [6. Synergia](#m6) · [7. Wzajemne kontry](#m7) · [8. Jeden zasób, dwa użycia](#m8) · [10. Chwilowa przewaga](#m10) · [11. Szansa na odrobienie straty](#m11) · [12. Kurcząca się przestrzeń](#m12) · [13. Ile zabrakło](#m13) · [14. Natychmiastowa powtórka](#m14) · [15. Niespodziewana nagroda](#m15) · [16. Wyścig z własnym rekordem](#m16) · [17. Ukryty skrót](#m17) · [19. Narzędzia otwierające świat](#m19)

[↑ Wybierz grę](#gry) · [Mechaniki](#mechaniki)

<a name="gra-liar"></a>

## Kłamca

**Czas partii z botami**<br>
5 graczy · 2 min 03 s<br>
6 graczy · 2 min 02 s<br>
8 graczy · 2 min 00 s

### Działa

**[1. Ryzyko i nagroda](#m1)**<br>
Prawdziwa karta daje 1 punkt, przemycone kłamstwo 2. Kontrola ryzykuje karę po obu stronach.

**[20. Współdziałające zasady](#m20)**<br>
Kopnięcie może ujawnić informację o zagraniu tuż przed sprawdzeniem i zmienić decyzję rywala.

### Częściowo

**[2. Zabrać pulę czy grać dalej](#m2)**<br>
Kolejne ruchy zwiększają ryzyko, ale sprawdzenie usuwa z rozliczenia złapany ruch, a nie całą wcześniejszą pulę.

**[8. Jeden zasób, dwa użycia](#m8)**<br>
Ograniczony kopniak odkrywa kartę na stole albo w ręce. Sposób użycia zależy od sytuacji, nie od osobnego wyboru trybu.

**[18. Napięcie i oddech](#m18)**<br>
Deklaracje przeplatają się ze sprawdzaniem i rozliczeniem. Kolejność zależy od decyzji przy stole.

### Brak potwierdzenia

[3. Mnożnik serii](#m3) · [4. Idealny moment](#m4) · [5. Jedna z trzech](#m5) · [6. Synergia](#m6) · [7. Wzajemne kontry](#m7) · [9. Zapowiedź zagrożenia](#m9) · [10. Chwilowa przewaga](#m10) · [11. Szansa na odrobienie straty](#m11) · [12. Kurcząca się przestrzeń](#m12) · [13. Ile zabrakło](#m13) · [14. Natychmiastowa powtórka](#m14) · [15. Niespodziewana nagroda](#m15) · [16. Wyścig z własnym rekordem](#m16) · [17. Ukryty skrót](#m17) · [19. Narzędzia otwierające świat](#m19)

[↑ Wybierz grę](#gry) · [Mechaniki](#mechaniki)

<a name="gra-bomb"></a>

## Rozbrajanie bomby

**Czas partii z botami**<br>
5 graczy · 2 min 30 s<br>
6 graczy · 2 min 30 s<br>
8 graczy · 2 min 30 s

### Pomysły do testu

**[13. Ile zabrakło](#m13)**<br>
Po wybuchu pokaż, ile klapek było gotowych i która czynność kosztowała ostatnie sekundy.

### Działa

**[8. Jeden zasób, dwa użycia](#m8)**<br>
Za zamknięcie klapki dostajesz ładunek. Ten sam zapas opłaca zabranie czasu, wyrwanie strony lub zaciemnienie.

**[20. Współdziałające zasady](#m20)**<br>
Utrata czasu zmienia cyfrę zegara potrzebną do przycisku. Wyrwanie strony oddziałuje z tym, co czyta rywal.

### Częściowo

**[4. Idealny moment](#m4)**<br>
Przycisk sprawdza cyfrę na zegarze. Nie ma lepszej wypłaty za trafienie w środek okna.

**[9. Zapowiedź zagrożenia](#m9)**<br>
Zegar uprzedza o wybuchu, ale psikusy zmieniają stan rywala bez wcześniejszego zamachu.

**[14. Natychmiastowa powtórka](#m14)**<br>
Po pomyłce blokada trwa 2,5 s, po wybuchu czeka się 5,5 s. Obie sytuacje trwają dłużej niż sekunda.

**[18. Napięcie i oddech](#m18)**<br>
Kolejne bomby mają więcej klapek lub mniej czasu. Oczekiwanie na następną to krótka pauza.

### Brak potwierdzenia

[1. Ryzyko i nagroda](#m1) · [2. Zabrać pulę czy grać dalej](#m2) · [3. Mnożnik serii](#m3) · [5. Jedna z trzech](#m5) · [6. Synergia](#m6) · [7. Wzajemne kontry](#m7) · [10. Chwilowa przewaga](#m10) · [11. Szansa na odrobienie straty](#m11) · [12. Kurcząca się przestrzeń](#m12) · [15. Niespodziewana nagroda](#m15) · [16. Wyścig z własnym rekordem](#m16) · [17. Ukryty skrót](#m17) · [19. Narzędzia otwierające świat](#m19)

[↑ Wybierz grę](#gry) · [Mechaniki](#mechaniki)

<a name="gra-planes"></a>

## Dwupłatowce

**Czas partii z botami**<br>
5 graczy · 1 min 44 s<br>
6 graczy · 1 min 44 s<br>
8 graczy · 1 min 44 s

### Pomysły do testu

**[9. Zapowiedź zagrożenia](#m9)**<br>
Sprawdź sygnał kierunku nadlatującej serii spoza ekranu. Nie zdradzaj położenia każdego przeciwnika.

### Działa

**[1. Ryzyko i nagroda](#m1)**<br>
Można przedłużyć ostrzał kosztem celności i ryzyka zacięcia. Lot nisko nad pasem umożliwia naprawę.

**[20. Współdziałające zasady](#m20)**<br>
Utrata skrzydła wpływa na lot. Przelot nad pasem przywraca część, a wrak nadal może trafić przeciwnika.

### Częściowo

**[7. Wzajemne kontry](#m7)**<br>
Beczka daje możliwość uniku kosztem strzelania. To pojedyncza odpowiedź, bez pętli wzajemnych kontr.

**[10. Chwilowa przewaga](#m10)**<br>
Po zestrzeleniu wrak może jeszcze staranować rywala. Jest odwrócenie roli, ale bez dominacji i powrotu do zwykłego lotu tym samym samolotem.

### Brak potwierdzenia

[2. Zabrać pulę czy grać dalej](#m2) · [3. Mnożnik serii](#m3) · [4. Idealny moment](#m4) · [5. Jedna z trzech](#m5) · [6. Synergia](#m6) · [8. Jeden zasób, dwa użycia](#m8) · [11. Szansa na odrobienie straty](#m11) · [12. Kurcząca się przestrzeń](#m12) · [13. Ile zabrakło](#m13) · [14. Natychmiastowa powtórka](#m14) · [15. Niespodziewana nagroda](#m15) · [16. Wyścig z własnym rekordem](#m16) · [17. Ukryty skrót](#m17) · [18. Napięcie i oddech](#m18) · [19. Narzędzia otwierające świat](#m19)

[↑ Wybierz grę](#gry) · [Mechaniki](#mechaniki)

<a name="gra-heroes"></a>

## Nadgenerałowie

**Czas partii z botami**<br>
5 graczy · 2 min 48 s<br>
6 graczy · 2 min 46 s<br>
8 graczy · 2 min 48 s

### Pomysły do testu

**[12. Kurcząca się przestrzeń](#m12)**<br>
Wariant testowy na końcówkę drugiej połowy może zbliżyć walczących. Najpierw zmierz czas bez kontaktu.

### Działa

**[1. Ryzyko i nagroda](#m1)**<br>
Ładowanie ciężkiego ciosu spowalnia. Daje większe obrażenia i odrzut, ale pudło wystawia na kontrę.

**[5. Jedna z trzech](#m5)**<br>
Przed połową są trzy oferty, po jednej z każdej grupy. Wybór zmienia moc i sposób walki.

**[6. Synergia](#m6)**<br>
Atak Kombinatora w plecy po użyciu niewidzialności łączy mnożnik 1,35 z mnożnikiem 1,75. Współczynnik przed zaokrągleniem wynosi 2,3625.

**[10. Chwilowa przewaga](#m10)**<br>
Kolos na 330 kroków zwiększa rozmiar i obrażenia. Wskaźnik pokazuje pozostały czas.

**[20. Współdziałające zasady](#m20)**<br>
Odrzut, burzenie ścian i punkty za przebite budynki nagradzają ustawienie przeciwnika względem miasta.

### Częściowo

**[3. Mnożnik serii](#m3)**<br>
Połączone w czasie trafienia dają mocniejszy trzeci cios. Brak rosnącego mnożnika i odnawianego paska punktów.

**[7. Wzajemne kontry](#m7)**<br>
Trzy gatunki mają różne przewagi. Obrażenia zależą od ustawienia i stylu, bez reguły, że jeden gatunek zawsze kontruje drugi.

**[9. Zapowiedź zagrożenia](#m9)**<br>
Część mocy ma zamach różnej długości. Nie potwierdzono odrębnego sygnału i czasu odpowiedzi dla każdego ataku.

**[18. Napięcie i oddech](#m18)**<br>
Dwie połowy rozdziela odpoczynek i wybór kolejnej mocy. Druga połowa nie musi być trudniejsza.

### Brak potwierdzenia

[2. Zabrać pulę czy grać dalej](#m2) · [4. Idealny moment](#m4) · [8. Jeden zasób, dwa użycia](#m8) · [11. Szansa na odrobienie straty](#m11) · [13. Ile zabrakło](#m13) · [14. Natychmiastowa powtórka](#m14) · [15. Niespodziewana nagroda](#m15) · [16. Wyścig z własnym rekordem](#m16) · [17. Ukryty skrót](#m17) · [19. Narzędzia otwierające świat](#m19)

[↑ Wybierz grę](#gry) · [Mechaniki](#mechaniki)

<a name="gra-nail"></a>

## Ostatni gwóźdź

**Czas partii z botami**<br>
5 graczy · 1 min 43 s<br>
6 graczy · 1 min 45 s<br>
8 graczy · 1 min 41 s

### Działa

**[13. Ile zabrakło](#m13)**<br>
Przy pukaniu widać kierunek pomyłki i wynik czasowy. Tabela zawiera najlepszy czas, ale nie jest to rekord odchylenia dla każdego wzoru.

**[14. Natychmiastowa powtórka](#m14)**<br>
Przy skrzywionym gwoździu można ponowić niecelne uderzenie po 340 ms. Falstart to inna sytuacja.

**[18. Napięcie i oddech](#m18)**<br>
Każda próba ma przygotowanie, sygnał i wynik. Ostatni gwóźdź liczy się podwójnie.

### Częściowo

**[1. Ryzyko i nagroda](#m1)**<br>
Próba przewidzenia sygnału może skończyć się karą za falstart. Szybka prawidłowa reakcja daje wyższe miejsce.

**[4. Idealny moment](#m4)**<br>
Przy pukaniu odchylenie poniżej 10 ms daje specjalny komunikat. Punkty zależą od miejsca, nie od osobnego bonusu za ten próg.

**[9. Zapowiedź zagrożenia](#m9)**<br>
Chwila puszczenia, rytm pukania i ponowne poprawianie gwoździa wyznaczają moment działania oraz zagrożenia.

### Brak potwierdzenia

[2. Zabrać pulę czy grać dalej](#m2) · [3. Mnożnik serii](#m3) · [5. Jedna z trzech](#m5) · [6. Synergia](#m6) · [7. Wzajemne kontry](#m7) · [8. Jeden zasób, dwa użycia](#m8) · [10. Chwilowa przewaga](#m10) · [11. Szansa na odrobienie straty](#m11) · [12. Kurcząca się przestrzeń](#m12) · [15. Niespodziewana nagroda](#m15) · [16. Wyścig z własnym rekordem](#m16) · [17. Ukryty skrót](#m17) · [19. Narzędzia otwierające świat](#m19) · [20. Współdziałające zasady](#m20)

[↑ Wybierz grę](#gry) · [Mechaniki](#mechaniki)

<a name="gra-golf"></a>

## Golf armatni

**Czas partii z botami**<br>
5 graczy · 1 min 58 s<br>
6 graczy · 1 min 37 s<br>
8 graczy · 1 min 40 s

### Pomysły do testu

**[11. Szansa na odrobienie straty](#m11)**<br>
Z dołka można utrudniać lot następnemu. Porównaj końcówki z ostrzałem i bez niego. Ochrona po trafieniu nie zależy od straty do lidera.

**[13. Ile zabrakło](#m13)**<br>
Po wypadnięciu przywracana jest pozycja armaty. Warto zapamiętać miejsce pudła i podać kierunek oraz dystans do celu sprzed cofnięcia.

### Działa

**[14. Natychmiastowa powtórka](#m14)**<br>
Po wyjściu poza pole powrót do poprzedniej armaty zajmuje 40 kroków, czyli 0,67 s. Ponowne ładowanie prochu trwa dodatkowo.

**[20. Współdziałające zasady](#m20)**<br>
Wiatr zmienia punkt lądowania. Trafienie w minę, poślizg na lodzie albo zderzenie w powietrzu wpływa na dalszy tor.

### Częściowo

**[1. Ryzyko i nagroda](#m1)**<br>
As daje +2, więc można celować od razu we flagę lub rozbić trasę na etapy. Nie ma podanej przed strzałem stawki za konkretną drogę.

**[9. Zapowiedź zagrożenia](#m9)**<br>
Ruch bramy, łopat i pociągu widać. Cel ostrzału z góry nie otrzymuje osobnej zapowiedzi przed trafieniem.

**[17. Ukryty skrót](#m17)**<br>
Mina może wydłużyć lot i pozwolić pominąć etap. Nie potwierdzono ukrytej trasy z mierzalną oszczędnością.

**[18. Napięcie i oddech](#m18)**<br>
Trzy dołki mają odliczanie i krótszą końcówkę. Losowa kolejność nie gwarantuje najmocniejszego finału.

### Brak potwierdzenia

**[12. Kurcząca się przestrzeń](#m12)**<br>
Zegar skraca się po ukończeniu dołka przez połowę stawki. Wielkość bezpiecznego terenu się nie zmienia.

[2. Zabrać pulę czy grać dalej](#m2) · [3. Mnożnik serii](#m3) · [4. Idealny moment](#m4) · [5. Jedna z trzech](#m5) · [6. Synergia](#m6) · [7. Wzajemne kontry](#m7) · [8. Jeden zasób, dwa użycia](#m8) · [10. Chwilowa przewaga](#m10) · [15. Niespodziewana nagroda](#m15) · [16. Wyścig z własnym rekordem](#m16) · [19. Narzędzia otwierające świat](#m19)

[↑ Wybierz grę](#gry) · [Mechaniki](#mechaniki)

<a name="gra-junk"></a>

## Chowany w graty

**Czas partii z botami**<br>
5 graczy · 3 min 41 s<br>
6 graczy · 5 min 17 s<br>
8 graczy · 6 min 44 s

### Działa

**[1. Ryzyko i nagroda](#m1)**<br>
Schowany może czekać bezpieczniej albo zagwizdać blisko szukającego za dodatkowy punkt, zdradzając pozycję.

**[18. Napięcie i oddech](#m18)**<br>
Ukrywanie, szukanie i odsłonięcie tworzą cykl. Pod koniec polowania hałasy pojawiają się częściej.

**[20. Współdziałające zasady](#m20)**<br>
Znaleziony może kopnąć przedmiot lub ukrytego gracza i dostać punkt, jeśli szukający w to strzeli.

### Częściowo

**[9. Zapowiedź zagrożenia](#m9)**<br>
Dźwięki ujawniają kryjówki coraz częściej pod koniec. To wskazówka dla szukającego, bez zapowiedzi samego strzału.

### Brak potwierdzenia

**[12. Kurcząca się przestrzeń](#m12)**<br>
Znikają trafione graty, lecz nie ma zapowiedzianej, kurczącej się bezpiecznej strefy.

[2. Zabrać pulę czy grać dalej](#m2) · [3. Mnożnik serii](#m3) · [4. Idealny moment](#m4) · [5. Jedna z trzech](#m5) · [6. Synergia](#m6) · [7. Wzajemne kontry](#m7) · [8. Jeden zasób, dwa użycia](#m8) · [10. Chwilowa przewaga](#m10) · [11. Szansa na odrobienie straty](#m11) · [13. Ile zabrakło](#m13) · [14. Natychmiastowa powtórka](#m14) · [15. Niespodziewana nagroda](#m15) · [16. Wyścig z własnym rekordem](#m16) · [17. Ukryty skrót](#m17) · [19. Narzędzia otwierające świat](#m19)

[↑ Wybierz grę](#gry) · [Mechaniki](#mechaniki)

## Pomiary

W kodzie wersji 9ad05f5 sprawdziłem zasady, dane i wybrane sygnały pokazywane graczowi. Oceniam rdzeń mechaniki w konkretnej sytuacji. Liczby z plansz to przykłady do strojenia. Ocena nie mówi, czy gracz zauważył sygnał ani czy gra sprawia mu przyjemność.

Brak potwierdzenia nie oznacza, że trzeba coś dodać. Mechaniki należy dobierać do gry.

78 partii, po jednej dla 5, 6 i 8 zwykłych botów w każdej minigrze. Każda osiągnęła stan końcowy i zwróciła miejsce dla wszystkich graczy, w tym co najmniej jedno pierwsze. Czasy obejmują fazy symulacji od startu do końca, bez menu i ładowania. To pojedyncze obserwacje, bez pomiaru średniej ani testu z ludźmi.

Dla n graczy ziarno partii to 101 × n + 7, ziarno bota i to ziarno partii + 300 + i, od i = 0. Boty na poziomie normal. Rozkazy przechodzą przez pack i unpack, potem step w tempie 60 kroków na sekundę. Limit bezpieczeństwa 450 s. Czasy zaokrąglono do sekundy.

W próbie z ośmioma botami Rajd osiągnął mnożnik ×5 i 176 razy zapisał pulę. W VIP-ie zarejestrowano 16 rzutów i 6 podłożeń tortu. W Golfie było 17 przesunięć flagi i 6 prób ostrzału, wszystkie niecelne. To powód do sprawdzenia, jak gracze korzystają z celownika. Z jednej rozgrywki nie można wyciągnąć wniosku o skuteczności ostrzału.

Podział czasu w Chowanym wynika z [długości faz](https://github.com/doubbtx/gra/blob/9ad05f58703e6d981b813aefa087194076a1ba35/src/junk/data/rules.ts#L6) i [zmiany szukającego](https://github.com/doubbtx/gra/blob/9ad05f58703e6d981b813aefa087194076a1ba35/src/junk/sim/junk.ts#L85). Wcześniejsze znalezienie wszystkich może skrócić rundę. Punkt odniesienia projektu to [około 90 s](MINIGAME.md).

### Dodatkowe próby w kontrolowanych warunkach

- Rajd. Przy identycznym pojeździe ostatni na drodze ładował sprzęt 1,5 raza szybciej niż pierwszy. Po wygaśnięciu serii symulacja sama zapisała 100 × 2 = 200 punktów bez ruchu gracza.
- Nadgenerałowie. W 160 ofertach startowych z 20 różnych losowań każda miała po jednej mocy z trzech grup.
- Tor pułapek. Dla siedmiu typów sprawdziłem ostatni krok ostrzegania i pierwszy krok działania.
- Golf armatni. Po wyjściu poza pole, przy stale trzymanym przycisku, proch zaczął się ponownie ładować po 40 krokach. Powrót do sterowania trwał około 0,67 s.

## Przy kolejnej minigrze

1. Wskaż główną decyzję gracza i dwie lub trzy pasujące do niej mechaniki. Opisz, co gracz widzi przed decyzją, ile ryzykuje i skąd zna wynik.
2. Sprawdź złą próbę, ostatnie miejsce i ostatnie sekundy tak samo jak wygraną. Zmierz czas do następnej sensownej decyzji.
3. Porównaj rozgrywkę z mechaniką i bez niej w tym samym układzie. Użyj botów do pomiaru, a ludzi do oceny czytelności i zabawy.
4. Zaktualizuj wiersz gry, liczby i uzasadnienie wraz z odnośnikiem do kodu. Pomysły do testu nie stanowią zatwierdzonej kolejki.

[↑ Wybierz grę](#gry)
