# Konzept – Portfolio Leo Pfyl

> Arbeitsstand: 21.10.2026 · Abgabe: Januar 2027

## Idee in einem Satz

Die Webseite ist **ein Skizzenbuch, das lebt**: liniertes Papier, eingeklebte Arbeiten, Kritzeleien am Rand – und alles bewegt sich, als würde es gerade gezeichnet.

## Look

| | |
|---|---|
| **Papier** | kariert, wie ein Mathe-Heft, mit **rotem Randstrich** links |
| **Farben** | Schwarz (Tusche) + Weiss (Papier) + **Rot** als Akzent (wie ein Korrekturstift) |
| **Linien** | leicht „zitternd“ (Line Boil), damit alles gezeichnet und lebendig wirkt |
| **Schrift** | Titel in **Leos eigener Handschrift** (eigene Schrift), Fliesstext in einer gut lesbaren Schrift |
| **Tonalität** | locker und witzig, Du-Form |
| **Sprache** | nur Deutsch |
| **Fokus** | Desktop zuerst, Handy funktioniert aber auch |

## Buch-Gefühl (Mix aus Buch und Scrollen)

- **Cover:** Beim ersten Besuch liegt ein geschlossenes Skizzenbuch da. Der Umschlag klappt auf.
- **Register-Laschen rechts:** schräge Zettel mit Karton-Textur, ohne Rand, mit viel Abstand, die zwischen sichtbaren Seiten herausragen; die Lasche der offenen Seite klebt auf der vordersten Seite – das ist die Navigation. Klick = blättert dorthin.
- **Übergänge:** Beim Seitenwechsel malt ein roter Kritzelstrich den Bildschirm voll und gibt die neue Seite frei – wie Umblättern.
- **Dazwischen** wird ganz normal gescrollt.

### Register-Laschen (Arbeitstitel – Texte schreibt Leo)

| Lasche | führt zu |
|---|---|
| **Start** | Startseite |
| **Werke** | alle Projekte |
| **Ich** | Über mich |
| **Kontakt** | Instagram und LinkedIn |

## Seiten (kein Onepager)

| Lasche | Seite | Inhalt |
|---|---|---|
| **Start** | `index.html` | Cover klappt auf → „Leo Pfyl“ zeichnet sich selbst → Daumenkino „Nase“ → **„Frisch aus dem Heft“**: die drei neusten Arbeiten als Collage (schräg, mit mindestens zwei Klebestreifen an den Ecken) → zeigende Figur + „Zeig mir alles“ |
| **Werke** | `projekte.html` | alle Projekte, Filter nach Kategorie |
| **Ich** | `ich.html` | **„Das bin ich (in echt)“**: Foto, Text, Hallo-Figur, die winkt |
| **Kontakt** | `post.html` | Daumenkino „Glas“ → **„Hier findest du mich“**: Instagram und LinkedIn (keine Mail, kein Formular) |

Auf jeder Seite: **Footer** mit der zeichnenden Figur.

## Projekte-Seite („Werke“)

- Alle ca. 15 Projekte, **in Reihen, aber leicht schief eingeklebt** (Klebestreifen)
- Unter jedem Projekt eine **handschriftliche Notiz** als Titel
- **Filter** als handgezeichnete Tabs: Alles · Animation · Illustration · Grafik · Web (Figma)
- Hover: Karte richtet sich gerade, hebt sich leicht an; bei Animationen startet die Vorschau

## Projekt-Detailseite

- Titel, Jahr, Kategorie, Beschreibung, Tools, Auftraggeber (falls vorhanden)
- Grosse Bilder / Videos
- **Skizzen aus dem Entstehungsprozess**
- Weiter zum nächsten Projekt (mit Übergang)

## Bewegung im Skizzenbuch

- Bilder werden beim Scrollen **hingeklebt** (fallen leicht schräg aufs Papier, Klebestreifen klatscht drauf)
- **Kritzeleien am Rand** zeichnen sich beim Scrollen selbst: rote Pfeile, Kreise, Unterstreichungen, Sternchen
- Papierschnipsel bewegen sich unterschiedlich schnell (Tiefe)
- Buttons: gezeichnete, leicht schiefe Umrandung, beim Hover **schraffiert ausgemalt**
- Links: Unterstreichung **zeichnet sich live** beim Hover
- **3 Daumenkinos** aus bestehenden Procreate-Animationen (Platzierung je nach Inhalt)
- Normaler Mauszeiger (kein Bleistift)

## Fehlerseite (404)

Die zeichnende Figur: „Diese Seite gibt’s noch nicht – ich zeichne sie gerade.“

## CMS (kommt, wenn die Seite steht)

- `leopfyl.ch/admin`, geschützt mit Login
- Projekte hinzufügen, bearbeiten, löschen, Reihenfolge ändern
- Felder: Titel, Notiz, Kategorie, Jahr, Beschreibung, Tools, Auftraggeber, Titelbild, Bilder/Videos, Prozess-Skizzen, Reihenfolge (die ersten erscheinen auf der Startseite)
- Bis das CMS steht, liegen die Projekte in einer eigenen Datendatei – das CMS übernimmt später genau diese Daten

## Technik

| Teil | Technik |
|---|---|
| Seite | HTML, CSS, JavaScript |
| Animationen | GSAP (inkl. ScrollTrigger) |
| CMS | PHP + MySQL (läuft auf Hostpoint) |
| Versionierung | Git, Commit & Push mit **GitHub Desktop** |
| Hochladen | GitHub Action lädt bei jedem Push automatisch per SFTP auf Hostpoint |
| Sicherheit | Zugangsdaten nur als GitHub Secrets bzw. in Config-Dateien ausserhalb des Repos, Passwort nur als Hash |

## Vorerst nicht

- Geräusche (im Hinterkopf behalten: Papierrascheln, Stiftkratzen – mit Aus-Knopf)
- Englische Version
