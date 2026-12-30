import compose from 'ramda/src/compose';
import { withMethod, withAuth, withRequestBody } from '@/utils/middlewares';
import { reconcileOrder } from '@/utils/payments/cashfree';

async function handler(req, res, user) {
  try {
    const status = await reconcileOrder(req.body.orderId, user.userId);
    return res.status(200).send(status);
  } catch (err) {
    console.error('Cashfree verification failed:', err.message);
    return res.status(err.status || 500).send(err.status ? err.message : 'Internal server error');
  }
}

export default compose(
  withMethod('POST'),
  withAuth,
  withRequestBody('orderId'),
)(handler);
