import db from '@/utils/firebase-utils';
import { AD_FREE_PLANS, PRICING_PLANS } from '@/utils/constants';
import createOrder from '@/pages/api/payments/cashfree/create-order';
import verifyOrder from '@/pages/api/payments/cashfree/verify';

jest.mock('@/utils/firebase-utils', () => ({
  __esModule: true,
  default: {
    collection: jest.fn(),
    runTransaction: jest.fn(),
  },
}));

jest.mock('firebase-admin/firestore', () => ({
  FieldValue: { increment: (amount) => ({ increment: amount }) },
}));

jest.mock('@/utils/middlewares', () => ({
  withMethod: () => (handler) => handler,
  withAuth: (handler) => (req, res) =>
    handler(req, res, {
      userId: 'google_buyer',
      email: 'buyer@example.com',
      name: 'Buyer',
    }),
  withQueryParams: () => (handler) => handler,
  withRequestBody: () => (handler) => handler,
}));

const createRes = () => ({
  status: jest.fn().mockReturnThis(),
  json: jest.fn(),
  send: jest.fn(),
});

let originalFetch;

beforeEach(() => {
  jest.clearAllMocks();
  originalFetch = global.fetch;
  global.fetch = jest.fn();
});

afterEach(() => {
  global.fetch = originalFetch;
});

describe('Cashfree create-order', () => {
  test('rejects unknown plan IDs', async () => {
    const res = createRes();
    await createOrder({ query: { planId: 'invalid' } }, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test('creates an order for ad-free plans with server-side INR amount', async () => {
    const set = jest.fn();
    db.collection.mockReturnValue({
      doc: jest.fn(() => ({ id: 'cf_order_1', set })),
    });
    global.fetch.mockResolvedValue({
      ok: true,
      json: async () => ({ payment_session_id: 'session_123' }),
    });

    const plan = AD_FREE_PLANS[1]; // 6 Months
    const res = createRes();
    await createOrder({ query: { planId: plan.id } }, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      orderId: 'cf_order_1',
      paymentSessionId: 'session_123',
    });
    expect(set).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'google_buyer',
        email: 'buyer@example.com',
        planId: plan.id,
        product: 'ad_free',
        amount: plan.inr,
        status: 'PENDING',
      }),
    );
  });

  test('preserves AI credit order creation', async () => {
    const set = jest.fn();
    db.collection.mockReturnValue({
      doc: jest.fn(() => ({ id: 'cf_order_2', set })),
    });
    global.fetch.mockResolvedValue({
      ok: true,
      json: async () => ({ payment_session_id: 'session_456' }),
    });

    const plan = PRICING_PLANS[0];
    const res = createRes();
    await createOrder({ query: { planId: plan.id } }, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(set).toHaveBeenCalledWith(
      expect.objectContaining({
        planId: plan.id,
        product: 'credits',
        amount: plan.inr,
      }),
    );
  });
});

describe('Cashfree verify', () => {
  test('rejects orders belonging to another user', async () => {
    const orderRef = {
      get: jest.fn(async () => ({
        exists: true,
        data: () => ({
          userId: 'other_user',
          planId: 'adfree-30d',
          status: 'PENDING',
        }),
      })),
    };
    db.collection.mockReturnValue({ doc: jest.fn(() => orderRef) });

    const res = createRes();
    await verifyOrder({ body: { orderId: 'cf_order_1' } }, res);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test('sets adFreeUntil on user doc without touching credits for ad-free orders', async () => {
    const orderData = {
      userId: 'google_buyer',
      email: 'buyer@example.com',
      planId: 'adfree-30d',
      product: 'ad_free',
      status: 'PENDING',
    };
    const orderRef = {
      get: jest.fn(async () => {
        return { exists: true, data: () => ({ ...orderData }) };
      }),
    };
    const userRef = {
      get: jest.fn(async () => {
        return { exists: true, data: () => ({ credits: 50 }) };
      }),
    };
    db.collection.mockImplementation((name) => ({
      doc: jest.fn(() => (name === 'cashfreeOrders' ? orderRef : userRef)),
    }));

    const txnUpdate = jest.fn((ref, patch) => {
      if (ref === orderRef && patch.status) Object.assign(orderData, patch);
    });
    db.runTransaction.mockImplementation((cb) =>
      cb({
        get: jest.fn((ref) => ref.get()),
        update: txnUpdate,
      }),
    );
    global.fetch.mockResolvedValue({
      ok: true,
      json: async () => [{ payment_status: 'SUCCESS' }],
    });

    const res = createRes();
    await verifyOrder({ body: { orderId: 'cf_order_1' } }, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.send).toHaveBeenCalledWith('SUCCESS');
    const userUpdate = txnUpdate.mock.calls.find(([ref]) => ref === userRef);
    expect(userUpdate).toBeDefined();
    expect(userUpdate[1]).toEqual({ adFreeUntil: expect.any(String) });
    expect(new Date(userUpdate[1].adFreeUntil).getTime()).toBeGreaterThan(
      Date.now() + 29 * 86400000,
    );
  });

  test('increments credits without modifying adFreeUntil for credit orders', async () => {
    const orderData = {
      userId: 'google_buyer',
      email: 'buyer@example.com',
      planId: 'basic',
      product: 'credits',
      status: 'PENDING',
    };
    const orderRef = {
      get: jest.fn(async () => {
        return { exists: true, data: () => ({ ...orderData }) };
      }),
    };
    const userRef = {
      get: jest.fn(async () => {
        return { exists: true, data: () => ({ credits: 50 }) };
      }),
    };
    db.collection.mockImplementation((name) => ({
      doc: jest.fn(() => (name === 'cashfreeOrders' ? orderRef : userRef)),
    }));

    const txnUpdate = jest.fn();
    db.runTransaction.mockImplementation((cb) =>
      cb({
        get: jest.fn((ref) => ref.get()),
        update: txnUpdate,
      }),
    );
    global.fetch.mockResolvedValue({
      ok: true,
      json: async () => [{ payment_status: 'SUCCESS' }],
    });

    const res = createRes();
    await verifyOrder({ body: { orderId: 'cf_order_2' } }, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(txnUpdate).toHaveBeenCalledWith(userRef, {
      credits: { increment: 100 },
    });
  });
});
