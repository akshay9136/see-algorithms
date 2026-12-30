# Pricing plans

The pricing page is `/buy-credits`. Payments use Cashfree (INR) and PayPal (USD).

| Plan | USD | INR | AI allowance | Validity | Saves per algorithm |
| --- | ---: | ---: | --- | --- | ---: |
| Free | 0 | 0 | 50 once | No expiry | 5 |
| Plus | 4.99 | 299 | 300 upfront | 15 days | 10 |
| Pro | 8.99 | 499 | 600 upfront | 30 days | 20 |

Both paid plans include ad-free access. Payments are one-time, not automatically
renewed. Only one paid plan can be active. Plus users can upgrade to Pro
at full price after confirming that their remaining Plus credits and validity
will be discarded. The new 30-day Pro plan starts upon successful payment.
Other purchases are blocked until the current plan expires.

Save limits apply per algorithm to new saves. After expiry, existing saved
items remain accessible and deletable; new saves are blocked until the count
is below the current plan’s limit. The save API enforces this in a transaction.

## Firestore

The `users/{userId}.credits` balance tracks the one-time free credit allocation.
A payment stores a single server-managed `paidPlan` object with the order ID,
plan ID, start and end times, total credits and remaining credits.
All credits are available at activation and expire when the plan ends.
When no paid plan is active, users resume their permanent credit balance. An expired pass is
replaced when another plan is purchased.

New payment records snapshot plan ID, duration, allowance, amount and currency.
Only Plus and Pro membership orders are eligible for payment fulfillment.
Both checkout APIs and the fulfillment transaction check the user's current
`paidPlan`. An active Plus plan can only be replaced by a Pro purchase.
An older Pro checkout can also upgrade a Plus plan if it is active at
fulfillment. Ineligible overlapping payments are recorded as `REVIEW_REQUIRED`
with reason `ACTIVE_PLAN` for manual resolution. An approved, uncaptured PayPal order is not captured if the
current plan no longer permits the purchase.
Payment fulfillment and the entitlement update occur in a single
Firestore transaction. AI summary debits also use a transaction before starting
generation to prevent concurrent overuse; handled failures restore the debit
to its original credit allocation. A debit and its two-minute reservation
are recorded atomically in `users/{userId}.creditReservations`. Completion
writes the usage record and removes the reservation in the same transaction.
On a handled failure the reservation is removed and the balance restored.
If the function is terminated, the next balance request or new summary
reclaims expired reservations. This requires no scheduled cleanup and never
refunds credits to a different plan. Usage records include
the paid plan order ID.

## Cashfree payment recovery

Register the HTTPS endpoint `/api/payments/cashfree/webhook` in the Cashfree
Merchant Dashboard for successful payment events (`PAYMENT_SUCCESS_WEBHOOK`).
Use the existing Cashfree API secret for signature verification; the route
checks the HMAC against the raw request bytes and independently fetches the
payment details from Cashfree. Both browser verification and webhook fulfillment
use the same transaction, so repeated deliveries do not grant multiple plans.
If the gateway has not confirmed payment, the webhook returns a retryable error.

Test in sandbox with the browser closed after payment, duplicate deliveries,
invalid signatures, and a payment received while another plan is active.
Configure the production webhook separately before accepting live payments.

## Deployment checks

- Verify both gateways in their sandbox environments, including cancellations,
  delayed confirmation, duplicate fulfillment and blocked purchases before expiry.
- Review the updated pricing-related terms and refund policy.
- Existing payment gateway configuration is unchanged. No additional environment
  settings are required.
- Refunds and payment reversals still require operational review; automatic
  revocation is not part of this change.
