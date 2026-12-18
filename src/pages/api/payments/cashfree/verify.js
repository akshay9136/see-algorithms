import db from '@/utils/firebase-utils';
import compose from 'ramda/src/compose';
import { withMethod, withAuth, withRequestBody } from '@/utils/middlewares';
import { computeAdFreeUntil, getPlanById } from '@/utils/ad-free';
import { FieldValue } from 'firebase-admin/firestore';
import { baseUrlPg } from '@/common/utils';

/**
 * API route to verify Cashfree payment status and credit the user.
 * Expects { orderId } in the request body.
 */
async function handler(req, res, user) {
  const { orderId } = req.body;
  const orderRef = db.collection('cashfreeOrders').doc(orderId);

  const snapshot = await orderRef.get();
  if (!snapshot.exists) {
    return res.status(404).send('Order not found');
  }
  const orderData = snapshot.data();
  const isOwner = orderData.userId
    ? orderData.userId === user.userId
    : orderData.email === user.email;

  if (!isOwner) {
    return res.status(403).send('Forbidden');
  }
  // Guard against double-fulfillment if already processed
  if (orderData.status !== 'PENDING') {
    return res.status(200).send(orderData.status);
  }

  try {
    // v3 endpoint: returns an array of payments for the order
    const response = await fetch(`${baseUrlPg()}/orders/${orderId}/payments`, {
      method: 'GET',
      headers: {
        'x-client-id': process.env.CASHFREE_APP_ID,
        'x-client-secret': process.env.CASHFREE_SECRET_KEY,
        'x-api-version': '2025-01-01',
      },
    });

    const data = await response.json();
    const payment = Array.isArray(data) ? data[0] : data;
    const status = payment?.payment_status || 'PENDING';

    if (!response.ok) {
      console.error('Cashfree verification error', data);
      return res.status(500).send('Cashfree verification failed');
    }

    if (status === 'PENDING') {
      return res.status(200).send('PENDING');
    }

    const verifiedStatus = await db.runTransaction(async (transaction) => {
      const latestSnap = await transaction.get(orderRef);
      if (!latestSnap.exists) return null;

      const latestOrder = latestSnap.data();
      if (latestOrder.status !== 'PENDING') return latestOrder.status;

      if (status === 'SUCCESS') {
        const plan = getPlanById(latestOrder.planId);
        if (!plan) throw new Error(`Unknown plan: ${latestOrder.planId}`);

        const userRef = db.collection('users').doc(user.userId);

        if (plan.product === 'ad_free') {
          const userSnap = await transaction.get(userRef);
          const adFreeUntil = computeAdFreeUntil(
            userSnap.data()?.adFreeUntil,
            plan.duration,
          );
          transaction.update(userRef, { adFreeUntil });
        } else {
          transaction.update(userRef, {
            credits: FieldValue.increment(plan.credits),
          });
        }
      }

      transaction.update(orderRef, {
        status,
        verifiedAt: new Date().toISOString(),
      });
      return status;
    });

    if (!verifiedStatus) {
      return res.status(404).send('Order not found');
    }
    res.status(200).send(verifiedStatus);
  } catch (err) {
    console.error('Verify payment exception !!', err.message);
    res.status(500).send('Internal server error');
  }
}

export default compose(
  withMethod('POST'),
  withAuth,
  withRequestBody('orderId'),
)(handler);
