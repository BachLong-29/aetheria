import { createApiClient } from '../libs/axios/instance';
import { useDayCompleteStore } from './day-complete.store';

const respond = (data: unknown) => {
  const client = createApiClient('http://test');
  return client.get('/x', {
    adapter: async (config) => ({
      data: { data },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    }),
  });
};

describe('day complete', () => {
  beforeEach(() => useDayCompleteStore.getState().dismiss());

  it('is picked up from any response that carries it', async () => {
    await respond({ dayCompleted: { date: '2026-12-23', total: 6 } });
    expect(useDayCompleteStore.getState().day).toEqual({ date: '2026-12-23', total: 6 });
    useDayCompleteStore.getState().dismiss();
    expect(useDayCompleteStore.getState().day).toBeNull();
  });

  it('stays quiet for a response without it', async () => {
    await respond({ id: '1' });
    expect(useDayCompleteStore.getState().day).toBeNull();
  });
});
