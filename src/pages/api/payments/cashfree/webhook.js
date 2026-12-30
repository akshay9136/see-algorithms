import { createHmac, timingSafeEqual } from 'node:crypto';
import { reconcileOrder } from '@/utils/payments/cashfree';
import { withMethod } from '@/utils/middlewares';

// The signature covers the original bytes, not re-serialized JSON.
export const config = { api: { bodyParser: false } };

async function handler(req, res) {
  const secret = process.env.CASHFREE_SECRET_KEY;
  if (!secret) return res.status(503).send('Cashfree webhook not configured');

  const signature = req.headers['x-webhook-signature'];
  const timestamp = req.headers['x-webhook-timestamp'];
  if (typeof signature !== 'string' || typeof timestamp !== 'string' || !timestamp)
    return res.status(400).send('Invalid webhook signature');

  let event;
  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      const bytes = Buffer.from(chunk);
      size += bytes.length;
      if (size > 1024 * 1024) return res.status(413).send('Payload too large');
      chunks.push(bytes);
    }
    const body = Buffer.concat(chunks);
    const expected = createHmac('sha256', secret).update(timestamp).update(body).digest();
    const received = Buffer.from(signature, 'base64');
    if (received.length !== expected.length || !timingSafeEqual(received, expected))
      return res.status(400).send('Invalid webhook signature');

    event = JSON.parse(body.toString('utf8'));
  } catch {
    return res.status(400).send('Invalid webhook payload');
  }

  if (event?.type !== 'PAYMENT_SUCCESS_WEBHOOK') return res.status(200).send('Ignored');
  const data = event.data;
  if (data?.payment?.payment_status !== 'SUCCESS' || !data?.order?.order_id)
    return res.status(400).send('Invalid payment event');

  try {
    const status = await reconcileOrder(data.order.order_id);
    if (status !== null && !['SUCCESS', 'REVIEW_REQUIRED'].includes(status))
      return res.status(503).send('Payment confirmation not ready');
    return res.status(200).send('Received');
  } catch (err) {
    console.error('Cashfree webhook failed:', err.message);
    // Do not acknowledge failed reconciliation; allow Cashfree to retry.
    return res.status(503).send('Payment reconciliation failed');
  }
}

export default withMethod('POST')(handler);
