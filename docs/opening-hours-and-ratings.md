# Öffnungszeiten und Bewertungen – lokaler Stand 30.11.2026

## Implementiert

Der Wocheneditor öffnet sich erst auf Wunsch. Er unterstützt geschlossene Tage, mehrere Zeitfenster, Kopieren auf ausgewählte Tage, 24 Stunden und Zeiten bis zum Folgetag. Nachtzeiten werden beim Übernehmen in explizite Kalender-Tagesintervalle zerlegt; überlappende Intervalle werden vereinigt. Beispiel: Montag 20–02 Uhr wird `Mo 20:00-24:00; Tu 00:00-02:00`. Das ist eine Zeitdarstellung, keine „Jetzt geöffnet“-Auswertung.

`Place.openingHours` bleibt ein String; keine Migration alter Zeitangaben notwendig. Einfache Regeln werden verlustfrei in den Editor eingelesen. Feiertage, Saisonregeln, Kommentare, überlappende Regeln oder nicht sicher verstandene Ausdrücke bleiben im Originaltext und können ausdrücklich als Text bearbeitet werden. Auch bestehende komplexe Nachtregeln werden nicht stillschweigend interpretiert. Abbrechen bewahrt den Ausgangswert. Änderungen werden erst mit dem Ort dauerhaft gespeichert. Der bestehende OSM-Geschäftsabgleich und der Schutz manueller Werte bleiben erhalten.

Bewertungen sind eigene `Rating`-Datensätze mit ID, placeId, userId, Kategorie-Werten, Empfehlung und Zeitstempeln. Optional sind foodDrink, value und atmosphere: 1–10 in 0,5-Schritten. Fehlende Kategorien fehlen im Objekt; niemals 0. Ein Browserprofil hat eine stabile UUID, keine Anmeldung. Aktualisieren behält ID und createdAt, entfernt doppelte aktuelle Datensätze derselben Person/Ort-Kombination und setzt updatedAt. Löschen betrifft nur diese Person. Löschen eines lokalen Ortes entfernt dessen lokale Bewertungen.

Status und Zahlen bleiben unabhängig. Bei unentdeckt/vorgemerkt bleiben Werte erhalten, die Empfehlung im Bewertungsdatensatz wird null und die Bewertung wird bei aktiven Durchschnitten nicht mitgezählt. Bei erneutem empfohlen/nicht_empfohlen wird sie aktiviert. Die Oberfläche weist darauf hin. Der Ort wird weiterhin nur beim abschließenden Speichern geändert.

Pro Kategorie: arithmetischer Mittelwert vorhandener Werte. Gesamt: zuerst Mittelwert pro Person, dann Mittelwert dieser Personenmittelwerte. Gezählt werden eindeutige aktive Personen mit mindestens einer Kategorie. Keine Zwischenrundung, Anzeige mit einer Nachkommastelle. Beispiel A=(8,7,9), B=(9): Gesamt 8,5. Die Funktionen sind speicherunabhängig; Mehrpersonentests verwenden ausschließlich Testdaten. In der App steht bewusst „Lokaler Durchschnitt“, nicht ein vorgetäuschter geräteübergreifender Community-Wert.

## Sichere lokale Migration

Bisher: `berlin-entdecken-places-v1`, nur Ortsarray. Neu: `berliner-data-v2`, version:2, places[], ratings[], userId. Beide Arrays bleiben logisch getrennt; keine Bewertungszahlen im Place. Beim ersten Laden wird das alte Array unverändert gelesen. Erst beim ersten erfolgreichen Speichern wird der neue Umschlag geschrieben, in einem atomaren localStorage.setItem. Der alte Schlüssel bleibt unverändert als Sicherung. Profile werden unter `berliner-local-profile-v1` stabil gekennzeichnet. Fehlerhafte Daten werden nicht überschrieben; die App blockiert Speichern und meldet einen Fehler. Quota-Fehler behalten den Entwurf. Ein einfacher Versionsvergleich verhindert das Überschreiben bereits neuerer Daten eines anderen Tabs. Das ist keine vollständige Datenbanktransaktion über mehrere parallele Browserprozesse; alle alten App-Tabs vor der Migration neu laden. Browserdaten bleiben gerätegebunden und können beim Löschen von Browserdaten verloren gehen. Die Legacy-Sicherung enthält den alten Stand, auch früher gelöschte Orte; sie ist kein automatisch aktuelles Backup.

## Spätere Supabase-Migration (nur Konzept, nicht implementiert)

1. Gemeinsame stabile Place-IDs und einen geprüften Abgleich der heutigen lokalen Orte schaffen. Lokale UUIDs verschiedener Geräte bedeuten noch nicht denselben Geschäftseintrag. OSM-ID/Google-Link nur als Abgleichhinweise, nicht blind zusammenführen.
2. Auth hinzufügen. Lokale userId nach ausdrücklicher Nutzerentscheidung auf auth.uid() übertragen, niemals eine Browser-UUID als Sicherheitsnachweis akzeptieren.
3. Separate ratings-Tabelle mit UNIQUE(place_id,user_id), UUID-Primärschlüssel, nullable Kategorie-Spalten, Empfehlung/aktivem Zustand und Zeitstempeln. Constraints für Wertebereich und halbe Schritte, Fremdschlüssel und serverseitige updated_at.
4. RLS: eigene Bewertungen schreiben/löschen, gewünschte Leserechte für Aggregation; Status/Empfehlung pro Person halten, nicht aus einem globalen Place-Status ableiten.
5. Import idempotent per upsert, Konflikte vor Überschreiben anzeigen. Bestehende lokale Sicherung bis erfolgreicher Bestätigung behalten.
6. Laden/Speichern durch Repository-Adapter ersetzen. Berechnungslogik wiederverwenden oder mit denselben Tests serverseitig nachbilden. Erst dann tatsächliche Community-Anzeige aktivieren. Keine simulierten Daten übernehmen.

## Untersuchung opening_hours.js

Geprüft: npm `opening_hours` 3.16.0; LGPL-3.0-only, ESM und CommonJS sowie TypeScript-Deklarationen vorhanden. Technisch mit Vite/TypeScript nutzbar, Parser und umfangreiche Kalender-/Feiertagsauswertung; kein fertiger mobiler Wocheneditor. Abhängigkeiten i18next ^26.5.10 und suncalc ^2.1.1; Berliner verwendet i18next 27. Das kann eine zusätzliche i18next-Version im Bundle verursachen.

Am heruntergeladenen npm-Artefakt gemessen: ESM-Datei 1.136.047 Bytes, gzip 151.996 Bytes; komplettes entpacktes Paket laut Registry 4.769.555 Bytes. Das sind **keine** gemessenen zusätzlichen Produktions-Bundlegrößen und enthalten nicht alle transitiven Browserkosten. Für einen späteren Einsatz separat/lazy laden, echte Bundle-Differenz messen und LGPL-Verteilungspflichten (Lizenzhinweise, Quell-/Austauschmöglichkeiten) prüfen. Projekt-Abhängigkeiten wurden nicht verändert. Jetzt bewusst nicht eingebaut: Der benötigte Editor benötigt keinen vollständigen Kalender-Evaluator; unverstandene Regeln bleiben sicher erhalten. Für „Jetzt geöffnet“ wären zusätzlich Berliner Zeitzone, Feiertagsregion und Tests unabhängig von der Gerätezeitzone nötig.

Quellen: [Projekt und Lizenz](https://github.com/opening-hours/opening_hours.js/), [npm-Paketmetadaten](https://registry.npmjs.org/opening_hours/3.16.0), [OSM-Zeitsyntax](https://wiki.openstreetmap.org/wiki/Key:opening_hours).

## Zusätzliche Öffnungszeitenquellen – Recherche, keine Anbindung

| Quelle | Technik und Verfügbarkeit | Aktualität | Kosten, Speicherung, Kartenbezug | Empfehlung/Aufwand |
| --- | --- | --- | --- | --- |
| OSM | Bestehender lokaler Katalog, opening_hours; nicht jeder Ort vollständig | Unterschiedlich, Community-pflegbar, keine Aktualitätsgarantie | Keine Daten-API-Gebühr für lokalen Bestand; ODbL/Attribution beachten; passt zu MapLibre | Hauptquelle beibehalten; geringster Aufwand |
| Offizielle Geschäftswebsite / Betreiber | Teilweise Schema.org JSON-LD OpeningHoursSpecification, sonst Freitext; keine einheitliche Schnittstelle | Häufig direkt vom Betrieb, dennoch veraltete Seiten möglich | Keine pauschale Lizenz durch öffentliche Erreichbarkeit. Je Website Erlaubnis/Bedingungen, Datenbankrechte, Rate-Limits und Speicherung klären. CORS, dynamische Seiten und SSRF-Schutz erfordern bei späterem Import einen begrenzten Backend-Pfad | **Beste Ergänzung:** zunächst Nutzerkorrekturen nach Betreiberangaben und verlinkter Website; später opt-in Betreiberfeed oder ausdrücklich erlaubtes JSON-LD. Kein allgemeiner Scraper |
| Google Places API (New) | regularOpeningHours/currentOpeningHours vorhanden; Place-ID-Abgleich nötig | Breite Abdeckung, keine Genauigkeitsgarantie | Billing/Konto nötig. Opening hours gehört zu Enterprise. Preisliste: 1.000 kostenlose Place Details Enterprise-Ereignisse/Monat, danach erste Stufe 20 USD/1.000; Suchanfragen zusätzlich. Für EWR gelten besondere Nutzungsgrenzen: Places-Inhalte außer Koordinaten/Place-ID dürfen nach §15.1 nicht „With any Map“ verwendet werden; keine freie dauerhafte Kopie in den eigenen Katalog. Nicht-EWR hat andere Beschränkungen. UI Kit ist eine gesonderte Ausnahme, kein Ersatz für frei speicherbare Rohdaten | **Nicht für diesen MapLibre-/Offline-Katalog empfehlen.** Hoher Vertrags-/Integrationsaufwand; keine API aktiviert |
| Foursquare Places | POI-Suche/Details können Öffnungszeiten anbieten; Abdeckung und genauer Feldtarif vor Integration prüfen | Anbieterabhängig, Berlin-Stichprobe wäre nötig | Aktuelle allgemeine Preisliste: Pro 500 kostenlose Calls, danach 15 USD/1.000 in erster Stufe; Premium ab erstem Call 18,75 USD/1.000. Speicher-/Weitergaberechte und der genaue Öffnungszeiten-Endpunkt müssen vertraglich geprüft werden; keine pauschale kostenlose Offline-Kopie ableiten | Derzeit kein überzeugender Vorteil für 10–15 Personen. Eher spätere Evaluation, nicht aktivieren |

Technische Quellen und Preise, geprüft am 30.11.2026:
- [Schema.org OpeningHoursSpecification](https://schema.org/OpeningHoursSpecification)
- [OSM-Lizenz](https://osmfoundation.org/wiki/Licence/Licence_and_Legal_FAQ)
- [Google Datenfelder](https://developers.google.com/maps/documentation/places/web-service/data-fields)
- [Google Preise](https://developers.google.com/maps/billing-and-pricing/pricing)
- [Google EWR-Bedingungen §15](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms)
- [Google Places Policies](https://developers.google.com/maps/documentation/places/web-service/policies)
- [Foursquare Preise](https://foursquare.com/pricing/)
- [Foursquare Places](https://foursquare.com/products/places-api/)

Keine externen Öffnungszeiten-Abfragen, keine Anmeldung, keine Supabase- oder Google-Anbindung, kein Deployment. Die Recherche hat nur öffentliche Dokumentation und ein temporäres npm-Paket untersucht.
