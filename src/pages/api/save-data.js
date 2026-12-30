import db from '@/utils/firebase-utils';
import { getSaveLimit } from '@/utils/membership';
import compose from 'ramda/src/compose';
import {
  withAuth,
  withDocument,
  withQueryParams,
  withRequestBody,
} from '@/utils/middlewares';

export default withAuth(async (req, res, { userId }) => {
  const handlers = {
    GET: withQueryParams('algoId')(handleFetch),
    POST: withRequestBody('algoId', 'type', 'data')(handleSave),
    DELETE: compose(
      withQueryParams('id'),
      withDocument('savedData'),
    )(handleDelete),
  };

  try {
    if (handlers[req.method]) {
      await handlers[req.method](req, res, userId);
    } else {
      res.status(405).send('Method not allowed');
    }
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Internal server error');
  }
});

async function handleFetch(req, res, userId) {
  const { algoId } = req.query;

  const snapshot = await db
    .collection('savedData')
    .where('userId', '==', userId)
    .where('algoId', '==', algoId)
    .orderBy('createdAt', 'desc')
    .get();

  const items = snapshot.docs.map((doc) => {
    const { data, createdAt } = doc.data();
    return { id: doc.id, data, createdAt };
  });

  res.status(200).json(items);
}

async function handleSave(req, res, userId) {
  const { algoId, type, data } = req.body;

  const dataRef = db.collection('savedData');
  const userRef = db.collection('users').doc(userId);
  const docRef = dataRef.doc();
  const result = await db.runTransaction(async (transaction) => {
    const userDoc = await transaction.get(userRef);
    if (!userDoc.exists) return { status: 404, message: 'User not found' };

    const limit = getSaveLimit(userDoc.data());
    const snapshot = await transaction.get(
      dataRef
        .where('userId', '==', userId)
        .where('algoId', '==', algoId)
        .limit(limit),
    );

    if (snapshot.size >= limit) {
      return {
        status: 400,
        message: `Maximum ${limit} saves per algorithm. Delete older ones to save new.`,
      };
    }

    const item = {
      algoId,
      data: JSON.stringify(data),
      createdAt: new Date().toISOString(),
    };

    // Updating the shared user document serializes concurrent saves, so
    // requests cannot both claim the same final available slot.
    transaction.update(userRef, { lastSavedAt: item.createdAt });
    transaction.create(docRef, { ...item, userId, type });

    return { status: 201, item: { id: docRef.id, ...item } };
  });

  if (result.status !== 201) {
    return res.status(result.status).send(result.message);
  }
  res.status(201).json(result.item);
}

async function handleDelete(req, res, userId, doc) {
  if (doc.data().userId !== userId) {
    return res.status(403).send('User forbidden');
  }
  await doc.ref.delete();
  res.status(200).send('success');
}
