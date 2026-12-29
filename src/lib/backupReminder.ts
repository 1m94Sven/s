import { exportJSON } from '@/db/repo/backup';
import { saveTextFile } from './saveFile';

/** Everything lives on this device only – remind the user to save a backup now and then. */
const LAST = 'heben-last-backup';
const SNOOZE = 'heben-backup-snooze';
export const BACKUP_EVERY_DAYS = 30;
const DAY = 86_400_000;

const read = (k: string) => {
  try {
    const v = Number(localStorage.getItem(k));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
};
const write = (k: string, v: number) => {
  try {
    localStorage.setItem(k, String(v));
  } catch {
    /* ignore */
  }
};

export const lastBackupAt = () => read(LAST);

/** Show the reminder: enough data to lose, no backup for 30 days, not snoozed in the last 7 days. */
export function backupDue(o: { workouts: number; now?: number; last?: number | null; snooze?: number | null }): boolean {
  const now = o.now ?? Date.now();
  const last = o.last === undefined ? read(LAST) : o.last;
  const snooze = o.snooze === undefined ? read(SNOOZE) : o.snooze;
  if (o.workouts < 3) return false;
  if (snooze && now - snooze < 7 * DAY) return false;
  return !last || now - last >= BACKUP_EVERY_DAYS * DAY;
}

export const snoozeBackup = () => write(SNOOZE, Date.now());

/** Save the JSON backup and remember when. False = the user closed the share sheet, nothing was saved. */
export async function saveBackup(): Promise<boolean> {
  const stamp = new Date().toISOString().slice(0, 10);
  const ok = await saveTextFile(`heben-backup-${stamp}.json`, await exportJSON(), 'application/json');
  if (ok) write(LAST, Date.now());
  return ok;
}
