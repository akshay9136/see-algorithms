import db from '@/utils/firebase-utils';
import { withAuth, withMethod } from '@/utils/middlewares';
import { isAdFreeActive } from '@/utils/membership';
import { getAdFreeUntil } from '@/utils/membership';
import compose from 'ramda/src/compose';

async function handler(req, res, user) {
  try {
    res.setHeader('Cache-Control', 'private, no-store');
    const userRef = db.collection('users').doc(user.userId);
    const userDoc = await userRef.get();

    if (!userDoc.exists) {
      return res.status(404).send('User not found');
    }
    const data = userDoc.data();
    const now = Date.now();
    const adFreeUntil = getAdFreeUntil(data, now);
    res.status(200).json({
      adFree: isAdFreeActive(adFreeUntil, now),
      adFreeUntil,
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Internal server error');
  }
}

export default compose(withMethod('GET'), withAuth)(handler);
