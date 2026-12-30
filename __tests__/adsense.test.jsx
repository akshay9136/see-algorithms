/**
 * @jest-environment-options {"url": "https://see-algorithms.com/sorting/QuickSort"}
 */
import { render, screen } from '@testing-library/react';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';
import useAdFree from '@/hooks/useAdFree';
import Document from '@/pages/_document';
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
const recoveryScript = () =>
  document.head.querySelector('#adsense-ad-blocking-recovery');
const recoverySignal = () =>
  document.body.querySelector('iframe[name="googlefcPresent"]');

function askGoogleToProceed() {
  const proceed = jest.fn();
  window.googlefc.controlledMessagingFunction({ proceed });
  return proceed;
}

beforeEach(() => {
  jest.clearAllMocks();
  window.googlefc = { MessageTypeEnum: { AD_BLOCKING: 'ad-blocking' } };
  const [head] = Document({}).props.children;
  const bootstrap = head.props.children.find(
    (child) => child?.props?.id === 'adsense-recovery-custom-choice',
  );
  window.eval(bootstrap.props.dangerouslySetInnerHTML.__html);
  useSession.mockReturnValue({ data: null, status: 'unauthenticated' });
  useRouter.mockReturnValue({
    pathname: '/sorting/QuickSort',
    asPath: '/sorting/QuickSort',
    isReady: true,
    query: {},
  });
});

afterEach(() => {
  recoveryScript()?.remove();
  recoverySignal()?.remove();
  delete window.googlefc;
  delete window.seeAlgorithmsAdRecoveryAllowed;
});

describe('AdSense script loading in _app', () => {
  it('skips both scripts for active ad-free subscribers', () => {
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
    expect(recoveryScript()).toBeNull();
    expect(recoverySignal()).toBeNull();
    expect(askGoogleToProceed()).toHaveBeenCalledWith(false, ['ad-blocking']);
  });

  it('waits for ad-free status before loading either script', () => {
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
    expect(recoveryScript()).toBeNull();
    expect(recoverySignal()).toBeNull();
    expect(askGoogleToProceed()).toHaveBeenCalledWith(false, ['ad-blocking']);
  });

  it('starts recovery for eligible visitors before the ad script is ready', () => {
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
    // The mocked AdSense script never fires onReady.
    expect(recoveryScript()).toHaveAttribute(
      'src',
      'https://fundingchoicesmessages.google.com/i/pub-7905328601622622?ers=1',
    );
    expect(recoverySignal()).toHaveStyle({ display: 'none' });
    expect(askGoogleToProceed()).toHaveBeenCalledWith(true);
  });

  it.each(['/sorting/embed/[algorithm]', '/404', '/buy-credits'])(
    'skips recovery on %s',
    (pathname) => {
      useRouter.mockReturnValue({ pathname, asPath: pathname });
      useAdFree.mockReturnValue({ isAdFree: false, isLoading: false });

      render(<App Component={DummyPage} pageProps={{}} />);
      expect(recoveryScript()).toBeNull();
      expect(recoverySignal()).toBeNull();
      expect(askGoogleToProceed()).toHaveBeenCalledWith(false, ['ad-blocking']);
    },
  );

  it('skips recovery when the ad-free status lookup fails', () => {
    useAdFree.mockReturnValue({
      isAdFree: false,
      isLoading: false,
      error: new Error('Ad-free status unavailable'),
    });
    render(<App Component={DummyPage} pageProps={{}} />);
    expect(recoveryScript()).toBeNull();
    expect(askGoogleToProceed()).toHaveBeenCalledWith(false, ['ad-blocking']);
  });

  it('allows the checkout and honors a pass activated during the visit', () => {
    useAdFree.mockReturnValue({ isAdFree: false, isLoading: false });
    const { rerender } = render(<App Component={DummyPage} pageProps={{}} />);
    expect(askGoogleToProceed()).toHaveBeenCalledWith(true);

    useRouter.mockReturnValue({
      pathname: '/buy-credits',
      asPath: '/buy-credits?token=order',
    });
    rerender(<App Component={DummyPage} pageProps={{}} />);
    expect(askGoogleToProceed()).toHaveBeenCalledWith(false, ['ad-blocking']);

    useAdFree.mockReturnValue({ isAdFree: true, isLoading: false });
    useRouter.mockReturnValue({ pathname: '/', asPath: '/' });
    rerender(<App Component={DummyPage} pageProps={{}} />);
    expect(askGoogleToProceed()).toHaveBeenCalledWith(false, ['ad-blocking']);
  });

  it('loads recovery once per document when eligibility changes', () => {
    useAdFree.mockReturnValue({ isAdFree: false, isLoading: true });
    const app = <App Component={DummyPage} pageProps={{}} />;
    const { rerender } = render(app);
    expect(recoveryScript()).toBeNull();

    useAdFree.mockReturnValue({ isAdFree: false, isLoading: false });
    rerender(<App Component={DummyPage} pageProps={{}} />);
    const initialScript = recoveryScript();
    const initialSignal = recoverySignal();
    expect(initialScript).not.toBeNull();
    expect(initialSignal).not.toBeNull();

    useAdFree.mockReturnValue({ isAdFree: false, isLoading: true });
    rerender(<App Component={DummyPage} pageProps={{}} />);
    useAdFree.mockReturnValue({ isAdFree: false, isLoading: false });
    rerender(<App Component={DummyPage} pageProps={{}} />);

    expect(recoveryScript()).toBe(initialScript);
    expect(recoverySignal()).toBe(initialSignal);
    expect(document.querySelectorAll(`#${initialScript.id}`)).toHaveLength(1);
    expect(document.querySelectorAll('iframe[name="googlefcPresent"]')).toHaveLength(1);
  });
});
