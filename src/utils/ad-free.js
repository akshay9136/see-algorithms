import { AD_FREE_PLANS, PRICING_PLANS } from './constants';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function getPlanById(planId) {
  const creditPlan = PRICING_PLANS.find((plan) => plan.id === planId);
  if (creditPlan) return { ...creditPlan, product: 'credits' };

  const adFreePlan = AD_FREE_PLANS.find((plan) => plan.id === planId);
  if (adFreePlan) return { ...adFreePlan, product: 'ad_free' };

  return null;
}

export function isAdFreeActive(adFreeUntil, now = Date.now()) {
  if (!adFreeUntil) return false;
  const expiryMs = new Date(adFreeUntil).getTime();
  return Number.isFinite(expiryMs) && expiryMs > now;
}

export function computeAdFreeUntil(currentDur, duration, now = Date.now()) {
  const currentMs = new Date(currentDur).getTime();
  const baseMs =
    Number.isFinite(currentMs) && currentMs > now ? currentMs : now;
  return new Date(baseMs + duration * MS_PER_DAY).toISOString();
}

export function formatAdFreeExp(adFreeUntil) {
  if (!adFreeUntil) return '';
  const date = new Date(adFreeUntil);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}
