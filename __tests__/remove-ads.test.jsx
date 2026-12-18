import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import RemoveAds, { getServerSideProps } from '@/pages/remove-ads';
import { AD_FREE_PLANS } from '@/utils/constants';
import { capturePaypalOrder } from '@/utils/paypal-orders';
import { getServerSession } from 'next-auth/next';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import { useAdFree } from '@/hooks';
import AppContext from '@/common/context';

jest.mock('next-auth/next', () => ({ getServerSession: jest.fn() }));
jest.mock('next-auth/react', () => ({
  useSession: jest.fn(),
}));
jest.mock('@/utils/paypal-orders', () => ({ capturePaypalOrder: jest.fn() }));
jest.mock('@/pages/api/auth/[...nextauth]', () => ({ authOptions: {} }));
jest.mock('@/hooks', () => ({
  useAdFree: jest.fn(),
  useDialog: jest.requireActual('@/hooks/useDialog').default,
}));

const session = {
  user: { provider: 'google', id: 'buyer', email: 'buyer@example.com' },
};

let originalFetch;
let context;

beforeEach(() => {
  jest.clearAllMocks();
  originalFetch = global.fetch;
  global.fetch = jest.fn();
  context = { req: {}, res: { setHeader: jest.fn() }, query: {} };
  getServerSession.mockResolvedValue(session);
  useSession.mockReturnValue({ data: session, status: 'authenticated' });
  useRouter.mockReturnValue({ isReady: true, query: {} });
  const adFreeMock = {
    isAdFree: false,
    adFreeUntil: null,
    isLoading: false,
    fetchAdFree: jest.fn(),
  };
  useAdFree.mockReturnValue(adFreeMock);
});

afterEach(() => {
  global.fetch = originalFetch;
});

const withContext = (setContext, props) => (
  <AppContext.Provider value={{ setContext }}>
    <RemoveAds {...props} />
  </AppContext.Provider>
);

describe('RemoveAds page', () => {
  it('opens sign-in once when the footer link and signed-out session are ready', () => {
    const setContext = jest.fn();
    useRouter.mockReturnValue({ isReady: false, query: { signin: '1' } });
    useSession.mockReturnValue({ data: null, status: 'unauthenticated' });
    const { rerender } = render(withContext(setContext));
    expect(setContext).not.toHaveBeenCalled();

    useRouter.mockReturnValue({ isReady: true, query: { signin: '1' } });
    useSession.mockReturnValue({ data: null, status: 'loading' });
    rerender(withContext(setContext));
    expect(setContext).not.toHaveBeenCalled();

    useSession.mockReturnValue({ data: null, status: 'unauthenticated' });
    rerender(withContext(setContext));
    expect(setContext).toHaveBeenCalledWith({
      signInOpen: true,
      callbackUrl: '/remove-ads',
    });

    const updatedSetContext = jest.fn();
    rerender(withContext(updatedSetContext));
    expect(updatedSetContext).not.toHaveBeenCalled();
  });

  it('skips the footer sign-in dialog for signed-in visitors', () => {
    const setContext = jest.fn();
    useRouter.mockReturnValue({ isReady: true, query: { signin: '1' } });
    render(withContext(setContext));
    expect(setContext).not.toHaveBeenCalled();
  });

  it('keeps the payment return URL when PayPal needs sign-in', () => {
    const setContext = jest.fn();
    const returnUrl = '/remove-ads?paypal=approved&orderId=local123';
    useRouter.mockReturnValue({ isReady: true, query: { signin: '1' } });
    useSession.mockReturnValue({ data: null, status: 'unauthenticated' });
    render(
      withContext(setContext, {
        paymentStatus: 'SIGN_IN_REQUIRED',
        returnUrl,
      }),
    );
    expect(setContext).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(setContext).toHaveBeenCalledWith({
      signInOpen: true,
      callbackUrl: returnUrl,
    });
  });

  it('renders 30 Days, 6 Months, and Annual plans and toggles INR/USD', () => {
    render(<RemoveAds />);
    expect(screen.getByText('30 Days')).toBeInTheDocument();
    expect(screen.getByText('6 Months')).toBeInTheDocument();
    expect(screen.getByText('1 Year')).toBeInTheDocument();
    AD_FREE_PLANS.forEach((plan) => {
      expect(screen.getByText(`₹${plan.inr}`)).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: 'USD' }));
    AD_FREE_PLANS.forEach((plan) => {
      expect(screen.getByText(`$${plan.usd}`)).toBeInTheDocument();
    });
  });

  it('displays active Ad-Free badge and expiration date for subscribers', () => {
    useAdFree.mockReturnValue({
      isAdFree: true,
      adFreeUntil: '2027-08-20T00:00:00.000Z',
      isLoading: false,
      fetchAdFree: jest.fn(),
    });
    render(<RemoveAds />);
    expect(screen.getByText('Ad-Free Active')).toBeInTheDocument();
    expect(screen.getByText(/Expires Aug 20, 2027/)).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Extend Plan' })).toHaveLength(3);
  });

  it.each([
    ['SUCCESS', 'Payment Successful'],
    ['FAILED', 'Payment Failed'],
    ['PENDING', 'Payment Pending'],
  ])(
    'shows the %s dialog and refreshes ad-free status on SUCCESS',
    async (status, title) => {
      const fetchAdFree = jest.fn();
      useAdFree.mockReturnValue({
        isAdFree: false,
        adFreeUntil: null,
        isLoading: false,
        fetchAdFree,
      });
      const { rerender } = render(<RemoveAds paymentStatus={status} />);

      expect(screen.getByRole('dialog')).toHaveTextContent(title);
      expect(fetchAdFree).toHaveBeenCalledTimes(status === 'SUCCESS' ? 1 : 0);

      fireEvent.click(screen.getByRole('button', { name: 'Close' }));
      rerender(<RemoveAds paymentStatus={status} />);
      await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
      );
    },
  );

  it('starts USD PayPal checkout with selected ad-free plan ID', async () => {
    global.fetch.mockResolvedValue({
      json: async () => ({ error: 'Checkout unavailable.' }),
      ok: false,
    });
    render(<RemoveAds />);
    fireEvent.click(screen.getByRole('button', { name: 'USD' }));
    await act(async () => {
      fireEvent.click(screen.getAllByRole('button', { name: 'Buy Now' })[1]);
    });

    expect(global.fetch).toHaveBeenCalledWith(
      '/api/payments/paypal/create-order',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId: 'adfree-6m' }),
      },
    );
  });

  it('verifies Cashfree INR checkout and refreshes ad-free state on SUCCESS', async () => {
    const fetchAdFree = jest.fn();
    useAdFree.mockReturnValue({
      isAdFree: false,
      adFreeUntil: null,
      isLoading: false,
      fetchAdFree,
    });
    const checkout = jest.fn().mockResolvedValue({});
    window.Cashfree = jest.fn().mockResolvedValue({ checkout });

    global.fetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          orderId: 'cf_123',
          paymentSessionId: 'sess_123',
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        text: async () => 'SUCCESS',
      });

    render(<RemoveAds />);
    await act(async () => {
      fireEvent.click(screen.getAllByRole('button', { name: 'Buy Now' })[0]);
    });

    expect(global.fetch).toHaveBeenCalledWith(
      '/api/payments/cashfree/create-order?planId=adfree-30d',
      { method: 'POST', headers: { 'Content-Type': 'application/json' } },
    );
    expect(checkout).toHaveBeenCalledWith({
      paymentSessionId: 'sess_123',
      redirectTarget: '_modal',
    });
    expect(global.fetch).toHaveBeenCalledWith('/api/payments/cashfree/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId: 'cf_123' }),
    });
    expect(fetchAdFree).toHaveBeenCalledTimes(1);
    delete window.Cashfree;
  });
});

describe('RemoveAds getServerSideProps', () => {
  it('preserves /remove-ads callback URL when session expired', async () => {
    getServerSession.mockResolvedValue(null);

    context.query = { paypal: 'approved', orderId: 'local123', signin: '1' };
    expect(await getServerSideProps(context)).toEqual({
      props: {
        paymentStatus: 'SIGN_IN_REQUIRED',
        returnUrl: '/remove-ads?paypal=approved&orderId=local123',
      },
    });
    expect(capturePaypalOrder).not.toHaveBeenCalled();
  });

  it('captures PayPal order on server when approved', async () => {
    capturePaypalOrder.mockResolvedValue('SUCCESS');

    context.query = { paypal: 'approved', orderId: 'local123' };
    expect(await getServerSideProps(context)).toEqual({
      props: { paymentStatus: 'SUCCESS' },
    });
    expect(capturePaypalOrder).toHaveBeenCalledWith('local123', 'google_buyer');
  });
});
