import db from '@/utils/firebase-utils';
import adFreeHandler from '@/pages/api/ad-free';
import { isAdFreeActive } from '@/utils/membership';
import { activatePlan, getPlanById } from '@/utils/membership';
import { toShortDate } from '@/common/utils';

jest.mock('@/utils/firebase-utils', () => ({
  __esModule: true,
  default: {
    collection: jest.fn(),
  },
}));

jest.mock('@/utils/middlewares', () => ({
  withMethod: () => (handler) => handler,
  withAuth: (handler) => (req, res) =>
    handler(req, res, { userId: 'google_user1', email: 'user1@example.com' }),
}));

describe('ad-free utilities', () => {
  test('only Plus and Pro can be purchased', () => {
    expect(getPlanById('plus-15d')).toMatchObject({
      credits: 300,
      duration: 15,
      usd: 4.99,
    });
    expect(getPlanById('pro-30d')).toMatchObject({
      credits: 600,
      duration: 30,
      usd: 8.99,
    });
    for (const id of ['free', 'adfree-1m', 'non-existent']) {
      expect(getPlanById(id)).toBeNull();
    }
  });

  test('isAdFreeActive checks future timestamps accurately', () => {
    const now = Date.UTC(2026, 5, 1);
    expect(isAdFreeActive(null, now)).toBe(false);
    expect(isAdFreeActive('invalid', now)).toBe(false);
    expect(isAdFreeActive('2026-05-31T23:59:59.000Z', now)).toBe(false);
    expect(isAdFreeActive('2026-06-01T00:00:00.000Z', now)).toBe(false);
    expect(isAdFreeActive('2026-06-02T00:00:00.000Z', now)).toBe(true);
  });

  test('toShortDate returns readable date or empty string', () => {
    expect(toShortDate(null)).toBe('');
    expect(toShortDate('2027-01-15T12:00:00.000Z')).toMatch(/Jan 15, 2027/);
  });
});

describe('GET /api/ad-free', () => {
  const createRes = () => ({
    setHeader: jest.fn(),
    status: jest.fn().mockReturnThis(),
    json: jest.fn(),
    send: jest.fn(),
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('returns active ad-free status and expiration date', async () => {
    const data = activatePlan(
      {},
      { planId: 'plus-15d', duration: 15, credits: 300 },
      'order1',
    );
    db.collection.mockReturnValue({
      doc: jest.fn(() => ({
        get: jest.fn(async () => ({
          exists: true,
          data: () => data,
        })),
      })),
    });
    const res = createRes();
    await adFreeHandler({}, res);
    expect(res.setHeader).toHaveBeenCalledWith(
      'Cache-Control',
      'private, no-store',
    );
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      adFree: true,
      adFreeUntil: data.paidPlan.endsAt,
    });
  });

  test('returns inactive status for an expired membership', async () => {
    const data = activatePlan(
      {},
      { planId: 'plus-15d', duration: 15, credits: 300 },
      'order1',
      Date.now() - 29 * 86400000,
    );
    db.collection.mockReturnValue({
      doc: jest.fn(() => ({
        get: jest.fn(async () => ({
          exists: true,
          data: () => data,
        })),
      })),
    });
    const res = createRes();
    await adFreeHandler({}, res);
    expect(res.json).toHaveBeenCalledWith({
      adFree: false,
      adFreeUntil: null,
    });
  });

  test('returns 404 if user document is missing', async () => {
    db.collection.mockReturnValue({
      doc: jest.fn(() => ({
        get: jest.fn(async () => ({ exists: false })),
      })),
    });
    const res = createRes();
    await adFreeHandler({}, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });
});
