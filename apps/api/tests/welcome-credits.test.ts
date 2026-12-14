import { beforeEach, afterEach, describe, expect, it } from "vitest";
import { createMemoryDatabase, type Database } from "../src/db/database.js";
import { migrate } from "../src/db/migrate.js";
import { AuthService } from "../src/business/auth.js";
import { welcomePolicy, grantWelcomeCredits } from "../src/business/welcome-credits.js";
import type { OAuthIdentity } from "../src/business/oauth.js";

const policy={amount:3,dailyLimit:6,totalLimit:9};
const identity=(i:number):OAuthIdentity=>({provider:"google",subject:"test-subject-"+i,email:"user"+i+"@example.test",emailVerified:true,displayName:null});
let db:Database;
beforeEach(async()=>{db=await createMemoryDatabase();await migrate(db);});
afterEach(async()=>{await db?.close();});
const balance=async(id:string)=>Number((await db.query("SELECT balance FROM credit_wallets WHERE user_id=$1",[id])).rows[0].balance);
describe("welcome pilot",()=>{
  it("requires explicit configuration and independent cost caps",()=>{
    const input={enabled:true,studioOpen:true,...policy,platformCostLimit:1000,userCostLimit:100};
    expect(welcomePolicy(input)).toEqual(policy);
    for(const patch of [{enabled:false},{studioOpen:false},{amount:0},{dailyLimit:2},{totalLimit:5},{platformCostLimit:undefined},{userCostLimit:0}]) expect(welcomePolicy({...input,...patch})).toBeNull();
  });
  it("defaults closed and never grants to unverified password signup",async()=>{
    const disabled=await new AuthService(db).signInWithOAuth(identity(1));
    const auth=new AuthService(db,policy);
    const password=await auth.signUp("password@example.test","long-example-password","1");
    expect(await balance(disabled.session.user.id)).toBe(0);
    expect(await balance(password.session.user.id)).toBe(0);
    await expect(auth.signInWithOAuth({...identity(2),emailVerified:false})).rejects.toMatchObject({code:"UNAUTHENTICATED"});
  });
  it("issues once, stays within UTC daily and lifetime budgets, preserves login when exhausted",async()=>{
    const auth=new AuthService(db,policy);
    const results=await Promise.all([1,2,3].map(i=>auth.signInWithOAuth(identity(i))));
    const balances=await Promise.all(results.map(r=>balance(r.session.user.id)));
    expect(balances.sort((a,b)=>a-b)).toEqual([0,3,3]);
    await auth.signInWithOAuth(identity(1));
    expect(Number((await db.query("SELECT SUM(credits) AS n FROM welcome_credit_grants")).rows[0].n)).toBe(6);
    await db.query("UPDATE welcome_credit_grants SET granted_at=now()-interval '2 days'");
    const next=await auth.signInWithOAuth(identity(4));
    const final=await auth.signInWithOAuth(identity(5));
    expect(await balance(next.session.user.id)).toBe(3);
    expect(await balance(final.session.user.id)).toBe(0);
    expect(Number((await db.query("SELECT SUM(amount) AS n FROM credit_ledger WHERE idempotency_key='welcome:v1'")).rows[0].n)).toBe(9);
    expect(await db.transaction(tx=>grantWelcomeCredits(tx,next.session.user.id,identity(4).subject,policy))).toBe(false);
  });
});
