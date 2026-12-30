import {
  activatePlan,
  canActivatePlan,
  ACTIVE_PLAN_MESSAGE,
  getAdFreeUntil,
  getPlanById,
  getSaveLimit,
  getPlanState,
  reserveCredits,
  refundCredits,
  reclaimCredits,
} from '@/utils/membership';

const start = Date.UTC(2026, 11, 28, 10);
const day = 86400000;
const at = (days) => start + days * day;
const iso = (ms) => new Date(ms).toISOString();
const purchase = (data, planId = 'plus-15d', when = start, orderId = 'order1') => ({
  ...data,
  ...activatePlan(data, { ...getPlanById(planId), planId }, orderId, when),
});

describe('memberships', () => {
  it('gives free accounts one permanent balance, with no reset', () => {
    expect(getPlanState({}, start).credits).toBe(50);
    const debit = reserveCredits({}, 5, start);
    expect(debit.patch).toEqual({ credits: 45 });
    expect(getPlanState(debit.patch, at(365)).credits).toBe(45);
    expect(getPlanState({ credits: 0 }, at(365)).credits).toBe(0);
    expect(reserveCredits({ credits: 0 }, 3, at(365))).toBeNull();
  });

  it.each([['plus-15d', 300, 15], ['pro-30d', 600, 30]])(
    'makes the full %s balance available immediately for %i days',
    (planId, limit, duration) => {
      const data = purchase({ credits: 7 }, planId);
      expect(getPlanState(data, start)).toMatchObject({
        credits: limit, planId, planExpiresAt: iso(at(duration)),
      });
      const spent = { ...data, ...reserveCredits(data, limit, start).patch };
      for (const now of [at(7), at(duration) - 1]) {
        expect(reserveCredits(spent, 1, now)).toBeNull();
        expect(getPlanState(data, now).credits).toBe(limit);
      }
      expect(getPlanState(data, at(duration))).toMatchObject({ planId: 'free', credits: 7 });
      expect(getAdFreeUntil(data, at(duration))).toBeNull();
    },
  );

  it('rejects orders missing the upfront credit total', () => {
    const order = { planId: 'plus-15d', duration: 15 };
    expect(() => activatePlan({}, order, 'order1', start)).toThrow(
      'Invalid membership order',
    );
  });

  it('rejects another Plus purchase while Plus is active', () => {
    const initial = purchase({ credits: 25 });
    const used = { ...initial, ...reserveCredits(initial, 20, start).patch };
    expect(() => purchase(used, 'plus-15d', at(2), 'order2')).toThrow(
      ACTIVE_PLAN_MESSAGE,
    );
    expect(getPlanState(used, at(2))).toMatchObject({
      credits: 280,
      planId: 'plus-15d',
      planExpiresAt: iso(at(15)),
    });
    expect(getAdFreeUntil(used, at(14))).toBe(iso(at(15)));
    const renewed = purchase(used, 'pro-30d', at(15), 'order2');
    expect(renewed.paidPlan).toMatchObject({ orderId: 'order2', planId: 'pro-30d' });
    expect(getPlanState(renewed, at(15))).toMatchObject({
      credits: 600,
      planId: 'pro-30d',
      planExpiresAt: iso(at(45)),
    });
    expect(getPlanState(renewed, at(45)).credits).toBe(25);
  });

  it('changes the save limit only when a paid plan becomes active or expires', () => {
    const initial = purchase({});
    expect(getSaveLimit({}, start)).toBe(5);
    expect(getSaveLimit(initial, at(2))).toBe(10);
    expect(getSaveLimit(initial, at(15))).toBe(5);
    const renewed = purchase(initial, 'pro-30d', at(15), 'order2');
    expect(getSaveLimit(renewed, at(15))).toBe(20);
    expect(getSaveLimit(renewed, at(45))).toBe(5);
    expect(getPlanState(renewed, at(15)).saveLimit).toBe(20);
  });

  it('replaces the expired plan immediately after a gap', () => {
    const data = purchase(purchase({ credits: 4 }), 'pro-30d', at(40), 'order2');
    expect(data.paidPlan).toMatchObject({ orderId: 'order2', planId: 'pro-30d' });
    expect(data.paidPlan.startsAt).toBe(iso(at(40)));
    expect(getPlanState(data, at(40)).credits).toBe(600);
  });

  it('does not grant ad-free access based on obsolete standalone pass data', () => {
    const data = { credits: 10, adFreeUntil: iso(at(40)) };
    expect(getAdFreeUntil(data, start)).toBeNull();
    expect(getAdFreeUntil(purchase(data), start)).toBe(iso(at(15)));
  });

  it('returns failed AI debits to the same allocation without touching permanent credits', () => {
    const data = purchase({ credits: 15 });
    const debit = reserveCredits(data, 5, start);
    const used = { ...data, ...debit.patch };
    expect(getPlanState(used, start).credits).toBe(295);
    const restored = { ...used, ...refundCredits(used, debit.reservation, start) };
    expect(getPlanState(restored, start).credits).toBe(300);
    expect(restored.credits).toBe(15);
    expect(refundCredits(used, debit.reservation, at(7)).paidPlan.remaining).toBe(300);
    expect(refundCredits(used, debit.reservation, at(15))).toBeNull();
  });

  it('returns a failed free debit to the preserved balance even if a plan starts meanwhile', () => {
    const debit = reserveCredits({ credits: 15 }, 5, start);
    const active = purchase(debit.patch, 'plus-15d', at(1));
    const restored = { ...active, ...refundCredits(active, debit.reservation, at(1)) };
    expect(restored.credits).toBe(15);
    expect(getPlanState(restored, at(1)).credits).toBe(300);
  });
});

describe('abandoned credit reservations', () => {
  it('restores multiple expired debits to the correct balances without double refunds', () => {
    const data = purchase({ credits: 10 });
    data.paidPlan.remaining = 290;
    data.creditReservations = {
      free: { cost: 5, expiresAt: start + 1 },
      paid1: { orderId: 'order1', cost: 5, expiresAt: start + 1 },
      paid2: { orderId: 'order1', cost: 5, expiresAt: start + 1 },
      active: { cost: 3, expiresAt: start + 10000 },
    };
    const restored = { ...data, ...reclaimCredits(data, start + 2) };
    expect(restored.credits).toBe(15);
    expect(restored.paidPlan.remaining).toBe(300);
    expect(Object.keys(restored.creditReservations)).toEqual(['active']);
    expect(reclaimCredits(restored, start + 2)).toBeNull();
  });

  it('discards abandoned reservations from previous plans', () => {
    const initial = purchase({ credits: 10 });
    const renewed = purchase(initial, 'pro-30d', at(15), 'order2');
    renewed.paidPlan.remaining = 180;
    renewed.creditReservations = {
      oldPlan: { orderId: 'order1', cost: 5, expiresAt: at(1) },
      samePlan: { orderId: 'order2', cost: 5, expiresAt: at(29) },
    };
    const now = at(35);
    const restored = { ...renewed, ...reclaimCredits(renewed, now) };
    expect(restored.credits).toBe(10);
    expect(getPlanState(restored, now).credits).toBe(185);
    expect(restored.creditReservations).toEqual({});
  });
});

describe('credit validation', () => {
  it.each([NaN, Infinity, -1, 0, 0.5, '5', {}, null])(
    'rejects invalid reservation and refund costs %p',
    (cost) => {
      expect(() => reserveCredits({ credits: 50 }, cost, start)).toThrow(
        'Invalid credit cost',
      );
      expect(() => refundCredits({ credits: 50 }, { cost }, start)).toThrow(
        'Invalid credit cost',
      );
    },
  );

  it.each([NaN, Infinity, -1, 0.5, '50', {}])(
    'rejects corrupt free credit balances %p',
    (credits) => {
      expect(() => getPlanState({ credits }, start)).toThrow('Invalid credit balance');
      expect(() => reserveCredits({ credits }, 5, start)).toThrow('Invalid credit balance');
      expect(() => refundCredits({ credits }, { cost: 5 }, start)).toThrow(
        'Invalid credit balance',
      );
    },
  );

  it.each([NaN, Infinity, -1, '25', 301])(
    'rejects corrupt active balances %p',
    (remaining) => {
      const data = purchase({});
      data.paidPlan.remaining = remaining;
      expect(() => reserveCredits(data, 5, start)).toThrow(/Invalid .*credit balance/);
      expect(() => refundCredits(data, { orderId: 'order1', cost: 5 }, start))
        .toThrow(/Invalid .*credit balance/);
    },
  );
});

describe('plan upgrades', () => {
  const pro = { planId: 'pro-30d', duration: 30, credits: 600 };

  it('replaces Plus with a fresh 30-day Pro plan and preserves free credits', () => {
    const plus = purchase({ credits: 17 });
    const debit = reserveCredits(plus, 5, at(2));
    const used = { ...plus, ...debit.patch };
    const upgraded = { ...used, ...activatePlan(used, pro, 'order2', at(2)) };

    expect(getPlanState(upgraded, at(2))).toMatchObject({
      planId: 'pro-30d',
      credits: 600,
      baseCredits: 17,
      saveLimit: 20,
      planExpiresAt: iso(at(32)),
    });
    expect(refundCredits(upgraded, debit.reservation, at(2))).toBeNull();
    expect(getPlanState(upgraded, at(32)).credits).toBe(17);
  });

  it('blocks Pro repurchases and downgrades until expiry', () => {
    const activePro = purchase({}, 'pro-30d');
    expect(canActivatePlan(activePro, 'pro-30d', at(1))).toBe(false);
    expect(canActivatePlan(activePro, 'plus-15d', at(1))).toBe(false);
    expect(canActivatePlan(activePro, 'plus-15d', at(30))).toBe(true);
  });
});
