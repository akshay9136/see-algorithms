import db, { summaryCount } from '@/utils/firebase-utils';
import { createResponse } from '@/utils/summary';
import { withAuth, withMethod, withRequestBody } from '@/utils/middlewares';
import {
  CREDIT_RESERVATION_MS,
  reclaimCredits,
  reserveCredits,
  refundCredits,
} from '@/utils/membership';
import { SUMMARY_COST } from '@/utils/constants';
import { GoogleGenAI } from '@google/genai';
import prompts from '@/utils/prompts';
import compose from 'ramda/src/compose';

export const maxDuration = 60;

const ai = new GoogleGenAI({});

const promptBuilders = {
  BST: prompts.searchTree('Binary Search Tree'),
  AVL: prompts.searchTree('AVL Tree'),
  RedBlackTree: prompts.searchTree('Red-Black Tree'),
  SplayTree: prompts.searchTree('Splay Tree'),
  BTree: prompts.bTree,
  'B+Tree': prompts.bPlusTree,
  BinaryHeap: prompts.binaryHeap,
  PrefixTree: prompts.prefixTree,
  HuffmanCoding: prompts.huffmanCoding,
  BFS: prompts.breadthFirstSearch,
  DFS: prompts.depthFirstSearch,
  TopSort: prompts.topologicalSort,
  Dijkstras: prompts.graphAlgorithm('Dijkstras Shortest Path'),
  Prims: prompts.graphAlgorithm('Prims Minimum Spanning Tree'),
  Eulerian: prompts.graphAlgorithm('Eulerian Cycle'),
};

async function handler(req, res, user) {
  const { data, algoId } = req.body;
  if (
    typeof algoId !== 'string' ||
    !Object.hasOwn(promptBuilders, algoId) ||
    typeof promptBuilders[algoId] !== 'function'
  ) {
    return res.status(400).send('Invalid request');
  }
  const buildPrompt = promptBuilders[algoId];
  const summaryCost = Object.hasOwn(SUMMARY_COST, algoId)
    ? SUMMARY_COST[algoId]
    : 3;

  const userRef = db.collection('users').doc(user.userId);
  const usageRef = db.collection('creditsUsed').doc();
  let debit;
  try {
    // Reserve in a transaction before calling the AI, so simultaneous requests
    // cannot spend the same credits.
    debit = await db.runTransaction(async (txn) => {
      const userDoc = await txn.get(userRef);
      if (!userDoc.exists) return { missing: true };
      const now = Date.now();
      const current = userDoc.data();
      const recovered = reclaimCredits(current, now);
      const data = { ...current, ...recovered };
      const result = reserveCredits(data, summaryCost, now);
      if (!result) {
        if (recovered) txn.update(userRef, recovered);
        return null;
      }
      txn.update(userRef, {
        ...recovered,
        ...result.patch,
        creditReservations: {
          ...data.creditReservations,
          [usageRef.id]: {
            ...result.reservation,
            expiresAt: now + CREDIT_RESERVATION_MS,
          },
        },
      });
      return result;
    });
    if (debit?.missing) {
      return res.status(404).send('User not found');
    }
    if (!debit) return res.status(402).send('Insufficient credits');
  } catch (err) {
    console.error(err.message);
    return res.status(500).send('Credit check failed');
  }

  const stream = createResponse(res);
  let charged = false;

  try {
    if (res.destroyed) throw new Error('Client disconnected');
    // Leave time to restore credits before the platform's execution deadline.
    const signal = AbortSignal.any([
      stream.signal,
      AbortSignal.timeout(50_000),
    ]);
    const response = await ai.models.generateContentStream({
      model: 'gemini-3.8-flash',
      contents: buildPrompt(data),
      config: { abortSignal: signal },
    });
    await stream.writeChunks(response);
    signal.throwIfAborted();

    // Commit the usage record and close its reservation atomically. If the
    // process dies before this commit, the reservation can be reclaimed.
    charged = await db.runTransaction(async (txn) => {
      const doc = await txn.get(userRef);
      if (!doc.exists) return false;
      const data = doc.data();
      const reservation = data.creditReservations?.[usageRef.id];
      const now = Date.now();
      if (!reservation || reservation.expiresAt <= now) return false;
      const creditReservations = { ...data.creditReservations };
      delete creditReservations[usageRef.id];
      txn.update(userRef, { creditReservations });
      txn.set(usageRef, {
        summaryCost,
        remaining: debit.remaining,
        algoId,
        userId: user.userId,
        userEmail: user.email,
        ...(reservation.orderId ? { planOrderId: reservation.orderId } : {}),
        createdAt: new Date(now).toISOString(),
      });
      return true;
    });
    if (!charged) throw new Error('Credit reservation expired');
    res.on('finish', () => summaryCount(algoId));
    stream.complete();
  } catch (err) {
    if (!charged) {
      try {
        await db.runTransaction(async (txn) => {
          const userDoc = await txn.get(userRef);
          if (!userDoc.exists) return;
          const data = userDoc.data();
          const reservation = data.creditReservations?.[usageRef.id];
          if (!reservation) return;
          const creditReservations = { ...data.creditReservations };
          delete creditReservations[usageRef.id];
          txn.update(userRef, {
            ...refundCredits(data, reservation),
            creditReservations,
          });
        });
      } catch (refundError) {
        console.error('Credit refund failed:', refundError.message);
      }
    }
    stream.reject(err);
  } finally {
    stream.dispose();
  }
}

export default compose(
  withMethod('POST'),
  withAuth,
  withRequestBody('data', 'algoId'),
)(handler);
