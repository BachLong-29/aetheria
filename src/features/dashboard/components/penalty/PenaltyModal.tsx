import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

import { CoinIcon } from '@/components/common/CoinIcon';
import { Button } from '@/components/ui/Button';
import { penaltyEscalationFor } from '@/constants/penalty';
import { cn } from '@/libs/utils';

import type { PenaltySource, PenaltyUnfinishedItem } from '../../types';

interface PenaltyModalProps {
  unfinished: PenaltyUnfinishedItem[];
  tier: number;
  source: PenaltySource;
  onAccept?: () => void;
  onComplete: () => void;
  onFail: () => void;
}

interface PenaltyTask {
  id: string;
  title: string;
  desc: string;
  icon: string;
}

interface TierLabel {
  label: string;
  sublabel: string;
}

function pickPenalty(seed: number, source: PenaltySource): PenaltyTask {
  const pool = source === 'task' ? TASK_PENALTY_POOL : PENALTY_POOL;
  return pool[Math.abs(seed) % pool.length] ?? pool[0];
}

function GlitchTitle({ text }: { text: string }) {
  return (
    <div className={glitchTitleWrap} aria-label={text}>
      <span>{text}</span>
      <span className={cn(glitchTitleLayer, glitchTitleLayerTop)} aria-hidden="true">
        {text}
      </span>
      <span className={cn(glitchTitleLayer, glitchTitleLayerBottom)} aria-hidden="true">
        {text}
      </span>
    </div>
  );
}

/** Space kept clear around the card when it is scaled down to fit on a roomy screen. */
const FIT_MARGIN = 16;
/** Below this height the modal takes the whole screen instead of floating as a card. */
const SHORT_SCREEN = '(max-height: 700px)';

/**
 * Keeps the modal inside one screen. The content has been tightened, but how tall it is still
 * depends on the tier (more consequences), on how many items failed, and on the screen — so when
 * it is taller than the room it is scaled down uniformly rather than left to scroll.
 *
 * On a short screen the card is full-screen (see the `max-height:700px` classes) and the content
 * inside it is what scales; otherwise the whole card does. Either way the scale goes on an element
 * of its own, not the card the entrance and shake animations are running on — those are
 * `transform`s and would override it. It is written straight to the style rather than held in
 * state, so a resize does not re-render the countdown.
 */
function useFitToViewport() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const card = cardRef.current;
    const inner = innerRef.current;
    if (!wrap || !card || !inner) return;

    const fit = () => {
      const fullScreen = window.matchMedia(SHORT_SCREEN).matches;
      const target = fullScreen ? inner : wrap;
      const natural = (fullScreen ? inner : card).offsetHeight;
      const room = window.innerHeight - (fullScreen ? 8 : FIT_MARGIN);
      const scale = natural > room ? room / natural : 1;
      wrap.style.transform = '';
      inner.style.transform = '';
      if (scale < 1) target.style.transform = `scale(${scale})`;
    };
    fit();

    const observer = new ResizeObserver(fit);
    observer.observe(inner);
    window.addEventListener('resize', fit);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, []);

  return { wrapRef, cardRef, innerRef };
}

export function PenaltyModal({
  unfinished,
  tier,
  source,
  onAccept,
  onComplete,
  onFail,
}: PenaltyModalProps) {
  const t = useTranslations('dashboard');
  const { wrapRef, cardRef, innerRef } = useFitToViewport();
  const tierLabel =
    TIER_LABELS[Math.min(Math.max(tier, 1) - 1, TIER_LABELS.length - 1)] ?? TIER_LABELS[0];
  const escalation = { ...penaltyEscalationFor(tier), ...tierLabel };

  // Computed once on mount and kept stable — a plain value, not a ref read in render.
  const [penalty] = useState<PenaltyTask>(() => pickPenalty(unfinished.length + tier * 7, source));

  const itemNoun = source === 'task' ? 'task' : 'quest';

  const totalSecs = PENALTY_TIME_LIMIT_SECS;
  const [secsLeft, setSecsLeft] = useState(totalSecs);
  const [accepted, setAccepted] = useState(false);

  // A new tier is a new penalty: start the countdown over. Same render-phase "adjust state on
  // prop change" pattern as FocusTimer, avoiding a setState-in-effect.
  const [prevTier, setPrevTier] = useState(tier);
  if (prevTier !== tier) {
    setPrevTier(tier);
    setSecsLeft(totalSecs);
    setAccepted(false);
  }

  useEffect(() => {
    if (!accepted) return;
    if (secsLeft <= 0) {
      onFail();
      return;
    }
    const t = window.setTimeout(() => setSecsLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [secsLeft, accepted, onFail]);

  const handleAccept = () => {
    setAccepted(true);
    onAccept?.();
  };

  const mins = String(Math.floor(secsLeft / 60)).padStart(2, '0');
  const secs = String(secsLeft % 60).padStart(2, '0');
  const pctTimeLeft = secsLeft / totalSecs;
  const urgent = pctTimeLeft < 0.25;
  const critical = pctTimeLeft < 0.1;

  return (
    <div className={penaltyBackdrop}>
      <div className={penaltyBgFlash} />
      <div className={penaltyWarningStripes} />

      <div
        ref={wrapRef}
        className="relative z-[2] flex max-w-full origin-center justify-center [@media(max-height:700px)]:h-full [@media(max-height:700px)]:w-full"
      >
        <div
          ref={cardRef}
          className={cn(
            penaltyModal,
            urgent && penaltyModalUrgent,
            critical && penaltyModalCritical,
          )}
        >
          <div ref={innerRef} className={penaltyInner}>
            <div className={penaltyHeader}>
              <div className={penaltyStripeBar}>
                {Array.from({ length: 14 }).map((_, i) => (
                  <span key={i} className={cn(penaltyStripe, i % 2 === 1 && penaltyStripeOdd)} />
                ))}
              </div>
              <div className={penaltySystemTag}>
                <span className={penaltyBlink}>●</span>
                <span>SYSTEM ALERT</span>
                <span className={penaltyBlink}>●</span>
              </div>
              <GlitchTitle text="PENALTY QUEST" />
              <div className={penaltySubtitle}>
                ◆ {escalation.label} · {escalation.sublabel} ◆
              </div>
            </div>

            <div className={penaltySection}>
              <div className={penaltySectionLabel}>◆ EVIDENCE OF NEGLIGENCE</div>
              <div className={penaltyEvidenceText}>
                You failed to complete <span className={penaltyNum}>{unfinished.length}</span>{' '}
                {`${unfinished.length === 1 ? itemNoun : `${itemNoun}s`} before the day's end. The System has issued a corrective task.`}
              </div>
              <div className={penaltyEvidenceList}>
                {unfinished.map((item) => (
                  <div key={item.id} className={penaltyEvidenceItem}>
                    <span className={penaltyEvidenceCross}>✕</span>
                    <span className={penaltyEvidenceName}>{item.title}</span>
                    {item.difficulty && (
                      <span className={penaltyEvidenceRank}>{item.difficulty}-RANK</span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className={penaltyQuestCard}>
              <div className={penaltyQuestLabel}>
                <span className={penaltyQuestRule} />
                <span>▼ MANDATORY TASK ▼</span>
                <span className={cn(penaltyQuestRule, 'rotate-180')} />
              </div>
              <div className="flex items-center gap-3.5 text-left">
                <div className={penaltyIconWrap}>
                  <div className={penaltyIconRing} />
                  <div className={penaltyIconGlow} />
                  <div className={penaltyIcon}>{penalty.icon}</div>
                </div>
                <div className="min-w-0 flex-1 border-l border-[oklch(0.62_0.24_22_/_0.35)] pl-3.5">
                  <div className={penaltyQuestTitle}>{penalty.title}</div>
                  <div className={penaltyQuestDesc}>{penalty.desc}</div>
                </div>
              </div>
            </div>

            <div className={penaltySection}>
              <div className={penaltySectionLabel}>◆ CONSEQUENCE OF FAILURE</div>
              <div className={penaltyConsequences}>
                <div className={penaltyConsRow}>
                  <span className={penaltyConsIcon}>⚡</span>
                  <span className={penaltyConsLabel}>EXP LOSS</span>
                  <span className={penaltyConsVal}>−{escalation.xpLoss.toLocaleString()}</span>
                </div>
                <div className={penaltyConsRow}>
                  <span className={penaltyConsIcon}>📉</span>
                  <span className={penaltyConsLabel}>ALL STATS</span>
                  <span className={penaltyConsVal}>−{escalation.statLoss}</span>
                </div>
                <div className={penaltyConsRow}>
                  <span className={penaltyConsIcon}>
                    <CoinIcon />
                  </span>
                  <span className={penaltyConsLabel}>COIN LOSS</span>
                  <span className={penaltyConsVal}>−{escalation.coinLoss}</span>
                </div>
                {escalation.streakBreak && (
                  <div className={cn(penaltyConsRow, penaltyConsRowSevere)}>
                    <span className={penaltyConsIcon}>🔥</span>
                    <span className={penaltyConsLabel}>STREAK</span>
                    <span className={cn(penaltyConsVal, penaltyConsValSevere)}>RESET TO 0</span>
                  </div>
                )}
                {escalation.rankDemote && (
                  <div className={cn(penaltyConsRow, penaltyConsRowSevere)}>
                    <span className={penaltyConsIcon}>⬇</span>
                    <span className={penaltyConsLabel}>RANK</span>
                    <span className={cn(penaltyConsVal, penaltyConsValSevere)}>DEMOTED</span>
                  </div>
                )}
                <div className={cn(penaltyConsRow, penaltyConsRowSevere)}>
                  <span className={penaltyConsIcon}>⚠</span>
                  <span className={penaltyConsLabel}>NEXT TIER</span>
                  <span className={cn(penaltyConsVal, penaltyConsValSevere)}>
                    {tier < 4 ? `ESCALATE → TIER ${tier + 1}` : 'MAX PENALTY ACTIVE'}
                  </span>
                </div>
              </div>
            </div>

            <div className={penaltyTimerSection}>
              <div className={penaltyTimerLabel}>
                {accepted ? 'TIME REMAINING' : 'DECISION WINDOW'}
              </div>
              <div
                className={cn(
                  penaltyTimerDisplay,
                  urgent && penaltyTimerDisplayUrgent,
                  critical && penaltyTimerDisplayCritical,
                )}
              >
                <div className={penaltyTimerCell}>
                  <span className={penaltyTimerSegment}>{mins}</span>
                  <span className={penaltyTimerUnit}>MIN</span>
                </div>
                <span className={penaltyTimerColon}>:</span>
                <div className={penaltyTimerCell}>
                  <span className={penaltyTimerSegment}>{secs}</span>
                  <span className={penaltyTimerUnit}>SEC</span>
                </div>
              </div>
              <div className={penaltyTimerTrack}>
                <div className={penaltyTimerFill} style={{ width: `${pctTimeLeft * 100}%` }} />
              </div>
            </div>

            <div className={penaltyActions}>
              {!accepted ? (
                <Button
                  type="button"
                  variant="ghost"
                  className={cn(penaltyBtnBase, penaltyBtnPrimary)}
                  onClick={handleAccept}
                >
                  ⚔ {t('penalty.buttons.acceptQuest')}
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="ghost"
                  className={cn(penaltyBtnBase, penaltyBtnComplete)}
                  onClick={onComplete}
                >
                  ✓ {t('penalty.buttons.markCompleted')}
                </Button>
              )}
              <div className={penaltyFooterText}>
                ◆ Refusal is not an option. The System is absolute. ◆
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const PENALTY_POOL: [PenaltyTask, ...PenaltyTask[]] = [
  {
    id: 'p_pushups',
    title: '30 PUSH-UPS',
    desc: 'Complete 30 push-ups in a single set. No breaks.',
    icon: '💀',
  },
  {
    id: 'p_meditate',
    title: '20 MIN SILENT FOCUS',
    desc: 'Sit in silence. No phone. No music. Pure focus.',
    icon: '🕯️',
  },
  {
    id: 'p_cold',
    title: 'COLD SHOWER',
    desc: 'Endure a 3-minute cold shower. Resist the comfort.',
    icon: '❄️',
  },
  {
    id: 'p_purge',
    title: 'DECLUTTER WORKSPACE',
    desc: 'Remove 10 items from your desk. Cleanse the chaos.',
    icon: '🗑️',
  },
  {
    id: 'p_walk',
    title: '1KM SOLO WALK',
    desc: 'Walk one kilometer alone. No headphones. Reflect.',
    icon: '🌫️',
  },
];

// Mandatory-task pool for penalties triggered by overdue tasks.
const TASK_PENALTY_POOL: [PenaltyTask, ...PenaltyTask[]] = [
  {
    id: 'p_run5k',
    title: 'CHẠY BỘ 5KM',
    desc: 'Chạy bộ 5km liên tục. Không được dừng giữa chừng.',
    icon: '🏃',
  },
  {
    id: 'p_pushup100',
    title: '100 PUSH-UP',
    desc: 'Hoàn thành 100 cái push-up. Ngắt quãng cũng được, nhưng phải xong.',
    icon: '💪',
  },
  {
    id: 'p_crunch100',
    title: '100 CRUNCH',
    desc: 'Hoàn thành 100 cái gập bụng (crunch).',
    icon: '🔥',
  },
  {
    id: 'p_squat100',
    title: '100 SQUAT',
    desc: 'Hoàn thành 100 cái squat.',
    icon: '🦵',
  },
];

/** Heading of each tier; what the tier costs comes from `PENALTY_ESCALATIONS`. */
const TIER_LABELS: [TierLabel, ...TierLabel[]] = [
  { label: 'TIER I', sublabel: 'Initial Warning' },
  { label: 'TIER II', sublabel: 'Streak Severed' },
  { label: 'TIER III', sublabel: 'RANK DEMOTION' },
  { label: 'TIER IV', sublabel: 'Maximum Penalty' },
];

/**
 * The time to finish the task, the same at every tier: only what failing costs escalates. A limit
 * that shrank to 5 minutes would make a mandatory 5 km run or 100 push-ups impossible, which turns
 * the penalty into a certain failure rather than a hard task.
 */
const PENALTY_TIME_LIMIT_SECS = 60 * 60;

const penaltyBackdrop =
  'fixed inset-0 bg-[oklch(0.05_0.04_22_/_0.92)] backdrop-blur-[6px] z-[2000] flex items-center justify-center p-2 sm:p-5 [@media(max-height:700px)]:p-0 animate-[penalty-fade-in_0.3s_ease] overflow-hidden';
const penaltyBgFlash =
  'absolute inset-0 bg-[radial-gradient(ellipse_at_center,var(--danger-glow)_0%,transparent_65%)] animate-[penalty-pulse_2.4s_ease-in-out_infinite] pointer-events-none';
const penaltyWarningStripes =
  'absolute inset-0 pointer-events-none animate-[stripe-march_24s_linear_infinite] [background-image:repeating-linear-gradient(45deg,transparent_0,transparent_30px,oklch(0.62_0.24_22_/_0.06)_30px,oklch(0.62_0.24_22_/_0.06)_60px)]';

// On a short screen the card fills it: no margin, no frame, content centred.
const penaltyInner =
  '[@media(max-height:700px)]:w-full [@media(max-height:700px)]:max-w-[460px] [@media(max-height:700px)]:origin-center';

const penaltyModal =
  'relative bg-[linear-gradient(180deg,#150508_0%,#0c0306_100%)] border-2 border-[var(--danger)] rounded-[4px] w-[460px] max-w-full [@media(max-height:700px)]:flex [@media(max-height:700px)]:h-full [@media(max-height:700px)]:w-full [@media(max-height:700px)]:max-w-none [@media(max-height:700px)]:items-center [@media(max-height:700px)]:justify-center [@media(max-height:700px)]:rounded-none [@media(max-height:700px)]:border-0 shadow-[0_0_0_1px_oklch(0_0_0_/_0.6)_inset,0_0_40px_var(--danger-glow),0_0_100px_oklch(0.62_0.24_22_/_0.25),0_24px_80px_oklch(0_0_0_/_0.8)] animate-[penalty-slam_0.5s_cubic-bezier(0.16,1.2,0.4,1)]';
const penaltyModalUrgent =
  'animate-[penalty-shake_0.5s_ease-in-out_infinite] border-[oklch(0.7_0.25_22)]';
const penaltyModalCritical =
  'animate-[penalty-shake-hard_0.2s_ease-in-out_infinite] shadow-[0_0_60px_var(--danger),0_0_120px_var(--danger-glow)]';

const penaltyHeader =
  'relative px-4 pt-3 pb-2.5 border-b border-[oklch(0.62_0.24_22_/_0.4)] text-center bg-[linear-gradient(180deg,oklch(0.62_0.24_22_/_0.18),transparent)]';
// Dropped on short screens: it is decoration, and the room is needed for the content.
const penaltyStripeBar = 'flex gap-1 justify-center mb-2 [@media(max-height:640px)]:hidden';
const penaltyStripe = 'w-[18px] h-1 bg-[var(--danger)] opacity-70 skew-x-[-25deg]';
const penaltyStripeOdd = 'bg-[oklch(0.85_0.18_22)]';
const penaltySystemTag =
  'font-[var(--font-title)] text-[10px] font-bold tracking-[0.4em] text-[var(--danger)] flex items-center justify-center gap-2 mb-1 uppercase';
const penaltyBlink = 'animate-[penalty-blink_0.8s_ease-in-out_infinite] text-[8px]';
const glitchTitleWrap =
  'font-[var(--font-title)] text-[24px] sm:text-[28px] whitespace-nowrap font-black tracking-[0.12em] text-[oklch(0.95_0.05_22)] relative [text-shadow:0_0_20px_var(--danger-glow),0_0_40px_var(--danger-glow)] animate-[penalty-glitch_4s_steps(1)_infinite]';
const glitchTitleLayer = 'absolute inset-0 pointer-events-none';
const glitchTitleLayerTop =
  'text-[oklch(0.65_0.25_22)] animate-[penalty-glitch-1_3s_infinite_linear_alternate-reverse] [clip-path:polygon(0_0,100%_0,100%_35%,0_35%)]';
const glitchTitleLayerBottom =
  'text-[oklch(0.7_0.2_200)] animate-[penalty-glitch-2_2s_infinite_linear_alternate-reverse] [clip-path:polygon(0_60%,100%_60%,100%_100%,0_100%)]';
const penaltySubtitle =
  'font-[var(--font-title)] text-[10px] sm:text-[11px] tracking-[0.2em] sm:tracking-[0.3em] text-[oklch(0.75_0.18_22)] mt-1';

const penaltyIconWrap = 'relative w-14 h-14 shrink-0 flex items-center justify-center';
const penaltyIconRing =
  'absolute inset-0 border-2 border-[var(--danger)] rounded-full border-t-transparent animate-[spin_3s_linear_infinite]';
const penaltyIconGlow =
  'absolute -inset-[10px] rounded-full bg-[radial-gradient(circle,var(--danger-glow),transparent_60%)] animate-[penalty-pulse_1.5s_ease-in-out_infinite]';
const penaltyIcon = 'text-[28px] relative [filter:drop-shadow(0_0_12px_var(--danger-glow))]';

const penaltySection = 'px-4 py-1.5';
const penaltySectionLabel =
  'font-[var(--font-title)] text-[9px] font-bold tracking-[0.25em] text-[var(--danger)] mb-1.5 text-center';
const penaltyEvidenceText =
  'text-[11px] text-[oklch(0.85_0.05_22)] text-center leading-[1.45] mb-1.5';
const penaltyNum =
  'font-[var(--font-title)] text-[16px] font-black text-[var(--danger)] [text-shadow:0_0_8px_var(--danger-glow)]';
const penaltyEvidenceList =
  'bg-black/50 border border-[oklch(0.62_0.24_22_/_0.25)] rounded-[4px] px-[10px] py-1 flex flex-col max-h-[116px] overflow-y-auto';
const penaltyEvidenceItem =
  'flex items-center gap-2 text-[11px] px-1.5 py-1 border-b border-dashed border-[oklch(0.62_0.24_22_/_0.15)] last:border-b-0';
const penaltyEvidenceCross = 'text-[var(--danger)] font-bold text-[12px]';
const penaltyEvidenceName = 'flex-1 text-[oklch(0.7_0.04_22)] line-through';
const penaltyEvidenceRank =
  'font-[var(--font-title)] text-[9px] font-bold tracking-[0.1em] text-[var(--danger)] bg-[oklch(0.62_0.24_22_/_0.15)] px-1.5 py-0.5 rounded-[3px] border border-[oklch(0.62_0.24_22_/_0.3)]';

const penaltyQuestCard =
  "mx-4 my-1.5 px-4 py-3 bg-[linear-gradient(135deg,oklch(0.18_0.1_22),oklch(0.1_0.06_22))] border border-[var(--danger)] rounded-[4px] text-center relative overflow-hidden before:content-[''] before:absolute before:top-0 before:left-0 before:right-0 before:h-0.5 before:bg-[linear-gradient(90deg,transparent,var(--danger),transparent)] before:animate-[scan-line_2s_linear_infinite]";
const penaltyQuestLabel =
  'font-[var(--font-title)] text-[9px] tracking-[0.3em] text-[oklch(0.75_0.18_22)] mb-2.5 flex items-center gap-2.5';
const penaltyQuestRule =
  'h-px flex-1 bg-[linear-gradient(90deg,transparent,oklch(0.62_0.24_22_/_0.5))]';
const penaltyQuestTitle =
  'font-[var(--font-title)] text-[17px] sm:text-[19px] leading-tight font-black text-[oklch(0.95_0.04_22)] tracking-[0.06em] mb-0.5 [text-shadow:0_0_16px_var(--danger-glow)]';
const penaltyQuestDesc = 'text-[11px] text-[oklch(0.74_0.04_22)] leading-[1.45]';

const penaltyConsequences =
  'bg-black/50 border border-[oklch(0.62_0.24_22_/_0.25)] rounded-[4px] py-1';
const penaltyConsRow =
  'flex items-center gap-2.5 px-3 py-[3px] border-b border-dashed border-[oklch(0.62_0.24_22_/_0.15)] last:border-b-0';
const penaltyConsRowSevere = 'bg-[oklch(0.62_0.24_22_/_0.1)]';
const penaltyConsIcon = 'text-[12px] w-[18px]';
const penaltyConsLabel =
  'flex-1 font-[var(--font-title)] text-[10px] tracking-[0.15em] text-[oklch(0.7_0.04_22)]';
const penaltyConsVal =
  'font-[var(--font-title)] text-[12px] font-bold tracking-[0.05em] text-[var(--danger)]';
const penaltyConsValSevere = 'text-[oklch(0.85_0.18_22)] [text-shadow:0_0_8px_var(--danger-glow)]';

const penaltyTimerSection =
  'px-4 py-2 text-center bg-[linear-gradient(180deg,transparent,oklch(0.62_0.24_22_/_0.08))] border-t border-[oklch(0.62_0.24_22_/_0.2)] mt-1';
const penaltyTimerLabel =
  'font-[var(--font-title)] text-[9px] tracking-[0.3em] text-[oklch(0.7_0.1_22)] mb-1';
const penaltyTimerDisplay =
  'font-[var(--font-title)] text-[30px] font-black tracking-[0.1em] text-[oklch(0.95_0.05_22)] [text-shadow:0_0_18px_var(--danger-glow)] flex items-start justify-center gap-1 leading-none';
const penaltyTimerDisplayUrgent = 'text-[oklch(0.85_0.2_22)] animate-[penalty-blink_1s_infinite]';
const penaltyTimerDisplayCritical =
  'text-[oklch(0.7_0.25_22)] animate-[penalty-blink_0.4s_infinite] text-[34px]';
const penaltyTimerSegment =
  'bg-black/60 border border-[var(--danger)] rounded-[4px] px-2 py-0.5 min-w-[52px] inline-block';
const penaltyTimerCell = 'flex flex-col items-center gap-1';
// Minutes and seconds are named: "05 : 00" alone does not say whether it is five minutes or five hours.
const penaltyTimerUnit =
  'font-[var(--font-title)] text-[8px] font-bold tracking-[0.3em] text-[oklch(0.65_0.1_22)]';
const penaltyTimerColon = 'pt-[3px] text-[var(--danger)] animate-[penalty-blink_1s_infinite]';
const penaltyTimerTrack =
  'h-1 mt-1.5 bg-black/60 border border-[oklch(0.62_0.24_22_/_0.3)] rounded-[2px] overflow-hidden';
const penaltyTimerFill =
  'h-full bg-[linear-gradient(90deg,var(--danger-deep),var(--danger),oklch(0.85_0.2_22))] shadow-[0_0_10px_var(--danger-glow)] transition-[width] duration-1000 linear';

const penaltyActions = 'px-4 pt-2.5 pb-3 flex flex-col gap-1.5 items-center';
const penaltyBtnBase =
  'w-full p-[10px] font-[var(--font-title)] text-[12px] font-bold tracking-[0.25em] text-[oklch(0.98_0.02_22)] cursor-pointer rounded-[4px] border uppercase transition-all duration-200 relative overflow-hidden';
const penaltyBtnPrimary =
  "bg-[linear-gradient(135deg,var(--danger-deep),var(--danger))] hover:bg-[linear-gradient(135deg,var(--danger-deep),var(--danger))] border-[oklch(0.85_0.2_22)] hover:border-[oklch(0.85_0.2_22)] shadow-[0_0_20px_var(--danger-glow),inset_0_0_12px_oklch(0_0_0_/_0.5)] hover:-translate-y-px hover:shadow-[0_0_30px_var(--danger-glow),0_0_60px_var(--danger-glow),inset_0_0_12px_oklch(0_0_0_/_0.5)] before:content-[''] before:absolute before:top-0 before:left-[-100%] before:w-[60%] before:h-full before:bg-[linear-gradient(90deg,transparent,oklch(1_0_0_/_0.3),transparent)] before:animate-[penalty-sweep_2.5s_linear_infinite]";
const penaltyBtnComplete =
  'bg-[linear-gradient(135deg,oklch(0.45_0.18_145),oklch(0.6_0.2_145))] hover:bg-[linear-gradient(135deg,oklch(0.45_0.18_145),oklch(0.6_0.2_145))] border-[oklch(0.75_0.2_145)] hover:border-[oklch(0.75_0.2_145)] shadow-[0_0_20px_oklch(0.6_0.2_145_/_0.4)] hover:-translate-y-px hover:shadow-[0_0_30px_oklch(0.6_0.2_145_/_0.5)]';
const penaltyFooterText =
  'font-[var(--font-title)] text-[9px] tracking-[0.2em] text-[oklch(0.55_0.1_22)] text-center italic [@media(max-height:720px)]:hidden';
