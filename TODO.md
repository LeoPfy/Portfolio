# Was noch fehlt

> Stand: 12.12.2026 · Design: Comicheft / Pop-Art · Abgabe: Januar 2027
> Erledigtes abhaken: `[ ]` → `[x]`

## Von Leo (braucht Zeichnungen, Texte oder Entscheide)

- [ ] **Feedback zum Comic-Design** (Farben, Cover, Laschen, Panels)
- [ ] **Comic-Elemente selber zeichnen** (optional, ersetzt die Code-Versionen): Sprechblasen, Zackenexplosion für Soundwörter, Soundwörter als Lettering, Erzähl-Kasten → PNG transparent
- [ ] **Mauszeiger-Design:** Wie soll der eigene Mauszeiger aussehen? Selber zeichnen → PNG transparent, ca. 128 × 128 px
- [ ] **Echte Projekte (ca. 15)** in `zeichnungen/projekte/`, pro Projekt:
  - Titelbild (JPG/PNG, min. 1600 px lang), weitere Bilder und/oder Video (MP4), Prozess-Skizzen
  - Titel, kurze Notiz, Jahr, Kategorie (Animation · Plakate · Illustration · Web), Beschreibung, Tools, Auftraggeber
  - welche 5–6 auf der Startseite („Frisch gedruckt!“) stehen sollen
- [ ] **Animations-Vorschau beim Hover:** pro Animation ein kurzes MP4 (Loop, 3–5 Sek., ohne Ton)
- [ ] **Texte:** „Über mich“ (grauer Platzhalter), Sprechblasen-Texte nach Wunsch
- [ ] **Eigene Handschrift-Schrift** (optional): Vorlage ausfüllen

## Von Claude

- [ ] Feedback einarbeiten
- [ ] **Eigener Mauszeiger** einbauen, sobald das Design steht
- [ ] **Online stellen:** GitHub Action lädt bei jedem Push per SFTP auf Hostpoint (`www/leopfyl.ch`); Leo trägt die Zugangsdaten als GitHub Secrets ein
- [ ] **Echte Projekte** aufbereiten (`tools/bilder-aufbereiten.ps1`) und in `data/projekte.json` eintragen
- [ ] **Animations-Vorschau beim Hover** einbauen
- [ ] **Handy-Ansicht** gründlich testen und verbessern
- [ ] **CMS** unter `leopfyl.ch/admin` (PHP + MySQL, Login, Projekte hinzufügen/bearbeiten/sortieren, Bilder hochladen)
- [ ] **Feinschliff:** Ladezeiten, Suchmaschinen-Infos, Barrierefreiheit
- [ ] **Dokumentation** für den Leistungsnachweis

## Erledigt

- [x] WordPress, alte Datenbank und altes Repo gelöscht
- [x] Repo mit GitHub Desktop, Bilder-Skript, Konzept
- [x] Skizzenbuch-Version gesichert (ZIP + Git-Verlauf)
- [x] Comic-Design: Cover, Splash mit Schriftzug, „Frisch gedruckt!“, „Das bin ich!“, „Bleib dran!“
- [x] Projekte-Seite mit Filter, Projekt-Detailseite im Comic-Stil
- [x] Unordentliche Register-Laschen, winkende Figuren, Tusche-Spur

## Verworfen

- Skizzenbuch-Look (liniertes Papier, Wäscheleine, Daumenkino, Line Boil)
- Kontaktformular und Mail-Adresse (nur noch Socials)
- 404-Seite, Kritzel-Übergang, Bleistift als Mauszeiger
- Geräusche und englische Version (vorerst)
