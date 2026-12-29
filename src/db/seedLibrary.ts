/**
 * The big exercise library (v13). One exercise per line:
 *   id | German name | English name | equipment | tracking | muscles with level (see lib/muscles) | how to do it | other search words
 * `# group` starts a muscle group. Equipment: b barbell, d dumbbell, m machine, c cable, w bodyweight, k kettlebell, g band, o other.
 * Tracking: r weight × reps, w reps with optional extra weight, t time. `@name` stands for a common set of muscles.
 */
export const MUSCLE_SETS: Record<string, string> = {
  flat: 'chestLow3 chestUp2 deltF2 triceps2',
  inc: 'chestUp3 chestLow2 deltF2 triceps2',
  dec: 'chestLow3 triceps2 deltF1',
  fly: 'chestLow3 chestUp2 deltF1',
  ohp: 'deltF3 deltS2 triceps2 trapUp1 chestUp1',
  pull: 'lats3 scapula2 biceps2 trapMid1 forearms1',
  row: 'lats3 trapMid3 scapula2 deltB2 biceps2',
  rear: 'deltB3 trapMid2 scapula2',
  curl: 'biceps3 forearms1',
  squat: 'quads3 glutes2 adductors2 hams1 lowback1',
  lunge: 'quads3 glutes2 hams1 adductors1 gluteMed1',
  rdl: 'hams3 glutes2 lowback2 forearms1',
  abs: 'abs3 obliques1',
};

export const LIBRARY = `
# chest
decline-bench-press|Negativbankdrücken|Decline Bench Press|b|r|@dec|Kopf tiefer als die Hüfte, Beine fixiert. Stange zur unteren Brust senken und senkrecht nach oben drücken.|schrägbank negativ decline
close-grip-floor-press|Bodendrücken mit der Langhantel|Floor Press|b|r|chestLow3 triceps3 deltF1|Auf dem Boden liegen, Stange senken, bis die Oberarme den Boden berühren, kurz halten und hochdrücken. Schont die Schultern.|floor press
db-floor-press|Bodendrücken mit Kurzhanteln|Dumbbell Floor Press|d|r|chestLow3 triceps2 deltF1|Rückenlage, Hanteln über der Brust. Senken, bis die Oberarme den Boden berühren, dann hochdrücken.|floor press
decline-db-press|Negativdrücken mit Kurzhanteln|Decline Dumbbell Press|d|r|@dec|Auf der Negativbank Hanteln seitlich der unteren Brust ablassen und nach oben zusammenführen.|decline
smith-bench-press|Bankdrücken an der Multipresse|Smith Machine Bench Press|m|r|@flat|Bank so stellen, dass die Stange auf die untere Brust trifft. Kontrolliert senken und hochdrücken.|smith machine
smith-incline-press|Schrägbankdrücken an der Multipresse|Smith Machine Incline Press|m|r|@inc|Bank auf 30–45°, Stange zur oberen Brust führen und nach oben drücken.|smith machine
incline-chest-press-machine|Schrägbrustpresse (Maschine)|Incline Chest Press Machine|m|r|@inc|Sitz so einstellen, dass die Griffe auf Höhe der oberen Brust sind. Schulterblätter an der Lehne lassen.|hammer strength
decline-chest-press-machine|Negativbrustpresse (Maschine)|Decline Chest Press Machine|m|r|@dec|Griffe nach vorne unten drücken, Schultern tief lassen, langsam zurück.|hammer strength
pec-deck|Butterfly (Maschine)|Pec Deck|m|r|@fly|Rücken an der Lehne, Arme leicht gebeugt. Griffe vor der Brust zusammenführen und langsam öffnen.|butterfly fliegende brustmaschine
incline-db-fly|Fliegende auf der Schrägbank|Incline Dumbbell Fly|d|r|chestUp3 chestLow2 deltF1|Bank auf 30°. Hanteln mit leicht gebeugten Armen weit öffnen und über der oberen Brust zusammenführen.|flys schrägbankfliegende
low-cable-fly|Cable Flys von unten nach oben|Low to High Cable Fly|c|r|chestUp3 chestLow1 deltF2|Rollen unten. Griffe in einem Bogen nach vorne oben bis auf Augenhöhe führen.|kabelzug fliegende crossover
high-cable-fly|Cable Flys von oben nach unten|High to Low Cable Fly|c|r|chestLow3 deltF1|Rollen oben. Griffe in einem Bogen nach unten vor die Hüfte führen, Brust anspannen.|kabelzug crossover fliegende kabelkreuzen
cable-chest-press|Brustdrücken am Kabelzug|Standing Cable Press|c|r|chestLow3 chestUp2 deltF2 triceps2 abs1|Schrittstellung, Rollen auf Brusthöhe. Griffe nach vorne drücken, Rumpf bleibt fest.|kabel brustpresse
db-pullover|Überzüge mit Kurzhantel|Dumbbell Pullover|d|r|chestLow3 lats2 serratus2 triceps1|Schultern auf der Bank, Hantel mit fast gestreckten Armen hinter den Kopf senken und über die Brust ziehen.|pullover
squeeze-press|Squeeze Press mit Kurzhanteln|Dumbbell Squeeze Press|d|r|chestLow3 chestUp2 triceps2 deltF1|Hanteln über der Brust fest aneinanderdrücken und in dieser Spannung senken und heben.|
plate-press|Scheibendrücken vor der Brust|Svend Press|o|r|chestLow3 chestUp2 deltF2|Eine Scheibe zwischen den Handflächen zusammenpressen und nach vorne strecken, dann zurück zur Brust.|svend press hantelscheibe
landmine-press|Landmine-Drücken|Landmine Press|b|r|chestUp3 deltF3 triceps2 serratus2 abs1|Stangenende auf Schulterhöhe halten und schräg nach vorne oben drücken. Rippen unten lassen.|landmine
knee-push-up|Liegestütze auf den Knien|Knee Push-up|w|w|chestLow3 chestUp2 triceps2 deltF2 abs1|Knie am Boden, Körper von den Knien bis zum Kopf gerade. Brust senken und hochdrücken.|push up leicht anfänger
incline-push-up|Liegestütze erhöht (Hände auf Bank)|Incline Push-up|w|w|chestLow3 triceps2 deltF1 abs1|Hände auf einer Bank oder Kante. Je höher die Hände, desto leichter.|push up leicht anfänger
decline-push-up|Liegestütze mit erhöhten Füßen|Decline Push-up|w|w|chestUp3 chestLow2 deltF2 triceps2 serratus2 abs1|Füße auf eine Bank stellen, Körper gerade halten. Betont die obere Brust.|push up schwer
wide-push-up|Breite Liegestütze|Wide Push-up|w|w|chestLow3 chestUp2 deltF2 triceps1 serratus1 abs1|Hände deutlich breiter als die Schultern, Ellenbogen schräg nach hinten.|push up
archer-push-up|Archer-Liegestütze|Archer Push-up|w|w|chestLow3 chestUp2 triceps2 deltF2 serratus2 abs1|Hände sehr breit, Gewicht abwechselnd auf eine Seite verlagern, der andere Arm bleibt gestreckt.|einarmig push up
ring-push-up|Liegestütze an Ringen|Ring Push-up|o|w|chestLow3 chestUp2 triceps2 deltF2 serratus2 abs2|Ringe knapp über dem Boden. Körper gerade, Ringe ruhig halten, unten leicht öffnen.|trx schlingentrainer push up
clap-push-up|Explosive Liegestütze|Clap Push-up|w|w|chestLow3 triceps2 deltF2 serratus1 abs1|So kraftvoll hochdrücken, dass die Hände abheben. Weich landen.|klatschen plyometrisch push up
assisted-dips|Dips mit Unterstützung (Maschine)|Assisted Dips|m|w|chestLow3 triceps2 deltF2|Mit den Knien auf das Polster. Mehr Gegengewicht macht es leichter, deshalb nur die Wiederholungen eintragen.|dip maschine
ring-dips|Dips an Ringen|Ring Dips|o|w|chestLow3 triceps3 deltF2 serratus1|Ringe eng am Körper halten, tief absenken und bis in die gestreckten Arme drücken.|ringe turnringe
single-arm-cable-fly|Einarmige Cable Flys|Single-arm Cable Fly|c|r|chestLow3 chestUp2 deltF1 obliques1|Seitlich zum Kabelzug stehen und den Arm bis vor die Körpermitte führen.|einarmig fliegende
band-chest-press|Brustdrücken mit Band|Band Chest Press|g|w|@flat|Band hinter dem Rücken fixieren und beide Hände nach vorne drücken.|widerstandsband theraband
guillotine-press|Guillotine-Drücken|Guillotine Press|b|r|chestUp3 chestLow2 deltF2 triceps1|Breiter Griff, Stange zum oberen Brustbein senken. Nur mit leichtem Gewicht.|neck press

# back
wide-pull-up|Breite Klimmzüge|Wide-grip Pull-up|w|w|lats3 scapula3 trapMid2 biceps1 deltB1 forearms1|Griff deutlich breiter als die Schultern. Brust zur Stange ziehen, Ellenbogen nach unten.|pull up weit
neutral-pull-up|Klimmzüge im neutralen Griff|Neutral-grip Pull-up|w|w|@pull|Handflächen zeigen zueinander. Schont Ellenbogen und Schultern.|hammergriff parallelgriff pull up
assisted-pull-up|Klimmzüge mit Unterstützung|Assisted Pull-up|m|w|@pull|An der Maschine auf das Polster knien. Mehr Gegengewicht macht es leichter, deshalb nur die Wiederholungen eintragen.|klimmzugmaschine gravitron
band-pull-up|Klimmzüge mit Band|Band-assisted Pull-up|g|w|@pull|Band an der Stange befestigen und einen Fuß hineinstellen. Je dicker das Band, desto leichter.|widerstandsband anfänger
negative-pull-up|Negative Klimmzüge|Negative Pull-up|w|w|@pull|Mit einem Sprung nach oben und so langsam wie möglich ablassen. Der beste Weg zum ersten Klimmzug.|exzentrisch anfänger
muscle-up|Muscle-up|Muscle-up|w|w|lats3 chestLow2 triceps2 biceps2 scapula2 deltF1 abs1 forearms1|Explosiv bis zur Brust ziehen, über die Stange rollen und in den Stütz drücken.|calisthenics
scapular-pull-up|Schulterblatt-Klimmzüge|Scapular Pull-up|w|w|trapMid3 lats2 scapula2 forearms1|Im Hang nur die Schulterblätter nach unten ziehen, die Arme bleiben gestreckt.|scap pull
close-grip-pulldown|Latzug mit engem Griff|Close-grip Lat Pulldown|c|r|@pull|Enger Parallelgriff. Zur oberen Brust ziehen, Brust raus, langsam nach oben lassen.|latziehen v griff
underhand-pulldown|Latzug im Untergriff|Underhand Lat Pulldown|c|r|lats3 biceps3 scapula2 trapMid1 forearms1|Handflächen zeigen zu dir. Stange zur oberen Brust ziehen, Ellenbogen eng am Körper.|latziehen reverse
single-arm-pulldown|Einarmiger Latzug|Single-arm Lat Pulldown|c|r|@pull|Ellenbogen zur Hüfte ziehen, den Oberkörper dabei gerade halten.|latziehen einarmig
pulldown-machine|Latzugmaschine (geführt)|Lat Pulldown Machine|m|r|@pull|Oberschenkel fixieren, Griffe nach unten zur Schulter ziehen und langsam zurücklassen.|hammer strength latziehen
straight-arm-pulldown|Überzüge am Kabel|Straight-arm Pulldown|c|r|lats3 triceps1 deltB1 abs1|Arme fast gestreckt, Stange von oben in einem Bogen zu den Oberschenkeln ziehen.|pullover latdrücken straight arm
pullover-machine|Überzugmaschine|Pullover Machine|m|r|lats3 chestLow1 serratus1 triceps1|Oberarme gegen die Polster und in einem weiten Bogen nach unten führen.|pullover
band-pulldown|Latzug mit Band|Band Lat Pulldown|g|w|@pull|Band oben befestigen, kniend oder sitzend zur Brust ziehen.|widerstandsband latziehen
pendlay-row|Pendlay-Rudern|Pendlay Row|b|r|lats3 trapMid3 scapula2 deltB2 biceps2 lowback2|Oberkörper waagerecht, jede Wiederholung startet vom Boden. Explosiv zum Bauch ziehen.|langhantelrudern
yates-row|Rudern im Untergriff (Langhantel)|Underhand Barbell Row|b|r|lats3 trapMid2 biceps3 scapula2 lowback2|Oberkörper etwas aufrechter, Handflächen nach vorne. Stange zum Bauchnabel ziehen.|yates row reverse
t-bar-row|T-Bar-Rudern|T-Bar Row|b|r|lats3 trapMid3 scapula2 deltB2 biceps2 lowback2|Stange zwischen den Beinen, Rücken gerade. Griff zum Bauch ziehen, Schulterblätter zusammen.|tbar landmine rudern
chest-supported-row|Rudern mit Brustauflage (Kurzhanteln)|Chest-supported Row|d|r|@row|Bäuchlings auf der Schrägbank liegen und Hanteln zur Hüfte ziehen. Entlastet den unteren Rücken.|seal row schrägbank
seal-row|Seal Row|Seal Row|b|r|@row|Bäuchlings auf einer erhöhten Bank, Stange vom Boden zur Bank ziehen. Kein Schwung möglich.|bankziehen
t-bar-row-machine|T-Bar-Rudern mit Brustauflage|Chest-supported T-Bar Row|m|r|@row|Brust am Polster lassen, Griffe nach hinten ziehen und oben kurz halten.|tbar
row-machine|Rudermaschine (geführt)|Seated Row Machine|m|r|@row|Brust ans Polster, Ellenbogen nah am Körper nach hinten ziehen, Schulterblätter zusammen.|hammer strength rudern sitzend
high-row-machine|Hohes Rudern (Maschine)|High Row Machine|m|r|lats3 trapMid2 scapula3 deltB2 biceps2|Griffe von oben schräg nach hinten unten ziehen.|hammer strength iso lateral
wide-cable-row|Kabelrudern mit weitem Griff|Wide-grip Cable Row|c|r|trapMid3 scapula3 deltB2 lats2 biceps2|Breite Stange zur unteren Brust ziehen, Ellenbogen nach außen.|rudern kabelzug
single-arm-cable-row|Einarmiges Kabelrudern|Single-arm Cable Row|c|r|lats3 trapMid2 scapula2 deltB1 biceps2 obliques1|Griff zur Hüfte ziehen, Schulter vorne lang werden lassen, Rumpf nicht verdrehen.|einarmig
smith-row|Rudern an der Multipresse|Smith Machine Row|m|r|lats3 trapMid3 scapula2 deltB2 biceps2 lowback1|Vorgebeugt mit geradem Rücken die geführte Stange zum Bauch ziehen.|smith machine
bent-over-db-row|Vorgebeugtes Rudern mit Kurzhanteln|Bent-over Dumbbell Row|d|r|lats3 trapMid3 scapula2 deltB2 biceps2 lowback2|Oberkörper weit nach vorne, Rücken gerade. Beide Hanteln zur Hüfte ziehen.|beidarmig
meadows-row|Meadows-Rudern|Meadows Row|b|r|lats3 trapMid2 scapula2 deltB2 biceps2 forearms1|Seitlich zum Stangenende stehen und einarmig zur Hüfte ziehen.|landmine einarmig
renegade-row|Renegade Row|Renegade Row|d|r|lats3 abs3 obliques2 scapula2 biceps2 deltF1|Im Liegestütz auf zwei Hanteln abwechselnd eine Hantel zur Hüfte ziehen. Hüfte bleibt ruhig.|plank rudern
ring-row|Rudern an Ringen|Ring Row|o|w|trapMid3 lats2 scapula2 deltB2 biceps2 abs1|Körper gerade, Brust zu den Ringen ziehen. Je flacher du liegst, desto schwerer.|trx schlingentrainer
band-row|Rudern mit Band|Band Row|g|w|@row|Band um die Füße oder einen festen Punkt legen und zur Hüfte ziehen.|widerstandsband theraband
kettlebell-row|Kettlebell-Rudern|Kettlebell Row|k|r|lats3 trapMid2 scapula2 deltB2 biceps2 forearms1|Schrittstellung, eine Hand abstützen, Kettlebell zur Hüfte ziehen.|kugelhantel
sumo-deadlift|Sumo-Kreuzheben|Sumo Deadlift|b|r|glutes3 lowback3 adductors2 quads2 hams2 trapMid1 forearms2|Breiter Stand, Zehen nach außen, Griff zwischen den Beinen. Brust hoch und den Boden wegdrücken.|deadlift
trap-bar-deadlift|Kreuzheben mit Trap-Bar|Trap Bar Deadlift|b|r|quads3 glutes3 lowback3 hams2 trapUp2 forearms2|In der Stange stehen, Griffe neben dem Körper. Schonender für den Rücken.|hexbar hex bar
rack-pull|Rack Pulls|Rack Pull|b|r|lowback3 trapMid2 trapUp2 glutes2 hams1 forearms2|Kreuzheben ab Kniehöhe. Hüfte nach vorne strecken, Rücken bleibt gerade.|teilkreuzheben
deficit-deadlift|Kreuzheben mit Defizit|Deficit Deadlift|b|r|lowback3 glutes3 hams2 quads2 trapMid1 forearms2|Auf einer kleinen Erhöhung stehen. Der längere Weg macht die unterste Phase schwerer.|deadlift
db-deadlift|Kreuzheben mit Kurzhanteln|Dumbbell Deadlift|d|r|lowback3 glutes3 hams2 quads1 forearms2|Hanteln seitlich am Körper, Rücken gerade, aus Beinen und Hüfte aufrichten.|deadlift
kettlebell-deadlift|Kreuzheben mit Kettlebell|Kettlebell Deadlift|k|r|lowback3 glutes3 hams2 quads1 adductors1 forearms1|Kettlebell zwischen den Füßen. Hüfte nach hinten schieben, greifen und aufrichten.|kugelhantel deadlift
hyperextension|Hyperextensions|Back Extension (Bench)|w|w|lowback3 glutes2 hams2|Am Gerät die Hüfte frei lassen, Oberkörper senken und bis zur geraden Linie heben.|rückenstrecker 45 grad gerät
back-extension-machine|Rückenstrecker (Maschine)|Back Extension Machine|m|r|lowback3 glutes1|Polster am oberen Rücken nach hinten drücken, langsam wieder nach vorne.|lower back
good-morning|Good Mornings|Good Morning|b|r|lowback3 hams3 glutes2|Stange auf dem Rücken, Knie leicht gebeugt. Hüfte nach hinten schieben und wieder aufrichten.|
bird-dog|Bird Dog|Bird Dog|w|w|lowback3 abs2 glutes2 deltB1|Im Vierfüßlerstand den rechten Arm und das linke Bein strecken, kurz halten, wechseln.|vierfüßlerstand rücken gesund
superman-hold|Superman halten|Superman Hold|w|t|lowback3 glutes2 hams1 trapMid1|Bauchlage, Arme und Beine gleichzeitig anheben und halten.|rückenstrecker
barbell-shrug|Schulterheben mit Langhantel|Barbell Shrug|b|r|trapUp3 trapMid1 forearms2|Schultern gerade nach oben ziehen, oben kurz halten. Nicht kreisen.|shrugs nacken
db-shrug|Schulterheben mit Kurzhanteln|Dumbbell Shrug|d|r|trapUp3 trapMid1 forearms2|Hanteln seitlich, Schultern zu den Ohren ziehen und langsam senken.|shrugs nacken
machine-shrug|Schulterheben (Maschine)|Machine Shrug|m|r|trapUp3 trapMid1 forearms1|Griffe halten und nur die Schultern heben, Arme bleiben gestreckt.|shrugs nacken multipresse
cable-shrug|Schulterheben am Kabel|Cable Shrug|c|r|trapUp3 trapMid1 forearms1|Tiefe Rolle, Stange mit gestreckten Armen halten und die Schultern heben.|shrugs nacken
y-raise|Y-Heben|Y-Raise|d|r|trapMid3 deltB2 deltS1 scapula2|Bäuchlings auf der Schrägbank die Arme in Y-Form anheben. Sehr leichtes Gewicht.|ytw haltung
neck-extension|Nackenstrecken|Neck Extension|o|r|trapUp3|Bauchlage auf der Bank, leichte Scheibe am Hinterkopf. Kopf langsam heben und senken.|nacken halstraining

# shoulders
push-press|Push Press|Push Press|b|r|deltF3 deltS2 triceps2 quads2 glutes1 trapUp1 abs1|Leicht in die Knie gehen und die Stange mit Schwung aus den Beinen über den Kopf drücken.|schwungdrücken
seated-barbell-press|Schulterdrücken sitzend (Langhantel)|Seated Barbell Press|b|r|@ohp|Rücken an der Lehne, Stange vom Schlüsselbein über den Kopf drücken.|military press overhead
behind-neck-press|Nackendrücken|Behind-the-neck Press|b|r|deltS3 deltF2 triceps2 trapUp1|Stange hinter dem Kopf bis Ohrhöhe senken. Nur bei beweglichen Schultern und mit wenig Gewicht.|
arnold-press|Arnold Press|Arnold Press|d|r|deltF3 deltS3 triceps2 trapUp1 chestUp1|Hanteln vor dem Gesicht, Handflächen zu dir. Beim Hochdrücken nach außen drehen.|schulterdrücken
shoulder-press-machine|Schulterpresse (Maschine)|Shoulder Press Machine|m|r|@ohp|Griffe auf Schulterhöhe, nach oben drücken, ohne die Ellenbogen ganz durchzudrücken.|hammer strength schulterdrücken
smith-shoulder-press|Schulterdrücken an der Multipresse|Smith Machine Shoulder Press|m|r|@ohp|Bank fast senkrecht, Stange vor dem Gesicht bis zum Kinn senken und hochdrücken.|smith machine
single-arm-db-press|Einarmiges Schulterdrücken|Single-arm Dumbbell Press|d|r|deltF3 deltS2 triceps2 trapUp1 obliques2|Eine Hantel über den Kopf drücken, der Rumpf bleibt gerade.|einarmig
kettlebell-press|Kettlebell-Schulterdrücken|Kettlebell Press|k|r|deltF3 deltS2 triceps2 trapUp1 obliques1|Kettlebell auf dem Unterarm ablegen und in einer Drehung über den Kopf drücken.|kugelhantel
z-press|Z-Press|Z Press|b|r|deltF3 deltS2 triceps2 abs2 trapUp1|Mit gestreckten Beinen auf dem Boden sitzen und die Stange über den Kopf drücken.|sitzend boden
cable-lateral-raise|Seitheben am Kabel|Cable Lateral Raise|c|r|deltS3 deltF1 trapUp1|Tiefe Rolle, Arm seitlich bis Schulterhöhe heben. Der Zug bleibt die ganze Zeit erhalten.|einarmig
machine-lateral-raise|Seitheben (Maschine)|Machine Lateral Raise|m|r|deltS3 trapUp1|Oberarme gegen die Polster und zur Seite bis Schulterhöhe heben.|seitheben gerät
seated-lateral-raise|Seitheben sitzend|Seated Lateral Raise|d|r|deltS3 deltF1 trapUp1|Aufrecht sitzen, Hanteln ohne Schwung zur Seite heben.|
leaning-lateral-raise|Seitheben mit Seitneigung|Leaning Lateral Raise|d|r|deltS3 trapUp1|An einem Gestell festhalten, zur Seite lehnen und den freien Arm bis Schulterhöhe heben.|
band-lateral-raise|Seitheben mit Band|Band Lateral Raise|g|w|deltS3 deltF1 trapUp1|Auf das Band stellen und die Arme seitlich bis Schulterhöhe heben.|widerstandsband theraband
front-raise|Frontheben mit Kurzhanteln|Dumbbell Front Raise|d|r|deltF3 chestUp1 deltS1|Arme abwechselnd oder gleichzeitig nach vorne bis Schulterhöhe heben.|
barbell-front-raise|Frontheben mit Langhantel|Barbell Front Raise|b|r|deltF3 chestUp1 deltS1|Stange mit gestreckten Armen bis Augenhöhe heben und langsam senken.|sz stange
cable-front-raise|Frontheben am Kabel|Cable Front Raise|c|r|deltF3 chestUp1 deltS1|Mit dem Rücken zum Kabelzug stehen, Seil zwischen den Beinen, Arme nach vorne heben.|
plate-front-raise|Frontheben mit Scheibe|Plate Front Raise|o|r|deltF3 chestUp1 forearms1|Scheibe seitlich greifen und bis Augenhöhe heben.|hantelscheibe
reverse-pec-deck|Reverse Butterfly (Maschine)|Reverse Pec Deck|m|r|@rear|Brust ans Polster, Arme auf Schulterhöhe nach hinten öffnen.|butterfly reverse hintere schulter
cable-reverse-fly|Reverse Flys am Kabel|Cable Reverse Fly|c|r|@rear|Kabel überkreuz greifen und die Arme auf Schulterhöhe nach außen ziehen.|hintere schulter
rear-delt-row|Rudern für die hintere Schulter|Rear Delt Row|d|r|deltB3 trapMid2 scapula2 biceps1|Vorgebeugt, Ellenbogen weit nach außen und die Hanteln zur Brust ziehen.|
band-pull-apart|Band auseinanderziehen|Band Pull-apart|g|w|@rear|Band mit gestreckten Armen vor der Brust auseinanderziehen, Schulterblätter zusammen.|widerstandsband haltung
band-face-pull|Face Pulls mit Band|Band Face Pull|g|w|@rear|Band auf Kopfhöhe befestigen, zum Gesicht ziehen und die Hände nach außen drehen.|widerstandsband
upright-row|Aufrechtes Rudern|Upright Row|b|r|deltS3 trapUp3 biceps1 forearms1|Stange nah am Körper bis zur Brust ziehen, Ellenbogen führen. Griff nicht zu eng.|sz stange rudern stehend
cable-upright-row|Aufrechtes Rudern am Kabel|Cable Upright Row|c|r|deltS3 trapUp3 biceps1|Tiefe Rolle, Griff nah am Körper bis zur Brust ziehen.|rudern stehend
db-upright-row|Aufrechtes Rudern mit Kurzhanteln|Dumbbell Upright Row|d|r|deltS3 trapUp3 biceps1|Hanteln vor dem Körper bis zur Brust ziehen, Ellenbogen zeigen nach außen.|rudern stehend
external-rotation-cable|Außenrotation am Kabel|Cable External Rotation|c|r|scapula3 deltB1|Ellenbogen am Körper, Unterarm nach außen drehen. Leichtes Gewicht, hält die Schulter gesund.|rotatorenmanschette
external-rotation-band|Außenrotation mit Band|Band External Rotation|g|w|scapula3 deltB1|Ellenbogen am Körper, Band nach außen ziehen und langsam zurück.|rotatorenmanschette theraband
db-external-rotation|Außenrotation liegend|Side-lying External Rotation|d|r|scapula3 deltB1|Seitlage, Ellenbogen an der Taille, leichte Hantel nach oben drehen.|rotatorenmanschette
cuban-press|Cuban Press|Cuban Press|d|r|scapula3 deltS2 deltB2 trapUp1|Hanteln bis Brusthöhe ziehen, Unterarme nach oben drehen und über den Kopf drücken. Leichtes Gewicht.|rotatorenmanschette
wall-handstand|Handstand an der Wand|Wall Handstand Hold|w|t|deltF3 trapUp2 triceps2 abs2 serratus1|Hände schulterbreit, Körper gestreckt und Bauch fest. Gemessen wird die Zeit.|calisthenics
handstand-push-up|Handstand-Liegestütze|Handstand Push-up|w|w|deltF3 deltS2 triceps3 trapUp2 serratus1 abs1|Im Handstand an der Wand den Kopf langsam zum Boden senken und hochdrücken.|calisthenics hspu
lu-raise|Seitheben bis über Kopf|Lu Raise|d|r|deltS3 trapUp2 deltF2|Leichte Hanteln seitlich in einem Bogen bis über den Kopf führen.|
battle-ropes|Battle Ropes|Battle Ropes|o|t|deltF3 deltS2 abs2 forearms2 lats1|Taue schnell abwechselnd auf und ab schlagen, Knie leicht gebeugt.|seile taue conditioning

# biceps
barbell-curl|Langhantelcurls|Barbell Curl|b|r|@curl|Aufrecht stehen, Ellenbogen am Körper. Stange ohne Schwung zur Brust beugen.|bizepscurls stange
ez-curl|SZ-Curls|EZ-bar Curl|b|r|@curl|Die gebogene Stange schont die Handgelenke. Ellenbogen bleiben am Körper.|sz stange ez bizepscurls
preacher-curl|Scottcurls mit SZ-Stange|Preacher Curl|b|r|@curl|Oberarme auf dem Pult, Stange langsam fast bis zur Streckung senken.|larry scott pult preacher
db-preacher-curl|Scottcurls mit Kurzhantel|Dumbbell Preacher Curl|d|r|@curl|Einen Oberarm auf das Pult legen und die Hantel kontrolliert beugen.|larry scott einarmig
machine-curl|Bizepsmaschine|Machine Biceps Curl|m|r|@curl|Oberarme auf das Polster, Griffe zur Schulter ziehen und langsam strecken.|bizepscurls gerät scott
incline-curl|Schrägbankcurls|Incline Dumbbell Curl|d|r|@curl|Zurückgelehnt auf der Schrägbank, Arme hängen hinter dem Körper. Starke Dehnung.|bizepscurls
concentration-curl|Konzentrationscurls|Concentration Curl|d|r|biceps3|Sitzend den Ellenbogen am Innenschenkel abstützen und die Hantel zur Schulter führen.|einarmig
spider-curl|Spider Curls|Spider Curl|d|r|biceps3 forearms1|Bäuchlings auf der Schrägbank, Arme hängen senkrecht. Curls ohne Schwung.|
alternating-curl|Kurzhantelcurls abwechselnd|Alternating Dumbbell Curl|d|r|@curl|Arme im Wechsel beugen und dabei die Handfläche nach oben drehen.|bizepscurls wechsel
zottman-curl|Zottman Curls|Zottman Curl|d|r|biceps3 forearms3|Normal hochcurlen, oben drehen und mit den Handflächen nach unten langsam senken.|
cable-hammer-curl|Hammer Curls am Seil|Rope Hammer Curl|c|r|biceps3 forearms2|Seil an der tiefen Rolle, Daumen zeigen nach oben.|kabel
cross-body-curl|Hammer Curls über Kreuz|Cross-body Hammer Curl|d|r|biceps3 forearms2|Hantel schräg zur gegenüberliegenden Schulter führen.|pinwheel
high-cable-curl|Curls am hohen Kabel|High Cable Curl|c|r|biceps3|Arme seitlich auf Schulterhöhe, beide Griffe zum Kopf ziehen.|doppelbizeps
bayesian-curl|Bayesian Curls|Bayesian Curl|c|r|@curl|Mit dem Rücken zur tiefen Rolle, Arm hinter dem Körper starten und beugen.|einarmig kabel
drag-curl|Drag Curls|Drag Curl|b|r|biceps3 forearms1 deltB1|Stange am Körper entlang nach oben ziehen, Ellenbogen wandern nach hinten.|
curl-21|21er Curls|21s Curl|b|r|@curl|7 Wiederholungen untere Hälfte, 7 obere Hälfte, 7 ganze Bewegungen.|einundzwanziger
band-curl|Bizepscurls mit Band|Band Curl|g|w|@curl|Auf das Band stellen und die Hände zur Schulter beugen.|widerstandsband theraband
kettlebell-curl|Kettlebell-Curls|Kettlebell Curl|k|r|biceps3 forearms2|Kettlebell am Griff halten und ohne Schwung beugen.|kugelhantel

# triceps
close-grip-bench|Enges Bankdrücken|Close-grip Bench Press|b|r|triceps3 chestLow2 chestUp1 deltF2|Griff etwa schulterbreit, Ellenbogen nah am Körper führen.|close grip
skull-crusher|Stirndrücken mit SZ-Stange|Skull Crusher|b|r|triceps3|Rückenlage, Oberarme bleiben stehen. Stange zur Stirn senken und strecken.|french press skullcrusher
db-skull-crusher|Stirndrücken mit Kurzhanteln|Dumbbell Skull Crusher|d|r|triceps3|Hanteln neben den Kopf senken, Oberarme bleiben senkrecht.|french press skullcrusher
rope-pushdown|Trizepsdrücken am Seil|Rope Pushdown|c|r|triceps3|Ellenbogen am Körper, Seil nach unten drücken und am Ende auseinanderziehen.|pushdown kabel
reverse-pushdown|Trizepsdrücken im Untergriff|Reverse-grip Pushdown|c|r|triceps3 forearms1|Handflächen nach oben, Stange nach unten strecken.|pushdown kabel
single-arm-pushdown|Einarmiges Trizepsdrücken am Kabel|Single-arm Pushdown|c|r|triceps3|Einen Arm nach unten strecken, der Ellenbogen bleibt fest.|einarmig pushdown
cable-overhead-triceps|Trizepsstrecken über Kopf am Kabel|Cable Overhead Extension|c|r|triceps3|Mit dem Rücken zum Kabelzug, Seil hinter dem Kopf und nach vorne oben strecken.|seil overhead
single-arm-overhead-triceps|Einarmiges Trizepsdrücken über Kopf|Single-arm Overhead Extension|d|r|triceps3|Hantel hinter dem Kopf senken, der Ellenbogen zeigt nach oben.|einarmig
triceps-kickback|Trizeps-Kickbacks|Triceps Kickback|d|r|triceps3 deltB1|Vorgebeugt, Oberarm am Körper. Unterarm nach hinten strecken und kurz halten.|
cable-kickback-triceps|Trizeps-Kickbacks am Kabel|Cable Triceps Kickback|c|r|triceps3 deltB1|Vorgebeugt am tiefen Kabel den Arm nach hinten strecken.|
triceps-machine|Trizepsmaschine|Triceps Extension Machine|m|r|triceps3|Oberarme aufs Polster und die Griffe nach unten strecken.|gerät
dip-machine|Dip-Maschine (sitzend)|Seated Dip Machine|m|r|triceps3 chestLow2 deltF1|Griffe neben dem Körper nach unten drücken, Schultern tief lassen.|
triceps-dips|Aufrechte Dips für den Trizeps|Upright Dips|w|w|triceps3 chestLow2 deltF2|Oberkörper senkrecht, Ellenbogen eng am Körper.|barren
diamond-push-up|Diamant-Liegestütze|Diamond Push-up|w|w|triceps3 chestLow2 deltF2 abs1|Hände unter der Brust, Daumen und Zeigefinger bilden eine Raute.|enge liegestütze push up diamond
jm-press|JM Press|JM Press|b|r|triceps3 chestLow1 deltF1|Mischung aus engem Bankdrücken und Stirndrücken: Stange Richtung Hals senken.|
tate-press|Tate Press|Tate Press|d|r|triceps3 chestLow1|Rückenlage, Hanteln mit den Ellenbogen nach außen zur Brust senken und strecken.|
band-pushdown|Trizepsdrücken mit Band|Band Pushdown|g|w|triceps3|Band oben befestigen und die Hände nach unten strecken.|widerstandsband theraband

# forearms
reverse-curl|Reverse Curls|Reverse Curl|b|r|forearms3 biceps2|Handflächen zeigen nach unten. Trainiert Unterarm und den Muskel unter dem Bizeps.|obergriff
dead-hang|Hängen an der Stange|Dead Hang|w|t|forearms3 lats2 scapula1|Mit gestreckten Armen locker hängen. Gut für Griffkraft und Schultern. Gemessen wird die Zeit.|aushängen griffkraft
wrist-curl|Handgelenkcurls|Wrist Curl|b|r|forearms3|Unterarme auf den Oberschenkeln, Handflächen oben. Nur die Handgelenke beugen.|unterarmcurls
reverse-wrist-curl|Handgelenkcurls im Obergriff|Reverse Wrist Curl|b|r|forearms3|Handflächen nach unten, Handrücken nach oben ziehen.|unterarmcurls
db-wrist-curl|Handgelenkcurls mit Kurzhantel|Dumbbell Wrist Curl|d|r|forearms3|Unterarm auf der Bank ablegen und nur das Handgelenk bewegen.|unterarmcurls
farmers-walk|Farmers Walk|Farmer's Walk|d|t|forearms3 trapUp2 abs2 obliques2 glutes1 calves1|Schwere Hanteln tragen, aufrecht und mit kleinen Schritten gehen. Gemessen wird die Zeit.|farmer carry tragen griffkraft
kettlebell-carry|Kettlebells tragen|Kettlebell Carry|k|t|forearms3 trapUp2 abs2 obliques2 glutes1|Kettlebells seitlich tragen, Schultern tief, ruhig gehen.|farmers walk kugelhantel
plate-pinch|Scheiben halten|Plate Pinch|o|t|forearms3|Zwei Scheiben mit den Fingern zusammenpressen und halten.|griffkraft pinch
wrist-roller|Handgelenkroller|Wrist Roller|o|r|forearms3 deltF1|Gewicht an der Schnur durch Drehen der Handgelenke auf- und abrollen.|griffkraft
gripper|Handtrainer|Hand Gripper|o|r|forearms3|Griffe zusammendrücken, kurz halten und langsam öffnen.|griffkraft fingerhantel
towel-hang|Hängen am Handtuch|Towel Hang|w|t|forearms3 lats1|Handtuch über die Stange legen, beide Enden greifen und hängen.|griffkraft

# quads
front-squat|Frontkniebeugen|Front Squat|b|r|quads3 glutes2 adductors2 abs2 lowback1|Stange auf den vorderen Schultern, Ellenbogen hoch, Oberkörper aufrecht.|front squat
high-bar-pause-squat|Kniebeugen mit Pause|Pause Squat|b|r|@squat|Unten zwei Sekunden halten und ohne Schwung aufstehen.|
box-squat|Box-Kniebeugen|Box Squat|b|r|quads3 glutes3 hams2 adductors2 lowback1|Kontrolliert auf eine Box setzen, Spannung halten und aufstehen.|
low-bar-squat|Low-Bar-Kniebeugen|Low-bar Squat|b|r|quads3 glutes3 adductors2 hams2 lowback2|Stange etwas tiefer auf dem Rücken, Oberkörper weiter nach vorne.|powerlifting
zercher-squat|Zercher-Kniebeugen|Zercher Squat|b|r|quads3 glutes2 abs2 adductors2 lowback2 biceps1|Stange in den Ellenbeugen halten und aufrecht beugen.|
overhead-squat|Überkopf-Kniebeugen|Overhead Squat|b|r|quads3 glutes2 deltS2 trapUp2 abs2 adductors1|Stange mit breitem Griff über dem Kopf halten und tief beugen.|
smith-squat|Kniebeugen an der Multipresse|Smith Machine Squat|m|r|quads3 glutes2 adductors1 hams1|Füße leicht vor der Stange, tief beugen und hochdrücken.|smith machine
hack-squat|Hackenschmidt-Kniebeugen|Hack Squat|m|r|quads3 glutes2 adductors1|Rücken am Polster, tief beugen und über den ganzen Fuß hochdrücken.|hack squat maschine
pendulum-squat|Pendulum Squat|Pendulum Squat|m|r|quads3 glutes2 adductors1|Schultern unter die Polster und in dem geführten Bogen tief beugen.|pendel
belt-squat|Belt Squat|Belt Squat|m|r|quads3 glutes2 adductors2|Das Gewicht hängt an der Hüfte. Entlastet den Rücken.|gürtel kniebeuge
v-squat|V-Squat (Maschine)|V-Squat|m|r|quads3 glutes2 adductors1 hams1|Schultern unter die Polster, Hüfte nach hinten und tief beugen.|
db-squat|Kniebeugen mit Kurzhanteln|Dumbbell Squat|d|r|quads3 glutes2 adductors1 hams1 forearms1|Hanteln seitlich halten, Brust aufrecht, tief beugen.|
kettlebell-front-squat|Kniebeugen mit zwei Kettlebells|Double Kettlebell Squat|k|r|quads3 glutes2 abs2 adductors1|Kettlebells vor den Schultern halten und aufrecht beugen.|kugelhantel
sissy-squat|Sissy Squats|Sissy Squat|w|w|quads3|Knie nach vorne schieben, Hüfte gestreckt, Oberkörper nach hinten lehnen.|
heel-elevated-squat|Kniebeugen mit erhöhten Fersen|Heel-elevated Squat|d|r|quads3 glutes1 adductors1|Fersen auf Scheiben oder Keil. Die Knie dürfen weit nach vorne.|cyclist squat
pistol-squat|Einbeinige Kniebeugen|Pistol Squat|w|w|quads3 glutes3 gluteMed2 hams1 adductors1 abs1|Ein Bein nach vorne strecken und auf dem anderen tief beugen.|pistol
assisted-pistol-squat|Einbeinige Kniebeugen auf die Bank|Single-leg Box Squat|w|w|quads3 glutes2 gluteMed2|Auf einem Bein langsam zur Bank absetzen und wieder aufstehen.|pistol leicht
jump-squat|Sprungkniebeugen|Jump Squat|w|w|quads3 glutes2 calves2 hams1|Beugen, explosiv abspringen und weich landen.|squat jumps plyometrisch
box-jump|Box Jumps|Box Jump|w|w|quads3 glutes3 calves2 hams1|Mit beiden Füßen auf eine Box springen, aufrichten und zurücksteigen.|kastensprung plyometrisch
single-leg-press|Einbeinige Beinpresse|Single-leg Press|m|r|quads3 glutes2 gluteMed1 adductors1 hams1|Einen Fuß mittig auf die Platte stellen, das Becken bleibt liegen.|einbeinig
wide-leg-press|Beinpresse mit breitem Stand|Wide-stance Leg Press|m|r|quads3 glutes3 adductors3 hams1|Füße hoch und breit, Zehen leicht nach außen.|sumo
single-leg-extension|Einbeiniger Beinstrecker|Single-leg Extension|m|r|quads3|Ein Bein strecken, oben kurz halten und langsam senken.|einbeinig
walking-lunge|Gehende Ausfallschritte|Walking Lunge|d|r|@lunge|Mit jedem Schritt nach vorne tief beugen, das hintere Knie fast bis zum Boden.|lunges
reverse-lunge|Ausfallschritte nach hinten|Reverse Lunge|d|r|quads3 glutes3 hams1 adductors1 gluteMed1|Nach hinten steigen und tief beugen. Schont die Knie.|lunges rückwärts
barbell-lunge|Ausfallschritte mit Langhantel|Barbell Lunge|b|r|@lunge|Stange auf dem Rücken, Schritt nach vorne, Oberkörper aufrecht.|lunges
side-lunge|Seitliche Ausfallschritte|Lateral Lunge|d|r|quads3 adductors3 glutes2 gluteMed2|Weit zur Seite steigen, ein Bein beugen, das andere bleibt gestreckt.|lunges cossack
smith-lunge|Ausfallschritte an der Multipresse|Smith Machine Lunge|m|r|@lunge|In Schrittstellung senkrecht nach unten beugen und hochdrücken.|lunges split squat
smith-split-squat|Bulgarische Kniebeugen an der Multipresse|Smith Bulgarian Split Squat|m|r|quads3 glutes3 hams1 adductors1 gluteMed1|Hinterer Fuß auf der Bank, Stange geführt. Tief beugen.|split squat smith machine
jump-lunge|Ausfallschritte mit Sprung|Jump Lunge|w|w|quads3 glutes2 calves2 hams1 gluteMed1|Aus dem Ausfallschritt abspringen und in der Luft die Beine wechseln.|plyometrisch lunges
skater-squat|Skater Squats|Skater Squat|w|w|quads3 glutes3 gluteMed2|Auf einem Bein beugen, das hintere Knie Richtung Boden führen.|einbeinig
step-down|Step-downs|Step-down|w|w|quads3 glutes2 gluteMed2|Von einer Stufe langsam mit einem Bein absenken, bis die Ferse den Boden berührt.|knie reha
sled-push|Schlitten schieben|Sled Push|o|t|quads3 glutes3 calves2 abs1 hams1|Körper schräg nach vorne, mit kräftigen Schritten schieben.|prowler
reverse-nordic|Reverse Nordic Curls|Reverse Nordic Curl|w|w|quads3 hipflex1 abs1|Kniend mit gestreckter Hüfte nach hinten lehnen und zurückkommen.|
spanish-squat|Spanische Kniebeugen|Spanish Squat|g|t|quads3 glutes1|Band in den Kniekehlen, Unterschenkel senkrecht, tief halten.|knie reha
leg-raise-straight|Gestrecktes Beinheben|Straight Leg Raise|w|w|quads3 hipflex2|Rückenlage, ein Bein gestreckt anspannen und langsam heben.|knie reha

# hamstrings
seated-leg-curl|Beinbeuger sitzend|Seated Leg Curl|m|r|hams3 calves1|Oberschenkel fixieren, Fersen unter den Sitz ziehen und langsam zurück.|leg curl
single-leg-curl|Beinbeuger einbeinig (stehend)|Standing Leg Curl|m|r|hams3 calves1|Ein Bein beugen, die Hüfte bleibt gestreckt.|einbeinig leg curl
nordic-curl|Nordic Curls|Nordic Hamstring Curl|w|w|hams3 glutes1 calves1|Füße fixieren und den gestreckten Körper so langsam wie möglich nach vorne senken.|nordics
slider-leg-curl|Beinbeuger auf Gleitern|Slider Leg Curl|w|w|hams3 glutes2 abs1|In der Brücke die Fersen auf Handtuch oder Gleitern weg- und heranschieben.|sliding
ball-leg-curl|Beinbeuger am Gymnastikball|Stability Ball Leg Curl|o|w|hams3 glutes2 abs1|Fersen auf dem Ball, Hüfte hoch und den Ball heranrollen.|swiss ball pezziball
stiff-leg-deadlift|Kreuzheben mit gestreckten Beinen|Stiff-leg Deadlift|b|r|hams3 lowback3 glutes2 forearms1|Knie fast gestreckt, Rücken gerade und Stange nah an den Beinen senken.|deadlift
single-leg-rdl|Einbeiniges Rumänisches Kreuzheben|Single-leg Romanian Deadlift|d|r|hams3 glutes3 gluteMed2 lowback1 forearms1|Auf einem Bein stehen, Hüfte nach hinten schieben, das andere Bein geht nach hinten.|einbeinig rdl
smith-rdl|Rumänisches Kreuzheben an der Multipresse|Smith Machine Romanian Deadlift|m|r|@rdl|Hüfte nach hinten schieben, Stange nah an den Beinen führen.|rdl smith machine
kettlebell-rdl|Rumänisches Kreuzheben mit Kettlebell|Kettlebell Romanian Deadlift|k|r|@rdl|Kettlebell nah am Körper, Hüfte weit nach hinten schieben.|kugelhantel rdl
cable-pull-through|Cable Pull-through|Cable Pull-through|c|r|glutes3 hams3 lowback1|Mit dem Rücken zur tiefen Rolle, Seil durch die Beine und die Hüfte nach vorne strecken.|kabel hüftstrecken
glute-ham-raise|Glute-Ham Raise|Glute-Ham Raise|w|w|hams3 glutes2 lowback1 calves1|Am Gerät den Körper aus der Waagerechten nur mit den Beinbeugern aufrichten.|ghr ghd
band-leg-curl|Beinbeuger mit Band|Band Leg Curl|g|w|hams3 calves1|Bauchlage, Band am Fuß befestigen und die Ferse zum Gesäß ziehen.|widerstandsband

# glutes
machine-hip-thrust|Hip Thrust (Maschine)|Hip Thrust Machine|m|r|glutes3 hams1 gluteMed1 quads1|Polster auf der Hüfte, Becken nach oben drücken und oben kurz halten.|glute drive
smith-hip-thrust|Hip Thrust an der Multipresse|Smith Machine Hip Thrust|m|r|glutes3 hams1 gluteMed1 quads1|Schultern auf der Bank, Stange auf der Hüfte und nach oben drücken.|smith machine
db-hip-thrust|Hip Thrust mit Kurzhantel|Dumbbell Hip Thrust|d|r|glutes3 hams1 gluteMed1|Hantel auf der Hüfte halten, Schultern auf der Bank, Becken heben.|
single-leg-hip-thrust|Einbeiniger Hip Thrust|Single-leg Hip Thrust|w|w|glutes3 gluteMed2 hams2|Ein Bein in der Luft, mit dem anderen die Hüfte bis zur Streckung heben.|einbeinig
single-leg-glute-bridge|Einbeinige Glute Bridge|Single-leg Glute Bridge|w|w|glutes3 gluteMed2 hams2 abs1|Rückenlage, ein Bein strecken und die Hüfte mit dem anderen heben.|einbeinig brücke
cable-kickback|Kickbacks am Kabel|Cable Glute Kickback|c|r|glutes3 hams1|Manschette am Fuß, Bein nach hinten führen, der Oberkörper bleibt ruhig.|po
glute-kickback-machine|Kickbacks (Maschine)|Glute Kickback Machine|m|r|glutes3 hams1|Fuß gegen die Platte und das Bein nach hinten oben strecken.|po gerät
donkey-kick|Donkey Kicks|Donkey Kick|w|w|glutes3 hams1|Im Vierfüßlerstand ein gebeugtes Bein nach oben drücken.|po vierfüßler
fire-hydrant|Fire Hydrants|Fire Hydrant|w|w|gluteMed3 glutes2|Im Vierfüßlerstand das gebeugte Bein zur Seite heben.|po abspreizen
hip-abduction-machine|Abduktorenmaschine|Hip Abduction Machine|m|r|gluteMed3 glutes2|Knie gegen die Polster nach außen drücken und langsam zurück.|abduktion außen po
cable-hip-abduction|Beinabspreizen am Kabel|Cable Hip Abduction|c|r|gluteMed3 glutes1|Manschette am äußeren Fuß, Bein gestreckt zur Seite führen.|abduktion
side-lying-leg-raise|Seitliches Beinheben liegend|Side-lying Leg Raise|w|w|gluteMed3 glutes1|Seitlage, oberes Bein gestreckt anheben, Zehen zeigen nach vorne.|abduktion
clamshell|Muschel|Clamshell|w|w|gluteMed3 glutes2|Seitlage, Knie gebeugt, Füße zusammen und das obere Knie öffnen.|clamshells band
band-walk|Seitwärtsgehen mit Band|Lateral Band Walk|g|w|gluteMed3 glutes2 quads1|Band um die Knie oder Knöchel, leicht gebeugt zur Seite gehen.|monster walk
sumo-squat|Sumo-Kniebeugen|Sumo Squat|d|r|glutes3 adductors3 quads3 hams1|Breiter Stand, Zehen nach außen, Hantel zwischen den Beinen.|plie
curtsy-lunge|Knicks-Ausfallschritte|Curtsy Lunge|d|r|glutes3 gluteMed3 quads2 adductors1|Ein Bein schräg hinter das andere setzen und beugen.|curtsy lunges
b-stance-hip-thrust|B-Stance Hip Thrust|B-stance Hip Thrust|b|r|glutes3 gluteMed2 hams1 quads1|Ein Fuß trägt fast das ganze Gewicht, der andere stützt nur.|
frog-pump|Frog Pumps|Frog Pump|w|w|glutes3 gluteMed1 adductors1|Rückenlage, Fußsohlen aneinander, Knie außen und die Hüfte heben.|po
kettlebell-swing|Kettlebell Swings|Kettlebell Swing|k|r|glutes3 hams3 lowback2 abs1 forearms1|Kettlebell aus der Hüfte nach vorne schwingen. Die Arme führen nur.|kugelhantel schwung
reverse-hyper|Reverse Hyperextensions|Reverse Hyperextension|m|r|glutes3 hams2 lowback2|Bauchlage auf der Bank, gestreckte Beine nach hinten oben heben.|
high-step-up|Hohe Step-ups|High Step-up|d|r|glutes3 quads3 gluteMed2 hams1|Auf eine hohe Bank steigen und nur mit dem oberen Bein drücken.|aufsteigen

# adductors
hip-adduction-machine|Adduktorenmaschine|Hip Adduction Machine|m|r|adductors3|Knie gegen die Polster zusammendrücken und langsam öffnen lassen.|adduktion innenschenkel
cable-hip-adduction|Beinheranziehen am Kabel|Cable Hip Adduction|c|r|adductors3|Manschette am inneren Fuß, Bein gestreckt zur Mitte ziehen.|adduktion innenschenkel
copenhagen-plank|Copenhagen Plank|Copenhagen Plank|w|t|adductors3 obliques3 abs1|Seitstütz, das obere Bein liegt auf einer Bank. Hüfte hoch halten.|innenschenkel
cossack-squat|Cossack Squats|Cossack Squat|w|w|adductors3 quads3 glutes2 gluteMed1|Sehr breiter Stand, Gewicht tief auf eine Seite verlagern, das andere Bein gestreckt.|kosaken
ball-squeeze|Ball zwischen den Knien drücken|Ball Squeeze|o|t|adductors3|Ball oder Kissen zwischen den Knien zusammenpressen und halten.|innenschenkel reha

# calves
seated-calf-raise|Wadenheben sitzend|Seated Calf Raise|m|r|calves3|Polster auf den Knien, Fersen tief senken und hoch drücken.|
leg-press-calf-raise|Wadenheben an der Beinpresse|Leg Press Calf Raise|m|r|calves3|Fußballen am unteren Rand der Platte, nur die Füße bewegen.|
smith-calf-raise|Wadenheben an der Multipresse|Smith Machine Calf Raise|m|r|calves3|Fußballen auf eine Stufe, Stange auf den Schultern, Fersen tief senken.|smith machine
db-calf-raise|Wadenheben mit Kurzhanteln|Dumbbell Calf Raise|d|r|calves3 forearms1|Auf einer Stufe stehen, Hanteln halten, Fersen senken und hoch drücken.|stehend
bodyweight-calf-raise|Wadenheben (Körpergewicht)|Bodyweight Calf Raise|w|w|calves3|Auf einer Stufe beide Fersen senken und so hoch wie möglich drücken.|stehend
donkey-calf-raise|Donkey-Wadenheben|Donkey Calf Raise|m|r|calves3|Oberkörper nach vorne geneigt, Fersen tief senken und hoch drücken.|
tibialis-raise|Schienbeinheben|Tibialis Raise|w|w|tibialis3|Mit dem Rücken an die Wand lehnen und die Fußspitzen nach oben ziehen.|tib raise schienbein shin splints
pogo-jump|Pogo Jumps|Pogo Jump|w|w|calves3 quads1|Kleine, schnelle Sprünge nur aus den Fußgelenken.|plyometrisch

# core
sit-up|Sit-ups|Sit-up|w|w|abs3 hipflex2 obliques1|Knie gebeugt, Oberkörper ganz aufrichten und langsam abrollen.|situps bauch
decline-sit-up|Sit-ups auf der Negativbank|Decline Sit-up|w|w|abs3 hipflex2 obliques1|Füße fixiert, Oberkörper kontrolliert senken und aufrichten.|schrägbank bauch
cable-crunch|Crunches am Kabel|Cable Crunch|c|r|@abs|Vor dem Kabelzug knien, Seil am Kopf und den Oberkörper einrollen.|kabelcrunch bauch
ab-machine|Bauchmaschine|Ab Crunch Machine|m|r|@abs|Oberkörper gegen den Widerstand einrollen, nicht mit den Armen ziehen.|crunch gerät
reverse-crunch|Reverse Crunches|Reverse Crunch|w|w|abs3 hipflex1 obliques1|Rückenlage, Knie zur Brust ziehen und das Becken vom Boden abheben.|unterer bauch
bicycle-crunch|Fahrrad-Crunches|Bicycle Crunch|w|w|abs3 obliques3 hipflex2|Ellenbogen und gegenüberliegendes Knie abwechselnd zusammenführen.|bicycle radfahren bauch
ball-crunch|Crunches auf dem Gymnastikball|Stability Ball Crunch|o|w|@abs|Unterer Rücken auf dem Ball, Oberkörper einrollen.|swiss ball pezziball
lying-leg-raise|Beinheben liegend|Lying Leg Raise|w|w|abs3 hipflex2|Unteren Rücken am Boden lassen, Beine langsam senken und heben.|unterer bauch leg raises
captains-chair|Knieheben am Gerät|Captain's Chair Knee Raise|w|w|abs3 hipflex2 obliques1|Unterarme auf den Polstern, Knie zur Brust ziehen und das Becken einrollen.|captains chair barren
hanging-knee-raise|Knieheben im Hang|Hanging Knee Raise|w|w|abs3 hipflex2 forearms1|An der Stange hängen, Knie ohne Schwung zur Brust ziehen.|unterer bauch
toes-to-bar|Toes to Bar|Toes-to-bar|w|w|abs3 hipflex3 lats1 forearms2|Im Hang die gestreckten Füße bis zur Stange führen.|crossfit
v-up|Klappmesser|V-up|w|w|abs3 hipflex2|Arme und Beine gleichzeitig heben und oben zusammenführen.|v ups jackknife
flutter-kick|Flutter Kicks|Flutter Kick|w|t|abs3 hipflex3|Rückenlage, gestreckte Beine knapp über dem Boden auf und ab bewegen.|beinschlag
scissor-kick|Scherenschläge|Scissor Kick|w|t|abs3 hipflex3 adductors1|Gestreckte Beine knapp über dem Boden überkreuzen.|scissors
hollow-hold|Hollow Hold|Hollow Hold|w|t|abs3 hipflex2|Unteren Rücken fest in den Boden drücken, Arme und Beine gestreckt anheben und halten.|hollow body schiffchen
ab-wheel|Bauchroller|Ab Wheel Rollout|o|w|abs3 lats2 obliques2 serratus1|Kniend langsam nach vorne rollen, Rücken nicht durchhängen lassen.|ab wheel roller
barbell-rollout|Rollouts mit Langhantel|Barbell Rollout|b|w|abs3 lats2 obliques2 serratus1|Wie mit dem Bauchroller, aber mit runden Scheiben an der Stange.|ab wheel
russian-twist|Russian Twists|Russian Twist|o|r|obliques3 abs2 hipflex1|Sitzend zurücklehnen und den Oberkörper mit Gewicht von Seite zu Seite drehen.|drehung bauch
woodchopper|Holzhacker am Kabel|Cable Woodchopper|c|r|obliques3 abs2 deltF1|Griff in einer Drehung von oben schräg nach unten ziehen, Arme fast gestreckt.|woodchop
pallof-press|Pallof Press|Pallof Press|c|r|obliques3 abs2|Seitlich zum Kabel, Griff vor der Brust nach vorne strecken und der Drehung widerstehen.|anti rotation
torso-rotation-machine|Rotationsmaschine|Torso Rotation Machine|m|r|obliques3 abs1|Oberkörper langsam gegen den Widerstand drehen.|rumpfdrehen
side-bend|Seitbeugen mit Kurzhantel|Dumbbell Side Bend|d|r|obliques3 lowback1 forearms1|Hantel in einer Hand, zur Seite neigen und wieder aufrichten.|seitneigen
heel-touch|Fersentipper|Heel Touch|w|w|obliques3 abs2|Rückenlage, Schultern leicht angehoben, abwechselnd die Fersen berühren.|
mountain-climber|Mountain Climbers|Mountain Climber|w|t|abs3 hipflex3 deltF2 obliques2 quads1|Im Liegestütz die Knie schnell abwechselnd zur Brust ziehen.|bergsteiger
rkc-plank|Plank mit gestreckten Armen|High Plank|w|t|abs3 deltF2 obliques2 serratus2 glutes1|Liegestützposition halten, Bauch und Gesäß fest anspannen.|unterarmstütz high plank
plank-shoulder-tap|Plank mit Schultertippen|Plank Shoulder Tap|w|w|abs3 obliques3 deltF2 serratus1|Im Liegestütz abwechselnd die gegenüberliegende Schulter berühren.|shoulder taps
weighted-plank|Plank mit Zusatzgewicht|Weighted Plank|o|t|abs3 obliques2 glutes1 deltF1|Scheibe auf den unteren Rücken legen lassen und die gerade Linie halten.|unterarmstütz
side-plank-hip-lift|Seitstütz mit Hüftheben|Side Plank Hip Lift|w|w|obliques3 gluteMed2 abs1 deltS1|Im Seitstütz die Hüfte senken und heben.|side plank
l-sit|L-Sit|L-Sit|w|t|abs3 hipflex3 triceps2 quads1|Auf Barren oder Boden stützen, gestreckte Beine waagerecht halten.|calisthenics
dragon-flag|Dragon Flags|Dragon Flag|w|w|abs3 obliques2 lats1 hipflex2|Oberkörper auf der Bank fixieren und den gestreckten Körper langsam senken.|bruce lee
windshield-wiper|Scheibenwischer|Windshield Wiper|w|w|obliques3 abs3 hipflex1|Beine senkrecht, langsam von Seite zu Seite senken.|
suitcase-carry|Einseitiges Tragen|Suitcase Carry|d|t|obliques3 forearms2 trapUp1 gluteMed1|Nur auf einer Seite ein Gewicht tragen und aufrecht gehen.|koffer farmers walk
stomach-vacuum|Bauch einziehen (Vacuum)|Stomach Vacuum|w|t|abs3 obliques1|Ausatmen, Bauchnabel nach innen ziehen und halten.|vakuum

# fullbody
clean|Umsetzen|Power Clean|b|r|glutes3 quads3 trapUp3 hams2 lowback2 deltF1 calves1 forearms1|Stange vom Boden explosiv hochziehen und auf den Schultern auffangen.|power clean gewichtheben
clean-and-press|Umsetzen und Drücken|Clean and Press|b|r|glutes3 quads3 deltF3 trapUp2 hams2 lowback2 triceps2 abs1|Stange auf die Schultern umsetzen und über den Kopf drücken.|clean and press
clean-and-jerk|Stoßen|Clean and Jerk|b|r|quads3 glutes3 deltF3 trapUp2 hams2 lowback2 triceps2 calves1|Umsetzen und die Stange mit Beinschwung über den Kopf stoßen.|gewichtheben
snatch|Reißen|Snatch|b|r|glutes3 quads3 trapUp3 hams2 lowback2 deltS2 scapula1 calves1|Stange in einem Zug vom Boden über den Kopf bringen. Technik zuerst lernen.|gewichtheben
hang-clean|Umsetzen aus dem Hang|Hang Clean|b|r|glutes3 trapUp3 quads2 hams2 lowback2 deltF1 forearms1|Stange startet über dem Knie und wird mit der Hüfte beschleunigt.|gewichtheben
high-pull|High Pulls|High Pull|b|r|trapUp3 glutes3 deltS2 hams2 lowback2 quads1|Stange explosiv bis zur Brust ziehen, Ellenbogen hoch.|
thruster|Thrusters|Thruster|b|r|quads3 deltF3 glutes3 triceps2 abs1|Frontkniebeuge und Schulterdrücken in einer fließenden Bewegung.|crossfit
db-thruster|Thrusters mit Kurzhanteln|Dumbbell Thruster|d|r|quads3 deltF3 glutes3 triceps2 abs1|Hanteln auf den Schultern, beugen und beim Aufstehen über den Kopf drücken.|crossfit
db-snatch|Reißen mit Kurzhantel|Dumbbell Snatch|d|r|glutes3 trapUp3 deltF2 deltS2 quads2 hams2 lowback1|Hantel einarmig in einem Zug über den Kopf bringen.|einarmig crossfit
kettlebell-clean|Kettlebell Clean|Kettlebell Clean|k|r|glutes3 hams2 trapUp2 biceps1 forearms2 abs1|Kettlebell aus dem Schwung auf den Unterarm bringen.|kugelhantel
kettlebell-snatch|Kettlebell Snatch|Kettlebell Snatch|k|r|glutes3 hams3 deltS2 trapUp2 lowback1 forearms2|Aus dem Schwung in einem Zug über den Kopf.|kugelhantel
turkish-get-up|Turkish Get-up|Turkish Get-up|k|r|abs3 deltF3 obliques3 glutes2 quads2 triceps1|Mit dem Gewicht über dem Kopf vom Liegen zum Stehen kommen und zurück.|tgu kugelhantel
burpee|Burpees|Burpee|w|w|quads3 chestLow3 deltF2 triceps2 glutes2 abs2 calves1|In den Liegestütz springen, Brust zum Boden, aufspringen und abheben.|
bear-crawl|Bärengang|Bear Crawl|w|t|abs3 deltF3 quads2 serratus2 obliques2|Auf Händen und Füßen krabbeln, Knie knapp über dem Boden.|bear crawl
wall-ball|Wall Balls|Wall Ball|o|r|quads3 glutes2 deltF3 triceps1 abs1|Medizinball aus der Kniebeuge hoch an die Wand werfen.|medizinball crossfit
ball-slam|Ball Slams|Medicine Ball Slam|o|r|abs3 lats3 deltF1 triceps1 glutes1|Medizinball über den Kopf heben und kräftig auf den Boden werfen.|medizinball
tire-flip|Reifen umwerfen|Tire Flip|o|w|glutes3 quads3 lowback2 hams2 chestLow1 biceps1|Tief greifen, mit den Beinen anheben und den Reifen umdrücken.|strongman
man-maker|Man Makers|Man Maker|d|r|quads3 deltF3 chestLow2 lats2 abs2 triceps2 glutes2|Liegestütz, Rudern links und rechts, umsetzen und über den Kopf drücken.|crossfit
devils-press|Devil's Press|Devil's Press|d|r|glutes3 deltF3 hams2 chestLow2 quads2 trapUp2 triceps1|Burpee mit zwei Hanteln, dann beide in einem Schwung über den Kopf.|crossfit
sandbag-carry|Sandsack tragen|Sandbag Carry|o|t|abs3 glutes3 lowback2 biceps2 forearms2 quads1|Sandsack vor der Brust umarmen und aufrecht gehen.|strongman

# cardio
treadmill|Laufband|Treadmill|m|t|quads3 calves3 hams2 glutes2 hipflex1|Tempo so wählen, dass du gleichmäßig atmen kannst. Gemessen wird die Zeit.|laufen joggen
incline-walk|Steigungsgehen auf dem Laufband|Incline Walk|m|t|glutes3 calves3 hams2 quads2|Steigung 8–15 %, zügig gehen und nicht festhalten.|12 3 30 bergauf
stationary-bike|Fahrradergometer|Stationary Bike|m|t|quads3 glutes2 hams1 calves1|Sattel so hoch, dass das Knie unten leicht gebeugt bleibt.|ergometer heimtrainer rad spinning
rowing-machine|Rudergerät|Rowing Machine|m|t|quads3 lats3 trapMid2 glutes2 hams2 biceps1 lowback1|Erst die Beine strecken, dann zurücklehnen, dann die Arme ziehen.|ruderergometer concept2
elliptical|Crosstrainer|Elliptical|m|t|quads3 glutes2 hams2 calves1 lats1 chestLow1|Gelenkschonend, Beine und Arme arbeiten zusammen.|ellipsentrainer
stair-climber|Treppensteiger|Stair Climber|m|t|glutes3 quads3 calves2 hams1|Ganzen Fuß aufsetzen, aufrecht bleiben und nicht abstützen.|stepper stairmaster
assault-bike|Assault Bike|Air Bike|m|t|quads3 deltF2 glutes2 lats1 chestLow1 hams1|Arme und Beine gleichzeitig. Je härter du trittst, desto höher der Widerstand.|airbike
ski-erg|SkiErg|SkiErg|m|t|lats3 triceps2 abs3 deltB1 quads1|Griffe mit Oberkörper und Bauch kräftig nach unten ziehen.|skilanglauf
jump-rope|Seilspringen|Jump Rope|o|t|calves3 quads2 forearms1 deltS1|Niedrig springen, das Seil aus den Handgelenken drehen.|springseil
double-under|Double Unders|Double Under|o|w|calves3 quads2 forearms2|Etwas höher springen und das Seil zweimal durchziehen.|seilspringen crossfit
jumping-jack|Hampelmänner|Jumping Jack|w|t|calves3 deltS2 quads2 gluteMed1 adductors1|Beine und Arme gleichzeitig öffnen und schließen.|hampelmann aufwärmen
high-knees|Kniehebelauf|High Knees|w|t|hipflex3 quads3 calves2 abs1|Auf der Stelle laufen, Knie bis auf Hüfthöhe.|aufwärmen
butt-kicks|Anfersen|Butt Kicks|w|t|hams3 calves2 quads1|Auf der Stelle laufen, Fersen zum Gesäß.|aufwärmen
shadow-boxing|Schattenboxen|Shadow Boxing|w|t|deltF3 obliques2 calves2 serratus2 triceps1|Schlagkombinationen in die Luft, Deckung hoch, immer in Bewegung.|boxen
heavy-bag|Boxsack|Heavy Bag|o|t|deltF3 obliques3 serratus2 triceps2 calves1 abs1|Mit Handschuhen in Runden arbeiten, die Kraft kommt aus der Hüfte.|boxen sandsack
sprint|Sprints|Sprint|w|t|glutes3 hams3 quads3 calves2 hipflex2|Kurz und schnell mit langen Pausen. Vorher gut aufwärmen.|laufen intervall
skater-jump|Skater Jumps|Skater Jump|w|w|gluteMed3 glutes3 quads2 calves2|Seitlich von einem Bein auf das andere springen.|eisläufer
`;
