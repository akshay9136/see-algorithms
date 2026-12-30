import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import BuyCredits, { getServerSideProps } from '@/pages/buy-credits';
import { capturePaypalOrder } from '@/utils/payments/paypal-orders';
import { getServerSession } from 'next-auth/next';
import { useSession } from 'next-auth/react';
import { useAdFree, useCredits } from '@/hooks';

jest.mock('next-auth/next', () => ({ getServerSession: jest.fn() }));
jest.mock('next-auth/react', () => ({ useSession: jest.fn() }));
jest.mock('@/utils/payments/paypal-orders', () => ({
  capturePaypalOrder: jest.fn(),
}));
jest.mock('@/pages/api/auth/[...nextauth]', () => ({ authOptions: {} }));
jest.mock('@/hooks', () => ({
  useCredits: jest.fn(),
  useAdFree: jest.fn(),
  useDialog: jest.requireActual('@/hooks/useDialog').default,
}));

const session = { user: { provider: 'google', id: 'buyer' } };

const originalCashfree = window.Cashfree;
let originalFetch;
let context;

beforeEach(() => {
  jest.clearAllMocks();
  originalFetch = global.fetch;
  global.fetch = jest.fn();
  context = { req: {}, res: { setHeader: jest.fn() }, query: {} };
  getServerSession.mockResolvedValue(session);
  useSession.mockReturnValue({ data: session });
  useCredits.mockReturnValue({
    credits: 25,
    planId: 'free',
    fetchCredits: jest.fn(),
  });
  useAdFree.mockReturnValue({ isAdFree: false, fetchAdFree: jest.fn() });
});

afterEach(() => {
  global.fetch = originalFetch;
  window.Cashfree = originalCashfree;
});

it('does not capture payments on a normal page visit', async () => {
  expect(await getServerSideProps(context)).toEqual({ props: {} });
  expect(capturePaypalOrder).not.toHaveBeenCalled();
  expect(context.res.setHeader).toHaveBeenCalledWith(
    'Cache-Control',
    'private, no-store',
  );
});

it.each([
  ['SUCCESS', 'Payment Successful'],
  ['PENDING', 'Payment Pending'],
  ['FAILED', 'Payment Failed'],
])('shows the verified PayPal %s dialog once', async (status, title) => {
  context.query = {
    paypal: 'approved',
    orderId: 'local123',
    token: 'PAYPAL123',
  };
  capturePaypalOrder.mockResolvedValue(status);
  const { props } = await getServerSideProps(context);
  expect(props).toEqual({ paymentStatus: status });
  expect(capturePaypalOrder).toHaveBeenCalledWith('local123', 'google_buyer');

  const { rerender } = render(<BuyCredits {...props} />);
  expect(screen.getByRole('dialog')).toHaveTextContent(title);
  const { fetchCredits } = useCredits.mock.results[0].value;
  expect(fetchCredits).toHaveBeenCalledTimes(status === 'SUCCESS' ? 1 : 0);
  const { fetchAdFree } = useAdFree.mock.results[0].value;
  expect(fetchAdFree).toHaveBeenCalledTimes(status === 'SUCCESS' ? 1 : 0);

  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  rerender(<BuyCredits paymentStatus={status} />);
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
  );
  expect(fetchCredits).toHaveBeenCalledTimes(status === 'SUCCESS' ? 1 : 0);
});

it('handles cancellation without capturing payment', async () => {
  context.query = { paypal: 'cancelled', orderId: 'local123' };
  const { props } = await getServerSideProps(context);
  render(<BuyCredits {...props} />);
  expect(screen.getByRole('alert')).toHaveTextContent('checkout was cancelled');
  expect(capturePaypalOrder).not.toHaveBeenCalled();
});

it('preserves the payment callback when the session has expired', async () => {
  context.query = { paypal: 'approved', orderId: 'local123' };
  getServerSession.mockResolvedValue(null);
  const { props } = await getServerSideProps(context);
  expect(props).toEqual({
    paymentStatus: 'SIGN_IN_REQUIRED',
    returnUrl: '/buy-credits?paypal=approved&orderId=local123',
  });
  render(<BuyCredits {...props} />);
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
  expect(capturePaypalOrder).not.toHaveBeenCalled();
});

it('does not trust malformed order IDs or client-supplied success statuses', async () => {
  context.query = {
    paypal: 'approved',
    orderId: '../other',
    status: 'SUCCESS',
  };
  expect(await getServerSideProps(context)).toEqual({
    props: { paymentStatus: 'ERROR' },
  });
  expect(capturePaypalOrder).not.toHaveBeenCalled();
});

it('shows no success when server verification rejects the order', async () => {
  context.query = { paypal: 'approved', orderId: 'local123' };
  capturePaypalOrder.mockRejectedValue(
    new Error('Order belongs to another user.'),
  );
  expect(await getServerSideProps(context)).toEqual({
    props: { paymentStatus: 'ERROR' },
  });
});

it.each([
  ['SUCCESS', 'Payment Successful'],
  ['FAILED', 'Payment Failed'],
])('verifies Cashfree checkout before showing %s', async (status, title) => {
  const checkout = jest.fn().mockResolvedValue({});
  const orderRes = { orderId: 'order1', paymentSessionId: 'session1' };
  window.Cashfree = jest.fn().mockResolvedValue({ checkout });
  global.fetch
    .mockResolvedValueOnce({ ok: true, json: async () => orderRes })
    .mockResolvedValueOnce({ ok: true, text: async () => status });

  render(<BuyCredits />);
  fireEvent.click(screen.getAllByRole('button', { name: 'Buy Now' })[0]);
  expect(await screen.findByRole('dialog')).toHaveTextContent(title);
  expect(checkout).toHaveBeenCalledWith({
    paymentSessionId: 'session1',
    redirectTarget: '_modal',
  });
  expect(global.fetch).toHaveBeenCalledWith(
    '/api/payments/cashfree/verify',
    expect.objectContaining({ body: JSON.stringify({ orderId: 'order1' }) }),
  );
  const { fetchCredits } = useCredits.mock.results[0].value;
  expect(fetchCredits).toHaveBeenCalledTimes(status === 'SUCCESS' ? 1 : 0);
  const { fetchAdFree } = useAdFree.mock.results[0].value;
  expect(fetchAdFree).toHaveBeenCalledTimes(status === 'SUCCESS' ? 1 : 0);
});

it('starts USD purchases using only the selected plan ID', async () => {
  global.fetch.mockResolvedValue({
    json: async () => ({ error: 'Checkout unavailable.' }),
    ok: false,
  });
  render(<BuyCredits />);
  fireEvent.click(screen.getByRole('button', { name: 'USD' }));
  await act(async () => {
    fireEvent.click(screen.getAllByRole('button', { name: 'Buy Now' })[0]);
  });
  expect(global.fetch).toHaveBeenCalledWith(
    '/api/payments/paypal/create-order',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'plus-15d' }),
    },
  );
});

it('shows all three plans, upfront credits, and both currencies', () => {
  render(<BuyCredits />);
  for (const text of [
    'Free',
    'Plus',
    'Pro',
    '₹0',
    '₹299',
    '₹499',
    'One-time',
    '50 AI credits',
    '300 AI credits',
    '600 AI credits',
    '5 saves per algorithm',
  ]) {
    expect(screen.getByText(text)).toBeInTheDocument();
  }
  expect(screen.getAllByText('Available upfront')).toHaveLength(2);
  expect(screen.getByText('15 days of access')).toBeInTheDocument();
  expect(screen.getByText('30 days of access')).toBeInTheDocument();
  expect(screen.getAllByText('Ad-free access')).toHaveLength(2);
  expect(screen.getByText('10 saves per algorithm')).toBeInTheDocument();
  expect(screen.getByText('20 saves per algorithm')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'USD' }));
  expect(screen.getByText('$4.99')).toBeInTheDocument();
  expect(screen.getByText('$8.99')).toBeInTheDocument();
});

it('shows the remaining balance and expiry date for a paid plan', () => {
  useCredits.mockReturnValue({
    credits: 30,
    planId: 'plus-15d',
    planExpiresAt: '2027-01-25T12:00:00.000Z',
    fetchCredits: jest.fn(),
  });
  render(<BuyCredits />);
  expect(screen.getByText('Plus · 300 AI credits')).toBeInTheDocument();
  expect(
    screen.getByText(/30 \/ 300 · Expires Jan 25, 2027/),
  ).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Current Plan' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Upgrade' })).toBeEnabled();
  expect(
    screen.queryByRole('button', { name: 'Buy Now' }),
  ).not.toBeInTheDocument();
});

it('enables paid-plan purchases when the active plan expires', () => {
  const fetchCredits = jest.fn();
  useCredits.mockReturnValue({ credits: 30, planId: 'pro-30d', fetchCredits });
  const { rerender } = render(<BuyCredits />);
  expect(screen.getByRole('button', { name: 'Current Plan' })).toBeDisabled();
  const included = screen.getAllByRole('button', { name: 'Included' });
  expect(included).toHaveLength(2);
  included.forEach((button) => expect(button).toBeDisabled());
  useCredits.mockReturnValue({ credits: 12, planId: 'free', fetchCredits });
  rerender(<BuyCredits />);
  for (const button of screen.getAllByRole('button', { name: 'Buy Now' })) {
    expect(button).toBeEnabled();
  }
});

it('requires explicit confirmation of the full-price Pro upgrade', async () => {
  useCredits.mockReturnValue({
    credits: 30,
    planId: 'plus-15d',
    fetchCredits: jest.fn(),
  });
  global.fetch.mockResolvedValue({
    json: async () => ({ error: 'Checkout unavailable.' }),
    ok: false,
  });
  render(<BuyCredits />);
  fireEvent.click(screen.getByRole('button', { name: 'USD' }));
  expect(screen.getByText('$8.99')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Upgrade' }));
  expect(screen.getByRole('dialog')).toHaveTextContent('Upgrade to Pro?');
  expect(screen.getByRole('dialog')).toHaveTextContent(
    'no prorated credit or refund',
  );
  expect(global.fetch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
  );
  expect(global.fetch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Upgrade' }));
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  });
  expect(global.fetch).toHaveBeenCalledWith(
    '/api/payments/paypal/create-order',
    expect.objectContaining({ body: JSON.stringify({ planId: 'pro-30d' }) }),
  );
  expect(global.fetch).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('dialog')).toHaveTextContent('API Error');
  expect(screen.getByRole('dialog')).toHaveTextContent('Checkout unavailable.');
  expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Continue' }),
  ).not.toBeInTheDocument();
});
