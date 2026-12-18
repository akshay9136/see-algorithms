import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/pages/api/auth/[...nextauth]';
import { validOrderId } from '@/utils/paypal';
import { capturePaypalOrder } from '@/utils/paypal-orders';

/**
 * Shared SSR handler for PayPal checkout return URLs.
 * Return URLs only trigger server-side capture/verification; query parameters
 * never grant entitlements on their own.
 */
export async function handlePaypalReturn({ req, res, query, returnPath }) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (query.paypal === 'cancelled') {
    return { props: { paymentStatus: 'CANCELLED' } };
  }

  if (query.paypal !== 'approved') return { props: {} };

  if (!validOrderId(query.orderId)) {
    return { props: { paymentStatus: 'ERROR' } };
  }

  const session = await getServerSession(req, res, authOptions);
  if (!session?.user) {
    return {
      props: {
        paymentStatus: 'SIGN_IN_REQUIRED',
        returnUrl: `${returnPath}?paypal=approved&orderId=${encodeURIComponent(query.orderId)}`,
      },
    };
  }

  try {
    const userId = `${session.user.provider}_${session.user.id}`;
    const paymentStatus = await capturePaypalOrder(query.orderId, userId);
    return { props: { paymentStatus } };
  } catch {
    return { props: { paymentStatus: 'ERROR' } };
  }
}
