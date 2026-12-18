import '@/styles/globals.css';
import '@/styles/app.css';
import '@/styles/animation.css';
import { CssBaseline } from '@mui/material';
import { ThemeProvider } from '@mui/material/styles';
import { getTheme, nunito, robotoMono } from '@/styles/theme';
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { useDarkMode } from '@/hooks/useDarkMode';
import { useRouter } from 'next/router';
import { Analytics } from '@vercel/analytics/next';
import { CacheProvider } from '@emotion/react';
import { SessionProvider } from 'next-auth/react';
import { DefaultSeo } from 'next-seo';
import AppContext, { initialState } from '../common/context';
import GoogleAnalytics from '@/components/analytics';
import CookieConsent from '@/components/cookie-consent';
import Layout from '@/components/layout';
import Toast from '@/components/toast';
import { defaultSeoConfig } from '@/components/algorithm-seo/config';
import { PERSON_SCHEMA, SITE_URL } from '@/utils/constants';
import createEmotionCache from '@/utils/client-cache';
import useAdFree from '@/hooks/useAdFree';
import dynamic from 'next/dynamic';
import Script from 'next/script';
import Head from 'next/head';

const clientCache = createEmotionCache();
const siteHostname = new URL(SITE_URL).hostname;
const subscribeToHostname = () => () => {}; // The hostname never changes within a page.

const SignInDialog = dynamic(() => import('@/components/sign-in-dialog'), {
  ssr: false,
});

function AppShell({ Component, pageProps }) {
  const [state, setState] = useState(initialState);
  const { pathname, asPath } = useRouter();
  const cleanPath = asPath.split('?')[0].split('#')[0];
  const canonicalUrl = SITE_URL + (cleanPath === '/' ? '' : cleanPath);

  const onPublicHost = useSyncExternalStore(
    subscribeToHostname,
    () => window.location.hostname === siteHostname,
    () => false,
  );

  const setContext = useCallback((slice) => {
    setState((prev) => ({ ...prev, ...slice }));
  }, []);

  const {
    isAdFree,
    isLoading: adFreeLoading,
    error: adFreeError,
  } = useAdFree();
  const [darkMode, toggleDarkMode] = useDarkMode();

  const context = useMemo(
    () => ({
      ...state,
      adsReady: isAdFree ? false : state.adsReady,
      isAdFree,
      darkMode,
      toggleDarkMode,
      setContext,
    }),
    [state, isAdFree, darkMode, toggleDarkMode, setContext],
  );

  const theme = useMemo(() => getTheme(darkMode), [darkMode]);

  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        url: SITE_URL,
        name: 'See Algorithms',
        description:
          'Interactive Algorithm Visualizations for Data Structures, Graph Algorithms, and Sorting.',
        publisher: { '@id': `${SITE_URL}/#organization` },
      },
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#organization`,
        name: 'See Algorithms',
        url: SITE_URL,
        logo: `${SITE_URL}/logo.png`,
        foundingDate: '2024',
        description:
          'See Algorithms provides interactive, step-by-step visualizations for sorting, graph, and data structure algorithms to help students and educators learn computer science concepts.',
        email: 'hello@see-algorithms.com',
        sameAs: ['https://github.com/akshay9136/see-algorithms'],
        founder: { '@id': `${SITE_URL}/#person-akshay` },
      },
      PERSON_SCHEMA,
    ],
  };

  const isEmbed = pathname.includes('/embed/');
  const loadAdScript =
    onPublicHost &&
    pathname !== '/404' &&
    !isEmbed &&
    !adFreeLoading &&
    !isAdFree;

  const allowAdRecovery =
    loadAdScript && pathname !== '/remove-ads' && !adFreeError;

  useEffect(() => {
    // The callback in _document reads the current eligibility when Google calls it.
    window.seeAlgorithmsAdRecoveryAllowed = allowAdRecovery;
    const scriptId = 'adsense-ad-blocking-recovery';
    if (!allowAdRecovery || document.getElementById(scriptId)) return;

    // Signal Funding Choices independently of either Google script loading.
    if (!window.frames['googlefcPresent']) {
      const iframe = document.createElement('iframe');
      iframe.name = 'googlefcPresent';
      iframe.style.cssText =
        'width: 0; height: 0; border: none; z-index: -1000; left: -1000px; top: -1000px; display: none;';
      document.body.appendChild(iframe);
    }

    const script = document.createElement('script');
    script.id = scriptId;
    script.async = true;
    script.src =
      'https://fundingchoicesmessages.google.com/i/pub-7905328601622622?ers=1';
    document.head.appendChild(script);
  }, [allowAdRecovery]);

  const { openGraph } = defaultSeoConfig;

  return (
    <>
      <Head>
        <style>{`:root{ --font-mono: ${robotoMono.style.fontFamily}; } body{ font-family: ${nunito.style.fontFamily}; }`}</style>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
      </Head>

      <DefaultSeo
        {...defaultSeoConfig}
        canonical={canonicalUrl}
        openGraph={{ ...openGraph, url: canonicalUrl }}
      />
      {loadAdScript && (
        <Script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7905328601622622"
          crossOrigin="anonymous"
          strategy="lazyOnload"
          onReady={() => setContext({ adsReady: true })}
        />
      )}
      <Analytics />
      <GoogleAnalytics />
      {!isEmbed && <CookieConsent />}

      <ThemeProvider theme={theme}>
        <CssBaseline />
        <AppContext.Provider value={context}>
          {Component.noLayout ? (
            <Component {...pageProps} />
          ) : (
            <Layout>
              <Component {...pageProps} />
            </Layout>
          )}
          <Toast />
          {state.signInOpen && <SignInDialog />}
        </AppContext.Provider>
      </ThemeProvider>
    </>
  );
}

export default function App({
  Component,
  pageProps: { session, ...pageProps },
  emotionCache = clientCache,
}) {
  return (
    <CacheProvider value={emotionCache}>
      <SessionProvider session={session}>
        <AppShell Component={Component} pageProps={pageProps} />
      </SessionProvider>
    </CacheProvider>
  );
}

Array.prototype.findObj = function (prop, val) {
  return this.find((obj) => obj[prop] === val);
};

Array.prototype.swap = function (u, v) {
  let num = this[u];
  this[u] = this[v];
  this[v] = num;
};
