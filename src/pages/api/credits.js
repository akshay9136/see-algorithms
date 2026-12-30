import db from '@/utils/firebase-utils';
import { getPlanState, reclaimCredits } from '@/utils/membership';
import { withAuth, withMethod } from '@/utils/middlewares';
import compose from 'ramda/src/compose';

async function handler(req, res, user) {
  try {
    res.setHeader('Cache-Control', 'private, no-store');
    const userRef = db.collection('users').doc(user.userId);
    const userDoc = await userRef.get();

    if (!userDoc.exists) {
      return res.status(404).send('User not found');
    }
    let data = userDoc.data();
    // Keep ordinary reads cheap; recheck expired reservations transactionally
    // so simultaneous reads or a summary completion cannot refund twice.
    if (reclaimCredits(data)) {
      data = await db.runTransaction(async (txn) => {
        const doc = await txn.get(userRef);
        if (!doc.exists) return null;
        const current = doc.data();
        const patch = reclaimCredits(current);
        if (patch) txn.update(userRef, patch);
        return { ...current, ...patch };
      });
      if (!data) return res.status(404).send('User not found');
    }
    res.status(200).json(getPlanState(data));
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Internal server error');
  }
}

export default compose(withMethod('GET'), withAuth)(handler);
