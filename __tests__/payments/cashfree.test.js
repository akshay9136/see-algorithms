import db from '@/utils/firebase-utils';
import { createHmac } from 'node:crypto';
import { Readable } from 'node:stream';
import { activatePlan } from '@/utils/membership';
import { PRICING_PLANS } from '@/utils/constants';
import createOrder from '@/pages/api/payments/cashfree/create-order';
import verifyOrder from '@/pages/api/payments/cashfree/verify';
import webhook from '@/pages/api/payments/cashfree/webhook';

jest.mock('@/utils/firebase-utils', () => ({
  __esModule: true,
  default: {
    collection: jest.fn(),
    runTransaction: jest.fn(),
  },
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
  const paidPlans = PRICING_PLANS.filter((plan) => plan.id !== 'free');

  test.each(paidPlans)(
    'creates a $name order with server-side INR price and credits',
    async (plan) => {
      const set = jest.fn();
      db.collection.mockImplementation((name) => ({
        doc: jest.fn(() =>
          name === 'users'
            ? {
                get: async () => ({
                  exists: true,
                  data: () => ({ credits: 25 }),
                }),
              }
            : { id: 'cf_order_1', set },
        ),
      }));
      global.fetch.mockResolvedValue({
        ok: true,
        json: async () => ({ payment_session_id: 'session_123' }),
      });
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
          planId: plan.id,
          amount: plan.inr,
          duration: plan.duration,
          credits: plan.credits,
          currency: 'INR',
          status: 'PENDING',
        }),
      );
      expect(set.mock.calls[0][0]).not.toHaveProperty('product');
      expect(JSON.parse(global.fetch.mock.calls[0][1].body).order_amount).toBe(
        plan.inr,
      );
    },
  );

  test.each([
    ['plus-15d', 300, 15, 'plus-15d'],
    ['pro-30d', 600, 30, 'plus-15d'],
    ['pro-30d', 600, 30, 'pro-30d'],
  ])(
    'rejects ineligible checkout for active %s (%s credits) buying %s',
    async (planId, credits, duration, nextPlanId) => {
      const set = jest.fn();
      const plan = { planId, duration, credits };
      db.collection.mockImplementation((name) => ({
        doc: () =>
          name === 'users'
            ? {
                get: async () => ({
                  exists: true,
                  data: () => activatePlan({}, plan, 'active'),
                }),
              }
            : { id: 'cf_order_1', set },
      }));
      const res = createRes();
      await createOrder({ query: { planId: nextPlanId } }, res);
      expect(res.status).toHaveBeenCalledWith(409);
      expect(global.fetch).not.toHaveBeenCalled();
      expect(set).not.toHaveBeenCalled();
    },
  );

  test('creates an upgrade order at the full Pro price', async () => {
    const set = jest.fn();
    const plan = { planId: 'plus-15d', duration: 15, credits: 300 };
    const userData = activatePlan({}, plan, 'active');
    db.collection.mockImplementation((name) => ({
      doc: () =>
        name === 'users'
          ? { get: async () => ({ exists: true, data: () => userData }) }
          : { id: 'cf_order_1', set },
    }));
    global.fetch.mockResolvedValue({
      json: async () => ({ payment_session_id: 'session' }),
      ok: true,
    });
    const res = createRes();
    await createOrder({ query: { planId: 'pro-30d' } }, res);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(set).toHaveBeenCalledWith(
      expect.objectContaining({
        planId: 'pro-30d',
        amount: 499,
      }),
    );
  });

  test.each(['free', 'adfree-1m'])(
    'rejects retired or free plan %s',
    async (planId) => {
      const res = createRes();
      await createOrder({ query: { planId } }, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(global.fetch).not.toHaveBeenCalled();
    },
  );
});

describe('Cashfree verify', () => {
  test('rejects orders belonging to another user', async () => {
    const orderRef = {
      get: jest.fn(async () => ({
        exists: true,
        data: () => ({
          userId: 'other_user',
          planId: 'plus-15d',
          duration: 15,
          credits: 300,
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

  test.each([
    { planId: 'adfree-1m' },
    { planId: 'free' },
    { planId: 'plus-15d', duration: 15, credits: 600 },
    { planId: 'plus-15d', duration: 7, credits: 300 },
  ])(
    'rejects unsupported or invalid orders %j before checking payment',
    async (order) => {
      db.collection.mockReturnValue({
        doc: () => ({
          get: async () => ({
            exists: true,
            data: () => ({
              userId: 'google_buyer',
              status: 'PENDING',
              ...order,
            }),
          }),
        }),
      });
      const res = createRes();
      await verifyOrder({ body: { orderId: 'cf_order_1' } }, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(global.fetch).not.toHaveBeenCalled();
      expect(db.runTransaction).not.toHaveBeenCalled();
    },
  );
});

describe('Cashfree membership fulfillment', () => {
  let orderData, orderRef, userRef, userData, txnUpdate;
  beforeEach(() => {
    orderData = {
      userId: 'google_buyer',
      planId: 'plus-15d',
      duration: 15,
      credits: 300,
      amount: 299,
      currency: 'INR',
      status: 'PENDING',
    };
    userData = { credits: 22 };
    orderRef = {
      get: jest.fn(async () => ({
        exists: true,
        data: () => ({ ...orderData }),
      })),
    };
    userRef = {
      get: jest.fn(async () => ({
        exists: true,
        data: () => ({ ...userData }),
      })),
    };
    db.collection.mockImplementation((name) => ({
      doc: jest.fn(() => (name === 'cashfreeOrders' ? orderRef : userRef)),
    }));
    txnUpdate = jest.fn((ref, patch) =>
      Object.assign(ref === orderRef ? orderData : userData, patch),
    );
    db.runTransaction.mockImplementation((cb) =>
      cb({ get: (ref) => ref.get(), update: txnUpdate }),
    );
  });

  function signedWebhook(event, secret = 'webhook-test-secret') {
    const body = Buffer.from(JSON.stringify(event));
    const timestamp = String(Date.now());
    return Object.assign(Readable.from([body]), {
      headers: {
        'x-webhook-timestamp': timestamp,
        'x-webhook-signature': createHmac('sha256', secret)
          .update(timestamp)
          .update(body)
          .digest('base64'),
      },
    });
  }

  const successEvent = {
    type: 'PAYMENT_SUCCESS_WEBHOOK',
    data: {
      order: { order_id: 'cf_order_1' },
      payment: { payment_status: 'SUCCESS' },
    },
  };
  let priorSecret;
  beforeEach(() => {
    priorSecret = process.env.CASHFREE_SECRET_KEY;
    process.env.CASHFREE_SECRET_KEY = 'webhook-test-secret';
  });
  afterEach(() => {
    if (priorSecret === undefined) delete process.env.CASHFREE_SECRET_KEY;
    else process.env.CASHFREE_SECRET_KEY = priorSecret;
  });

  function mockPayment(overrides = {}) {
    global.fetch.mockResolvedValue({
      ok: true,
      json: async () => [
        { payment_status: 'FAILED' },
        {
          order_id: 'cf_order_1',
          payment_status: 'SUCCESS',
          payment_amount: 299,
          payment_currency: 'INR',
          ...overrides,
        },
      ],
    });
  }

  it('creates a pass once, preserving the free balance', async () => {
    mockPayment();
    const req = { body: { orderId: 'cf_order_1' } };
    const res = createRes();
    await verifyOrder(req, res);
    await verifyOrder(req, res);
    expect(res.send).toHaveBeenCalledWith('SUCCESS');
    expect(userData.credits).toBe(22);
    expect(userData.paidPlan).toMatchObject({
      orderId: 'cashfree:cf_order_1',
      planId: 'plus-15d',
      credits: 300,
      remaining: 300,
    });
    expect(
      Date.parse(userData.paidPlan.endsAt) -
        Date.parse(userData.paidPlan.startsAt),
    ).toBe(15 * 86400000);
    expect(
      txnUpdate.mock.calls.filter(([ref]) => ref === userRef),
    ).toHaveLength(1);
  });

  it('flags a completed payment for review when another plan is already active', async () => {
    const plan = { planId: 'pro-30d', duration: 30, credits: 600 };
    Object.assign(userData, activatePlan({}, plan, 'active'));
    mockPayment();
    const res = createRes();
    await verifyOrder({ body: { orderId: 'cf_order_1' } }, res);
    expect(res.send).toHaveBeenCalledWith('REVIEW_REQUIRED');
    expect(orderData).toMatchObject({
      status: 'REVIEW_REQUIRED',
      reviewReason: 'ACTIVE_PLAN',
    });
    expect(userData.paidPlan.planId).toBe('pro-30d');
    expect(
      txnUpdate.mock.calls.filter(([ref]) => ref === userRef),
    ).toHaveLength(0);
  });

  it('reconciles Pro payment by replacing the active Plus plan', async () => {
    const plan = { planId: 'plus-15d', duration: 15, credits: 300 };
    Object.assign(userData, activatePlan({}, plan, 'active'));
    userData.paidPlan.remaining = 7;
    Object.assign(orderData, {
      planId: 'pro-30d',
      duration: 30,
      credits: 600,
      amount: 499,
    });
    mockPayment({ payment_amount: 499 });
    const res = createRes();
    await webhook(signedWebhook(successEvent), res);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(orderData.status).toBe('SUCCESS');
    expect(userData.paidPlan).toMatchObject({
      planId: 'pro-30d',
      remaining: 600,
    });
    expect(userData.credits).toBe(22);
  });

  it('recovers payment via a signed webhook, without browser return or duplicate fulfillment', async () => {
    mockPayment({ cf_payment_id: 'PAYMENT1' });
    const res = createRes();
    await webhook(signedWebhook(successEvent), res);
    await webhook(signedWebhook(successEvent), res);
    await verifyOrder({ body: { orderId: 'cf_order_1' } }, res);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(orderData).toMatchObject({
      status: 'SUCCESS',
      paymentId: 'PAYMENT1',
    });
    expect(userData.paidPlan.planId).toBe('plus-15d');
    expect(
      txnUpdate.mock.calls.filter(([ref]) => ref === userRef),
    ).toHaveLength(1);
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('rejects an invalid signature before fetching payment or writing data', async () => {
    const res = createRes();
    await webhook(signedWebhook(successEvent, 'wrong-secret'), res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(global.fetch).not.toHaveBeenCalled();
    expect(txnUpdate).not.toHaveBeenCalled();
  });

  it('requests webhook retry when payment is not yet confirmed by the gateway', async () => {
    global.fetch.mockResolvedValue({ ok: true, json: async () => [] });
    const res = createRes();
    await webhook(signedWebhook(successEvent), res);
    expect(res.status).toHaveBeenCalledWith(503);
    expect(txnUpdate).not.toHaveBeenCalled();
  });

  it.each([
    { payment_amount: 1 },
    { order_id: 'other' },
    { payment_currency: 'USD' },
  ])('rejects mismatched payment %j', async (overrides) => {
    mockPayment(overrides);
    const res = createRes();
    await verifyOrder({ body: { orderId: 'cf_order_1' } }, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(txnUpdate).not.toHaveBeenCalled();
  });
});
