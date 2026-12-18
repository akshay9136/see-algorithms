/**
 * @jest-environment-options {"url": "https://see-algorithms.com/sorting/QuickSort"}
 */
import { render, screen } from '@testing-library/react';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';
import useAdFree from '@/hooks/useAdFree';
import App from '@/pages/_app';

jest.mock('@vercel/analytics/next', () => ({ Analytics: () => null }));
jest.mock('next-auth/react', () => ({
  SessionProvider: ({ children }) => <>{children}</>,
  useSession: jest.fn(),
}));
jest.mock('@/hooks/useAdFree', () => jest.fn());
jest.mock(
  '@/components/analytics',
  () =>
    function MockAnalytics() {
      return null;
    },
);
jest.mock(
  '@/components/cookie-consent',
  () =>
    function MockConsent() {
      return null;
    },
);
jest.mock('next/script', () => {
  return function MockScript({ src }) {
    return <div data-testid="next-script" data-src={src} />;
  };
});

const DummyPage = () => <div>Page</div>;
DummyPage.noLayout = true;

beforeEach(() => {
  jest.clearAllMocks();
  useSession.mockReturnValue({ data: null, status: 'unauthenticated' });
  useRouter.mockReturnValue({
    pathname: '/sorting/QuickSort',
    asPath: '/sorting/QuickSort',
    isReady: true,
    query: {},
  });
});

describe('AdSense script loading in _app', () => {
  it('does not load AdSense script for active ad-free subscribers', () => {
    useAdFree.mockReturnValue({
      isAdFree: true,
      adFreeUntil: '2027-08-20T00:00:00.000Z',
      isLoading: false,
    });
    render(<App Component={DummyPage} pageProps={{}} />);
    const scripts = screen.queryAllByTestId('next-script');
    expect(
      scripts.some((el) =>
        el.getAttribute('data-src')?.includes('adsbygoogle.js'),
      ),
    ).toBe(false);
  });

  it('does not load AdSense script while ad-free status is loading', () => {
    useAdFree.mockReturnValue({
      isAdFree: false,
      adFreeUntil: null,
      isLoading: true,
    });
    render(<App Component={DummyPage} pageProps={{}} />);
    const scripts = screen.queryAllByTestId('next-script');
    expect(
      scripts.some((el) =>
        el.getAttribute('data-src')?.includes('adsbygoogle.js'),
      ),
    ).toBe(false);
  });

  it('loads AdSense script for non-subscribers on public host', () => {
    useAdFree.mockReturnValue({
      isAdFree: false,
      adFreeUntil: null,
      isLoading: false,
    });
    render(<App Component={DummyPage} pageProps={{}} />);
    const scripts = screen.queryAllByTestId('next-script');
    expect(
      scripts.some((el) =>
        el.getAttribute('data-src')?.includes('adsbygoogle.js'),
      ),
    ).toBe(true);
  });
});
