# Konzept – Portfolio Leo Pfyl

> Arbeitsstand: 12.12.2026 · Abgabe: Januar 2027
> Vorherige Version („Skizzenbuch“) gesichert unter `C:\Users\leopf\GitHub\Sicherungen\Portfolio-Skizzenbuch-Version-2026-12-12.zip`

## Idee in einem Satz

Die Webseite ist **ein Comicheft im Pop-Art-Stil**: Ausgabe Nr. 1, mit Cover, Panels, Sprechblasen, Soundwörtern und Rasterpunkten – Leos Figuren sind die Helden.

## Look (klassische Pop-Art, Roy Lichtenstein)

| | |
|---|---|
| **Farben** | Rot `#e4252a`, Gelb `#ffd400`, Blau `#1c8fe3`, Schwarz, Weiss, leicht vergilbtes Comicpapier |
| **Rasterpunkte** | Ben-Day-Dots auf Hintergründen, Panels und Foto |
| **Konturen** | dicke schwarze Linien, harte Schatten ohne Unschärfe |
| **Schriften** | Titel: Bangers (Comic-Lettering) · Sprechblasen/Kästen: Comic Neue · Text: Karla – später evtl. Leos Handschrift |
| **Doodles** | Leos Doodles in Druckfarben eingefärbt |
| **Tonalität** | locker und witzig, Du-Form, nur Deutsch |

## Comic-Bausteine

- **Panel** – Bild mit dicker Kontur und hartem Schatten
- **Erzähl-Kasten** – gelbes Kästchen („Inzwischen, im Atelier …“)
- **Sprechblase** – mit Zipfel
- **Soundwort** – Zackenexplosion (POW!, ZACK!, WOW!)
- **Comic-Seite** – Raster mit Panels in verschiedenen Grössen

Vorerst im Code gebaut – später evtl. durch Leos Zeichnungen ersetzt.

## Aufbau

| Bereich | Als Comic |
|---|---|
| **Cover** | beim ersten Besuch: Heft-Cover mit Logo „LEO PFYL“, Nr. 1, Preis, Barcode, „NEU!“, winkende Figur – klappt auf |
| **Vorne** | Splash-Panel: Name zeichnet sich selbst auf einer gelben Explosion, Figur mit Sprechblase „Hoi! Ich bin Leo.“ |
| **Frisch gedruckt!** | die Lieblingsprojekte als Comic-Seite; zeigende Figur + Knopf „Alles Zeug ansehen!“ |
| **Das bin ich!** | Foto mit Rasterpunkten, Text im Panel, gezeichnete Figur mit Sprechblase (winkt) |
| **Bleib dran!** | Sprechblase + Instagram (@pfyyl) und LinkedIn – keine Mail |
| **Zeug** (eigene Seite) | alle Projekte als Comic-Seite, Filter nach Kategorie |
| **Projekt** (eigene Seite) | Titel, Infos, grosses Panel, Beschreibung als Erzähl-Kasten, Galerie, „Hinter den Kulissen“, „Fortsetzung: …“ |

## Navigation

Register-Laschen rechts, **unordentlich ins Heft gesteckt**: jede mit eigener Form, Farbe, Schräglage und Tiefe. Aktive Lasche steht weiter heraus.

## Bewegung

- Cover klappt auf, Name zeichnet sich selbst
- Panels, Titel und Sprechblasen **knallen beim Scrollen rein**
- Soundwörter und Doodles **ploppen auf**
- Projekt-Panel beim Hover: springt nach vorne, Schatten wächst, Soundwort erscheint
- Filter: Panels rutschen an neuen Platz
- Figuren winken (Hover, Antippen, einmal beim Hinscrollen)
- Tusche-Spur am Mauszeiger

## Technik

| Teil | Technik |
|---|---|
| Seite | HTML, CSS, JavaScript |
| Animationen | GSAP (ScrollTrigger, Flip) |
| Daten | `data/projekte.json` (später vom CMS gepflegt) |
| CMS | PHP + MySQL (läuft auf Hostpoint) – kommt, wenn die Seite steht |
| Versionierung | Git, Commit & Push mit **GitHub Desktop** |
| Hochladen | GitHub Action lädt bei jedem Push per SFTP auf Hostpoint |

## Verworfen

Skizzenbuch-Look (liniertes Papier, Wäscheleine, Daumenkino, Line Boil), Kritzel-Übergang, Kontaktformular und Mail-Link, 404-Seite, Geräusche, englische Version.
