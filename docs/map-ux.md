# Berliner: Kartenoberfläche, Stand 01.12.2026

## Implementiert und beibehalten

Die aktuelle Arbeitskopie enthält bereits Wocheneditor, OSM-Übernahme, eigenständige persönliche Bewertungen, lokale Migration und Mehrpersonenberechnung. Diese Komponenten wurden geprüft und wiederverwendet. Keine neue Speichermigration, keine neuen Abhängigkeiten und keine Backend-Änderung in diesem Schritt.

Neu: gespeicherte Orte als geclusterte GeoJSON-Quelle in MapLibre statt eines DOM-Markers/Popups für jeden Ort. Kategorie und Status filtern die Daten **vor** der Clusterbildung. Cluster sind neutral blaugrau, einzelne Orte behalten die bisherigen Statusfarben. clusterProperties zählt Geschäfte, nicht nur unterschiedliche Koordinaten. Ein Klick zoomt bis zur Auflösung der Gruppe. Identische Koordinaten bleiben eine auswählbare Gruppe unabhängiger Geschäfts-IDs; keine Datensätze werden zusammengeführt. Bei sich überlagernden Treffern an unterschiedlichen Koordinaten heißt die Auswahl ausdrücklich „Orte in der Nähe“. Der gesamte OSM-Katalog wird nicht als zusätzliche Markersammlung geladen.

Eine einklappbare Filter-/Ortsliste ermöglicht auch Tastaturauswahl unabhängig vom Canvas. Beim Öffnen der Liste klappen Filter zu. Gruppen und Ortsvorschau schließen mit Schließen oder Escape. Der Fokus wandert in die geöffnete Auswahl und zurück zur Karte. Markerklicks werden vor manueller Standortwahl und OSM-Kartensuche behandelt und lösen nicht beides aus.

Gespeicherte Orte öffnen eine kompakte Vorschau mit Name, Kategorie/Küche, Ortsteil, Status, vorhandener eigener aktiver Bewertung, Google-Maps-Link und Details. Die Detailansicht enthält einklappbare Bereiche Übersicht, Bewertungen/Erfahrungen und gegebenenfalls Ausstattung. Leere Ausstattung entfällt; Rauchregelung erscheint nur bei Bars/Kneipen. Öffnungszeiten, OSM-Quellenangabe und Website bleiben erreichbar. Komplexe Zeitangaben bleiben im Original und erhalten auch im Formular einen sichtbaren Sonderregel-Hinweis.

Mobil: unten öffnendes Panel, begrenzte Höhe, unabhängiger Scrollbereich, feste Kopf- und Aktionszeile, Safe-Area-Abstände. Desktop: seitliches Panel, Karte bleibt nutzbar. Keine neue Dialogbibliothek oder Navigation/URL-Änderung. OSM-Orte verwenden weiterhin ihre eigene Übernahmevorschau. Bearbeiten und Löschen delegieren an die vorhandenen App-Funktionen; deren Bestätigung und Persistenz bleiben erhalten.

## Bewertungen und Öffnungszeiten

Wocheneditor: geschlossen, mehrere Intervalle, Mitternacht, Kopieren, 24 Stunden, Abbrechen. Unsichere/komplexe OSM-Regeln werden nicht vereinfacht; kein Jetzt-geöffnet-Status. opening_hours.js bleibt bewusst nicht eingebunden; Funktionsumfang, Lizenz und Paketgröße sind im vorhandenen Bericht untersucht.

Bewertungen: freiwillige Kategorien 1–10 in 0,5-Schritten, stabile lokale Benutzerkennung, eigene Rating-Datensätze neben places, ein aktueller Datensatz pro Person/Ort. Inaktive Bewertungen bleiben erhalten, zählen aber nicht zum aktiven Durchschnitt. Gesamtdurchschnitt = Durchschnitt der persönlichen Durchschnitte; Kategorien separat, fehlende Werte niemals null Punkte. Oberfläche zeigt ausdrücklich lokale Werte, keine erfundene Community. Keine Testdaten gelangen in den regulären Speicher.

## Recherche und Empfehlungen

Die [MapLibre-Cluster-Dokumentation](https://maplibre.org/maplibre-gl-js/docs/examples/create-and-style-clusters/) bildet die Grundlage der neuen Darstellung. Keine zusätzliche Cluster-Bibliothek nötig.

Die vorherige [Quellen- und Migrationsuntersuchung](opening-hours-and-ratings.md) bleibt maßgeblich; Paketmessungen und Preisangaben darin stammen vom 30.11.2026. Am 01.12.2026 erneut geprüft: [opening_hours.js](https://github.com/opening-hours/opening_hours.js/), [Schema.org](https://schema.org/OpeningHoursSpecification), [Google Places Policies](https://developers.google.com/maps/documentation/places/web-service/policies), [EWR-Bedingungen](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms), [Foursquare Places](https://foursquare.com/products/places-api/).

Empfehlung: OSM als Hauptquelle behalten und Korrekturen anhand offizieller Betreiberangaben ermöglichen. Später ausdrücklich erlaubte Betreiberfeeds/strukturierte Website-Angaben prüfen. Öffentliches JSON-LD ist keine pauschale Nutzungserlaubnis. Google Places ist wegen Karten-/Speicherbeschränkungen kein geeigneter ungeprüfter Zusatz für unseren dauerhaft gespeicherten MapLibre-Katalog. Foursquare benötigt eine gesonderte Prüfung von Berlin-Abdeckung, Feldtarif und Speicherrechten. Keine Quelle wurde aktiviert oder automatisiert ausgelesen.

Supabase ist nur vorbereitet: Auth, gemeinsame Place-Identitäten, Rating-Constraints/Unique(person,place), RLS, idempotenter Import und Konfliktbehandlung fehlen weiterhin. Die Berechnungsfunktionen können wiederverwendet werden. Details stehen im vorhandenen Migrationskonzept.

## Qualitätssicherung

Automatisiert: bestehende Import-, Adress-, Ortsteil-, Öffnungszeiten-, Bewertungs-, Migrations- und Übersetzungstests. Neu: exakte Koordinatengruppen ohne Identitätsverlust, neutrale Mehrfachmarker, Filter vor Gruppierung, Aktualisierung/Entfernung, 5.000 Geschäfts-IDs am selben Punkt, sichere Navigationslinks. Alle 60 Tests, TypeScript, Lint, Worker-Prüfung und Produktionsbuild müssen vor Übergabe erfolgreich sein.

Browserprüfung: isolierte Seite `tests/map-ui.html`, nur flüchtiger React-State ohne localStorage. Drei Testorte, davon zwei am selben Punkt; optional 1.003 Testorte. Geprüft: Clusterzoom, neutrale Zahlen, Aufteilung und einzelne Auswahl, Kategorien-/Statusfilter samt leerer Liste, Reset, Vorschau/Details/Schließen, Wochenanzeige und lokale Bewertung, EN/DE, Bearbeitungsaktualisierung und bestätigtes Löschen ausschließlich eines Fixture-Ortes. Markierungsmodus: Klick auf gespeicherten Marker setzt keinen Standort, Klick daneben funktioniert. Keine Browserfehler beobachtet.

Viewport-Prüfungen: 375×812, 812×375 und 1280×800. In der integrierten App zusätzlich vorhandenen Ort geöffnet, Navigationsziel geprüft sowie Google-Link mit zuverlässigen Koordinaten importiert: Prenzlauer Berg automatisch erkannt, Schrittwechsel und Öffnungszeiten-/Bewertungseditor geöffnet. Den Entwurf ohne Speichern verworfen. Keine bestehenden Nutzerdaten gelöscht.

Noch manuell auf einem echten iPhone prüfen: Safari-Tastatur, reale Safe Areas, Pinch-Zoom/Touch-Scroll und VoiceOver. OSM-Geschäftsauswahl, Kurzlink-/Worker-Liveantworten und Speichern eines echten Ortes sollten vor Veröffentlichung ebenfalls durchgespielt werden; in diesem Durchlauf keine vollständige Live-API-End-to-End-Prüfung. Die isolierte Kartenprüfung ersetzt keine Geräte-Performance-Messung mit vielen Tausend Orten. Kartenstil/Kacheln benötigen weiterhin Netzwerk. Die bekannte Vite-Warnung zur großen Hauptdatei bleibt.

## Dateien dieses Schritts

- `src/components/MapView.tsx`: Cluster, Filter, Auswahl und Integration.
- `src/components/PlaceDetails.tsx`: neue Vorschau und Details.
- `src/services/mapGroups.ts`: Gruppen, Filter, Statusfarben, sichere Navigation.
- `src/components/OpeningHoursEditor.tsx`: Hinweis bei Sonderregeln.
- `src/App.css`, `src/locales/de.json`, `src/locales/en.json`: responsive Darstellung und Texte.
- `tests/mapGroups.test.ts`, `tests/map-ui.html`, `tests/map-ui.tsx`: Regressionen und isolierte Browserprüfseite; nicht Teil des Produktionsbuilds.
- `docs/map-ux.md`: dieser Bericht.

Kein Commit, Push, Deployment, kostenpflichtiger Dienst oder Supabase-Zugriff.
