import { INITIAL_CREDITS, PRICING_PLANS } from './constants';

const DAY_MS = 24 * 60 * 60 * 1000;
const iso = (ms) => new Date(ms).toISOString();

export function getPlanById(planId) {
  return (
    PRICING_PLANS.find((plan) => plan.id === planId && plan.id !== 'free') ??
    null
  );
}

export function isValidPlan({ planId, duration, credits }) {
  const plan = getPlanById(planId);
  return Boolean(
    plan && duration === plan.duration && credits === plan.credits,
  );
}

// Only one server-created plan pass is stored on the user document.
function getActivePass(data, now) {
  const pass = data.paidPlan;
  return pass &&
    Date.parse(pass.startsAt) <= now &&
    now < Date.parse(pass.endsAt)
    ? pass
    : null;
}

export const ACTIVE_PLAN_MESSAGE =
  'Only a Plus to Pro upgrade is allowed before your current plan expires.';

export function isPlanUpgrade(currentPlan, nextPlan) {
  return currentPlan === 'plus-15d' && nextPlan === 'pro-30d';
}

export function canActivatePlan(data, planId, now = Date.now()) {
  const active = getActivePass(data, now);
  return !active || isPlanUpgrade(active.planId, planId);
}

export function getSaveLimit(data, now = Date.now()) {
  const planId = getActivePass(data, now)?.planId ?? 'free';
  return (
    PRICING_PLANS.find((plan) => plan.id === planId)?.saveLimit ??
    PRICING_PLANS.find((plan) => plan.id === 'free').saveLimit
  );
}

function assertCreditBalance(balance) {
  console.log({ balance });
  if (!Number.isSafeInteger(balance) || balance < 0)
    throw new Error('Invalid credit balance');
  return balance;
}

function assertCreditCost(cost) {
  if (!Number.isSafeInteger(cost) || cost <= 0)
    throw new Error('Invalid credit cost');
}

function paidBalance(pass) {
  const balance = assertCreditBalance(pass.remaining);
  if (balance > assertCreditBalance(pass.credits))
    throw new Error('Invalid paid credit balance');
  return balance;
}

export function getPlanState(data, now = Date.now()) {
  const pass = getActivePass(data, now);
  const baseCredits = assertCreditBalance(data.credits ?? INITIAL_CREDITS);
  const saveLimit = getSaveLimit(data, now);

  if (!pass) {
    return {
      credits: baseCredits,
      planId: 'free',
      planExpiresAt: null,
      baseCredits,
      saveLimit,
    };
  }
  return {
    credits: paidBalance(pass),
    planId: pass.planId,
    planExpiresAt: pass.endsAt,
    baseCredits,
    saveLimit,
  };
}

// Paid plans never consume or overwrite a user's free credit balance.
// An upgrade replaces the active Plus plan; all other active plans block purchases.
export function activatePlan(
  data,
  order,
  orderId,
  now = Date.now(),
) {
  const { planId, duration } = order;
  if (!isValidPlan(order)) {
    throw new Error('Invalid membership order');
  }
  const { credits } = getPlanById(planId);
  if (!canActivatePlan(data, planId, now)) throw new Error(ACTIVE_PLAN_MESSAGE);

  return {
    paidPlan: {
      orderId,
      planId,
      startsAt: iso(now),
      endsAt: iso(now + duration * DAY_MS),
      credits,
      remaining: credits,
    },
  };
}

export function getAdFreeUntil(data, now = Date.now()) {
  return getActivePass(data, now)?.endsAt ?? null;
}

export function isAdFreeActive(adFreeUntil, now = Date.now()) {
  if (!adFreeUntil) return false;
  const expiryMs = new Date(adFreeUntil).getTime();
  return Number.isFinite(expiryMs) && expiryMs > now;
}

export function reserveCredits(data, cost, now = Date.now()) {
  assertCreditCost(cost);
  const state = getPlanState(data, now);
  if (state.credits < cost) return null;

  const remaining = state.credits - cost;
  const pass = getActivePass(data, now);
  if (!pass) {
    return {
      patch: { credits: remaining },
      reservation: { cost },
      remaining,
    };
  }

  return {
    patch: { paidPlan: { ...pass, remaining } },
    reservation: { orderId: pass.orderId, cost },
    remaining,
  };
}

// Restore a failed request to the allocation it was originally charged against.
export function refundCredits(data, reservation, now = Date.now()) {
  const { orderId, cost } = reservation;
  assertCreditCost(cost);
  if (!orderId) {
    const balance = assertCreditBalance(data.credits ?? INITIAL_CREDITS);
    return { credits: assertCreditBalance(balance + cost) };
  }
  const pass = getActivePass(data, now);
  if (!pass || pass.orderId !== orderId) return null;

  const balance = paidBalance(pass);
  return {
    paidPlan: {
      ...pass,
      remaining: Math.min(pass.credits, balance + cost),
    },
  };
}

// Longer than the 60-second summary function deadline. A crashed invocation
// cannot leave credits locked permanently; the next credit check reclaims them.
export const CREDIT_RESERVATION_MS = 120_000;

export function reclaimCredits(data, now = Date.now()) {
  const reservations = data.creditReservations ?? {};
  const expired = Object.entries(reservations).filter(([, r]) => r.expiresAt <= now);
  if (!expired.length) return null;

  const patch = { creditReservations: { ...reservations } };
  for (const [id, reserv] of expired) {
    Object.assign(patch, refundCredits({ ...data, ...patch }, reserv, now));
    delete patch.creditReservations[id];
  }
  return patch;
}
