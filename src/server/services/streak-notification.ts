import { GRACE_HOUR } from '@/server/services/streak-plan';

/** Fields of the reminder that yesterday still has work left and the grace window is open. */
export function buildStreakRiskNotification(input: {
  day: string;
  left: number;
  streak: number;
  shields: number;
}) {
  const deadline = `${String(GRACE_HOUR).padStart(2, '0')}:00`;
  const fate =
    input.shields > 0
      ? 'Past that, one Streak Shield is spent to keep your streak.'
      : 'Past that, your streak goes back to 0.';
  return {
    type: 'system' as const,
    title: 'Streak at risk',
    message: `${input.left} item(s) from yesterday are not done. Finish them before ${deadline}. ${fate}`,
    entityId: input.day,
    dedupeKey: `streak-at-risk:${input.day}`,
  };
}

/** Fields of the notice that a Streak Shield was spent because `day` was not finished. */
export function buildShieldUsedNotification(input: {
  day: string;
  streak: number;
  shields: number;
}) {
  return {
    type: 'system' as const,
    title: 'Streak Shield used',
    message: `${input.day} was not finished, so one Streak Shield kept your streak at ${input.streak}. Shields left: ${input.shields}.`,
    entityId: input.day,
    dedupeKey: `streak-shield-used:${input.day}`,
  };
}
