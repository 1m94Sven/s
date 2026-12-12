import { useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import clsx from "clsx";
import {
  BicepsFlexed,
  Check,
  ChevronRight,
  Dumbbell,
  Flame,
  Footprints,
  Gift,
  Lock,
  Sparkles,
  Trophy,
  Utensils,
} from "lucide-react";
import { db } from "@/db/db";
import { PageHeader, SectionTitle } from "@/components/ui/PageHeader";
import { Segmented } from "@/components/ui/Segmented";
import { Sheet } from "@/components/ui/Sheet";
import { Button } from "@/components/ui/Button";
import { useFeedback } from "@/components/ui/Feedback";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { Kettli } from "@/pet/Kettli";
import {
  CURRENCY,
  DEFAULT_PET_NAME as PET_NAME,
  ITEMS,
  LEVEL_UP_COINS,
  MOOD_LINES,
  STAGES,
  INVITE_GIFT,
  REDEEM_GIFT,
  canBuy,
  challengeDef,
  isAvailable,
  nextStage,
  partialReward,
  type ItemKind,
  type QuestId,
  type QuestStatus,
  type ShopItem,
} from "@/pet/model";
import {
  DEFAULT_PET,
  buyItem,
  claimQuest,
  equipItem,
  getInviteCode,
  redeemInviteCode,
  rewardInvite,
} from "@/pet/repo";
import { useChallenges, usePet, usePetView, useTodayQuests } from "@/pet/hooks";
import { BossCard, ChallengesSection } from "@/pet/PetExtras";
import type { PetState } from "@/db/types";

const QUEST_ICON: Record<QuestId, ReactNode> = {
  steps: <Footprints size={17} />,
  workout: <Dumbbell size={17} />,
  kcal: <Utensils size={17} />,
  bonus: <Gift size={17} />,
};
const QUEST_AREA: Record<QuestId, string> = {
  steps: "move",
  workout: "train",
  kcal: "food",
  bonus: "pet",
};
const QUEST_LINK: Partial<Record<QuestId, string>> = {
  steps: "/activity",
  workout: "/workout",
  kcal: "/nutrition",
};

export default function PetPage() {
  const pet = usePet();
  const { quests } = useTodayQuests();
  const claimedToday =
    quests?.filter((q) => q.claimed && q.id !== "bonus").length ?? 0;
  const view = usePetView(pet, claimedToday);
  const stored = useStoredPet();

  if (!pet || !view || !quests || stored === undefined)
    return <div className="page" />;
  if (!stored) return <Adopt />;
  return <PetHome pet={pet} view={view} quests={quests} />;
}

/** true once Kettli was adopted (named), undefined while loading */
function useStoredPet() {
  return useLiveQuery(async () => !!(await db.pet.get("pet")), []);
}

/* ---------------- first visit: name your Kettli ---------------- */

function Adopt() {
  const [busy, setBusy] = useState(false);
  return (
    <div className="page">
      <div className="mx-auto max-w-sm pt-6 text-center">
        <Kettli size={200} mood="happy" level={1} className="mx-auto" />
        <h1 className="title-xl mt-3">Das ist dein Kettli</h1>
        <p className="mx-auto mt-2 max-w-xs text-[13.5px] leading-relaxed text-muted">
          Erledige jeden Tag deine Aufgaben – Schritte, Workout, Kalorien – und
          Kettli wächst mit dir. Farben sind gratis, Accessoires gibt es für{" "}
          {CURRENCY}, besondere Looks über Challenges.
        </p>
        <Button
          variant="primary"
          size="lg"
          block
          className="mt-6"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await db.pet.put(DEFAULT_PET());
          }}
        >
          Los geht's
        </Button>
      </div>
    </div>
  );
}

/* ---------------- main ---------------- */

interface FloatFx {
  id: number;
  text: string;
  dx: number;
}

function PetHome({
  pet,
  view,
  quests,
}: {
  pet: PetState;
  view: NonNullable<ReturnType<typeof usePetView>>;
  quests: QuestStatus[];
}) {
  const { toast, confirm } = useFeedback();
  const [jump, setJump] = useState(0);
  const [bubble, setBubble] = useState<string | null>(null);
  const [fx, setFx] = useState<FloatFx[]>([]);
  const [levelUp, setLevelUp] = useState<{
    level: number;
    stage?: string;
  } | null>(null);
  const fxId = useRef(0);
  const bubbleTimer = useRef<ReturnType<typeof setTimeout>>();
  const next = nextStage(view.level);
  const challenges = useChallenges(pet);

  const float = (texts: string[]) => {
    const add = texts.map((text, i) => ({
      id: ++fxId.current,
      text,
      dx: (i - (texts.length - 1) / 2) * 46,
    }));
    setFx((f) => [...f, ...add]);
    setTimeout(() => setFx((f) => f.filter((x) => !add.includes(x))), 1200);
  };
  const say = (line: string) => {
    setBubble(line);
    clearTimeout(bubbleTimer.current);
    bubbleTimer.current = setTimeout(() => setBubble(null), 2600);
  };
  const poke = () => {
    setJump((j) => j + 1);
    const lines = MOOD_LINES[view.mood];
    say(lines[Math.floor(Math.random() * lines.length)]);
    float(["❤️"]);
  };

  const claim = async (q: QuestStatus, partial = false) => {
    if (partial) {
      const reward = partialReward(q);
      const ok = await confirm({
        title: "Alles gegeben?",
        text: `„${q.title}“ hast du heute nicht ganz geschafft – aber wenn du wirklich alles gegeben hast, bekommst du die Hälfte der Belohnung: +${reward.xp} XP · +${reward.coins} ${CURRENCY}. Der Tagesbonus zählt nur voll geschaffte Aufgaben.`,
        confirmLabel: "Ja, ich habe alles gegeben",
      });
      if (!ok) return;
    }
    const r = await claimQuest(q.id, undefined, { partial });
    if (!r) return;
    setJump((j) => j + 1);
    float([`+${r.xp} XP`, `+${r.coins} ${CURRENCY}`]);
    if (r.streakCoins > 0 && r.streak > 1)
      toast(
        `🔥 ${r.streak} Tage in Folge – +${r.streakCoins} ${CURRENCY} Bonus`,
        "success",
      );
    if (r.levelAfter > r.levelBefore) {
      const stage = STAGES.find(
        (s) => s.from > r.levelBefore && s.from <= r.levelAfter,
      );
      setTimeout(
        () => setLevelUp({ level: r.levelAfter, stage: stage?.label }),
        500,
      );
    }
  };

  return (
    <div className="page">
      <PageHeader
        title={PET_NAME}
        subtitle={`${STAGES.find((s) => s.id === view.stage)!.label} · Level ${view.level}`}
        area="pet"
        actions={<CoinPill coins={pet.coins} />}
      />

      {/* hero */}
      <section className="card relative overflow-visible p-4">
        <div className="flex items-center justify-between text-[12px] font-semibold">
          <span
            className={clsx(
              "flex items-center gap-1 rounded-full px-2.5 py-1",
              pet.streak > 0
                ? "bg-area-food/15 text-area-food"
                : "bg-elevated text-muted",
            )}
          >
            <Flame size={13} /> {pet.streak} {pet.streak === 1 ? "Tag" : "Tage"}
          </span>
        </div>
        <div className="relative mx-auto mt-1 w-fit">
          {bubble && (
            <div className="absolute -top-2 left-1/2 z-10 w-max max-w-[230px] -translate-x-1/2 -translate-y-full animate-pop rounded-2xl bg-fg px-3 py-2 text-center text-[12.5px] font-medium text-bg shadow-lg">
              {bubble}
              <span className="absolute -bottom-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45 bg-fg" />
            </div>
          )}
          <button
            onClick={poke}
            className="block rounded-3xl outline-none"
            aria-label={`${PET_NAME} antippen`}
            data-testid="kettli"
          >
            <Kettli
              key={jump}
              jumping={jump > 0}
              skin={pet.equipped.skin}
              accessory={pet.equipped.accessory}
              background={pet.equipped.background}
              level={view.level}
              mood={view.mood}
              size={210}
            />
          </button>
          {fx.map((f) => (
            <span
              key={f.id}
              className="float-up left-1/2 top-1/3 whitespace-nowrap rounded-full bg-surface px-2.5 py-1 text-[13px] font-bold text-area-pet shadow-md"
              style={{ ["--dx" as string]: `${f.dx}px` }}
            >
              {f.text}
            </span>
          ))}
        </div>
        <div className="mt-2">
          <div className="flex items-baseline justify-between text-[12px]">
            <span className="font-semibold">Level {view.level}</span>
            <span className="num text-muted">
              {view.into} / {view.needed} XP
            </span>
          </div>
          <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-elevated">
            <div
              className="h-full rounded-full bg-area-pet transition-[width] duration-700 ease-[cubic-bezier(.2,.9,.25,1)]"
              style={{ width: `${Math.max(3, view.pct * 100)}%` }}
            />
          </div>
          {next && (
            <p className="mt-1.5 text-[11.5px] text-subtle">
              Ab Level {next.from} wird {PET_NAME} zum {next.label}.
            </p>
          )}
        </div>
      </section>

      {/* quests */}
      <SectionTitle area="pet">Heutige Aufgaben</SectionTitle>
      <div className="stagger space-y-2">
        {quests.map((q) => (
          <QuestRow
            key={q.id}
            q={q}
            onClaim={() => void claim(q)}
            onGiveAll={() => void claim(q, true)}
          />
        ))}
      </div>
      <p className="mt-2 px-1 text-[11px] text-subtle">
        Täglich neu um Mitternacht. Kalorien zählen als eingehalten zwischen 90
        und 105 % deines Ziels.
      </p>

      <BossCard
        pet={pet}
        onWin={(texts) => {
          setJump((j) => j + 1);
          float(texts);
        }}
      />

      <ChallengesSection
        pet={pet}
        level={view.level}
        data={challenges}
        onUnlock={(texts) => {
          setJump((j) => j + 1);
          float(texts);
        }}
      />

      <InviteCard
        pet={pet}
        onGift={(texts) => {
          setJump((j) => j + 1);
          float(texts);
        }}
      />

      <Shop pet={pet} level={view.level} />

      <Sheet open={!!levelUp} onClose={() => setLevelUp(null)} title={null}>
        {levelUp && (
          <div className="py-2 text-center">
            <Kettli
              skin={pet.equipped.skin}
              accessory={pet.equipped.accessory}
              level={levelUp.level}
              mood="ecstatic"
              size={170}
              className="mx-auto"
            />
            <div className="mt-2 text-[12px] font-semibold uppercase tracking-wider text-area-pet">
              Level-Up!
            </div>
            <div className="title-xl mt-1">Level {levelUp.level}</div>
            {levelUp.stage && (
              <p className="mt-1 text-[14px] font-semibold">
                {PET_NAME} ist jetzt ein {levelUp.stage}! ✨
              </p>
            )}
            <p className="mt-1 text-[13px] text-muted">
              +{LEVEL_UP_COINS} {CURRENCY} als Belohnung
            </p>
            <Button
              variant="primary"
              block
              className="mt-4"
              onClick={() => setLevelUp(null)}
            >
              Weiter so!
            </Button>
          </div>
        )}
      </Sheet>
    </div>
  );
}

export function CoinIcon({ size = 16 }: { size?: number }) {
  // a weight plate as coin
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <circle
        cx="12"
        cy="12"
        r="10.5"
        fill="#F7C63A"
        stroke="#D99A12"
        strokeWidth="2"
      />
      <circle
        cx="12"
        cy="12"
        r="6"
        fill="none"
        stroke="#D99A12"
        strokeWidth="1.5"
        opacity="0.7"
      />
      <circle cx="12" cy="12" r="2.2" fill="#D99A12" />
    </svg>
  );
}

function CoinPill({ coins }: { coins: number }) {
  return (
    <span
      key={coins}
      className="coin-pop flex items-center gap-1.5 rounded-full bg-elevated px-3 py-1.5 text-[13px] font-bold"
      aria-label={`${coins} ${CURRENCY}`}
      data-testid="coins"
    >
      <CoinIcon />
      <span className="num">
        <AnimatedNumber value={coins} />
      </span>
    </span>
  );
}

function QuestRow({
  q,
  onClaim,
  onGiveAll,
}: {
  q: QuestStatus;
  onClaim: () => void;
  onGiveAll: () => void;
}) {
  const area = QUEST_AREA[q.id];
  const link = QUEST_LINK[q.id];
  return (
    <div
      className={clsx(
        `chip-${area} card flex items-center gap-3 p-3`,
        q.claimed && "opacity-70",
      )}
      data-testid={`quest-${q.id}`}
    >
      <span
        className={clsx("chip h-10 w-10 shrink-0 rounded-xl", `chip-${area}`)}
      >
        {q.claimed ? <Check size={18} /> : QUEST_ICON[q.id]}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-[13.5px] font-semibold">
            {q.title}
          </span>
        </div>
        <div className="truncate text-[11.5px] text-muted">{q.detail}</div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-elevated">
          <div
            className="nav-dot h-full rounded-full transition-[width] duration-700"
            style={{
              width: `${Math.max(q.progress * 100, q.claimed ? 100 : 2)}%`,
            }}
          />
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        {q.claimed ? (
          <span className="text-[11.5px] font-semibold text-muted">
            {q.partial ? "Alles gegeben" : "Abgeholt"}
          </span>
        ) : q.done ? (
          <button
            onClick={onClaim}
            className="nav-pill nav-ink animate-pop rounded-full px-3 py-1.5 text-[12.5px] font-bold active:scale-95"
            aria-label={`${q.title} abholen`}
          >
            Abholen
          </button>
        ) : link ? (
          <Link
            to={link}
            className="flex items-center text-[11.5px] font-semibold text-muted hover:text-fg"
          >
            Los <ChevronRight size={14} />
          </Link>
        ) : null}
        <span className="num flex items-center gap-1 text-[10.5px] text-subtle">
          +{q.xp} XP · +{q.coins} <CoinIcon size={11} />
        </span>
        {q.canGiveAll && (
          <button
            onClick={onGiveAll}
            className="rounded-full bg-elevated px-2.5 py-1 text-[10.5px] font-semibold text-muted hover:text-fg active:scale-95"
            aria-label={`${q.title}: Ich habe alles gegeben`}
          >
            <BicepsFlexed size={11} className="-mt-px inline" /> Alles gegeben
          </button>
        )}
      </div>
    </div>
  );
}

/* ---------------- invite friends ---------------- */

function InviteCard({
  pet,
  onGift,
}: {
  pet: PetState;
  onGift: (texts: string[]) => void;
}) {
  const { toast } = useFeedback();
  const [code, setCode] = useState<string | null>(pet.inviteCode ?? null);
  const [friend, setFriend] = useState("");
  const [shown, setShown] = useState(false);
  const ensure = async () =>
    code ?? (await getInviteCode().then((c) => (setCode(c), c)));
  const share = async () => {
    const c = await ensure();
    const text = `Ich trainiere mit heben – Fitness & Lifestyle. Lad dir die App und gib bei Kettli meinen Freundes-Code ${c} ein: Dann bekommst du ${REDEEM_GIFT} ${CURRENCY} geschenkt!`;
    let ok = false;
    try {
      if (navigator.share) {
        await navigator.share({ title: "heben", text });
        ok = true;
      }
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return; // cancelled → no gift
    }
    if (!ok) {
      try {
        // some web views never answer the clipboard request – give up after a moment
        await Promise.race([
          navigator.clipboard.writeText(text),
          new Promise((_, no) =>
            setTimeout(() => no(new Error("timeout")), 1500),
          ),
        ]);
        ok = true;
        toast("Einladung kopiert – füge sie in einen Chat ein", "success");
      } catch {
        setShown(true); // last resort: show the code to copy by hand
        ok = true;
      }
    }
    if (ok && (await rewardInvite())) {
      onGift([`+${INVITE_GIFT} ${CURRENCY}`, "Freundes-Herz"]);
      toast(
        `Danke fürs Einladen! +${INVITE_GIFT} ${CURRENCY} und das Freundes-Herz für ${PET_NAME}`,
        "success",
      );
    }
  };
  const redeem = async () => {
    try {
      const g = await redeemInviteCode(friend);
      setFriend("");
      onGift([`+${g} ${CURRENCY}`]);
      toast(`Willkommensgeschenk: +${g} ${CURRENCY}`, "success");
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };
  return (
    <>
      <SectionTitle area="pet">Freunde einladen</SectionTitle>
      <section className="card p-4" data-testid="invite-card">
        <div className="flex items-start gap-3">
          <span className="chip chip-pet h-10 w-10 shrink-0 rounded-xl">
            <Gift size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[14px] font-semibold">
              {pet.invitedAt
                ? "Danke fürs Einladen!"
                : "Geschenk fürs Einladen"}
            </div>
            <p className="text-[12px] leading-snug text-muted">
              {pet.invitedAt
                ? `Du hast ${INVITE_GIFT} ${CURRENCY} und das Freundes-Herz bekommen. Teile deinen Code gern weiter.`
                : `Teile deinen Freundes-Code und bekomme ${INVITE_GIFT} ${CURRENCY} plus das Freundes-Herz für ${PET_NAME}. Deine Freunde bekommen ${REDEEM_GIFT} ${CURRENCY} zum Start.`}
            </p>
          </div>
        </div>
        {(code || shown) && (
          <div className="mt-3 rounded-2xl bg-elevated py-2.5 text-center">
            <div className="text-[11px] text-muted">Dein Freundes-Code</div>
            <div
              className="num select-all text-[22px] font-bold tracking-[0.2em]"
              data-testid="invite-code"
            >
              {code}
            </div>
          </div>
        )}
        <Button
          variant="primary"
          block
          className="mt-3"
          icon={<Gift size={16} />}
          onClick={() => void share()}
        >
          Einladung teilen
        </Button>
        {!pet.redeemedCode ? (
          <form
            className="mt-3 flex gap-2 border-t border-line/70 pt-3"
            onSubmit={(e) => {
              e.preventDefault();
              void redeem();
            }}
          >
            <input
              className="field num h-11 flex-1 uppercase tracking-[0.15em]"
              maxLength={7}
              placeholder="Code von Freund:in"
              value={friend}
              onChange={(e) => setFriend(e.target.value)}
              aria-label="Freundes-Code einlösen"
            />
            <Button type="submit" disabled={friend.trim().length < 6}>
              Einlösen
            </Button>
          </form>
        ) : (
          <p className="mt-3 border-t border-line/70 pt-3 text-[11.5px] text-subtle">
            Freundes-Code {pet.redeemedCode} eingelöst.
          </p>
        )}
      </section>
    </>
  );
}

/* ---------------- shop ---------------- */

const KIND_LABEL: Record<ItemKind, string> = {
  skin: "Farben",
  accessory: "Accessoires",
  background: "Hintergründe",
};

function Shop({ pet, level }: { pet: PetState; level: number }) {
  const [kind, setKind] = useState<ItemKind>("skin");
  const [selected, setSelected] = useState<ShopItem | null>(null);
  const { toast } = useFeedback();
  const items = useMemo(() => ITEMS.filter((i) => i.kind === kind), [kind]);
  const owned = (i: ShopItem) => isAvailable(i, level, pet.owned);
  return (
    <>
      <SectionTitle area="pet" action={<CoinPill coins={pet.coins} />}>
        Shop
      </SectionTitle>
      <Segmented<ItemKind>
        value={kind}
        onChange={setKind}
        options={(Object.keys(KIND_LABEL) as ItemKind[]).map((k) => ({
          value: k,
          label: KIND_LABEL[k],
        }))}
        label="Kategorie"
      />
      <div className="stagger mt-3 grid grid-cols-3 gap-2" key={kind}>
        {items.map((it) => {
          const isEquipped = pet.equipped[it.kind] === it.id;
          const locked =
            !owned(it) &&
            ((!!it.minLevel && level < it.minLevel) || !!it.challenge);
          return (
            <button
              key={it.id}
              onClick={async () => {
                if (owned(it)) {
                  if (!isEquipped) await equipItem(it.id);
                } else setSelected(it);
              }}
              className={clsx(
                "card relative flex flex-col items-center p-2 pb-2.5 text-center",
                isEquipped && "ring-2 ring-area-pet",
              )}
              aria-label={`${it.name}${isEquipped ? " (angelegt)" : owned(it) ? " anlegen" : " kaufen"}`}
            >
              <Kettli
                animated={false}
                size={84}
                level={level}
                mood="happy"
                skin={it.kind === "skin" ? it.id : pet.equipped.skin}
                accessory={
                  it.kind === "accessory" ? it.id : pet.equipped.accessory
                }
                background={it.kind === "background" ? it.id : "bg-none"}
                className={locked ? "opacity-40 grayscale" : undefined}
              />
              <span className="mt-1 w-full truncate text-[12px] font-semibold">
                {it.name}
              </span>
              <span className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-muted">
                {isEquipped ? (
                  <span className="text-area-pet">Angelegt</span>
                ) : owned(it) ? (
                  "Anlegen"
                ) : it.challenge ? (
                  <>
                    <Trophy size={11} /> Challenge
                  </>
                ) : it.gift ? (
                  <>
                    <Gift size={11} /> Geschenk
                  </>
                ) : locked ? (
                  <>
                    <Lock size={11} /> Level {it.minLevel}
                  </>
                ) : it.price === 0 ? (
                  "Gratis"
                ) : (
                  <>
                    <CoinIcon size={12} /> {it.price}
                  </>
                )}
              </span>
            </button>
          );
        })}
      </div>

      <Sheet
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected?.name ?? ""}
      >
        {selected &&
          (() => {
            const check = canBuy(selected, pet.coins, level, pet.owned);
            return (
              <div className="text-center">
                <Kettli
                  size={150}
                  level={level}
                  mood="happy"
                  skin={
                    selected.kind === "skin" ? selected.id : pet.equipped.skin
                  }
                  accessory={
                    selected.kind === "accessory"
                      ? selected.id
                      : pet.equipped.accessory
                  }
                  background={
                    selected.kind === "background"
                      ? selected.id
                      : pet.equipped.background
                  }
                  className="mx-auto"
                />
                {selected.challenge ? (
                  <div className="mt-2">
                    <p className="flex items-center justify-center gap-1.5 text-[15px] font-bold">
                      <Trophy size={16} className="text-warn" />{" "}
                      {challengeDef(selected.challenge).title}
                    </p>
                    <p className="mt-1 text-[12.5px] text-muted">
                      {challengeDef(selected.challenge).text} – dann gehört der
                      Look dir. Nicht käuflich.
                    </p>
                    <Button
                      block
                      className="mt-4"
                      onClick={() => {
                        setSelected(null);
                        document
                          .querySelector('[data-testid="challenges"]')
                          ?.scrollIntoView({
                            behavior: "smooth",
                            block: "start",
                          });
                      }}
                    >
                      Zu den Challenges
                    </Button>
                  </div>
                ) : (
                  <>
                    <p className="mt-2 flex items-center justify-center gap-1.5 text-[15px] font-bold">
                      {selected.price === 0 ? (
                        "Gratis"
                      ) : (
                        <>
                          <CoinIcon /> {selected.price} {CURRENCY}
                        </>
                      )}
                    </p>
                    {!check.ok && (
                      <p className="mt-1 text-[12.5px] text-muted">
                        {check.reason}
                      </p>
                    )}
                    <Button
                      variant="primary"
                      block
                      className="mt-4"
                      disabled={!check.ok}
                      icon={<Sparkles size={16} />}
                      onClick={async () => {
                        try {
                          await buyItem(selected.id);
                          toast(
                            `${selected.name} gekauft und angelegt`,
                            "success",
                          );
                          setSelected(null);
                        } catch (e) {
                          toast((e as Error).message, "error");
                        }
                      }}
                    >
                      Kaufen & anlegen
                    </Button>
                  </>
                )}
              </div>
            );
          })()}
      </Sheet>
    </>
  );
}
