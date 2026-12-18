import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { executeCheckout, trackPaypalReturn } from '@/utils/checkout';
import { useAdFree, useDialog } from '@/hooks';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import {
  Alert,
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Chip,
  Container,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { BlockOutlined, Verified } from '@mui/icons-material';
import { AD_FREE_PLANS } from '@/utils/constants';
import { formatAdFreeExp } from '@/utils/ad-free';
import { handlePaypalReturn } from '@/utils/paypal-return';
import { CustomSeo } from '@/components/common';
import AppContext from '@/common/context';
import Script from 'next/script';

const styles = {
  introBox: {
    background: (theme) =>
      `linear-gradient(135deg, ${theme.palette.primary.light}22 0%, ${theme.palette.secondary.light}22 100%)`,
    border: '1px solid',
    borderColor: 'primary.light',
    borderRadius: 3,
    padding: { xs: 3, md: 4 },
    mb: 5,
  },
  pricingCard: {
    p: 2,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    height: '100%',
  },
};

const paymentDialogs = {
  CANCELLED: {
    message: 'PayPal checkout was cancelled.',
    variant: 'info',
  },
  ERROR: {
    message:
      'We could not confirm your payment. If you were charged, your ad-free access will be reconciled automatically.',
    variant: 'warning',
  },
  SIGN_IN_REQUIRED: {
    message: 'Sign in to the account to confirm your payment.',
    variant: 'info',
  },
  SUCCESS: {
    title: 'Payment Successful',
    message: 'Ad-free access has been activated for your account.',
    variant: 'success',
  },
  FAILED: {
    title: 'Payment Failed',
    message: 'Failed to process payment. Please try again.',
    variant: 'error',
  },
  PENDING: {
    title: 'Payment Pending',
    message:
      'Ad-free access will be activated after your payment is confirmed.',
    variant: 'info',
  },
};

// A return URL only triggers verification; ad-free access comes from the
// server's authenticated capture and Firestore transaction, never query params.
export async function getServerSideProps({ req, res, query }) {
  return handlePaypalReturn({ req, res, query, returnPath: '/remove-ads' });
}

export default function RemoveAds({ paymentStatus, returnUrl }) {
  const [loadingId, setLoadingId] = useState(null);
  const [currency, setCurrency] = useState(paymentStatus ? 'USD' : 'INR');
  const { isAdFree, adFreeUntil, fetchAdFree } = useAdFree();
  const { dialog, showDialog } = useDialog();
  const { data: session, status: authStatus } = useSession();
  const { isReady, query } = useRouter();
  const { setContext } = useContext(AppContext);
  const signInOpened = useRef(false);
  const openSignIn = isReady && query.signin === '1' && !paymentStatus;

  useEffect(() => {
    if (!openSignIn) {
      signInOpened.current = false;
      return;
    }
    if (authStatus !== 'unauthenticated' || signInOpened.current) return;

    signInOpened.current = true;
    setContext({ signInOpen: true, callbackUrl: '/remove-ads' });
  }, [openSignIn, authStatus, setContext]);

  const handleResult = useCallback(
    (status) => {
      showDialog(paymentDialogs[status] || paymentDialogs.PENDING);
      if (status === 'SUCCESS') fetchAdFree();
    },
    [showDialog, fetchAdFree],
  );

  // PayPal returns via a new page load; Cashfree calls handleResult after checkout.
  useEffect(() => {
    if (paymentDialogs[paymentStatus]?.title) {
      handleResult(paymentStatus);
      trackPaypalReturn(paymentStatus);
    }
  }, [paymentStatus, handleResult]);

  const handlePurchase = async (plan) => {
    if (!session) {
      setContext({ signInOpen: true, callbackUrl: '/remove-ads' });
      return;
    }
    setLoadingId(plan.id);
    await executeCheckout({
      plan,
      currency,
      onResult: handleResult,
      onError: (err) => {
        showDialog({
          title: 'API Error',
          message: err.message || 'Something went wrong. Please try again.',
          variant: 'error',
        });
      },
    });
    setLoadingId(null);
  };

  const paymentAlert = paymentDialogs[paymentStatus];

  return (
    <Container sx={{ minWidth: { md: 900 }, p: 0 }}>
      <CustomSeo />

      <Box textAlign="center" mb={4}>
        <Typography
          variant="h4"
          component="h1"
          gutterBottom
          color="warning.main"
        >
          Go Ad-Free
        </Typography>
        <Typography variant="h6" color="text.secondary">
          Enjoy distraction-free algorithm learning across the entire site.
        </Typography>
        {session && isAdFree && (
          <Box display="inline-flex" alignItems="center" gap={1.5} mt={2}>
            <Chip
              icon={<Verified fontSize="small" />}
              label="Ad-Free Active"
              color="success"
              sx={{ fontWeight: 'bold', height: 28 }}
            />
            <Typography variant="body2" color="text.secondary">
              Expires {formatAdFreeExp(adFreeUntil)}
            </Typography>
          </Box>
        )}
      </Box>

      {paymentAlert && (
        <Alert
          severity={paymentAlert.variant}
          sx={{ width: 'fit-content', mx: 'auto', mb: 3 }}
          action={
            paymentStatus === 'SIGN_IN_REQUIRED' && (
              <Button
                sx={{ width: 72, textTransform: 'none', fontWeight: 'bold' }}
                size="small"
                variant="outlined"
                color="warning"
                onClick={() =>
                  setContext({ signInOpen: true, callbackUrl: returnUrl })
                }
              >
                Sign in
              </Button>
            )
          }
        >
          {paymentAlert.message}
        </Alert>
      )}

      <Box sx={styles.introBox}>
        <Typography
          variant="h6"
          component="h2"
          fontWeight="bold"
          color="primary"
          gutterBottom
          sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
        >
          <BlockOutlined /> Why Go Ad-Free?
        </Typography>
        <Typography lineHeight={1.6} mb={1}>
          Deeply understanding an algorithm takes uninterrupted focus — tracing
          pointers, watching graph traversals, and reading complexity breakdowns
          without visual clutter competing for your attention. Going ad-free
          removes every display advertisement across all visualizers and
          in-depth articles, and prevents ad scripts from loading at all giving
          you a faster, cleaner workspace.
        </Typography>
        <Typography lineHeight={1.6} color="text.secondary">
          Every plan is a simple one-time payment with no recurring
          auto-renewal. If you extend while your pass is still active, the new
          duration is added on top of your current expiration date. Ad-free
          access is completely separate from AI Credits, so you only pay for
          what you need.
        </Typography>
      </Box>

      <Box display="flex" justifyContent="center" mb={3}>
        <ToggleButtonGroup
          exclusive
          value={currency}
          onChange={(_e, value) => value && setCurrency(value)}
          aria-label="Currency"
          disabled={loadingId !== null}
        >
          <ToggleButton value="INR" sx={{ px: 2 }}>
            <b>INR</b>
          </ToggleButton>
          <ToggleButton value="USD" sx={{ px: 2 }}>
            <b>USD</b>
          </ToggleButton>
        </ToggleButtonGroup>
      </Box>

      <Typography
        color="text.secondary"
        variant="body2"
        textAlign="center"
        visibility={currency === 'USD' ? 'visible' : 'hidden'}
        mb={3}
      >
        USD payments are processed by PayPal for international customers.
      </Typography>

      <Box
        display="grid"
        gridTemplateColumns={{ xs: '1fr', sm: 'repeat(3, 1fr)' }}
        gap={4}
        mb={5}
      >
        {AD_FREE_PLANS.map((plan) => (
          <Card key={plan.id} sx={styles.pricingCard}>
            <CardContent>
              <Box display="flex" justifyContent="center" mb={2}>
                <Typography variant="h6" color="text.secondary" mr={1}>
                  {plan.name}
                </Typography>
                {plan.recommended && (
                  <Chip
                    label="POPULAR"
                    color="secondary"
                    sx={{ fontWeight: 'bold', height: 28, pt: '1px' }}
                  />
                )}
              </Box>
              <Box display="flex" justifyContent="center" mb={2}>
                <Typography
                  component="h2"
                  variant="h4"
                  fontFamily="Inter, system-ui, sans-serif"
                >
                  {currency === 'INR' ? `₹${plan.inr}` : `$${plan.usd}`}
                </Typography>
              </Box>
              <Typography
                variant="subtitle1"
                color="text.secondary"
                textAlign="center"
              >
                {plan.label}
              </Typography>
            </CardContent>
            <CardActions>
              <Button
                fullWidth
                variant="contained"
                size="large"
                onClick={() => handlePurchase(plan)}
                disabled={loadingId !== null}
              >
                <strong>
                  {loadingId === plan.id
                    ? 'Processing...'
                    : isAdFree
                      ? 'Extend Plan'
                      : 'Buy Now'}
                </strong>
              </Button>
            </CardActions>
          </Card>
        ))}
      </Box>

      {dialog}

      <Script
        src="https://sdk.cashfree.com/js/v3/cashfree.js"
        strategy="afterInteractive"
      />
    </Container>
  );
}
