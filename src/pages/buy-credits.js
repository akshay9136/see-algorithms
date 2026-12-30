import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { executeCheckout, trackPaypalReturn } from '@/utils/checkout';
import { handlePaypalReturn } from '@/utils/payments/paypal-return';
import { useAdFree, useCredits, useDialog } from '@/hooks';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import {
  Alert,
  Typography,
  Button,
  Box,
  Divider,
  Container,
  GridLegacy as Grid,
  Card,
  CardContent,
  CardActions,
  ToggleButtonGroup,
  ToggleButton,
} from '@mui/material';
import {
  AutoAwesomeOutlined,
  CheckCircleOutline,
  RemoveCircleOutline,
} from '@mui/icons-material';
import { toShortDate } from '@/common/utils';
import { CustomSeo } from '@/components/common';
import { PRICING_PLANS } from '@/utils/constants';
import { isPlanUpgrade } from '@/utils/membership';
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
    height: '100%',
    justifyContent: 'space-between',
  },
};

const paymentDialogs = {
  CANCELLED: {
    message: 'PayPal checkout was cancelled.',
    variant: 'info',
  },
  ERROR: {
    message:
      'We could not confirm your payment. If you were charged, please contact support with your order details.',
    variant: 'warning',
  },
  SIGN_IN_REQUIRED: {
    message: 'Sign in to the account to confirm your payment.',
    variant: 'info',
  },
  SUCCESS: {
    title: 'Payment Successful',
    message: 'Your purchase has been confirmed.',
    variant: 'success',
  },
  FAILED: {
    title: 'Payment Failed',
    message: 'Failed to process payment. Please try again.',
    variant: 'error',
  },
  ACTIVE_PLAN: {
    title: 'Plan already active',
    message:
      'Your current plan does not allow this purchase. Refresh your plan details and try again.',
    variant: 'info',
  },
  REVIEW_REQUIRED: {
    title: 'Payment received — review required',
    message:
      'Your payment was received, but you already have an active plan. Please contact us for resolution.',
    variant: 'warning',
  },
  PENDING: {
    title: 'Payment Pending',
    message: 'Your purchase will be applied after payment is confirmed.',
    variant: 'info',
  },
};

// A return URL only triggers verification; credits come from the server's
// authenticated capture and Firestore transaction, never the query parameters.
export async function getServerSideProps({ req, res, query }) {
  return handlePaypalReturn({ req, res, query, returnPath: '/buy-credits' });
}

export default function BuyCredits({ paymentStatus, returnUrl }) {
  const [loadingId, setLoadingId] = useState(null);
  const [currency, setCurrency] = useState(paymentStatus ? 'USD' : 'INR');
  const { credits, planId, planExpiresAt, fetchCredits } = useCredits();
  const { fetchAdFree } = useAdFree();
  const { dialog, showDialog } = useDialog();
  const { data: session, status: authStatus } = useSession();
  const { isReady, query } = useRouter();
  const { setContext } = useContext(AppContext);
  const signInOpened = useRef(false);
  const openSignIn = isReady && query?.signin === '1' && !paymentStatus;

  useEffect(() => {
    if (!openSignIn) {
      signInOpened.current = false;
      return;
    }
    if (authStatus !== 'unauthenticated' || signInOpened.current) return;
    signInOpened.current = true;
    setContext({ signInOpen: true, callbackUrl: '/buy-credits' });
  }, [openSignIn, authStatus, setContext]);

  const handleResult = useCallback(
    (status) => {
      showDialog(paymentDialogs[status] || paymentDialogs.PENDING);
      if (['SUCCESS', 'ACTIVE_PLAN', 'REVIEW_REQUIRED'].includes(status))
        fetchCredits();
      if (status === 'SUCCESS') fetchAdFree();
    },
    [showDialog, fetchCredits, fetchAdFree],
  );

  // PayPal returns via a new page load; Cashfree calls handleResult after checkout.
  useEffect(() => {
    if (paymentDialogs[paymentStatus]?.title) {
      handleResult(paymentStatus);
      trackPaypalReturn(paymentStatus);
    }
  }, [paymentStatus, handleResult]);

  const startPurchase = async (plan, currency) => {
    setLoadingId(plan.id);
    await executeCheckout({
      plan,
      currency,
      onResult: handleResult,
      onError: (err) => {
        fetchCredits();
        showDialog({
          title: 'API Error',
          message: err.message || 'Something went wrong. Please try again.',
          variant: 'error',
        });
      },
    });
    setLoadingId(null);
  };

  const handlePurchase = (plan) => {
    if (!session) {
      setContext({ signInOpen: true, callbackUrl: '/buy-credits' });
      return;
    }
    if (plan.id === 'free' || !planId || loadingId !== null) return;

    if (hasPaidPlan) {
      if (isPlanUpgrade(planId, plan.id)) {
        showDialog({
          title: 'Upgrade to Pro?',
          message: `Your remaining Plus credits and validity will be discarded upon successful payment, with no prorated credit or refund.`,
          confirmLabel: 'Continue',
          onConfirm: () => startPurchase(plan, currency),
        });
      }
      return;
    }
    startPurchase(plan, currency);
  };

  const paymentAlert = paymentDialogs[paymentStatus];
  const activePlan = PRICING_PLANS.find((plan) => plan.id === planId);
  const hasPaidPlan = activePlan && activePlan.id !== 'free';

  const purchaseLabel = (plan) => {
    if (loadingId === plan.id) return 'Processing...';
    if (plan.id === planId) return 'Current Plan';
    if (hasPaidPlan) {
      return isPlanUpgrade(planId, plan.id) ? 'Upgrade' : 'Included';
    }
    if (plan.id === 'free') return session ? 'Current Plan' : 'Get Started';
    return 'Buy Now';
  };

  return (
    <Container sx={{ minWidth: { md: 900 }, p: 0 }}>
      <CustomSeo />
      <Box textAlign="center" mb={4}>
        <Typography variant="h4" component="h1" gutterBottom>
          Plans and Pricing
        </Typography>
        <Typography color="text.secondary">
          Unlock AI-powered explanations and an ad-free learning experience.
        </Typography>
        {session && (
          <Box mt={3}>
            <Typography variant="h6" color="primary">
              <strong>
                {activePlan?.name ?? 'Your plan'} ·{' '}
                {hasPaidPlan ? activePlan.credits : credits} AI credits
              </strong>
            </Typography>
            {hasPaidPlan && (
              <Typography variant="body2" color="text.secondary" my={1}>
                Remaining: {credits ?? '...'} / {activePlan.credits} · Expires{' '}
                {toShortDate(planExpiresAt)}
              </Typography>
            )}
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

      <Grid container spacing={4} mb={5}>
        {PRICING_PLANS.map((plan) => (
          <Grid item key={plan.id} xs={12} sm={4}>
            <Card sx={styles.pricingCard}>
              <CardContent>
                <Typography
                  variant="h6"
                  color="text.secondary"
                  textAlign="center"
                  mb={1}
                >
                  {plan.name}
                </Typography>
                <Typography
                  component="h2"
                  variant="h4"
                  textAlign="center"
                  fontFamily="Inter, system-ui, sans-serif"
                >
                  {currency === 'INR' ? `₹${plan.inr}` : `$${plan.usd}`}
                </Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  textAlign="center"
                  mt={2}
                >
                  {plan.id !== 'free'
                    ? `${plan.duration} days of access`
                    : 'No expiration'}
                </Typography>
                <Divider sx={{ my: 2 }} />
                <Typography variant="h6" textAlign="center" mb={0.5}>
                  <strong>{plan.credits} AI credits</strong>
                </Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  textAlign="center"
                >
                  {plan.id !== 'free' ? 'Available upfront' : 'One-time'}
                </Typography>
                <Divider sx={{ my: 2 }} />
                {[
                  'All visualizations',
                  'AI-powered explanations',
                  `${plan.saveLimit} saves per algorithm`,
                  plan.id !== 'free' ? 'Ad-free access' : 'Contains ads',
                ].map((feature, index) => (
                  <Box
                    key={feature}
                    display="flex"
                    alignItems="center"
                    gap={1}
                    mt={1}
                  >
                    {index === 3 && plan.id === 'free' ? (
                      <RemoveCircleOutline color="warning" fontSize="small" />
                    ) : (
                      <CheckCircleOutline color="success" fontSize="small" />
                    )}
                    <Typography>{feature}</Typography>
                  </Box>
                ))}
              </CardContent>
              <CardActions>
                <Button
                  fullWidth
                  variant={plan.id !== 'free' ? 'contained' : 'outlined'}
                  size="large"
                  onClick={() => handlePurchase(plan)}
                  disabled={
                    loadingId !== null ||
                    authStatus === 'loading' ||
                    Boolean(
                      session &&
                      (plan.id === 'free' ||
                        !planId ||
                        (hasPaidPlan && !isPlanUpgrade(planId, plan.id))),
                    )
                  }
                >
                  <strong>{purchaseLabel(plan)}</strong>
                </Button>
              </CardActions>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Box sx={styles.introBox}>
        <Typography
          variant="h6"
          component="h2"
          fontWeight="bold"
          color="primary"
          gutterBottom
          sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
        >
          <AutoAwesomeOutlined /> How AI credits work
        </Typography>
        <Typography lineHeight={1.6} mb={1}>
          Each AI summary uses a few credits to generate a step-by-step
          explanation tailored to the algorithm and exact input you are
          visualizing. Free accounts receive 50 credits once to try it out. Paid
          plans include ad-free access and higher save limits. All credits are
          available as soon as your plan starts.
        </Typography>
        <Typography lineHeight={1.6} color="text.secondary">
          Paid plans do not renew automatically. Unused paid credits expire when
          the plan ends. Any remaining free credits are available again after
          your paid plan ends. Saved items remain accessible after expiry, but
          new saves are subject to your current plan’s limit.
        </Typography>
      </Box>

      {dialog}

      <Script
        src="https://sdk.cashfree.com/js/v3/cashfree.js"
        strategy="afterInteractive"
      />
    </Container>
  );
}
