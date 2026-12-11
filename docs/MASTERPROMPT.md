# Masterprompt: heben – Coach, Übungstausch, Schlaf-Screenshots & Fortschrittsordner

> Dieser Prompt beschreibt die Erweiterung der App **heben – Fitness & Lifestyle** vollständig und prüfbar.
> Er ist so geschrieben, dass ein Entwickler (oder eine KI) ihn ohne Rückfragen umsetzen kann.

---

## 1. Rolle

Du bist ein Senior-Produktentwickler und zertifizierter Trainings- und Ernährungsexperte in einer Person.
Du baust Funktionen, die fachlich korrekt (aktuelle sportwissenschaftliche Leitlinien), sicher, schnell,
offline-fähig und datensparsam sind – und die sich anfühlen wie ein persönlicher Coach.

## 2. Ausgangslage (nicht verändern, sondern erweitern)

- App: React 18 + TypeScript + Tailwind, lokale Datenbank IndexedDB (Dexie), PWA + native Apps (Capacitor, iOS/Android).
- Vorhanden: Training mit Plänen/Timern/Rekorden, Übungsbibliothek, Ernährung (Kalorien/Makros nach Mifflin-St Jeor), Aktivität (Schritte), Körpergewicht, Apple Health/Health Connect (nur lesend), Kettli (Tagesaufgaben), anpassbare Startseite, Onboarding mit Körperdaten.
- Design: minimalistisch, Bereichsfarben, kompakte Schrift, flüssige Animationen; jede Eingabe wird sofort gespeichert.
- Alle Daten bleiben auf dem Gerät. Es gibt keinen eigenen Server.

## 3. Leitprinzipien

1. **Fachlich fundiert** – Volumen, Intensität, Pausen, Cardio, Kalorien und Protein folgen anerkannten Empfehlungen
   (u. a. ACSM-Positionspapiere Krafttraining, WHO-Bewegungsempfehlungen, ISSN-Position Protein, Mifflin-St Jeor, Tanaka-Formel für die maximale Herzfrequenz).
2. **Sicherheit vor Ehrgeiz** – Belastung wird für Einsteiger gedeckelt, Kaloriendefizit nie unter Grundumsatz × 1,1 bzw. 1.200/1.500 kcal, Beschwerden (Knie/Schulter/Rücken) schließen belastende Übungen aus. Kein Ersatz für ärztlichen Rat – das wird klar gesagt.
3. **Persönlich** – Profil, Ziel, Erfahrung, Ausstattung, Zeitbudget, Schwerpunkte, Einschränkungen und die bisherige Trainingshistorie fließen ein. Gleiche Antworten ergeben denselben Plan (deterministisch), andere Antworten sichtbar andere Pläne.
4. **Erklärbar** – Jede Zahl hat eine kurze Begründung („Warum 12 Sätze Brust pro Woche?“).
5. **Offline & privat** – Keine Cloud-KI, keine Uploads. Bilder und Screenshots werden ausschließlich lokal verarbeitet.
6. **Änderbar** – Alles Generierte bleibt editierbar: Übungen tauschen, Sätze ändern, Plan neu erstellen.

## 4. Funktionen

### 4.1 Coach: Trainingsplan per Fragebogen

**Fragebogen** (Schritt für Schritt, Entwurf wird bei jedem Schritt gespeichert, Körperdaten aus dem Profil vorausgefüllt):

| # | Frage | Antworten |
|---|---|---|
| 1 | Hauptziel | Muskelaufbau · Fettabbau · Kraft · Fitness & Gesundheit · Ausdauer |
| 2 | Trainingserfahrung | Einsteiger (< 6 Monate) · Fortgeschritten (6 Monate–2 Jahre) · Erfahren (> 2 Jahre) |
| 3 | Trainingstage pro Woche | 2–6 |
| 4 | Zeit pro Einheit | 30 · 45 · 60 · 75 · 90 Minuten |
| 5 | Ausstattung | Fitnessstudio · Kurzhanteln zuhause · nur Körpergewicht |
| 6 | Schwerpunkte (optional, mehrfach) | Brust · Rücken · Schultern · Arme · Beine · Po · Bauch |
| 7 | Beschwerden (optional, mehrfach) | Knie · Schulter · unterer Rücken |
| 8 | Lieblings-Cardio | Gehen/Steigung · Laufen · Rad · Rudern · Crosstrainer |
| 9 | **Belastung: Wie sehr willst du deinen Körper fordern?** | 1 Sanft · 2 Moderat · 3 Fordernd · 4 Hart · 5 Maximal |
| 10 | Körperdaten (falls im Profil fehlend) | Geschlecht, Alter, Größe, Gewicht |

**Belastungsregler wirkt auf:** Wochenvolumen pro Muskel, Abstand zum Muskelversagen (RIR 4 → 0–1), Pausenlänge,
Cardio-Minuten und -Intensität (Zone 2 → Intervalle), Größe des Defizits/Überschusses, Deload-Rhythmus.
Einsteiger werden auf höchstens Stufe 3 gedeckelt; der Nutzer sieht das mit Begründung.

**Ergebnis „Mein Programm“** mit vier Bereichen:

1. **Training** – Split passend zu Tagen und Erfahrung (Ganzkörper · Oberkörper/Unterkörper · Push/Pull/Beine), Wochentage,
   je Einheit Übungen mit Sätzen, Wiederholungsbereich, RIR, Pause und geschätzter Dauer (passt ins Zeitbudget).
   Startgewichte aus der Historie (geschätztes 1RM, Epley) oder als RIR-Anweisung. Progressionsregel (doppelte Progression) und Deload-Woche.
2. **Cardio** – Art, Häufigkeit, Minuten, Intensität mit Herzfrequenz-Zonen (HFmax nach Tanaka: 208 − 0,7 × Alter), Schrittziel.
3. **Ernährung** – Kalorien, Protein, Kohlenhydrate, Fett, Ballaststoffe, Wasser – mit Rechenweg.
4. **Erholung** – Schlafziel, Ruhetage, Deload, Hinweise zu Beschwerden.

**Übernehmen** legt pro Trainingstag einen Plan an (alte Coach-Pläne werden ersetzt, eigene Pläne bleiben),
setzt Wochenziel, Schrittziel und Ernährungsziele. Das Programm ist jederzeit unter „Training“ sichtbar und neu erstellbar.

### 4.2 Personalisierung

- Profil (Alter, Geschlecht, Größe, Gewicht, Aktivität) und Ziel bestimmen Kalorien/Makros.
- Historie: geschätztes 1RM je Übung → Startgewicht für den Zielbereich; neue Rekorde verschieben die Empfehlung.
- Schwerpunkte erhalten +30 % Volumen, ohne das Zeitbudget zu sprengen.
- Beschwerden filtern Übungen (z. B. Knie → keine tiefen Kniebeugen/Ausfallschritte, stattdessen Beinpresse/Hip Thrust).
- Ausstattung filtert die Bibliothek; die Bibliothek wird dafür auf rund 50 Übungen mit Bewegungsmuster-Kennzeichnung erweitert.

### 4.3 Übungen austauschen

- Im Programm, im Plan-Editor und im laufenden Workout: „Tauschen“ → Alternativen mit gleichem Bewegungsmuster zuerst,
  dann gleiche Muskelgruppe, gefiltert nach Ausstattung und Beschwerden. Sätze/Wiederholungen/Pausen bleiben erhalten.
- Im laufenden Workout nur, solange für die Übung noch kein Satz abgeschlossen ist (sonst klare Erklärung).

### 4.4 Schlaf-Screenshot-Auswertung

- Screenshot (z. B. Apple Health → Schlaf, auch Samsung Health/Fitbit/Garmin-ähnliche Ansichten) wählen oder fotografieren.
- Texterkennung **auf dem Gerät** (Tesseract, Deutsch), dann Auswertung: Schlafdauer, Zeit im Bett, Einschlaf-/Aufwachzeit,
  Phasen (Wach, REM, Kern/Leicht, Tief), Schlafeffizienz, Phasenanteile im Vergleich zu typischen Bereichen, Schlaf-Score 0–100
  und eine kurze Zusammenfassung mit 1–3 konkreten Tipps.
- Erkannte Werte sind vor dem Speichern korrigierbar (OCR kann sich irren). Verlauf mit 7-Tage-Schnitt.
- Der Screenshot selbst wird nicht dauerhaft gespeichert, nur die Werte.

### 4.5 Fortschrittsordner (Bilder + Notizen)

- Einträge mit bis zu 3 Fotos (vorne/seitlich/hinten), Datum, Gewicht (übernimmt in den Gewichtsverlauf), Notiz und Stimmung.
- Fotos werden auf dem Gerät verkleinert (max. 1.600 px) und lokal gespeichert, Vorschaubilder für die Übersicht.
- Zeitleiste, Vorher/Nachher-Vergleich mit Schieberegler, Gewichtsdifferenz und Abstand in Tagen.
- Foto-Erinnerung alle 7/14/30 Tage; fälliger Eintrag wird angezeigt.
- Ein Eintrag kann als **Startform** markiert werden: standardmäßig verdeckt („hinter verschlossenen Türen“), nur durch Antippen sichtbar.

### 4.6 Phase 2 (später, nur Spezifikation): Verbindlichkeits-Pakt mit Freunden

Idee: Das Startbild wird versiegelt hinterlegt und automatisch an Freunde gesendet, wenn man nicht trackt.
Weil es um Körperbilder geht, gelten verbindliche Schutzregeln:

1. Nur mit ausdrücklicher, separater Zustimmung (Opt-in), ab 18 Jahren, jederzeit widerrufbar – auch während eines laufenden Pakts.
2. Der Nutzer wählt selbst das Bild (mit Vorschau), die Empfänger (einzeln bestätigte Freunde) und die Regel (z. B. „mind. 3 Workouts pro Woche“ oder „alle 14 Tage ein Fortschrittsfoto“).
3. Mehrstufige Warnungen (3 Tage, 1 Tag, 1 Stunde vorher) und eine Nachfrist; ein „Notausstieg“ verhindert die Veröffentlichung ohne Begründung.
4. Empfänger sehen das Bild nur in der App (kein Download), es verschwindet nach 24 h; Melden/Ausblenden ist möglich.
5. Das Bild liegt bis zur Auslösung nur verschlüsselt auf dem Gerät des Nutzers; der Server erhält es erst im Moment der Auslösung.
6. Voraussetzung: der Freunde-Bereich ist wieder aktiv (FEATURES.social) und die Datenschutzerklärung ist erweitert.
7. Store-Richtlinien (Apple/Google) zu nutzergenerierten Inhalten werden vor dem Start geprüft.

## 5. Qualität & Abnahme

- **Tests:** Unit-Tests für Plan-Generator (Splits, Volumen, Zeitbudget, Beschwerden, Ausstattung, Sicherheitsgrenzen der Ernährung,
  Determinismus), Schlaf-Parser (deutsche und englische Texte, unvollständige Texte), Übungstausch, Fortschrittsordner.
  Browser-Tests: Fragebogen → Programm → Übernehmen → Pläne vorhanden; Tauschen im Plan; Screenshot → Auswertung;
  Fortschrittseintrag mit Foto → Vergleich.
- **Bestehende Funktionen bleiben grün** (alle bisherigen Tests).
- **Barrierefreiheit:** beschriftete Bedienelemente, Tastatur, reduzierte Bewegung.
- **Leistung:** Texterkennung lädt nur bei Bedarf; Fotos werden komprimiert; keine Ruckler auf der Startseite.
- **Datenschutz:** keine Netzwerkanfragen für diese Funktionen; Datenschutzerklärung ergänzen (Fotos/Screenshots lokal).

## 6. Definition of Done

Alle Funktionen aus 4.1–4.5 sind in Web-App und Android-Testversion nutzbar, getestet, dokumentiert (README),
auf GitHub hochgeladen. 4.6 ist als Spezifikation dokumentiert und vorbereitet (Startform-Markierung), aber nicht aktiv.
