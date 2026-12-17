import {
  buildUncategorizedNotification,
  resolvedNotificationIds,
} from './uncategorized-notification-logic';

const TX = '65a1b2c3d4e5f60718293a4b';

describe('buildUncategorizedNotification', () => {
  it('keys the notification to its transaction', () => {
    const n = buildUncategorizedNotification({
      transactionId: TX,
      type: 'expense',
      amount: 50000,
      note: 'GRAB',
    });
    expect(n.type).toBe('uncategorized-tx');
    expect(n.entityId).toBe(TX);
    expect(n.dedupeKey).toBe(`uncategorized-tx:${TX}`);
    expect(n.title).toBe('Uncategorized transaction');
  });

  it('signs the amount by direction and appends the note', () => {
    const out = buildUncategorizedNotification({
      transactionId: TX,
      type: 'expense',
      amount: 1250000,
      note: 'GRAB',
    });
    expect(out.message).toBe(`-${(1250000).toLocaleString('vi-VN')}₫ · GRAB`);
    const inc = buildUncategorizedNotification({
      transactionId: TX,
      type: 'income',
      amount: 500,
      note: 'LUONG',
    });
    expect(inc.message.startsWith('+500₫')).toBe(true);
  });

  it('drops the separator when the note is missing or blank', () => {
    expect(
      buildUncategorizedNotification({ transactionId: TX, type: 'expense', amount: 500 }).message,
    ).toBe('-500₫');
    expect(
      buildUncategorizedNotification({
        transactionId: TX,
        type: 'expense',
        amount: 500,
        note: '   ',
      }).message,
    ).toBe('-500₫');
  });

  it('keeps a very long bank note within the 500 character limit', () => {
    const out = buildUncategorizedNotification({
      transactionId: TX,
      type: 'income',
      amount: 1,
      note: 'x'.repeat(2000),
    });
    expect(out.message.length).toBeLessThanOrEqual(500);
  });

  it('never cuts an emoji in half when it trims a long note', () => {
    const out = buildUncategorizedNotification({
      transactionId: TX,
      type: 'income',
      amount: 1,
      note: 'a' + '😀'.repeat(400),
    });
    expect(out.message.length).toBeLessThanOrEqual(500);
    expect(out.message).not.toMatch(/[\uD800-\uDBFF]$/);
  });
});

describe('resolvedNotificationIds', () => {
  const notifications = [
    { id: 'n1', entityId: TX },
    { id: 'n2', entityId: '65a1b2c3d4e5f60718293a4c' },
    { id: 'n3', entityId: '65a1b2c3d4e5f60718293a4d' },
    { id: 'n4', entityId: 'not-an-object-id' },
    { id: 'n5' },
  ];

  it('keeps the ones whose transaction is still uncategorized', () => {
    const current = new Map([[TX, true]]);
    expect(resolvedNotificationIds(notifications.slice(0, 1), current)).toEqual([]);
  });

  it('drops a notification whose transaction now has a real category', () => {
    const current = new Map([[TX, false]]);
    expect(resolvedNotificationIds(notifications.slice(0, 1), current)).toEqual(['n1']);
  });

  it('drops a notification whose transaction no longer exists', () => {
    expect(resolvedNotificationIds(notifications.slice(0, 1), new Map())).toEqual(['n1']);
  });

  it('drops notifications with a missing or malformed entity id', () => {
    expect(resolvedNotificationIds(notifications.slice(3), new Map())).toEqual(['n4', 'n5']);
  });

  it('returns nothing for an empty list', () => {
    expect(resolvedNotificationIds([], new Map())).toEqual([]);
  });

  it('only drops the resolved ones in a mixed list', () => {
    const current = new Map([
      [TX, true],
      ['65a1b2c3d4e5f60718293a4c', false],
    ]);
    expect(resolvedNotificationIds(notifications, current)).toEqual(['n2', 'n3', 'n4', 'n5']);
  });
});
