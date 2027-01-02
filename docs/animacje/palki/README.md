# Łap pałki

Ruchy są w `src/palki/ui/poses.ts`, a wpina je `paint` w `src/palki/ui/world.ts`. Zasad nie ruszają. Na stronie prób (`/ruchy/`) mają siedem przycisków, od „Czeka z pałkami” do „Granat w dłoni”.

![Skok, chwyt z boku, szpagat, kolana, pudło, granat](palki.webp)

- **Dłoń jest u celu w ticku kliknięcia.** Skok, szpagat i klęk doganiają ją przez następne trzy ticki.
- **Złapane pałki** trzyma pod pachą wolnej ręki, więc przy chwycie drugą dłonią przekłada cały pęk. Od trzech zaczynają mu się zsuwać. Do beczki wyrzuca je dopiero po serii.
- **Granat** wybucha w widoku 24 ticki (`FUSE`) po złapaniu: duma, spojrzenie w dół, huk. Zasady ogłuszają i odejmują punkty od razu. Kto zmienia dźwięk, niech opóźni wybuch o tyle samo.
- **Palce** wszystkich dłoni to jedna bryła (`fingers`), a pałki pod pachą rysuje ta sama co wiszące (`things`).
- **Mniej ruchu:** palce i pałki stoją, a zostaje tylko skok po to, co wysoko.
