import db from '../firebase-utils';
import { baseUrlPg } from '../constants';
import { activatePlan, canActivatePlan, isValidPlan } from '../membership';

const terminal = (status) => ['SUCCESS', 'REVIEW_REQUIRED'].includes(status);
const validOrderId = (id) =>
  typeof id === 'string' && /^[a-zA-Z0-9_-]{1,45}$/.test(id);

function paymentError(message, status = 400) {
  return Object.assign(new Error(message), { status });
}

// Both the authenticated browser and the signed webhook use this same
// server-to-server verification and idempotent fulfillment path.
export async function reconcileOrder(orderId, userId) {
  if (!validOrderId(orderId)) throw paymentError('Invalid order ID');

  const orderRef = db.collection('cashfreeOrders').doc(orderId);
  const snapshot = await orderRef.get();
  if (!snapshot.exists) {
    if (userId) throw paymentError('Order not found', 404);
    return null; // The merchant may have orders from other applications.
  }
  const stored = snapshot.data();
  if (userId && stored.userId !== userId) throw paymentError('Forbidden', 403);
  if (!isValidPlan(stored)) throw paymentError('Invalid membership order');
  if (terminal(stored.status)) return stored.status;

  const response = await fetch(`${baseUrlPg()}/orders/${orderId}/payments`, {
    method: 'GET',
    headers: {
      'x-client-id': process.env.CASHFREE_APP_ID,
      'x-client-secret': process.env.CASHFREE_SECRET_KEY,
      'x-api-version': '2025-01-01',
    },
  });
  if (!response.ok) throw paymentError('Cashfree verification failed', 502);
  const data = await response.json();
  const payment = Array.isArray(data)
    ? (data.find((entry) => entry.payment_status === 'SUCCESS') ??
      data.find((entry) => entry.payment_status === 'PENDING') ??
      data[0])
    : data;
  const status = payment?.payment_status || 'PENDING';
  if (status !== 'SUCCESS') return status === 'PENDING' ? 'PENDING' : 'FAILED';

  return db.runTransaction(async (transaction) => {
    const latest = await transaction.get(orderRef);
    if (!latest.exists) throw paymentError('Order not found', 404);
    const order = latest.data();
    if (!isValidPlan(order) || (userId && order.userId !== userId))
      throw paymentError('Invalid membership order');

    if (terminal(order.status)) return order.status;
    const amount = Number(payment.order_amount ?? payment.payment_amount);
    const currency = payment.order_currency ?? payment.payment_currency;
    if (
      payment.order_id !== orderId ||
      amount !== order.amount ||
      currency !== order.currency
    ) {
      throw paymentError('Payment details do not match');
    }
    const userRef = db.collection('users').doc(order.userId);
    const user = await transaction.get(userRef);
    if (!user.exists) throw paymentError('User not found', 404);
    const now = Date.now();
    const paymentDetails = {
      verifiedAt: new Date(now).toISOString(),
      ...(payment.cf_payment_id != null
        ? { paymentId: String(payment.cf_payment_id) }
        : {}),
    };
    if (!canActivatePlan(user.data(), order.planId, now)) {
      transaction.update(orderRef, {
        ...paymentDetails,
        status: 'REVIEW_REQUIRED',
        reviewReason: 'ACTIVE_PLAN',
      });
      return 'REVIEW_REQUIRED';
    }
    transaction.update(
      userRef,
      activatePlan(user.data(), order, `cashfree:${orderId}`, now),
    );
    transaction.update(orderRef, { ...paymentDetails, status: 'SUCCESS' });
    return 'SUCCESS';
  });
}
