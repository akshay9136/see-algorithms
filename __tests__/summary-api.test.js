import db from '@/utils/firebase-utils';
import { GoogleGenAI } from '@google/genai';
import { EventEmitter } from 'events';
import { activatePlan } from '@/utils/membership';
import handler from '@/pages/api/summary';

jest.mock('@/utils/firebase-utils', () => ({
  __esModule: true,
  default: { collection: jest.fn(), runTransaction: jest.fn() },
  summaryCount: jest.fn(),
}));

jest.mock('@/utils/middlewares', () => ({
  withMethod: () => (handler) => handler,
  withAuth: (handler) => (req, res) => handler(req, res, { userId: 'buyer', email: 'buyer@example.com' }),
  withRequestBody: () => (handler) => handler,
}));

jest.mock('@google/genai', () => {
  const generateContentStream = jest.fn();
  return { GoogleGenAI: jest.fn(() => ({ models: { generateContentStream } })) };
});

jest.mock('@/utils/prompts', () => ({
  __esModule: true,
  default: {
    searchTree: () => () => 'prompt',
    graphAlgorithm: () => () => 'prompt',
    breadthFirstSearch: () => 'prompt',
  },
}));

const generate = GoogleGenAI.mock.results[0].value.models.generateContentStream;
const req = { body: { algoId: 'BFS', data: {} } };
const makeRes = () => Object.assign(new EventEmitter(), {
  status: jest.fn().mockReturnThis(),
  send: jest.fn(),
  setHeader: jest.fn(),
  write: jest.fn(function () {
    this.headersSent = true;
  }),
  end: jest.fn(),
});

let data, usage;

beforeEach(() => {
  jest.clearAllMocks();
  data = {
    credits: 17,
    ...activatePlan({}, { planId: 'plus-15d', duration: 15, credits: 300 }, 'order1', Date.now()),
  };
  usage = { set: jest.fn() };
  const user = {};
  let id = 0;
  db.collection.mockImplementation((name) => ({
    doc: () => name === 'users' ? user : { id: `summary-${++id}` },
  }));
  let queue = Promise.resolve();
  db.runTransaction.mockImplementation((callback) => {
    const next = queue.then(() => callback({
      get: async () => ({ exists: true, data: () => data }),
      update: (_ref, patch) => { data = { ...data, ...patch }; },
      set: (_ref, value) => usage.set(value),
    }));
    queue = next.catch(() => {});
    return next;
  });
  generate.mockResolvedValue([{ text: 'Summary' }]);
});

it('reserves paid credits before generation and logs usage on completion', async () => {
  generate.mockImplementationOnce(async () => {
    expect(data.paidPlan.remaining).toBe(297);
    expect(data.creditReservations['summary-1']).toMatchObject({
      orderId: 'order1', cost: 3,
    });
    expect(data.creditReservations['summary-1'].expiresAt).toBeGreaterThan(Date.now());
    return [{ text: 'Summary' }];
  });
  const res = makeRes();
  await handler(req, res);
  expect(data.paidPlan.remaining).toBe(297);
  expect(data.credits).toBe(17);
  expect(usage.set).toHaveBeenCalledWith(expect.objectContaining({
    summaryCost: 3, remaining: 297, planOrderId: 'order1',
  }));
  expect(data.creditReservations).toEqual({});
  expect(res.write.mock.calls.map(([line]) => JSON.parse(line))).toEqual([
    { type: 'chunk', text: 'Summary' },
    { type: 'done' },
  ]);
  expect(res.end).toHaveBeenCalledTimes(1);
  expect(res.listenerCount('close')).toBe(0);
});

it('restores the allowance if AI generation fails', async () => {
  const res = makeRes();
  generate.mockRejectedValueOnce(new Error('AI failure'));
  await handler(req, res);
  expect(data.paidPlan.remaining).toBe(300);
  expect(data.credits).toBe(17);
  expect(usage.set).not.toHaveBeenCalled();
  expect(data.creditReservations).toEqual({});
  expect(res.status).toHaveBeenCalledWith(500);
  expect(res.send).toHaveBeenCalledWith('AI request failed');
});

it('refunds a disconnected client without logging usage or sending a response', async () => {
  const res = makeRes();
  generate.mockImplementationOnce(async () => {
    res.emit('close');
    return [{ text: 'Late summary' }];
  });
  await handler(req, res);
  expect(generate).toHaveBeenCalledTimes(1);
  expect(data.paidPlan.remaining).toBe(300);
  expect(data.creditReservations).toEqual({});
  expect(usage.set).not.toHaveBeenCalled();
  expect(res.write).not.toHaveBeenCalled();
  expect(res.send).not.toHaveBeenCalled();
});

it('prevents simultaneous requests spending the same final credits', async () => {
  data.paidPlan.remaining = 3;
  const first = makeRes();
  const second = makeRes();
  await Promise.all([handler(req, first), handler(req, second)]);
  expect(generate).toHaveBeenCalledTimes(1);
  expect(second.status).toHaveBeenCalledWith(402);
  expect(data.paidPlan.remaining).toBe(0);
});

it('reclaims a stranded reservation before a new summary and keeps fresh reservations', async () => {
  data.paidPlan.remaining = 0;
  data.creditReservations = {
    abandoned: { orderId: 'order1', cost: 3, expiresAt: Date.now() - 1 },
    running: { orderId: 'order1', cost: 3, expiresAt: Date.now() + 60_000 },
  };
  await handler(req, makeRes());
  expect(generate).toHaveBeenCalledTimes(1);
  expect(data.paidPlan.remaining).toBe(0);
  expect(Object.keys(data.creditReservations)).toEqual(['running']);
  expect(usage.set).toHaveBeenCalledTimes(1);
});

it.each([
  '__proto__',
  'constructor',
  'toString',
  'unknown',
  ['BFS'],
  {},
  5,
  null,
])('rejects invalid algorithm ID %j before reserving credits', async (algoId) => {
  const res = makeRes();

  await handler({ body: { algoId, data: {} } }, res);

  expect(res.status).toHaveBeenCalledWith(400);
  expect(db.runTransaction).not.toHaveBeenCalled();
  expect(generate).not.toHaveBeenCalled();
  expect(data.paidPlan.remaining).toBe(300);
  expect(data.creditReservations).toBeUndefined();
});

it.each([NaN, Infinity, -1, '50', 0.5])(
  'rejects a corrupt paid balance %p without starting generation',
  async (balance) => {
    data.paidPlan.remaining = balance;
    const res = makeRes();

    await handler(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(generate).not.toHaveBeenCalled();
    expect(data.paidPlan.remaining).toBe(balance);
    expect(data.creditReservations).toBeUndefined();
    expect(usage.set).not.toHaveBeenCalled();
  },
);
