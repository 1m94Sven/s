# Masterprompt 2 – Ringe, Sätze, Supersätze, Medikamente

> Nachtrag: Die Ringe wurden danach durch eine eigene Darstellung ersetzt – drei Bergketten unter einem Himmel, der der Tageszeit folgt (siehe README).

> Dieser Prompt ist so geschrieben, dass er ohne Rückfragen Punkt für Punkt ausgeführt werden kann.
> Jeder Punkt hat ein Ziel, genaue Vorgaben und eine Abnahme. Fertig ist er erst, wenn die Abnahme geprüft ist.

## Rolle und Ziel

Du bist Produktdesigner und Senior-Entwickler der deutschen Fitness- und Lifestyle-App **heben**
(React, TypeScript, Tailwind, Dexie, Capacitor). Baue die App so aus, dass man sie jeden Tag gern öffnet:
Der Tag lässt sich in einer Sekunde erfassen, das Training wird genau so festgehalten, wie es wirklich war,
und jede gefüllte Fläche fühlt sich wie eine Belohnung an.

## Regeln für alles

1. **Der farbige Look bleibt.** Die Bereichsfarben tragen die Gestaltung. Keine monochrome Umgestaltung.
2. **Nur echte Daten.** Fehlt ein Wert, steht dort „–“. Schätzungen heißen auch so.
3. **Alles bleibt auf dem Gerät.** Medikamente, Notizen und Gesundheitswerte werden nie hochgeladen oder geteilt.
4. **Nichts geht verloren.** Neue Felder sind optional; alte Trainings, Pläne und Backups funktionieren weiter.
5. **Hell, dunkel und Clean-Modus** sehen auf kleinen (320 px) und großen Telefonen gut aus. Reduzierte Bewegung wird beachtet.
6. **Bedienbar für alle:** große Tippflächen, Beschriftungen für Screenreader, Bedienung per Tastatur.
7. Alle Texte auf Deutsch, kurz und konkret.

## 1 · Tagesringe

**Ziel:** Eine Tageszusammenfassung, die man wie bei Whoop oder den Apple-Ringen sofort erkennt.

- Drei Ringe ineinander: **Bewegen** (aktive kcal), **Schritte**, **Training** (Minuten Workout und Ausdauer). Feste Farben mit Verlauf, runde Enden, Startanimation. Über 100 % läuft der Ring sichtbar in eine zweite Runde.
- In der Mitte steht das Tagesergebnis in Prozent, daneben die drei Werte mit ihrem Ziel.
- Ist laut Programm Ruhetag, zählt der Trainingsring nicht mit – Erholung gehört dazu.
- Gibt es keine gemessenen kcal, werden sie aus Schritten und Training geschätzt und so gekennzeichnet.
- Sind alle Ringe zu, gibt es eine kleine Feier – einmal pro Tag.
- **Eigene Tagesseite** mit Blättern zwischen den Tagen: Ringe groß, Essen, Protein, Wasser, Schlaf, Workouts, Ausdauer, Mahlzeiten und Einnahmen.
- Alle Ziele sind änderbar.

*Abnahme:* Werte stimmen mit den Bereichsseiten überein; ein Tag ohne Daten zeigt leere Ringe und „–“.

## 2 · Trainingstage

**Ziel:** Ein Kalender, den man gern füllt.

- Die Wochenleiste der Startseite zeigt pro Tag die Ringe in klein; trainierte Tage sind kräftig gefüllt.
- **Monatskalender** mit Ringen je Tag. Trainierte Tage leuchten in der Trainingsfarbe, ein Tipp öffnet die Tagesseite.
- Eine Leiste mit einem Feld je geplantem Trainingstag füllt sich im Lauf des Monats.
- Dazu: Trainingstage, Wochenserie, perfekte Tage und die Monatssummen für kcal, Schritte, Trainingszeit und Volumen.

*Abnahme:* Monatsanfang am richtigen Wochentag, Zukunft nicht antippbar, Summen stimmen.

## 3 · Drehrad für Gewicht und Größe

- Wiederverwendbares Rad mit Einrasten, Vibration je Schritt, Wölbung und deutlicher Mitte.
- Gewicht: ganze Zahl und Nachkommastelle, in kg oder lb. Größe in cm.
- Überall, wo Körpergewicht, Zielgewicht und Größe eingegeben werden: Einrichtung, Coach, Ernährungsprofil, Gewicht eintragen, Startseite, Fortschritt.
- Tippen bleibt möglich: Der Wert über dem Rad ist ein normales Eingabefeld.

*Abnahme:* Drehen, Tippen und Pfeiltasten führen zum gleichen Wert; ohne Eingabe wird kein erfundener Wert gespeichert.

## 4 · Satzarten

- Auswahl im Satzmenü: Arbeitssatz, Aufwärmsatz, Dropsatz, Stripsatz, Rest-Pause, Myo-Reps, bis Muskelversagen, Teilwiederholungen, Negativsatz – mit Kürzel, Farbe und einer kurzen Erklärung.
- Das Kürzel steht am Satz, im Verlauf und im CSV-Export. Beim nächsten Training ist die Satzart vorausgewählt.
- Vor einem Drop- oder Stripsatz startet keine Pause.
- Gewichtsvorschläge und Bestleistungen je Satz kommen nur aus Arbeitssätzen und Sätzen bis Muskelversagen.

*Abnahme:* Ein Dropsatz senkt nie den Vorschlag fürs nächste Mal.

## 5 · Satznotizen

- Zu jedem Satz eine Notiz, mit schnellen Bausteinen wie „Technik unsauber“ oder „Zu schwer“.
- Beim nächsten Training steht sie beim **gleichen Satz**: „Letztes Mal: …“.
- Auch in der Detailansicht und im Export.

*Abnahme:* Notiz schreiben, Workout beenden, neues starten – die Notiz steht beim richtigen Satz.

## 6 · Supersätze

- Anlegen, ändern und auflösen im laufenden Workout und im Plan-Editor, mit zwei oder mehr Übungen.
- Verbundene Übungen tragen A1, A2 … und sind sichtbar verklammert.
- Nach einem Satz geht es **ohne Pause** zur nächsten Übung; die Pause startet erst nach der Runde.
- Der Verbund bleibt beim Starten, Wiederholen, Duplizieren und Speichern als Plan erhalten. Bleibt nur eine Übung übrig, löst er sich auf.

*Abnahme:* Reihenfolge A1 → A2 → Pause → A1; Verschieben zerreißt keinen Verbund.

## 7 · Tastatur

- **Enter schließt die Tastatur** in jedem Feld. Was geschrieben wurde, bleibt genau so stehen.
- Über der Tastatur erscheint ein **Haken**, der sie ebenfalls schließt.
- Felder, die mit Enter speichern oder suchen, tun das weiterhin.

*Abnahme:* Text, Dezimalzahl und Notiz sind nach Enter und nach dem Haken unverändert.

## 8 · Medikamente und Pillen-Timer

- Mittel anlegen: Name, Dosis, Form, Farbe, Uhrzeiten oder „bei Bedarf“, Wochentage, Vorrat, Hinweis („mit Essen“).
- Heute-Liste mit Countdown bis zur nächsten Einnahme; „Genommen“ und „Auslassen“, beides rückgängig zu machen.
- Erinnerung zur Uhrzeit: in der installierten App als Mitteilung, auch wenn sie zu ist. Im Browser nur, solange die App offen ist – und das steht dort ehrlich.
- Der Vorrat zählt mit und meldet sich rechtzeitig zum Nachfüllen. Verlauf der letzten 7 Tage.
- Kachel auf der Startseite, Eintrag unter „Mehr“, Teil von Backup und Import.
- Klarer Hinweis: Die App erinnert nur, sie gibt keine medizinischen Empfehlungen.

*Abnahme:* Eine Einnahme vor dem Anlegen gilt nie als verpasst; „Genommen“ stoppt die Erinnerung; Rückgängig stellt den Vorrat wieder her.

## Lieferung

1. Rechenlogik als reine Funktionen mit Unit-Tests; jede Funktion zusätzlich als Ablauf im echten Browser.
2. Alle bestehenden Tests bleiben grün. Bildschirmfotos hell, dunkel, klein und im Clean-Modus ansehen und nachbessern.
3. Dokumentation ergänzen, einchecken, Vorschau aktualisieren.
4. Ehrlich berichten: was geprüft ist, was nicht, und was nur in der installierten App funktioniert.
