import clsx from 'clsx';
import { Check, Droplets, FlaskConical, Pill, SprayCan, Syringe, Tablets, Package, Pipette, type LucideIcon } from 'lucide-react';
import type { Med, MedForm } from '@/db/types';
import { vibrate } from '@/services/feedback';
import { useFeedback } from '@/components/ui/Feedback';
import { setDose } from './repo';
import type { Dose } from './model';

const ICONS: Record<MedForm, LucideIcon> = {
  tablet: Tablets,
  capsule: Pill,
  drops: Droplets,
  injection: Syringe,
  spray: SprayCan,
  cream: Pipette,
  powder: FlaskConical,
  other: Package,
};

export function MedIcon({ form, size = 20 }: { form: MedForm; size?: number }) {
  const I = ICONS[form] ?? Pill;
  return <I size={size} strokeWidth={1.9} />;
}

export function MedChip({ med, size = 44 }: { med: Pick<Med, 'form' | 'color'>; size?: number }) {
  return (
    <span className={`chip chip-${med.color} shrink-0 rounded-2xl`} style={{ width: size, height: size }}>
      <MedIcon form={med.form} size={size * 0.48} />
    </span>
  );
}

/** Take one dose – a second tap takes it back. */
export function DoseCheck({ dose, size = 46 }: { dose: Dose; size?: number }) {
  const { toast } = useFeedback();
  const taken = dose.status === 'taken';
  const set = (s: 'taken' | null) => setDose(dose.med.id, dose.date, dose.time, s);
  return (
    <button
      type="button"
      aria-pressed={taken}
      aria-label={`${dose.med.name} um ${dose.time.slice(0, 5)} Uhr ${taken ? 'genommen – zurücknehmen' : 'als genommen markieren'}`}
      data-testid="dose-check"
      onClick={async () => {
        const old = dose.status;
        vibrate(taken ? 8 : [12, 40, 18]);
        await set(taken ? null : 'taken');
        if (taken) toast('Zurückgenommen', 'info', { label: 'Doch genommen', onClick: () => void set('taken') });
        else if (old === 'upcoming') toast(`${dose.med.name} vor der Zeit eingetragen`, 'info', { label: 'Rückgängig', onClick: () => void set(null) });
      }}
      className={clsx(`chip-${dose.med.color} grid shrink-0 place-items-center rounded-full border-2 transition active:scale-90`)}
      style={{ width: size, height: size, borderColor: `rgb(var(--chip) / ${taken ? 1 : 0.45})`, background: taken ? 'rgb(var(--chip))' : 'rgb(var(--chip) / 0.1)' }}
    >
      <Check
        size={size * 0.48}
        strokeWidth={3}
        className={taken ? 'habit-check text-white dark:text-[#0E0F11]' : ''}
        style={taken ? undefined : { color: 'rgb(var(--chip) / 0.55)' }}
      />
    </button>
  );
}
