import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ShieldCheck } from 'lucide-react';
import { db } from '@/db/db';
import { Button } from '@/components/ui/Button';
import { useFeedback } from '@/components/ui/Feedback';
import { backupDue, lastBackupAt, saveBackup, snoozeBackup } from '@/lib/backupReminder';

/** Gentle reminder on the home screen: all data is stored on this device only. */
export function BackupReminder() {
  const workouts = useLiveQuery(() => db.workouts.where('status').equals('completed').count(), []);
  const [hidden, setHidden] = useState(false);
  const { toast } = useFeedback();
  if (hidden || workouts === undefined || !backupDue({ workouts })) return null;
  const never = !lastBackupAt();
  return (
    <section className="card mb-3 flex items-start gap-3 p-3.5" data-testid="backup-reminder">
      <span className="chip chip-body h-10 w-10 shrink-0 rounded-xl">
        <ShieldCheck size={18} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-[13.5px] font-semibold">{never ? 'Sichere deine Daten' : 'Zeit für ein neues Backup'}</div>
        <p className="text-[12px] leading-snug text-muted">
          Deine {workouts} Workouts liegen nur auf diesem Gerät. Eine Backup-Datei schützt sie, falls das Handy verloren geht.
        </p>
        <div className="mt-2 flex gap-1.5">
          <Button
            size="sm"
            variant="primary"
            onClick={async () => {
              try {
                if (!(await saveBackup())) return;
                setHidden(true);
                toast('Backup gespeichert – leg die Datei z. B. in deine Cloud', 'success');
              } catch {
                toast('Das Backup konnte nicht gespeichert werden.', 'error');
              }
            }}
          >
            Backup speichern
          </Button>
          <Button
            size="sm"
            onClick={() => {
              snoozeBackup();
              setHidden(true);
            }}
          >
            Später
          </Button>
        </div>
      </div>
    </section>
  );
}
