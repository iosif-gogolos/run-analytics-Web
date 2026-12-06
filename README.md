# Run Analytics (Web)

Statisches Dashboard (HTML, CSS, JavaScript) für deine Laufdaten. Es läuft komplett im Browser und liest die Datei
`data/runs.csv` aus diesem Repository. Ein Build-Schritt oder Server ist nicht nötig.

## Auf GitHub Pages veröffentlichen
1. Neues Repository auf GitHub anlegen und den Inhalt dieses Ordners hochladen (Dateien im Repository-Wurzelverzeichnis, nicht in einem Unterordner).
2. *Settings → Pages → Build and deployment*: Source **Deploy from a branch**, Branch **main**, Ordner **/ (root)**.
3. Nach ein bis zwei Minuten ist die Seite unter `https://<dein-name>.github.io/<repo>/` erreichbar.

## CSV aktualisieren
`data/runs.csv` ersetzen (gleiche Spaltennamen, UTF-8) und committen. Die Seite lädt die Datei bei jedem Aufruf neu.
Zum schnellen Ausprobieren ohne Commit: oben auf **CSV laden** klicken (gilt nur bis zum Neuladen).

## Lokal ansehen
```
python3 -m http.server 8000
```
und `http://localhost:8000` öffnen. Ein Doppelklick auf `index.html` funktioniert nicht, weil Browser ES-Module und `fetch` über `file://` blockieren.

## Datenschutz
Auf einer öffentlichen GitHub-Pages-Seite ist auch die CSV öffentlich abrufbar – inklusive Spalten wie `injury_notes`, `general_notes` und `data_quality_notes`.
Entferne diese Spalten (oder die Inhalte) vor dem Veröffentlichen, oder nutze ein privates Repository (GitHub Pages für private Repositories braucht einen bezahlten GitHub-Plan).

## Spalten der CSV
`run_id, date, activity_type, location`, dazu je Quelle `polar_*`, `apple_*`, `komoot_*` sowie `temperature_c, humidity_pct, weather_description, hydration_l, fueling_notes, route_notes, injury_notes, general_notes, data_quality_notes`.
- `activity_type`: `run`, `indoor_run`, `walk`, `hike` (leer = Lauf)
- Zeiten als `mm:ss` oder `h:mm:ss`, Pace als `mm:ss` pro km, Datum als `YYYY-MM-DD`
- Fehlende Werte bleiben leer – sie erscheinen als „Keine Daten“ und werden nie als 0 gewertet.

## Was die Seite zeigt
Projektfortschritt (108 Läufe als Raster und Tortendiagramm), Kennzahlen, regelbasierte Hinweise (Belastung, Easy-Grenze, Effizienz, Beschwerden),
Verlaufsdiagramme, freie Analyse mit zwei Metriken, Quellenvergleich Polar vs. Apple Watch und die Laufliste mit Detailansicht.
Quellen werden nie zusammengeführt. Herzfrequenzzonen und Puls-Drift gibt es hier nicht, weil sie den Herzfrequenzverlauf aus Apple Health brauchen (nur in der iOS-App).
Der Button **Zusammenfassung kopieren** legt eine kompakte Textzusammenfassung in die Zwischenablage, z. B. für einen KI-Assistenten deiner Wahl.
