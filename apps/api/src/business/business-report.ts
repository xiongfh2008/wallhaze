import type { Sql } from "../db/database.js";

export interface ReportPeriod {from:string;to:string}
export interface FeeScenario {basisPoints:number;fixedMinor:number}

function utcDay(value:string):boolean {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
  const date=new Date(value+"T00:00:00Z");
  return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;
}
export function validateReportPeriod(period:ReportPeriod):ReportPeriod {
  if(!utcDay(period.from)||!utcDay(period.to)||period.from>=period.to)throw new Error("Use valid UTC dates with --from earlier than --to (exclusive)");
  if((Date.parse(period.to)-Date.parse(period.from))/86400000>366)throw new Error("Maximum report range is 366 days");
  return period;
}
function integer(value:unknown):number {
  const result=Number(value);
  if(!Number.isSafeInteger(result)||result<0)throw new Error("Invalid or unsafe report aggregate");
  return result;
}
export function validateFeeScenario(fee:FeeScenario):FeeScenario {
  if(!Number.isSafeInteger(fee.basisPoints)||fee.basisPoints<0||fee.basisPoints>10000||!Number.isSafeInteger(fee.fixedMinor)||fee.fixedMinor<0)throw new Error("Invalid fee scenario");
  return fee;
}

/** Aggregate-only report. The caller supplies a repeatable-read, read-only
 * transaction in production. The ledger timestamp, not order creation or
 * latest status, determines when a payment/refund was applied locally.
 */
export async function businessReport(db:Sql,period:ReportPeriod,fee?:FeeScenario) {
  validateReportPeriod(period);
  if(fee)validateFeeScenario(fee);
  const params=[period.from,period.to];
  const paymentEvents=`
    SELECT l.user_id,l.reason,l.amount,l.idempotency_key,o.id AS order_id,o.provider,o.currency,o.amount_minor,o.credits
    FROM credit_ledger l LEFT JOIN payment_orders o
      ON o.user_id=l.user_id AND l.idempotency_key=(CASE WHEN l.reason='purchase' THEN 'order:' ELSE 'refund:' END)||o.id
    WHERE l.reason IN ('purchase','refund') AND l.created_at >= ($1::date::timestamp AT TIME ZONE 'UTC') AND l.created_at < ($2::date::timestamp AT TIME ZONE 'UTC')
  `;
  const paymentRows=(await db.query(`WITH events AS (${paymentEvents})
    SELECT provider,currency,
      COUNT(*) FILTER(WHERE reason='purchase') AS purchases,
      COALESCE(SUM(amount_minor) FILTER(WHERE reason='purchase'),0) AS gross,
      COUNT(*) FILTER(WHERE reason='refund') AS refunds,
      COALESCE(SUM(amount_minor) FILTER(WHERE reason='refund'),0) AS refunded
    FROM events WHERE order_id IS NOT NULL AND amount=credits AND provider='waffo'
    GROUP BY provider,currency ORDER BY provider,currency`,params)).rows;
  const payments=paymentRows.map(row=>{
    const grossMinor=integer(row.gross),refundedMinor=integer(row.refunded);
    return {provider:String(row.provider),currency:String(row.currency),purchaseCount:integer(row.purchases),grossMinor,refundCount:integer(row.refunds),refundedMinor,netCollectedMinor:grossMinor-refundedMinor};
  });
  const dailyPayments=(await db.query(`WITH events AS (
    SELECT (l.created_at AT TIME ZONE 'UTC')::date::text AS day,l.reason,o.currency,o.amount_minor
    FROM credit_ledger l JOIN payment_orders o ON o.user_id=l.user_id AND l.idempotency_key=(CASE WHEN l.reason='purchase' THEN 'order:' ELSE 'refund:' END)||o.id
    WHERE l.reason IN ('purchase','refund') AND l.amount=o.credits AND o.provider='waffo'
      AND l.created_at >= ($1::date::timestamp AT TIME ZONE 'UTC') AND l.created_at < ($2::date::timestamp AT TIME ZONE 'UTC')
  )
  SELECT day,currency,COUNT(*) FILTER(WHERE reason='purchase') AS purchases,
    COALESCE(SUM(amount_minor) FILTER(WHERE reason='purchase'),0) AS gross,
    COUNT(*) FILTER(WHERE reason='refund') AS refunds,
    COALESCE(SUM(amount_minor) FILTER(WHERE reason='refund'),0) AS refunded
  FROM events GROUP BY day,currency ORDER BY day,currency`,params)).rows.map(row=>{
    const grossMinor=integer(row.gross),refundedMinor=integer(row.refunded);
    return {day:String(row.day),currency:String(row.currency),purchaseCount:integer(row.purchases),grossMinor,refundCount:integer(row.refunds),refundedMinor,netCollectedMinor:grossMinor-refundedMinor};
  });
  const paymentQuality=(await db.query(`WITH events AS (${paymentEvents})
    SELECT COUNT(*) FILTER(WHERE order_id IS NULL OR amount<>credits) AS unmatched,
      COUNT(*) FILTER(WHERE order_id IS NOT NULL AND provider='mock') AS excluded_mock,
      COUNT(*) FILTER(WHERE order_id IS NOT NULL AND provider NOT IN ('waffo','mock')) AS excluded_other
    FROM events`,params)).rows[0];
  // A purchase is a matched Waffo credit event. Only look back for users
  // active in the selected period. Do not expose account or payment IDs.
  const buyers=(await db.query(`WITH events AS (${paymentEvents}), active AS (
    SELECT user_id,COUNT(*) AS purchases FROM events
    WHERE reason='purchase' AND provider='waffo' AND amount=credits AND order_id IS NOT NULL
    GROUP BY user_id
  ), cohorts AS (
    SELECT a.purchases, EXISTS (
      SELECT 1 FROM credit_ledger l JOIN payment_orders o
        ON o.user_id=l.user_id AND l.idempotency_key='order:'||o.id
      WHERE l.user_id=a.user_id AND l.reason='purchase' AND l.amount=o.credits AND o.provider='waffo'
        AND l.created_at < ($1::date::timestamp AT TIME ZONE 'UTC')
    ) AS prior_purchase FROM active a
  ) SELECT COUNT(*) AS buyers,
      COUNT(*) FILTER(WHERE NOT prior_purchase) AS first_time,
      COUNT(*) FILTER(WHERE prior_purchase) AS returning,
      COUNT(*) FILTER(WHERE prior_purchase OR purchases>1) AS repeat_buyers,
      COALESCE(SUM(purchases),0)-COUNT(*) FILTER(WHERE NOT prior_purchase) AS repeat_orders
    FROM cohorts`,params)).rows[0];
  const purchaseCohorts={
    buyers:integer(buyers.buyers), firstTimeBuyers:integer(buyers.first_time),
    returningBuyers:integer(buyers.returning), repeatBuyers:integer(buyers.repeat_buyers),
    repeatOrders:integer(buyers.repeat_orders),
  };
  const jobs=(await db.query(`SELECT media_type,generation_mode,status,
    COALESCE(request->>'_mock','false')='true' AS mock,COUNT(*) AS count
    FROM generation_jobs WHERE created_at >= ($1::date::timestamp AT TIME ZONE 'UTC') AND created_at < ($2::date::timestamp AT TIME ZONE 'UTC')
    GROUP BY media_type,generation_mode,status,mock ORDER BY media_type,generation_mode,status,mock`,params)).rows.map(row=>({mediaType:String(row.media_type),mode:String(row.generation_mode),status:String(row.status),mock:row.mock===true,count:integer(row.count)}));
  const captures=(await db.query(`SELECT j.media_type,j.generation_mode,COUNT(*) AS jobs,
    COALESCE(SUM(l.amount),0) AS credits,
    COALESCE(SUM(r.welcome_amount),0) AS welcome,
    COALESCE(SUM(j.cost_micros),0) AS cost_bound
    FROM credit_ledger l JOIN generation_jobs j ON l.idempotency_key='capture:'||j.id AND j.user_id=l.user_id
    JOIN credit_reservations r ON r.job_id=j.id AND r.user_id=l.user_id AND r.status='captured'
    WHERE l.reason='generation.captured' AND l.amount=r.amount AND COALESCE(j.request->>'_mock','false')<>'true'
      AND l.created_at >= ($1::date::timestamp AT TIME ZONE 'UTC') AND l.created_at < ($2::date::timestamp AT TIME ZONE 'UTC')
    GROUP BY j.media_type,j.generation_mode ORDER BY j.media_type,j.generation_mode`,params)).rows.map(row=>{
      const credits=integer(row.credits),welcomeCredits=integer(row.welcome);
      return {mediaType:String(row.media_type),mode:String(row.generation_mode),jobs:integer(row.jobs),credits,welcomeCredits,nonPromotionalCredits:credits-welcomeCredits,successfulCostBoundMicros:integer(row.cost_bound)};
    });
  const budget=(await db.query(`SELECT COALESCE(SUM(spent),0) AS spent,COALESCE(SUM(reserved),0) AS reserved
    FROM generation_budgets WHERE scope='user' AND day >= $1::date AND day < $2::date`,params)).rows[0];
  const promo=(await db.query(`SELECT COUNT(*) AS accounts,COALESCE(SUM(credits),0) AS issued
    FROM welcome_credit_grants WHERE granted_at >= ($1::date::timestamp AT TIME ZONE 'UTC') AND granted_at < ($2::date::timestamp AT TIME ZONE 'UTC')`,params)).rows[0];
  const expired=(await db.query(`SELECT COALESCE(SUM(amount),0) AS expired FROM credit_ledger
    WHERE reason='welcome.expired' AND created_at >= ($1::date::timestamp AT TIME ZONE 'UTC') AND created_at < ($2::date::timestamp AT TIME ZONE 'UTC')`,params)).rows[0];
  const review=(await db.query("SELECT COUNT(*) AS count FROM payment_webhook_events WHERE provider='waffo' AND status='manual_review'")).rows[0];
  const recordedBudgetSpentMicros=integer(budget.spent);
  const successfulCostBoundMicros=captures.reduce((sum,row)=>sum+row.successfulCostBoundMicros,0);
  if(!Number.isSafeInteger(successfulCostBoundMicros))throw new Error("Unsafe cost total");
  // A user-entered fee assumption, never a settlement fee. USD only. Use
  // integer arithmetic and round up on the aggregate, not per-order invoices.
  const usd=payments.find(row=>row.currency==="USD");
  let scenario:null|{currency:"USD";basisPoints:number;fixedMinor:number;estimatedFeeMinor:number;netCollectedLessEstimatedFeesMinor:number}=null;
  if(fee&&usd){
    const estimate=(BigInt(usd.grossMinor)*BigInt(fee.basisPoints)+9999n)/10000n+BigInt(usd.purchaseCount)*BigInt(fee.fixedMinor);
    const estimatedFeeMinor=integer(estimate);
    scenario={currency:"USD",...fee,estimatedFeeMinor,netCollectedLessEstimatedFeesMinor:usd.netCollectedMinor-estimatedFeeMinor};
  }
  return {
    period:{...period,endExclusive:true,timezone:"UTC"},
    payments, dailyPayments, purchaseCohorts, paymentQuality:{unmatchedLedgerEvents:integer(paymentQuality.unmatched),excludedMockEvents:integer(paymentQuality.excluded_mock),excludedOtherProviderEvents:integer(paymentQuality.excluded_other),outstandingManualReviewEventsAllTime:integer(review.count)},
    jobsCreated:jobs, capturedGenerations:captures,
    aiCosts:{currency:"USD",successfulCostBoundMicros,recordedBudgetSpentMicros,recordedBudgetReservedMicros:integer(budget.reserved),actualProviderInvoiceMicros:null},
    welcomeCredits:{accounts:integer(promo.accounts),issued:integer(promo.issued),expired:integer(expired.expired),captured:captures.reduce((sum,row)=>sum+row.welcomeCredits,0)},
    feeScenario:scenario,actualPaymentFeeMinor:null,actualProfitMinor:null,
    limitations:["Buyer cohorts count posted Waffo purchases across currencies. A later refund is a separate event. A first-time buyer can repeat in the same period.","Payment values are locally applied order subtotals, not processor settlements or recognized revenue; excludes mock, unprocessed refunds, taxes and unresolved disputes.","No currency conversion; amounts remain in each currency's minor units.","Job creation cohort statuses are current at query time, not historical as-of period end.","Capture costs are configured bounds, not invoices. Budget spent is a separate accounting estimate including possibly billed failures; do not add these cost measures. Budget accounting may have historical cross-day gaps.","Actual margin requires reconciled PSP and AI provider statements, taxes, infrastructure and other expenses. Fee scenario is illustrative, not a profit figure."]
  };
}
