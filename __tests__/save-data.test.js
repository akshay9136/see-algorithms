import db from '@/utils/firebase-utils';
import handler from '@/pages/api/save-data';
import { activatePlan, getPlanById } from '@/utils/membership';

jest.mock('@/utils/firebase-utils', () => ({
  __esModule: true,
  default: { collection: jest.fn(), runTransaction: jest.fn() },
}));

jest.mock('@/utils/middlewares', () => ({
  withAuth: (handler) => (req, res) =>
    handler(req, res, { userId: 'user1' }),
  withQueryParams: () => (handler) => handler,
  withRequestBody: () => (handler) => handler,
  withDocument: () => (handler) => handler,
}));

const makeRes = () => ({
  status: jest.fn().mockReturnThis(),
  json: jest.fn(),
  send: jest.fn(),
});

const req = {
  method: 'POST',
  body: { algoId: 'BST', type: 'tree', data: [3, 1, 4] },
};

const day = 86400000;
const paid = (planId, daysAgo = 0) =>
  activatePlan(
    {},
    { ...getPlanById(planId), planId },
    'order1',
    Date.now() - daysAgo * day,
  );

let userData, count, userRef, docRef, query, transaction;

beforeEach(() => {
  jest.clearAllMocks();
  userData = { credits: 15 };
  count = 0;
  userRef = {};
  docRef = { id: 'saved1' };
  query = {
    where: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
  };
  db.collection.mockImplementation((name) => name === 'users'
    ? { doc: () => userRef }
    : { doc: () => docRef, where: (...args) => query.where(...args) });
  transaction = {
    get: jest.fn(async (ref) => ref === userRef
      ? { exists: true, data: () => userData }
      : { size: count }),
    update: jest.fn(),
    create: jest.fn(() => { count += 1; }),
  };
  let queue = Promise.resolve();
  db.runTransaction.mockImplementation((callback) => {
    const next = queue.then(() => callback(transaction));
    queue = next.catch(() => {});
    return next;
  });
});

it.each([
  ['free', 5],
  ['plus-15d', 10],
  ['pro-30d', 20],
])('enforces the %s limit of %i saves per algorithm', async (planId, limit) => {
  if (planId !== 'free') userData = { ...userData, ...paid(planId) };
  count = limit - 1;
  const success = makeRes();
  await handler(req, success);
  expect(success.status).toHaveBeenCalledWith(201);
  expect(success.json).toHaveBeenCalledWith(expect.objectContaining({
    id: 'saved1', algoId: 'BST', data: '[3,1,4]',
  }));
  expect(query.where).toHaveBeenCalledWith('userId', '==', 'user1');
  expect(query.where).toHaveBeenCalledWith('algoId', '==', 'BST');
  expect(query.limit).toHaveBeenCalledWith(limit);
  expect(transaction.create).toHaveBeenCalledTimes(1);
  expect(transaction.update).toHaveBeenCalledWith(userRef, {
    lastSavedAt: expect.any(String),
  });

  const blocked = makeRes();
  await handler(req, blocked);
  expect(blocked.status).toHaveBeenCalledWith(400);
  expect(blocked.send).toHaveBeenCalledWith(
    `Maximum ${limit} saves per algorithm. Delete older ones to save new.`,
  );
  expect(transaction.create).toHaveBeenCalledTimes(1);
});

it('blocks additional saves above the free quota after expiry without deleting data', async () => {
  userData = { ...userData, ...paid('pro-30d', 31) };
  count = 20;
  const res = makeRes();
  await handler(req, res);
  expect(query.limit).toHaveBeenCalledWith(5);
  expect(res.status).toHaveBeenCalledWith(400);
  expect(transaction.create).not.toHaveBeenCalled();
  expect(count).toBe(20);
});

it('only allows one of two saves when one slot remains', async () => {
  count = 4;
  const first = makeRes();
  const second = makeRes();
  await Promise.all([handler(req, first), handler(req, second)]);
  expect(first.status).toHaveBeenCalledWith(201);
  expect(second.status).toHaveBeenCalledWith(400);
  expect(transaction.create).toHaveBeenCalledTimes(1);
});
