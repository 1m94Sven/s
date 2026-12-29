# heben – Fitness & Lifestyle

Installierbare Fitness-PWA (React, TypeScript, Tailwind CSS, IndexedDB/Dexie, Recharts, Supabase): Training mit Timern,
Ernährungstagebuch mit Barcode-Scanner, Aktivität und Körpergewicht – plus **Freunde**: Feed, Ranglisten, Challenges und Live-Duelle.
Alle Daten bleiben lokal auf dem Gerät; Training und Tagebuch funktionieren offline.

## Starten

```bash
npm install
npm run dev        # Entwicklung: http://localhost:5173
npm run build      # Produktions-Build inkl. Service Worker → dist/
npm run preview    # Build lokal ausliefern (PWA/Offline testbar)
npm test           # Unit- & Integrationstests (Vitest + fake-indexeddb)
node tests/e2e/smoke.mjs http://localhost:4173            # E2E Training (Playwright, gegen preview)
node tests/e2e/health-nutrition.mjs http://localhost:4173 # E2E Aktivität, Körper & Ernährung
node tests/e2e/social.mjs http://localhost:4173           # E2E Freunde (gegen nachgebildeten Supabase-Server)
node tests/e2e/fulldata.mjs http://localhost:4173         # E2E mit 10 Wochen Daten (alle Hauptseiten)
npm run test:sql                                           # Supabase-Schema + Zugriffsregeln gegen lokales Postgres 16
```

Zum Installieren auf dem Handy muss die App über **HTTPS** ausgeliefert werden (z. B. Netlify, Vercel, Cloudflare Pages – `dist/` als statische Seite, alle Pfade auf `index.html` umleiten).
Android/Chrome: „App installieren“. iOS/Safari: Teilen → „Zum Home-Bildschirm“.

## Ersteinrichtung & Speichern

Beim ersten Start fragt ein Onboarding in 6 Schritten alles ab, was die App braucht: Name und Gewichtseinheit, Geschlecht/Alter/Größe/Gewicht, Ziel und Zielgewicht, Trainings pro Woche, Aktivitätslevel, Satzpause, Schrittziel und Darstellung. Am Ende zeigt es das berechnete Kalorien- und Makroziel.

- Jede Eingabe wird sofort als Entwurf gesichert. Beim Verlassen der App (App-Wechsel, Bildschirm aus, Tab schließen) landen alle gültigen Angaben zusätzlich in der Datenbank. Beim nächsten Öffnen geht es am selben Schritt weiter.
- Bestehende Daten werden vorausgefüllt. Einstellungen → „Einrichtung erneut durchlaufen“ startet das Onboarding neu.
- Danach startet eine **App-Tour** mit 5 Stationen – eine pro Menüpunkt, von links nach rechts: Heute, Training, Ernährung, Freunde und „Mehr“ (fasst Pläne, Verlauf, Statistik, Übungen, Aktivität, Körpergewicht, Datenquellen und Einstellungen zusammen). Sie hebt den Menüpunkt hervor und öffnet die passende Seite. Man kann sie jederzeit beenden. Wird die App mittendrin verlassen, geht es an derselben Station weiter. Unter Einstellungen → „App-Tour“ lässt sie sich erneut starten. Am Ende kehrt die App zur Ausgangsseite zurück, damit z. B. ein Einladungslink nicht verloren geht.
- Die App startet standardmäßig im **hellen Modus**. Installationen, die noch auf dem alten Standard „Dunkel“ standen, werden einmalig umgestellt; „System“ bleibt erhalten.
- App-weit gilt: Ein Feld, in dem beim Verlassen der App noch getippt wird, wird gespeichert. Der Plan-Editor stellt ungespeicherte Pläne wieder her.

## Gestaltung

- Jeder Bereich hat eine feste Farbe (Training Grün, Ernährung Orange, Aktivität Cyan, Körper Violett, Freunde Pink). Im Menü tragen die Symbole immer ihre Bereichsfarbe; der ausgewählte Bereich wird einheitlich mit einer getönten Fläche in derselben Farbe hervorgehoben. „Mehr“ übernimmt die Farbe des geöffneten Unterbereichs.
- **Clean-Modus** (Einstellungen → Darstellung, auch im Onboarding unter „Stil“): aufgeräumt und sachlich für Erwachsene. Kettli verschwindet (Tab, Kachel, Tour-Station; `/pet` leitet zur Startseite), an seine Stelle in der unteren Leiste rückt „Statistik“. Kein Tagesspruch, keine Emojis in Hinweisen, keine Glanz- und Hüpfanimationen, Symbole und Menü in neutralen Grautönen – nur die Akzentfarbe bleibt. Die Kettli-Kachel bleibt im gespeicherten Layout erhalten und kommt beim Ausschalten zurück.
- Kompakte Darstellung: etwas kleinere Schrift, engere Abstände, zusammengefasste Kacheln – im Schnitt rund 17 % weniger Scrollen, auf der Startseite rund ein Drittel.

## Coach: Trainingsplan per Fragebogen

Unter **Training → „Plan erstellen lassen“** fragt der Coach in 8 Schritten Ziel, Erfahrung, Tage & Zeit, Ausstattung (Studio / Kurzhanteln / Körpergewicht), Schwerpunkte, Beschwerden (Knie, Schulter, unterer Rücken, Hüfte, Handgelenk, Ellbogen, Nacken, Sprunggelenk), Lieblings-Cardio und die **Belastung (1 Sanft … 5 Maximal)** ab. Daraus entsteht ein Programm mit
- **Training:** Split (Ganzkörper, Ober-/Unterkörper, Push/Pull/Beine), Wochentage, Übungen mit Sätzen, Wiederholungen, RIR, Pausen, passend ins Zeitbudget; Startgewichte aus der eigenen Historie (geschätztes 1RM); Wochenvolumen pro Muskel mit Obergrenze; Progression und Deload.
- **Cardio:** Art, Häufigkeit, Minuten, Herzfrequenz-Zonen (Tanaka), Intervalle ab Belastung 4, Schrittziel.
- **Ernährung:** Kalorien (Mifflin-St Jeor, Defizit nie unter Grundumsatz × 1,1), Protein (g/kg, bei hohem BMI auf Referenzgewicht), Fett, Kohlenhydrate, Ballaststoffe, Wasser – mit Rechenweg.
- **Erholung:** Schlafziel, Ruhetage, Hinweise zu Beschwerden.

Mit **„Noch genauer – 4 Zusatzfragen“** kommen eigene Wochentage, Bestwerte (Startgewichte daraus), Schlaf/Stress/Beruf (passt Volumen und Kalorien an) und Übungen, die man nicht machen will, dazu.

**Gewichtssteigerung:** Im Programm steht je Übung „Nächstes Mal: …“, im laufenden Workout „Heute: …“ (doppelte Progression: erst Wiederholungen bis zum oberen Ende, dann +5 kg bei großen Grundübungen, +2 kg bei Kurzhanteln, +1–2,5 kg bei Isolation; bei deutlichem Unterschreiten 10 % leichter). Logik in `src/coach/progression.ts`. Tippt man auf eine Übung, zeigt eine **Muskelfigur** (vorne/hinten, 24 einzelne Muskeln), was arbeitet und wie stark: Hauptmuskel, arbeitet stark mit, unterstützt. Antippen zoomt auf den Muskel und erklärt ihn. Daten: `src/lib/muscles.ts`; Zeichnung nach react-native-body-highlighter (MIT, Hinweis in `src/components/exercises/bodyPaths.ts`).

Einsteiger werden auf Belastung 3 begrenzt. „Programm übernehmen“ legt je Trainingstag einen Plan an, setzt Wochen-, Schritt- und Ernährungsziele. Die Regeln stehen in `src/coach/generator.ts`, die Spezifikation in `docs/MASTERPROMPT.md`.

**Übungen tauschen** geht im Programm, im Plan-Editor und im laufenden Workout (solange noch kein Satz abgeschlossen ist): zuerst Übungen mit gleichem Bewegungsmuster, dann gleiche Muskelgruppe – gefiltert nach Ausstattung und Beschwerden. Die Bibliothek umfasst rund 360 Übungen (`src/db/seedLibrary.ts`, eine Zeile je Übung). Neue Übungen kommen beim nächsten Start automatisch auf bestehende Geräte; gelöschte bleiben gelöscht. Die Suche kennt andere Namen, Muskeln und Geräte. Tippfehler verzeiht sie in allen Suchfeldern (`src/lib/search.ts`), abschaltbar unter Einstellungen → „Tippfehler verzeihen“.

## Schlaf-Screenshots

Unter **Mehr → Schlaf** einen Screenshot (z. B. Apple Health → Schlaf, Phasen) wählen: Die Texterkennung (Tesseract, deutsches Modell) läuft **auf dem Gerät**, erkennt Schlafdauer, Zeit im Bett, Ein-/Aufwachzeit und Phasen (Wach, REM, Kern/Leicht, Tief) und berechnet Effizienz, Phasenanteile, einen Score (0–100) und Tipps. Werte sind vor dem Speichern korrigierbar; eine Nacht pro Tag, Verlauf mit 7-Tage-Schnitt. Die OCR-Dateien (~13 MB) werden beim Build nach `public/ocr` kopiert und erst bei Bedarf geladen.

## Fortschrittsordner

Unter **Mehr → Fortschritt**: Einträge mit bis zu 3 Fotos (vorne/seitlich/hinten), Notiz, Stimmung und Gewicht (wandert in den Gewichtsverlauf). Fotos werden lokal verkleinert gespeichert. Vorher/Nachher-Vergleich mit Schieberegler, Foto-Erinnerung (7/14/30 Tage). Ein Eintrag kann als **Startform** markiert werden – er bleibt verdeckt, bis man ihn antippt. Der spätere Verbindlichkeits-Pakt mit Freunden ist in `docs/MASTERPROMPT.md` (4.6) mit Schutzregeln spezifiziert, aber nicht aktiv.

## Kettli – Begleiter mit Tagesaufgaben

Unten in der Leiste (anstelle von „Freunde“) lebt **Kettli**, ein kleines Kettlebell-Wesen. Sein Level steht wie das Gewicht einer Kettlebell auf dem Bauch („12 kg“).

- **Tagesaufgaben:** Schrittziel erreichen, ein Workout absolvieren (mit mindestens einem Satz), Kalorienziel einhalten (90–105 % des Ziels) und als Bonus „alle drei geschafft“. An Trainingstagen heißt die Workout-Aufgabe nach dem Plan des Tages, an Ruhetagen „aktiv erholen“. Belohnungen werden per Tipp abgeholt, jede genau einmal pro Tag. Wer es nicht ganz geschafft hat, aber alles gegeben hat, bekommt mit **„Alles gegeben“** die halbe Belohnung (zählt nicht für den Bonus).
- **Freunde einladen:** Jeder hat einen Freundes-Code. Beim ersten Teilen gibt es 50 Gains und das „Freundes-Herz“, wer einen Code einlöst, bekommt ebenfalls 50 Gains (einmal; ohne Server wird nur das Format geprüft).
- **Level & Entwicklung:** XP lassen Kettli steigen (Level 2 nach 100 XP, danach je +20 XP mehr). Kettli hat von Anfang an Arme; ab Level 5 Junior (größer), ab 10 Athlet (spannt die Muskeln an), ab 20 Legende (goldene Aura). Jedes Level gibt 20 Gains.
- **Looks:** Alle Farben sind gratis (Gold ab Level 10). Accessoires und einige Hintergründe gibt es im Shop für **Gains** (Hantelscheibe: pro Aufgabe 10–25, dazu ein Serienbonus von bis zu +10 pro Tag in Folge).
- **Challenges:** zehn einmalige Aufgaben schalten Looks frei, die man nicht kaufen kann – z. B. eine Wanderung über 10 km → Hintergrund „Bergpanorama“, 5 km am Stück laufen → „Laufbahn“, 30 km Rad → „Wald“, 1 km schwimmen → „Bergsee“, 15.000 Schritte → Schweißbänder, 7 Tage Serie → Farbe „Flamme“, 10 Workouts → Hebergürtel, Workout vor 7 Uhr → „Morgenrot“, 5 t Volumen in einem Workout → Mini-Hantel, 25 Workouts → Heldenumhang.
- **Stimmung:** Kettli freut sich über erledigte Aufgaben, wird müde bei Pausen und vermisst dich nach mehreren Tagen; bestraft wird nie. Antippen lässt ihn springen und sprechen.
- Fortschritt ist im JSON-Backup enthalten. Der Freunde-Bereich ist im Code erhalten und lässt sich in `src/config/features.ts` wieder einschalten.

## Ausdauer, Wasser & Datensicherung

- **Ausdauer eintragen** (Training → „Ausdauer eintragen“ oder Aktivität → Ausdauer): Spaziergang, Wandern, Laufen, Radfahren, Schwimmen mit Dauer und Strecke; kcal-Schätzung über MET × Gewicht, Tempo pro km. Ohne Plan zählen 20 Minuten als Tages-Workout für Kettli.
- **Wasser:** Gläser (250 ml) auf der Ernährungsseite; Ziel aus dem Coach-Programm oder 35 ml pro kg (2–4 l).
- **Backup-Erinnerung:** Alle Daten liegen nur auf dem Gerät. Ab 3 Workouts erinnert die Startseite alle 30 Tage an ein Backup („Später“ pausiert 7 Tage); in den Einstellungen steht das Datum des letzten Backups.

## Eigener Schrittzähler (Android)

Unter **Mehr → Datenquellen → Schrittzähler des Handys** (oder bei der Einrichtung) zählt heben Schritte selbst – ohne Health Connect.
Das eigene Capacitor-Plugin `android/app/src/main/java/app/heben/fitness/StepSensorPlugin.java` liest den Hardware-Sensor
`TYPE_STEP_COUNTER` (Summe seit dem letzten Neustart, zählt auch bei geschlossener App). `src/health/stepSensor.ts` liest ihn beim Start,
beim Zurückkehren in die App und jede Minute, verteilt die Differenz gleichmäßig auf die Stunden dazwischen (Quelle `phone`) und
schätzt die Distanz über die Schrittlänge (0,415 × Körpergröße). Nach einem Neustart zählt der Sensor ab 0 weiter; Plausibilitätsgrenze 250 Schritte/Minute.
Liefert auch Health Connect Schritte, entscheidet die Quellen-Priorität (Health Connect zuerst) – nichts wird doppelt gezählt.
iPhone: Schritte kommen aus Apple Health. Browser: kein Zugriff auf den Sensor.

## Strecke aufzeichnen (GPS)

Unter **Training → Strecke aufzeichnen** (oder Mehr → Strecke) zeichnet heben Wanderungen, Spaziergänge, Läufe und Radtouren per GPS auf.
In der App läuft die Aufzeichnung über `@capacitor-community/background-geolocation` auch bei gesperrtem Bildschirm weiter
(Android: Vordergrund-Dienst mit Benachrichtigung; iOS: Hintergrundmodus „location“). Im Browser nur, solange die Seite offen ist.

- Ungenaue Punkte (> 35 m), Zeitsprünge und GPS-Ausreißer (> 108 km/h) werden verworfen (`src/cardio/track.ts`).
- „Automatisch“ erkennt am Ende am Tempo: ab Ø 15 km/h (oder 28 km/h Spitze) Rad, ab 7 km/h Laufen, ab 8 km oder 150 Hm Wandern, sonst Spaziergang. Änderbar vor dem Speichern.
- Gespeichert wird eine Ausdauer-Einheit (Distanz, Dauer, kcal, Ø/Max-Tempo, Höhenmeter) plus eine ausgedünnte Route in der Tabelle `tracks`. Die laufende Aufzeichnung (`id: 'live'`) übersteht Neuladen und App-Neustart.
- Routen bleiben auf dem Gerät (auch im Backup enthalten). Nur „Startpunkt auf der Karte zeigen“ öffnet OpenStreetMap mit dem Startpunkt.

## Startseite anpassen

Oben zeigt ein Wochenstreifen geplante, erledigte und verpasste Tage; die Karte **„Heute“** zeigt den Plan des Tages mit Start-Knopf und einen Tagesspruch. Fehlt das Gewicht, erscheint ein Eingabefeld direkt auf der Startseite.

**Motivationssprüche:** unter Einstellungen täglich zu einer gewählten Uhrzeit. In der App als echte Benachrichtigung (lokal geplant), im Browser beim nächsten Öffnen nach der Uhrzeit.

Die Startseite besteht aus Widgets: Workout starten, Schnellzugriffe, Training, Ernährung, Aktivität, Körper, Trainingsfortschritt, Letztes Workout und Bestleistungen. Über das Regler-Symbol oben rechts („Startseite anpassen“) lassen sie sich per Ziehen oder mit den Pfeilen verschieben, mit ✕ entfernen und über „Widget hinzufügen“ wieder einfügen. Mit ⤡/⤢ wird jede Kachel klein (halbe Breite, kompakte Ansicht) oder groß (ganze Breite). „Standard wiederherstellen“ setzt Reihenfolge und Größen zurück. Jede Änderung wird sofort gespeichert. Die Trainingspläne stehen nicht mehr auf der Startseite, sondern auf der Seite **Training**, mit Vorschau der Übungen, „Neuer Plan“ und „Verwalten“.

## Challenge-Stufen, Abzeichen und Profil

Jede der zehn Challenges hat drei Stufen – **Bronze, Silber, Gold** (z. B. Gipfelstürmer: Wanderung über 10 / 21 / 42 km, Dranbleiber: 10 / 50 / 150 Workouts, Eine Woche Feuer: 7 / 30 / 100 Tage). Bronze schaltet wie bisher den Look frei, Silber (+60 Gains) und Gold (+100 Gains) werten das Kostüm auf: Kettli bekommt einen Glanz in Silber bzw. Gold (Gold zusätzlich mit Funkeln) und eine kleine Medaille in der Ecke. Stufen werden der Reihe nach abgeholt; ältere Spielstände zählen ihre bisherige Challenge als Bronze.

**Nur aufgezeichnete Daten zählen** (`src/pet/recorded.ts`): Strecken nur aus der GPS-Aufzeichnung und nur, wenn das Durchschnittstempo zur Sportart passt (Gehen/Wandern 1,5–9 km/h, Laufen 5–25, Rad 5–50, Schwimmen 0,5–6 – eine Autofahrt als „Lauf“ zählt nicht); Schritte nur vom Schrittzähler oder einer Gesundheits-App, nie von Hand eingetragen; Workouts nur abgeschlossen, mit Sätzen und ab 10 Minuten. „Eine Woche Feuer“ zählt die längste Folge von Tagen mit Workout, GPS-Strecke oder erreichtem (gemessenem) Schrittziel. Von Hand eingetragene Ausdauer-Einheiten zählen weiter für Kalorien und Verlauf. Bereits abgeholte Stufen bleiben erhalten.

Jede erreichte Stufe wird ein **Abzeichen** (Medaille mit Symbol in Bronze, Silber oder Gold und Monat) im **Profil** (Mehr → Profil). Sichtbarkeit: **Privat** (Standard, nur auf dem Gerät), **Freunde** (bestätigte Freunde) oder **Öffentlich** (alle mit Link oder Benutzernamen – auch ohne Konto und ohne Onboarding unter `/u/<name>`). Online geteilt werden nur Benutzername, Anzeigename, Level, Kettlis Look (im Clean-Modus nicht) und die Abzeichen – nie Trainings-, Gesundheits-, Körper-, Ernährungs- oder Standortdaten. Dafür braucht es den Online-Server (Supabase, `supabase/migrations/20261213000000_public_profile.sql`) und ein Konto; das Profil aktualisiert sich nach jeder neuen Stufe. Der Server prüft Sichtbarkeit (private und unbekannte Profile sehen gleich aus) und Form der Daten; Abzeichen meldet die App selbst, sie sind also nicht fälschungssicher. Im Profil gibt es Link-Teilen, „Wie andere es sehen“, eine Suche nach Benutzernamen und die Liste der Freunde; auf fremden Profilen „Als Freund hinzufügen“.

## Rückblick als Stories

Auf der Startseite („Dein Rückblick“ unter „Deine Woche“) und in der Statistik öffnet sich ein Vollbild-Rückblick im Story-Format – wahlweise über 7 oder 30 Tage: aktive Tage, Workouts mit Minuten/Sätzen/Wiederholungen und Vergleich zum Zeitraum davor, bewegtes Gewicht im Alltagsvergleich (z. B. „so viel wie 1,3 Linienbusse“), Lieblingsübung mit bestem Satz, neue Bestleistungen, Schritte mit Kilometern und stärkstem Tag, Ausdauer und zum Schluss alles auf einen Blick. Seiten ohne Daten werden weggelassen. Tippen rechts/links blättert, Gedrückthalten pausiert, nach 6 Sekunden geht es von selbst weiter; Escape oder ✕ schließt. Alles wird lokal aus den Daten auf dem Gerät berechnet. Im Clean-Modus sind die Seiten schlicht dunkel statt farbig.

## Tagesring und Trainingstage

Oben auf der Startseite: ein Ring in drei Teilen für **Bewegen** (Aktivkalorien), **Schritte** und **Training** (Minuten), das Tagesergebnis steht in der Mitte. Am Ruhetag hat der Ring nur zwei Teile. Ein Tipp öffnet den Tag (`/day/JJJJ-MM-TT`) mit Ernährung, Wasser, Schlaf, Gewicht, Training und Medikamenten. Kalorien werden aus Health/Uhr übernommen; fehlt die Messung, schätzt heben sie aus Schritten, Training und Gewicht und schreibt „geschätzt“ dazu. An Ruhetagen des Coach-Programms zählt das Trainingsziel nicht. Unter `/calendar` füllt sich der Monat: jeder Tag hat seinen kleinen Ring, ein Haken heißt trainiert, ein goldener Haken alle Ziele erreicht, dazu Monatsziel, Wochenserie, perfekte Tage und Monatssummen. Logik: `src/day/model.ts`.

## Medikamente

Unter `/meds` und als Widget: Tabletten, Vitamine und Supplements mit Uhrzeiten, Wochentagen oder „bei Bedarf“, Countdown bis zur nächsten Einnahme, Protokoll und Vorrat. In der iOS-/Android-App kommen Erinnerungen auch bei geschlossener App (mit „Genommen“ und „In 10 Min.“, nach 15 Minuten ein zweites Mal); im Browser nur, solange die Seite offen ist. Alles bleibt auf dem Gerät und ist nur im eigenen Backup enthalten. heben ersetzt keine ärztliche Beratung.

## Satzarten, Satznotizen, Supersätze

Tipp auf die Satznummer: Satzart (Aufwärmen, Drop, Strip, Rest-Pause, Myo-Reps, bis Versagen, Teil-Wdh., Negativ) und Notiz, die beim nächsten Training am selben Satz wieder erscheint. Steigerung und Rekorde rechnen nur mit Arbeitssätzen. Supersätze lassen sich im Training und im Plan verbinden (A1/A2 …): die App springt zur Partnerübung, die Pause startet nach der Runde.

Diese Ausbaustufe ist in `docs/MASTERPROMPT_2.md` spezifiziert.

## Gewohnheiten

Unter „Mehr → Gewohnheiten“ (`/habits`) und als Widget auf der Startseite: tägliche Routinen abhaken – aus 16 Vorlagen (Dehnen, Meditieren, Lesen, Obst & Gemüse, kein Zucker …) oder selbst angelegt mit Symbol, Farbe, Wochentagen und Tagesziel (z. B. 5× am Tag, jeder Tipp zählt eins hoch, ein weiterer Tipp nach dem Ziel setzt zurück). Jede Gewohnheit zeigt ihre Serie (🔥 Tage in Folge – ein noch offener heutiger Tag bricht sie nicht, freie Wochentage werden übersprungen), die Quote der letzten 30 Tage und die letzten 7 Tage als Punkte. **Automatische Gewohnheiten** (✨ Schrittziel, Wasserziel, Bewegung/Training, 7 Stunden Schlaf) haken sich aus den Daten der App selbst ab und lassen sich nicht von Hand abhaken – so bleiben Serien ehrlich. Gewohnheiten sind Teil der Datensicherung; alles bleibt auf dem Gerät.

## Woche als Story-Bild teilen

Über „Teilen“ auf der Startseite (neben „Dein Rückblick“) oder am Ende des Wochen-Rückblicks öffnet sich `/share` mit bis zu sechs Motiven im Story-Format 1080 × 1920: **Woche** (aktive Tage mit Wochenpunkten), **Gewicht** (bewegte Tonnen im Alltagsvergleich), **Zahlen** (bis zu vier Kennzahlen), **Rekorde** (Medaille + bis zu drei Bestleistungen), **Schritte** (mit Kilometern) und **Kettli** (Sprechblase mit dem Wochen-Highlight, nicht im Clean-Modus). Angeboten werden nur Motive mit Daten. Jedes Motiv zeigt eine Aussage groß, hält Inhalte in der sicheren Story-Zone und trägt unten das heben-Logo mit „Fitness & Lifestyle App“ als Werbung. Wird beim Build `VITE_PUBLIC_URL` gesetzt (z. B. `heben.app`), steht stattdessen dieser Link auf den Bildern.

Die Bilder werden auf dem Gerät per Canvas gezeichnet. „In Story teilen“ öffnet das System-Teilen-Menü (Instagram, WhatsApp …) – in der App über `@capacitor/share` und `@capacitor/filesystem` (Cache-Ordner), im Browser über die Web-Share-API; wo das nicht geht, wird das PNG gespeichert. Es wird nichts hochgeladen.

## Bewegung & Animationen

Beim Wechsel zwischen den Tabs der unteren Leiste gleitet die neue Seite aus der Richtung des Tabs herein (rechts liegender Tab → von rechts, links → von links), und die Markierung gleitet mit leichtem Nachfedern zum neuen Tab. Über die untere Leiste kann man auch mit dem Finger gleiten: Die Markierung folgt dem Finger, jeder neue Tab gibt einen kurzen Vibrations-Tick, und beim Loslassen öffnet sich der Tab darunter (bis „Mehr“ gleiten öffnet die weiteren Bereiche). Tippen funktioniert wie bisher. Leiste, Workout-Leiste und Umschalter sind im Glas-Stil gestaltet: durchscheinend mit Unschärfe, heller Lichtkante und Glanz; die Auswahl ist ein Glastropfen, der beim Gleiten größer und klarer wird. Wer in den Systemeinstellungen „Transparenz reduzieren“ aktiviert hat, bekommt eine undurchsichtige Leiste. Seiten gleiten beim Wechsel herein, Listen erscheinen gestaffelt, Kacheln gleiten beim Verschieben und Größenwechsel an ihren neuen Platz (FLIP), Zahlen zählen hoch, Balken und der Kalorienring laufen auf, Sheets schließen mit einer Gleitbewegung, Segment-Schalter haben eine gleitende Auswahl, und der Wechsel zwischen hell und dunkel blendet weich über. Ist auf dem Gerät „Bewegung reduzieren“ eingestellt, werden alle Animationen abgeschaltet.

## Architektur

```
src/
  db/            Datenmodell (types.ts), Dexie-Schema, Seed (20 Übungen + 3 Startpläne)
    repo/        Datenzugriff: workouts, exercises, plans, records, timers, settings, backup
  lib/           Reine Logik: Timer (time.ts), Volumen/1RM/Rekorde (metrics.ts), Statistik, Einheiten
  hooks/         Live-Queries (useLiveQuery) & useNow-Ticker
  components/    UI-Bausteine, Layout (Navigation, Mini-Player, globale Watcher), Workout-Komponenten, Charts
  pages/         Dashboard, Training, Pläne, Plan-Editor, Übungen, Übungsdetail, Verlauf, Workout-Detail,
                 Statistik, Bestleistungen, Einstellungen
```

- **Timer** basieren ausschließlich auf Zeitstempeln (`startedAt`, `pausedAt`, `pausedMs`, `endsAt`) und werden aus IndexedDB rekonstruiert – korrekt nach Reload, Navigation und Hintergrund-Pausen des Betriebssystems.
- **Getrennte Tabellen**: Übungen, Übungsnotizen (dauerhaft), Pläne, Workouts (mit Workout-Notiz), Workout-Übungen (mit Einmal-Notiz und Übungs-Snapshot), Sätze, Bestleistungen (Zeitleiste), Timer, Einstellungen.
- **Historie ist unveränderlich gegenüber Plänen**: Pläne liefern nur Struktur; Vorwerte werden als Vorschlag angezeigt und nie in alte Daten geschrieben. Gelöschte Übungen sind Soft-Deletes; Workouts behalten einen Snapshot.
- **Bestleistungen** werden aus dem Verlauf deterministisch neu berechnet (auch nach Löschen/Import). Gewicht, Wiederholungen (nur gegen gleiches/höheres Gewicht), 1RM (Epley, nur 1–12 Wdh, als Schätzwert gekennzeichnet), Übungsvolumen, Haltezeit, Workout-Volumen. Aufwärmsätze zählen nicht. Die allererste Einheit einer Übung gilt als Ausgangswert, nicht als Rekord.
- **Volumen** = Gewicht × Wiederholungen nur für abgeschlossene Sätze; Körpergewichts- und Halteübungen erzeugen keine erfundenen Kilogramm.
- **Sync-fähig**: UUIDs und `updatedAt` an allen Datensätzen; JSON-Export/-Import als Backup.

## Bekannte Plattform-Einschränkungen

- **iOS**: Im Hintergrund pausiert Safari JavaScript. Timer zählen trotzdem richtig weiter (Zeitstempel), aber das Pausenende-Signal (Ton) kommt erst, wenn die App wieder im Vordergrund ist. System-Benachrichtigungen gibt es auf iOS nur bei installierter App (ab iOS 16.4), und auch dort nicht zeitgesteuert ohne Server-Push.
- **Vibration** wird von iOS-Browsern nicht unterstützt.
- **Bildschirm aktiv halten** nutzt die Wake-Lock-API (aktuelle Chrome- und Safari-Versionen).
- Die Oberfläche ist auf Deutsch; Übungsnamen lassen sich auf Englisch umschalten. Eine vollständige englische UI ist nicht enthalten.
- Eine Cloud-Synchronisierung ist nicht eingebaut (das Datenmodell ist dafür vorbereitet).

## Aktivität & Körper: Datenquellen

Übernommen werden Schritte, Distanz, Etagen, aktive Minuten, Aktivitäts-/Ruhe-/Gesamtenergie, Gewicht und Körperfett.
Schlaf- und Vitalwerte (Ruhepuls, HRV usw.) sowie Recovery/Readiness sind bewusst nicht Teil der App; die
Datenbank-Migration v3 entfernt eventuell früher importierte Werte.


| Quelle | Weg | Voraussetzung | Status in heben |
|---|---|---|---|
| **Apple Health** | Export der Health-App (Export.zip) | – | Datei-Import, Streaming im Web Worker |
| **Google Health Connect / HealthKit live** | Native Brücke `window.ForgeHealthBridge` | Native App-Hülle (Capacitor), siehe docs/NATIVE_BRIDGE.md | Schnittstelle fertig, native Hülle nicht enthalten |
| **Manuell** | Eingabe in der App | – | immer verfügbar |

Die frühere Anbindung an Google Health / Fitbit wurde entfernt (Migration v6 trennt die Verbindung und löscht den gespeicherten Login). Früher übernommene Werte bleiben erhalten und lassen sich unter Datenquellen löschen.

**Ehrlicher Hinweis:** Die Google-Health-Anbindung wurde gegen Googles veröffentlichte Referenz implementiert und mit
nachgebildeten Antworten getestet, konnte aber in der Entwicklungsumgebung nicht gegen ein echtes Konto laufen
(kein Netzwerkzugriff auf Google, keine Zugangsdaten). Die Parser sind defensiv; jede Rohantwort ist unter
„Datenquellen → Rohdaten“ einsehbar, damit Abweichungen sichtbar statt still falsch sind.

Zusammenführung: pro Metrik und Tag gewinnt genau eine Quelle (einstellbare Priorität) – Werte werden nie addiert.
Beim Apple-Import gewinnt pro Tag das Gerät mit der höchsten Summe (iPhone + Watch werden nicht doppelt gezählt).

## Ernährung

Mifflin-St-Jeor-Grundumsatz × Aktivitätsfaktor (Schätzwerte, jederzeit manuell überschreibbar), Makroziele,
Tagebuch mit vier Mahlzeiten, Kalender, Rezepte, Mahlzeiten kopieren, Statistik.
Barcode: native `BarcodeDetector` (Chrome/Android) oder ZXing (iOS Safari), Kamera braucht HTTPS.
Produktdaten von **Open Food Facts** (offene Datenbank, sehr gute Abdeckung DE/EU, ohne API-Key); unvollständige
Einträge werden markiert, fehlende Werte nie mit 0 ergänzt. Gescannte Produkte werden lokal gespeichert und sind
danach offline verfügbar. Nicht gefundene Produkte lassen sich mit Barcode als eigenes Produkt anlegen.
Kalorienbudget „fest“ (TDEE-Schätzung) oder „mit Aktivitätsdaten“ (BMR × 1,2 + gemessene Aktivitätskalorien) – nie beides.

## Freunde & Wettkämpfe (online)

Backend: **Supabase** (Postgres + Auth + Realtime), Einrichtung in `docs/SUPABASE_SETUP.md`, Schnittstelle in
`docs/SOCIAL_SCHEMA.md`, Schema in `supabase/migrations/`. Login per E-Mail + Passwort.

- **Feed** mit Reaktionen, **Ranglisten** (Wochen-/Monatsvolumen, 1RM, Maximalgewicht je Standardübung),
  **Challenges** mit Zeitraum (Volumen, 1RM, Gewicht, Workouts, Sätze – serverseitig berechnet),
  **Live-Duelle** (abgeschlossene Sätze werden sofort übertragen, Echtzeit-Spielstand, Abfrage-Fallback ohne Socket).
- Geteilt werden nur Zusammenfassungen (keine Notizen, keine Einzelsätze, keine Ernährungs-/Körperdaten).
  Sichtbarkeit: nur du und bestätigte Freunde (Row Level Security, lokal mit `npm run test:sql` geprüft).
- **Offline-Warteschlange** (IndexedDB): Uploads werden nachgeholt, sobald Verbindung und Anmeldung bestehen.
- **Einladungslink** bringt die Server-Verbindung mit – Freunde müssen nichts konfigurieren.
- Ergebnisse beruhen auf den eigenen Eingaben (kein Anti-Cheat) – gedacht für Freundeskreise.

**Ehrlicher Hinweis:** Die Supabase-Anbindung wurde gegen ein lokales Postgres mit nachgebildeter Supabase-Auth
(Schema, Zugriffsregeln, Funktionen) und im Browser gegen einen nachgebildeten Server (App-Abläufe) getestet,
nicht gegen ein echtes Supabase-Projekt – das war aus der Entwicklungsumgebung nicht erreichbar.
