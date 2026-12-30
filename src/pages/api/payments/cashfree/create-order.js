import db from '@/utils/firebase-utils';
import compose from 'ramda/src/compose';
import { withMethod, withAuth, withQueryParams } from '@/utils/middlewares';
import {
  ACTIVE_PLAN_MESSAGE,
  getPlanById,
  canActivatePlan,
} from '@/utils/membership';
import { baseUrlPg } from '@/utils/constants';

/**
 * Generate deterministic dummy phone  from orderId
 */
function getPhoneNumber(orderId) {
  const hash = [...orderId]
    .map((c) => c.charCodeAt(0))
    .filter((c) => c < 100)
    .join('');
  return '9' + hash.slice(0, 9).padEnd(9, '0');
}

/**
 * API route to create a Cashfree order and return a payment session ID.
 * Expects { planId } in the query params.
 */
async function handler(req, res, user) {
  const { planId } = req.query;
  const plan = getPlanById(planId);
  if (!plan) return res.status(400).send('Invalid plan');

  const docRef = db.collection('cashfreeOrders').doc();
  const orderId = docRef.id;

  const payload = {
    order_id: orderId,
    order_amount: plan.inr,
    order_currency: 'INR',
    customer_details: {
      customer_id: user.userId,
      customer_email: user.email,
      customer_phone: getPhoneNumber(orderId),
      customer_name: user.name,
    },
  };

  try {
    const userDoc = await db.collection('users').doc(user.userId).get();
    if (!userDoc.exists) return res.status(404).send('User not found');
    if (!canActivatePlan(userDoc.data(), planId))
      return res.status(409).send(ACTIVE_PLAN_MESSAGE);

    const response = await fetch(`${baseUrlPg()}/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-client-id': process.env.CASHFREE_APP_ID,
        'x-client-secret': process.env.CASHFREE_SECRET_KEY,
        'x-api-version': '2025-01-01',
        'x-idempotency-key': orderId,
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();
    const paymentSessionId = data.payment_session_id;

    if (!response.ok) {
      console.error('Cashfree order error', data);
      return res.status(500).send('Cashfree order creation failed');
    }

    // Store a pending order record for later verification
    await docRef.set({
      userId: user.userId,
      email: user.email,
      planId,
      amount: plan.inr,
      duration: plan.duration,
      credits: plan.credits,
      currency: 'INR',
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    });

    res.status(200).json({ orderId, paymentSessionId });
  } catch (err) {
    console.error('Create order exception !!', err.message);
    res.status(500).send('Internal server error');
  }
}

export default compose(
  withMethod('POST'),
  withAuth,
  withQueryParams('planId'),
)(handler);
