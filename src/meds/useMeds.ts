import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/db/db';
import { addDays, dayKey } from '@/lib/day';

/** Medications with the log of the last week. */
export function useMeds() {
  const from = useMemo(() => addDays(dayKey(), -8), []);
  return useLiveQuery(async () => ({ meds: await db.meds.orderBy('order').toArray(), logs: await db.medLogs.where('date').aboveOrEqual(from).toArray() }), [from]);
}
