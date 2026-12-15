import {afterEach,beforeEach,expect,it} from "vitest";
import {buildApp} from "../src/app.js";
import {createMemoryDatabase,type Database} from "../src/db/database.js";
import {migrate} from "../src/db/migrate.js";
import {AuthService} from "../src/business/auth.js";
import {parseOpsUserIds} from "../src/business/ops-dashboard.js";
let db:Database;
let app:Awaited<ReturnType<typeof buildApp>>["app"]|undefined;
let admin:{id:string;token:string},normal:{id:string;token:string};
beforeEach(async()=>{
  db=await createMemoryDatabase();await migrate(db);
  const auth=new AuthService(db);
  const a=await auth.signUp("admin@example.test","test-password-long","127.0.0.1");
  const b=await auth.signUp("normal@example.test","test-password-long","127.0.0.2");
  admin={id:a.session.user.id,token:a.token};normal={id:b.session.user.id,token:b.token};
});
afterEach(async()=>{await app?.close();app=undefined;await db?.close();});
async function boot(enabled:string,ids:string){
  app=(await buildApp({env:{NODE_ENV:"test",OPS_DASHBOARD_ENABLED:enabled,OPS_DASHBOARD_USER_IDS:ids,PAYMENT_MOCK_SECRET:"test-secret"},database:db,paymentSecret:"test-secret"})).app;
  return app;
}
const cookie=(token:string)=>({cookie:"wh_session="+encodeURIComponent(token)});
it("fails closed for malformed allowlists",()=>{
  expect(parseOpsUserIds("admin@example.test").size).toBe(0);
  expect(parseOpsUserIds(admin.id+",*").size).toBe(0);
  expect(parseOpsUserIds(admin.id).has(admin.id)).toBe(true);
});
it("does not register routes by default",async()=>{
  const a=await boot("0",admin.id);
  for(const url of ["/ops/dashboard","/ops/report.json"]) expect((await a.inject({url,headers:cookie(admin.token)})).statusCode).toBe(404);
});
it("requires an authenticated allowlisted user for both HTML and JSON",async()=>{
  const a=await boot("1",admin.id);
  for(const url of ["/ops/dashboard","/ops/report.json"]){
    const anonymous=await a.inject({url});
    expect(anonymous.statusCode).toBe(401);
    expect(anonymous.headers["cache-control"]).toContain("no-store");
    const denied=await a.inject({url,headers:cookie(normal.token)});
    expect(denied.statusCode).toBe(403);
    expect(denied.headers["cache-control"]).toContain("no-store");
  }
  const html=await a.inject({url:"/ops/dashboard?from=2026-01-01&to=2026-02-01",headers:cookie(admin.token)});
  expect(html.statusCode).toBe(200);expect(html.headers["content-type"]).toContain("text/html");
  expect(html.headers["content-security-policy"]).toContain("default-src 'none'");
  expect(html.headers["x-robots-tag"]).toContain("noindex");
  expect(html.body).toContain("首购与复购");expect(html.body).toContain("WallHaze 运营管理");expect(html.body).not.toContain("admin@example.test");expect(html.body).not.toContain("<script");
  const json=await a.inject({url:"/ops/report.json?from=2026-01-01&to=2026-02-01",headers:cookie(admin.token)});
  expect(json.statusCode).toBe(200);expect(json.json()).toMatchObject({payments:[],dailyPayments:[],actualProfitMinor:null});
  expect((await a.inject({url:"/ops/report.json?from=2026-02-30&to=2026-03-01",headers:cookie(admin.token)})).statusCode).toBe(400);
  await db.query("UPDATE users SET status='suspended' WHERE id=$1",[admin.id]);
  expect((await a.inject({url:"/ops/dashboard",headers:cookie(admin.token)})).statusCode).toBe(401);
});

it("guards record routes, limits fields, and supports exact linked searches",async()=>{
 const a=await boot("1",admin.id);
 const headers=cookie(admin.token);
 for(const kind of ["users","wallets","ledger","orders","jobs"]){
   const url="/ops/records/"+kind;
   expect((await a.inject({url})).statusCode).toBe(401);
   expect((await a.inject({url,headers:cookie(normal.token)})).statusCode).toBe(403);
   const res=await a.inject({url,headers});
   expect(res.statusCode).toBe(200);
   expect(res.headers["cache-control"]).toContain("no-store");
   expect(res.body).not.toContain("admin@example.test");
   expect(res.body).not.toContain("normal@example.test");
   expect(res.body).not.toContain("<script");
 }
 const users=await a.inject({url:"/ops/records/users?id="+normal.id,headers});
 expect(users.body).toContain(normal.id);expect(users.body).not.toContain(admin.id);
 expect(users.body).toContain("/ops/records/ledger?userId="+normal.id);
 expect((await a.inject({url:"/ops/records/users?page=0",headers})).statusCode).toBe(400);
 expect((await a.inject({url:"/ops/records/orders?status=unknown",headers})).statusCode).toBe(400);
 expect((await a.inject({url:"/ops/records/not-real",headers})).statusCode).toBe(404);
 expect((await a.inject({method:"POST",url:"/ops/records/users",headers})).statusCode).toBe(404);
});
it("paginates records and escapes persisted data",async()=>{
 const a=await boot("1",admin.id);
 for(let i=0;i<31;i++)await db.query("INSERT INTO users(id,email,password_hash,locale) VALUES($1,$2,'not-a-real-hash',$3)",["page-"+i,"page-"+i+"@example.test",i===30?"<script>evil</script>":"en"]);
 const headers=cookie(admin.token);
 const first=await a.inject({url:"/ops/records/users",headers});
 expect(first.statusCode).toBe(200);expect(first.body).toContain("本页 30 条");expect(first.body).toContain("下一页");
 expect(first.body).not.toContain("<script>evil");expect(first.body).not.toContain("not-a-real-hash");
 const second=await a.inject({url:"/ops/records/users?page=2",headers});
 expect(second.statusCode).toBe(200);expect(second.body).toContain("本页 3 条");expect(second.body).toContain("上一页");expect(second.body).not.toContain("下一页");
});

it("shows only safe order and job fields and preserves the ledger",async()=>{
 const a=await boot("1",admin.id);
 const pkg=(await db.query("SELECT id FROM credit_packages LIMIT 1")).rows[0].id;
 await db.query("INSERT INTO payment_orders(id,user_id,package_id,provider,provider_checkout_id,provider_checkout_url,amount_minor,currency,credits,idempotency_key,status) VALUES('order-1',$1,$2,'waffo','private-checkout','https://private.example/secret',999,'USD',100,'private-idempotency','paid')",[normal.id,pkg]);
 await db.query("INSERT INTO generation_jobs(id,user_id,request,idempotency_key,credits,cost_micros,status) VALUES('job-1',$1,$2::jsonb,'private-job-key',10,50000,'failed')",[normal.id,JSON.stringify({prompt:"private-prompt",refImage:"private-image"})]);
 const headers=cookie(admin.token);
 const orders=await a.inject({url:"/ops/records/orders?userId="+normal.id+"&status=paid",headers});
 expect(orders.statusCode).toBe(200);expect(orders.body).toContain("order-1");expect(orders.body).not.toContain("private-checkout");expect(orders.body).not.toContain("private.example");expect(orders.body).not.toContain("private-idempotency");
 const jobs=await a.inject({url:"/ops/records/jobs?id=job-1",headers});
 expect(jobs.statusCode).toBe(200);expect(jobs.body).toContain("job-1");expect(jobs.body).not.toContain("private-prompt");expect(jobs.body).not.toContain("private-image");expect(jobs.body).not.toContain("private-job-key");
 expect((await db.query("SELECT COUNT(*)::int AS n FROM credit_ledger")).rows[0].n).toBe(0);
});
