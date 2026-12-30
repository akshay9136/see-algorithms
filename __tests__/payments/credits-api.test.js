import db from '@/utils/firebase-utils';
import handler from '@/pages/api/credits';
import { activatePlan } from '@/utils/membership';

jest.mock('@/utils/firebase-utils', () => ({
  __esModule: true,
  default: { collection: jest.fn(), runTransaction: jest.fn() },
}));
jest.mock('@/utils/middlewares', () => ({
  withMethod: () => (handler) => handler,
  withAuth: (handler) => (req, res) => handler(req, res, { userId: 'user1' }),
}));

const getRes = () => ({
  setHeader: jest.fn(),
  status: jest.fn().mockReturnThis(),
  json: jest.fn(),
  send: jest.fn(),
});

it('returns the exhausted balance after eight days as structured data', async () => {
  const now = Date.now();
  const plan = { planId: 'plus-15d', duration: 15, credits: 300 };
  const data = {
    credits: 10,
    ...activatePlan({}, plan, 'order1', now - 8 * 86400000),
  };
  data.paidPlan.remaining = 0;
  db.collection.mockReturnValue({
    doc: () => ({
      get: async () => ({ exists: true, data: () => data }),
    }),
  });
  const res = getRes();
  await handler({}, res);
  expect(res.setHeader).toHaveBeenCalledWith(
    'Cache-Control',
    'private, no-store',
  );
  expect(res.json).toHaveBeenCalledWith(
    expect.objectContaining({
      credits: 0,
      planId: 'plus-15d',
      baseCredits: 10,
    }),
  );
});

it('reclaims expired free credit reservations exactly once on balance refresh', async () => {
  let data = {
    credits: 40,
    creditReservations: {
      abandoned: { cost: 5, expiresAt: Date.now() - 1 },
      running: { cost: 5, expiresAt: Date.now() + 60_000 },
    },
  };
  const ref = { get: async () => ({ exists: true, data: () => data }) };
  db.collection.mockReturnValue({ doc: () => ref });
  const update = jest.fn((_ref, patch) => {
    data = { ...data, ...patch };
  });
  db.runTransaction.mockImplementation((callback) =>
    callback({ get: () => ref.get(), update }),
  );
  const first = getRes();
  await handler({}, first);
  const second = getRes();
  await handler({}, second);
  expect(first.json).toHaveBeenCalledWith(
    expect.objectContaining({ credits: 45 }),
  );
  expect(second.json).toHaveBeenCalledWith(
    expect.objectContaining({ credits: 45 }),
  );
  expect(update).toHaveBeenCalledTimes(1);
  expect(Object.keys(data.creditReservations)).toEqual(['running']);
});
