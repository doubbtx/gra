# Wygląd i humor

## Grafika

Styl jest wybrany: kanciaste bryły 3D (low poly), mocne światło i cień, przesadzone proporcje. Leży między realizmem a kreskówką.

- Ściany brył są gładkie i jednokolorowe, a każda ma trochę inny odcień. Obrazków na bryłach nie ma, poza napisami na szyldach.
- Światło jest ciepłe z jednej strony i chłodne z drugiej, dzięki temu bryły są czytelne także w cieniu.
- Jeden nabój dzieje się o zachodzie słońca w polskiej jednostce wojskowej: koszary z lamperią, trylinka, betonowy płot, budka wartownika, garaże, bloki na horyzoncie.
- Żarty są też w scenografii: na szyldach, skrzyniach i pomniku, gdzie zamiast czołgu stoi kajak.
- Ozdoba, przez którą można przejść, nie stoi na placu. Wszystko, co wygląda na przeszkodę, nią jest.
- Generała poznaje się po czapce, zanim widać jego twarz. Kształt czapki odróżnia graczy bez pomocy koloru.
- Z daleka widać dwie rzeczy: jak wysoki jest stos czapek i czy ktoś ma nabój.
- Każda minigra ma inne miejsce, porę dnia i kolory, ale ten sam styl brył, te same postacie, czapki, kroje pisma i pasek z wynikami.

## Humor

- Żart wychodzi z zasad gry. Każdy ma jeden nabój, bo na tyle wystarczyło z przetargu.
- Śmiejemy się z instytucji: przetargów, kwatermistrzów, defilad, emerytur, grochówki.
- Każdy generał to jeden stereotyp (`generals.ts`) i klnie po swojemu (`voices.ts`).
- Kwestie brzmią jak mowa, nie jak hasło. Autor gry ocenił około 280 z nich i wzory poniżej są z tych ocen. Nowe dobieramy sami, ale tylko w tym stylu.
- Śmieszy rezygnacja i niedopowiedzenie: „A, no tak. Pusty.”, „Dobra, który to był?”, „Pierdolę, niech leży. Nie schylam się.”. Śmieszy też konkret, który pasuje tylko do tego generała: „Kurwa, a już miałem na niego kupca.”.
- Nie śmieszy jęczenie („Czemu zawsze, kurwa, ja?”), wrzask z bólu („Ała! Pojebało cię?!”), „kurwa” wciśnięta w środek zwykłego zdania ani tłumaczenie żartu („Bo mi się rękaw, kurwa, podwinął!”).
- Szyldy działają, gdy są krótkie i suche: „BUTY, same lewe”, „REMONT, od 1974”. Żarty o czołgach i kajakach z przetargu odpadły.
- Śmierć jest sprawą biurową: zwolnienie lekarskie, zwrot butów, rachunek za nabój. Trumny i pogrzeby odpadły.
- Nie używamy prawdziwych osób, prawdziwych katastrof ani wyzwisk za pochodzenie, wiarę czy orientację.
- Kwestia w dymku ma najwyżej 44 znaki, bo czyta się ją w biegu.
- Instrukcje są zawsze jasne. Żart może stać obok, ale ich nie zastępuje.

## Dźwięk

- Efekty powstają w przeglądarce, bez plików (`synth.ts`). Słychać, z której strony i z jak daleka dobiegają, a plac ma pogłos.
- Trafienie to dwa dźwięki: głuche uderzenie i metaliczne „bonk” hełmu. Ma śmieszyć, nie boleć.
- Generałowie mówią nagranymi głosami, każdy swoim. Nagrania robi model VoxCPM2 (licencja Apache 2.0) na podstawie opisu postaci. Głosy są wymyślone i nie naśladują żadnej prawdziwej osoby, tego pilnujemy też przy nowych.
- Naraz słychać najwyżej dwa cudze głosy. Własny generał ma pierwszeństwo.
- Generał mówi tylko to, co ma nagrane, więc dymek i głos zawsze się zgadzają.

## Obsługa

- Od linku do gry mija mniej niż minuta. Bez konta i instalacji.
- Sam kolor nigdy nie niesie informacji. Towarzyszy mu kształt albo tekst.
- Gra ma być płynna na przeciętnym laptopie. Na słabszym sama zmniejsza rozdzielczość.
- Przy włączonym w systemie ograniczeniu ruchu znikają kołysanie kamery i smugi.
