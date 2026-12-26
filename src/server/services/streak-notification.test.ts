import { buildShieldUsedNotification, buildStreakRiskNotification } from './streak-notification';

describe('buildStreakRiskNotification', () => {
  it('names the day, the count left and the deadline, one key per day', () => {
    const n = buildStreakRiskNotification({ day: '2026-12-15', left: 2, streak: 3, shields: 0 });
    expect(n.type).toBe('system');
    expect(n.dedupeKey).toBe('streak-at-risk:2026-12-15');
    expect(n.entityId).toBe('2026-12-15');
    expect(n.message).toContain('2');
    expect(n.message).toContain('12:00');
    expect(n.message).not.toContain('Shield');
  });

  it('says a shield will be spent when the user holds one', () => {
    const n = buildStreakRiskNotification({ day: '2026-12-15', left: 1, streak: 3, shields: 1 });
    expect(n.message).toContain('Shield');
  });
});

describe('buildShieldUsedNotification', () => {
  it('names the day, the streak kept and the shields left, one key per day', () => {
    const n = buildShieldUsedNotification({ day: '2026-12-25', streak: 5, shields: 1 });
    expect(n.type).toBe('system');
    expect(n.dedupeKey).toBe('streak-shield-used:2026-12-25');
    expect(n.entityId).toBe('2026-12-25');
    expect(n.message).toContain('2026-12-25');
    expect(n.message).toContain('5');
    expect(n.message).toContain('Shields left: 1');
  });
});
