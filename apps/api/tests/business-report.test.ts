import {beforeEach,afterEach,expect,it} from "vitest";
import {createMemoryDatabase,type Database} from "../src/db/database.js";
import {migrate} from "../src/db/migrate.js";
import {businessReport,validateReportPeriod,validateFeeScenario} from "../src/business/business-report.js";
let db:Database;
beforeEach(async()=>{db=await createMemoryDatabase();await migrate(db);await db.query("INSERT INTO users(id,email,password_hash) VALUES('u','u@example.test','x')");});
afterEach(async()=>{await db.close();});
const period={from:"2026-01-01",to:"2026-02-01"};
it("validates dates and fee assumptions",()=>{
  expect(()=>validateReportPeriod({from:"2026-02-30",to:"2026-03-01"})).toThrow();
  expect(()=>validateReportPeriod({from:"2026-02-01",to:"2026-02-01"})).toThrow();
  expect(()=>validateFeeScenario({basisPoints:-1,fixedMinor:50})).toThrow();
});
it("keeps an empty report honest",async()=>{
  const r=await businessReport(db,period);
  expect(r.purchaseCohorts).toEqual({buyers:0,firstTimeBuyers:0,returningBuyers:0,repeatBuyers:0,repeatOrders:0});
  expect(r.payments).toEqual([]);expect(r.actualProfitMinor).toBeNull();
  expect(r.aiCosts).toMatchObject({successfulCostBoundMicros:0,recordedBudgetSpentMicros:0,actualProviderInvoiceMicros:null});
});
it("reports settled ledger events by their own date, not current order status or creation",async()=>{
  const packageId=(await db.query("SELECT id FROM credit_packages LIMIT 1")).rows[0].id;
  for(const [id,provider,currency,minor,status] of [["a","waffo","USD",1000,"refunded"],["b","waffo","EUR",600,"paid"],["m","mock","USD",9999,"paid"],["c","waffo","USD",500,"refunded"]]){
    await db.query("INSERT INTO payment_orders(id,user_id,package_id,provider,amount_minor,currency,credits,idempotency_key,status,created_at) VALUES($1,'u',$2,$3,$4,$5,10,$1,$6,'2025-12-01')",[id,packageId,provider,minor,currency,status]);
  }
  for(const [id,key,reason,date] of [["1","order:a","purchase","2026-01-02"],["2","refund:a","refund","2026-02-01"],["3","order:b","purchase","2026-01-03"],["4","order:m","purchase","2026-01-04"],["5","order:c","purchase","2025-12-31"],["6","refund:c","refund","2026-01-04"],["7","missing","purchase","2026-01-04"]]){
    await db.query("INSERT INTO credit_ledger(id,user_id,idempotency_key,reason,amount,balance_delta,reserved_delta,debt_delta,created_at) VALUES($1,'u',$2,$3,10,10,0,0,$4::timestamptz)",[id,key,reason,date+"T00:00:00Z"]);
  }
  await db.query("SET TIME ZONE 'America/Los_Angeles'");
  const r=await businessReport(db,period,{basisPoints:390,fixedMinor:50});
  expect(r.purchaseCohorts).toEqual({buyers:1,firstTimeBuyers:0,returningBuyers:1,repeatBuyers:1,repeatOrders:2});
  expect(r.payments).toEqual([
    {provider:"waffo",currency:"EUR",purchaseCount:1,grossMinor:600,refundCount:0,refundedMinor:0,netCollectedMinor:600},
    {provider:"waffo",currency:"USD",purchaseCount:1,grossMinor:1000,refundCount:1,refundedMinor:500,netCollectedMinor:500}
  ]);
  expect(r.dailyPayments).toEqual([
    {day:"2026-01-02",currency:"USD",purchaseCount:1,grossMinor:1000,refundCount:0,refundedMinor:0,netCollectedMinor:1000},
    {day:"2026-01-03",currency:"EUR",purchaseCount:1,grossMinor:600,refundCount:0,refundedMinor:0,netCollectedMinor:600},
    {day:"2026-01-04",currency:"USD",purchaseCount:0,grossMinor:0,refundCount:1,refundedMinor:500,netCollectedMinor:-500}
  ]);
  expect(r.paymentQuality).toMatchObject({unmatchedLedgerEvents:1,excludedMockEvents:1});
  expect(r.feeScenario).toMatchObject({estimatedFeeMinor:89,netCollectedLessEstimatedFeesMinor:411});
  expect(r.actualProfitMinor).toBeNull();
});
it("counts captured live image credits separately from welcome credits and recorded budget",async()=>{
  await db.query("INSERT INTO generation_jobs(id,user_id,request,idempotency_key,credits,cost_micros,status,created_at) VALUES('j','u','{}','j',10,50000,'succeeded','2026-01-03')");
  await db.query("INSERT INTO credit_reservations(job_id,user_id,amount,status,welcome_amount) VALUES('j','u',10,'captured',3)");
  await db.query("INSERT INTO credit_ledger(id,user_id,idempotency_key,reason,amount,balance_delta,reserved_delta,debt_delta,created_at) VALUES('l','u','capture:j','generation.captured',10,-10,-10,0,'2026-01-04T00:00:00Z')");
  await db.query("INSERT INTO generation_budgets(day,scope,scope_id,reserved,spent) VALUES('2026-01-04','user','u',0,75000),('2026-01-04','platform','global',0,75000)");
  const r=await businessReport(db,period);
  expect(r.capturedGenerations).toEqual([{mediaType:"image",mode:"text_to_image",jobs:1,credits:10,welcomeCredits:3,nonPromotionalCredits:7,successfulCostBoundMicros:50000}]);
  expect(r.aiCosts).toMatchObject({successfulCostBoundMicros:50000,recordedBudgetSpentMicros:75000});
});

it("counts first purchasers and repeat orders across currencies without treating mocks or invalid joins as purchases",async()=>{
  const pkg=(await db.query("SELECT id FROM credit_packages LIMIT 1")).rows[0].id;
  await db.query("INSERT INTO users(id,email,password_hash) VALUES('v','v@example.test','x')");
  for(const [id,user,provider,currency,amount,at] of [
    ["demo","u","mock","USD",10,"2025-12-20"],["wrong","u","waffo","USD",8,"2025-12-21"],
    ["first","u","waffo","EUR",10,"2026-01-01"],["again","u","waffo","USD",10,"2026-01-01"],
    ["other","v","waffo","USD",10,"2026-01-04"],["future","v","waffo","USD",10,"2026-02-01"],
  ] as const){
    await db.query(`INSERT INTO payment_orders(id,user_id,package_id,provider,amount_minor,currency,credits,idempotency_key,status)
      VALUES($1,$2,$3,$4,200,$5,10,$1,'paid')`,[id,user,pkg,provider,currency]);
    await db.query(`INSERT INTO credit_ledger(id,user_id,idempotency_key,reason,amount,balance_delta,reserved_delta,debt_delta,created_at)
      VALUES($1,$2,$3,'purchase',$4,$4,0,0,$5::timestamptz)`,[id,user,"order:"+id,amount,at+"T00:00:00Z"]);
  }
  const r=await businessReport(db,period);
  expect(r.purchaseCohorts).toEqual({buyers:2,firstTimeBuyers:2,returningBuyers:0,repeatBuyers:1,repeatOrders:1});
  const next=await businessReport(db,{from:"2026-02-01",to:"2026-03-01"});
  expect(next.purchaseCohorts).toEqual({buyers:1,firstTimeBuyers:0,returningBuyers:1,repeatBuyers:1,repeatOrders:1});
});
