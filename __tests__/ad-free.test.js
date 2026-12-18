import db from '@/utils/firebase-utils';
import adFreeHandler from '@/pages/api/ad-free';
import {
  computeAdFreeUntil,
  formatAdFreeExp,
  getPlanById,
  isAdFreeActive,
} from '@/utils/ad-free';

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
  test('getPlanById separates credit plans and ad-free plans', () => {
    expect(getPlanById('basic')).toMatchObject({
      id: 'basic',
      product: 'credits',
      credits: 100,
    });
    expect(getPlanById('adfree-30d')).toMatchObject({
      id: 'adfree-30d',
      product: 'ad_free',
      duration: 30,
    });
    expect(getPlanById('adfree-6m')).toMatchObject({
      id: 'adfree-6m',
      product: 'ad_free',
      duration: 180,
    });
    expect(getPlanById('adfree-1y')).toMatchObject({
      id: 'adfree-1y',
      product: 'ad_free',
      duration: 365,
    });
    expect(getPlanById('non-existent')).toBeNull();
  });

  test('isAdFreeActive checks future timestamps accurately', () => {
    const now = Date.UTC(2026, 5, 1);
    expect(isAdFreeActive(null, now)).toBe(false);
    expect(isAdFreeActive('invalid', now)).toBe(false);
    expect(isAdFreeActive('2026-05-31T23:59:59.000Z', now)).toBe(false);
    expect(isAdFreeActive('2026-06-01T00:00:00.000Z', now)).toBe(false);
    expect(isAdFreeActive('2026-06-02T00:00:00.000Z', now)).toBe(true);
  });

  test('computeAdFreeUntil starts from now when inactive and extends when active', () => {
    const now = Date.UTC(2026, 5, 1);
    expect(computeAdFreeUntil(null, 30, now)).toBe('2026-07-01T00:00:00.000Z');
    expect(computeAdFreeUntil('2026-05-01T00:00:00.000Z', 30, now)).toBe(
      '2026-07-01T00:00:00.000Z',
    );
    expect(computeAdFreeUntil('2026-06-11T00:00:00.000Z', 30, now)).toBe(
      '2026-07-11T00:00:00.000Z',
    );
  });

  test('formatAdFreeExp returns readable date or empty string', () => {
    expect(formatAdFreeExp(null)).toBe('');
    expect(formatAdFreeExp('2027-01-15T12:00:00.000Z')).toMatch(
      /Jan 15, 2027/,
    );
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
    const future = new Date(Date.now() + 86400000).toISOString();
    db.collection.mockReturnValue({
      doc: jest.fn(() => ({
        get: jest.fn(async () => ({
          exists: true,
          data: () => ({ adFreeUntil: future }),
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
      adFreeUntil: future,
    });
  });

  test('returns inactive status for expired or missing adFreeUntil', async () => {
    const past = '2020-01-01T00:00:00.000Z';
    db.collection.mockReturnValue({
      doc: jest.fn(() => ({
        get: jest.fn(async () => ({
          exists: true,
          data: () => ({ adFreeUntil: past }),
        })),
      })),
    });
    const res = createRes();
    await adFreeHandler({}, res);
    expect(res.json).toHaveBeenCalledWith({
      adFree: false,
      adFreeUntil: past,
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
