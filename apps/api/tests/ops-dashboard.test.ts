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
  expect(html.body).toContain("WallHaze 运营管理");expect(html.body).not.toContain("admin@example.test");expect(html.body).not.toContain("<script");
  const json=await a.inject({url:"/ops/report.json?from=2026-01-01&to=2026-02-01",headers:cookie(admin.token)});
  expect(json.statusCode).toBe(200);expect(json.json()).toMatchObject({payments:[],dailyPayments:[],actualProfitMinor:null});
  expect((await a.inject({url:"/ops/report.json?from=2026-02-30&to=2026-03-01",headers:cookie(admin.token)})).statusCode).toBe(400);
  await db.query("UPDATE users SET status='suspended' WHERE id=$1",[admin.id]);
  expect((await a.inject({url:"/ops/dashboard",headers:cookie(admin.token)})).statusCode).toBe(401);
});
