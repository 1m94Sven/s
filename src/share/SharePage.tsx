import { useEffect, useMemo, useRef, useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import { Download, Share2, X } from 'lucide-react';
import { dayKey } from '@/lib/day';
import { useSettings } from '@/hooks/useData';
import { fmtVolume } from '@/lib/units';
import { describePR } from '@/components/workout/PRCelebration';
import { useFeedback } from '@/components/ui/Feedback';
import { useRecap } from '@/recap/useRecap';
import { Kettli } from '@/pet/Kettli';
import { usePet } from '@/pet/hooks';
import { levelInfo, lookTier } from '@/pet/model';
import { availableCards, cardFileName, CARD_H, CARD_W, shareData, type CardId, type ShareData } from './cards';
import { cardBlob, drawCard, loadCardFonts, type DrawOpts } from './draw';
import { shareImage, saveImage } from './shareImage';

const isNative = () =>
  !!(
    globalThis as unknown as {
      Capacitor?: { isNativePlatform?: () => boolean };
    }
  ).Capacitor?.isNativePlatform?.();
/** optional public link of the app, shown on the cards (set VITE_PUBLIC_URL at build time) */
const PUBLIC_URL = (import.meta.env.VITE_PUBLIC_URL as string | undefined) || undefined;

/** Kettli in the current look, as an image for the canvas. */
function useKettliImage(enabled: boolean): HTMLImageElement | null {
  const pet = usePet();
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const svg = useMemo(() => {
    if (!enabled || !pet) return null;
    return renderToStaticMarkup(
      <Kettli
        skin={pet.equipped.skin}
        accessory={pet.equipped.accessory}
        background="bg-none"
        level={levelInfo(pet.xp).level}
        mood="ecstatic"
        size={700}
        animated={false}
        tier={lookTier(pet)}
      />,
    );
  }, [enabled, pet]);
  useEffect(() => {
    if (!svg) return setImg(null);
    const im = new Image();
    const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.includes('xmlns=') ? svg : svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'))}`;
    im.onload = () => setImg(im);
    im.onerror = () => setImg(null);
    im.src = src;
  }, [svg]);
  return img;
}

function CardCanvas({ id, data, opts, active, onClick }: { id: CardId; data: ShareData; opts: DrawOpts; active: boolean; onClick: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (ctx) drawCard(ctx, id, data, opts);
  }, [id, data, opts]);
  return (
    <button
      type="button"
      onClick={onClick}
      data-card={id}
      aria-label={`Motiv ${id}`}
      aria-pressed={active}
      className={clsx(
        'share-card relative shrink-0 snap-center overflow-hidden rounded-[22px] transition duration-300',
        active ? 'scale-100 opacity-100' : 'scale-[0.92] opacity-60',
      )}
      style={{
        width: 'min(68vw, 300px, calc((100dvh - 290px) * 9 / 16))',
        aspectRatio: '9 / 16',
        boxShadow: '0 24px 60px -18px rgba(0,0,0,.65), 0 0 0 1px rgba(255,255,255,.08)',
      }}
    >
      <canvas ref={ref} width={CARD_W} height={CARD_H} className="h-full w-full" />
    </button>
  );
}

/** Weekly summary as story images: pick a design, share it or save it. */
export default function SharePage() {
  const nav = useNavigate();
  const { toast } = useFeedback();
  const settings = useSettings();
  const clean = !!settings.cleanMode;
  const [today] = useState(() => dayKey());
  const recap = useRecap('week', today);
  const data = useMemo(() => (recap ? shareData(recap) : null), [recap]);
  const cards = useMemo(() => (data ? availableCards(data, { clean }) : []), [data, clean]);
  const kettli = useKettliImage(cards.some((c) => c.id === 'kettli'));
  const [fontsReady, setFontsReady] = useState(false);
  const [sel, setSel] = useState(0);
  const [busy, setBusy] = useState(false);
  const strip = useRef<HTMLDivElement>(null);
  const chips = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void loadCardFonts().then(() => setFontsReady(true));
  }, []);

  const opts = useMemo<DrawOpts>(
    () => ({
      fmtKg: (kg) => fmtVolume(kg, settings.unit, true),
      fmtRecord: (r) => describePR(r, settings.unit),
      clean,
      kettli,
      url: PUBLIC_URL,
    }),
    // fontsReady: redraw once the font is there
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [settings.unit, clean, kettli, fontsReady],
  );

  // the card in the middle of the strip is the selected one
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    const onScroll = () => {
      const mid = el.scrollLeft + el.clientWidth / 2;
      let best = 0;
      let dist = Infinity;
      el.querySelectorAll<HTMLElement>('[data-card]').forEach((c, i) => {
        const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid);
        if (d < dist) [best, dist] = [i, d];
      });
      setSel(best);
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [cards.length]);

  // keep the selected chip visible when the row is wider than the screen
  useEffect(() => {
    const row = chips.current;
    const chip = row?.querySelectorAll<HTMLElement>('[role="tab"]')[sel];
    if (row && chip) row.scrollTo({ left: chip.offsetLeft + chip.offsetWidth / 2 - row.clientWidth / 2, behavior: 'smooth' });
  }, [sel]);

  const pick = (i: number) => {
    setSel(i);
    const c = strip.current?.querySelectorAll<HTMLElement>('[data-card]')[i];
    c?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  };

  const close = () => {
    if ((window.history.state?.idx ?? 0) > 0) nav(-1);
    else nav('/', { replace: true });
  };

  const current = cards[Math.min(sel, cards.length - 1)];
  const run = async (mode: 'share' | 'save') => {
    if (!data || !current || busy) return;
    setBusy(true);
    try {
      const blob = await cardBlob(current.id, data, opts);
      const name = cardFileName(current.id, recap!.to);
      if (mode === 'save') {
        saveImage(blob, name);
        toast('Bild gespeichert', 'success');
      } else {
        const r = await shareImage(blob, name);
        if (r === 'saved') toast('Teilen geht hier nicht – das Bild wurde gespeichert', 'success');
      }
    } catch {
      toast('Teilen hat nicht geklappt', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex flex-col overflow-hidden bg-[#0B0C0E] text-white" data-testid="share-page" role="dialog" aria-label="Woche teilen">
      <div className="flex items-center justify-between px-4" style={{ paddingTop: 'calc(var(--safe-top) + 12px)' }}>
        <div>
          <h1 className="text-[20px] font-bold leading-tight">Woche teilen</h1>
          <p className="text-[12.5px] text-white/60">{data?.range ? `${data.range} · ` : ''}Motiv wählen, dann in die Story</p>
        </div>
        <button onClick={close} aria-label="Schließen" className="grid h-10 w-10 place-items-center rounded-full bg-white/10">
          <X size={20} />
        </button>
      </div>

      {!recap ? (
        <div className="flex-1" />
      ) : cards.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-8 text-center" data-testid="share-empty">
          <p className="text-[17px] font-semibold">Diese Woche gibt es noch nichts zu teilen</p>
          <p className="mt-2 text-[13.5px] text-white/60">Trainiere oder zeichne eine Strecke auf – dann entstehen hier deine Story-Bilder.</p>
        </div>
      ) : (
        <>
          <div ref={strip} className="scroll-x flex flex-1 snap-x snap-mandatory items-center gap-3 overflow-x-auto px-[calc(50vw-min(34vw,150px))]" data-testid="share-strip">
            {cards.map((c, i) => (
              <CardCanvas key={c.id} id={c.id} data={data!} opts={opts} active={i === sel} onClick={() => pick(i)} />
            ))}
          </div>

          <div ref={chips} className="scroll-x relative overflow-x-auto px-4 pb-3">
            <div className="mx-auto flex w-max gap-1.5" role="tablist" aria-label="Motive">
              {cards.map((c, i) => (
                <button
                  key={c.id}
                  role="tab"
                  aria-selected={i === sel}
                  onClick={() => pick(i)}
                  className={clsx('rounded-full px-3 py-1.5 text-[12.5px] font-semibold transition', i === sel ? 'bg-white text-[#0E0F11]' : 'bg-white/10 text-white/70')}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-2 px-4" style={{ paddingBottom: 'calc(var(--safe-bottom) + 14px)' }}>
            {!isNative() && (
              <button
                onClick={() => void run('save')}
                disabled={busy}
                className="flex h-12 items-center justify-center gap-2 rounded-full bg-white/12 px-5 text-[15px] font-semibold disabled:opacity-50"
                style={{ background: 'rgba(255,255,255,.12)' }}
              >
                <Download size={18} /> Speichern
              </button>
            )}
            <button
              onClick={() => void run('share')}
              disabled={busy}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[#9BE21C] text-[15px] font-bold text-[#0E0F11] disabled:opacity-50"
            >
              <Share2 size={18} /> In Story teilen
            </button>
          </div>
        </>
      )}
    </div>
  );
}
