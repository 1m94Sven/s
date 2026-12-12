import { useState } from 'react';
import { db } from '@/db/db';
import { syncSource } from '@/health/sync';
import { sampleSteps } from '@/health/stepSensor';
import { useFeedback } from '@/components/ui/Feedback';

/** Manual "sync now" for all connected sources. */
export function useSync() {
  const { toast } = useFeedback();
  const [busy, setBusy] = useState(false);
  const run = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const all = (await db.healthSources.toArray()).filter((s) => s.connected);
      if (all.some((s) => s.id === 'phone')) {
        const n = await sampleSteps();
        toast(n ? `Schrittzähler: ${n.toLocaleString('de-DE')} neue Schritte` : 'Schrittzähler aktuell', 'success');
      }
      const sources = all.filter((s) => s.id === 'bridge');
      if (sources.length && !navigator.onLine) {
        toast('Offline – Synchronisierung nicht möglich. Lokale Daten bleiben verfügbar.', 'warn');
        return;
      }
      if (!sources.length && all.some((s) => s.id === 'phone')) return;
      if (!sources.length) {
        toast('Keine automatisch synchronisierbare Quelle verbunden.', 'info');
        return;
      }
      for (const s of sources) {
        try {
          await syncSource(s.id, true);
          toast('Synchronisiert', 'success');
        } catch (e) {
          toast(`Sync fehlgeschlagen: ${(e as Error).message}`, 'error');
        }
      }
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}
