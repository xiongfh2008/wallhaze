import { beforeEach, afterEach, describe, expect, it } from "vitest";
import { createMemoryDatabase, type Database } from "../src/db/database.js";
import { migrate } from "../src/db/migrate.js";
import { sweepExpiredWelcome } from "../src/business/maintenance.js";
import { AuthService } from "../src/business/auth.js";
import { welcomePolicy, grantWelcomeCredits, publicWelcomeOffer } from "../src/business/welcome-credits.js";
import { credit,reserve,capture,release,refund,reconcile } from "../src/business/wallet.js";
import type { OAuthIdentity } from "../src/business/oauth.js";

const policy={amount:3,dailyLimit:6,totalLimit:9,validDays:7};
const identity=(i:number):OAuthIdentity=>({provider:"google",subject:"test-subject-"+i,email:"user"+i+"@example.test",emailVerified:true,displayName:null});
let db:Database;
beforeEach(async()=>{db=await createMemoryDatabase();await migrate(db);});
afterEach(async()=>{await db?.close();});
const balance=async(id:string)=>Number((await db.query("SELECT balance FROM credit_wallets WHERE user_id=$1",[id])).rows[0].balance);
describe("welcome pilot",()=>{
  it("requires explicit configuration and independent cost caps",()=>{
    const input={enabled:true,studioOpen:true,...policy,platformCostLimit:1000,userCostLimit:100};
    expect(welcomePolicy(input)).toEqual(policy);
    for(const patch of [{enabled:false},{studioOpen:false},{amount:0},{dailyLimit:2},{totalLimit:5},{platformCostLimit:undefined},{userCostLimit:0},{validDays:0},{validDays:91}]) expect(welcomePolicy({...input,...patch})).toBeNull();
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

describe("segregated welcome credits",()=>{
  const addJob=async(user:string,id:string,media:string)=>db.query("INSERT INTO generation_jobs(id,user_id,request,idempotency_key,credits,cost_micros,media_type,generation_mode) VALUES($1,$2,'{}',$1,3,100,$3,$4)",[id,user,media,media==="video"?"text_to_video":"text_to_image"]);
  const snapshot=async(id:string)=>(await db.query("SELECT balance,reserved,welcome_balance,welcome_reserved,debt FROM credit_wallets WHERE user_id=$1",[id])).rows[0];
  it("uses welcome credits first for still images, never for videos",async()=>{
    const id=(await new AuthService(db,policy).signInWithOAuth(identity(10))).session.user.id;
    await addJob(id,"video","video");await addJob(id,"image","image");
    await expect(db.transaction(tx=>reserve(tx,id,"video",3))).rejects.toMatchObject({code:"CONFLICT"});
    await db.transaction(tx=>credit(tx,id,2,"paid","purchase"));
    await db.transaction(tx=>reserve(tx,id,"image",4));
    expect(await snapshot(id)).toMatchObject({balance:5,reserved:4,welcome_balance:3,welcome_reserved:3});
    await db.transaction(tx=>capture(tx,id,"image"));
    expect(await snapshot(id)).toMatchObject({balance:1,reserved:0,welcome_balance:0,welcome_reserved:0});
    expect((await db.transaction(tx=>reconcile(tx,id))).matches).toBe(true);
  });
  it("expires unused grants and does not resurrect an expired released hold",async()=>{
    const id=(await new AuthService(db,policy).signInWithOAuth(identity(11))).session.user.id;
    await addJob(id,"held","image");
    await db.transaction(tx=>reserve(tx,id,"held",2));
    await db.query("UPDATE credit_wallets SET welcome_expires_at=now()-interval '1 second' WHERE user_id=$1",[id]);
    await db.transaction(tx=>release(tx,id,"held"));
    await db.transaction(tx=>release(tx,id,"held"));
    expect(await snapshot(id)).toMatchObject({balance:0,reserved:0,welcome_balance:0,welcome_reserved:0});
    expect((await db.transaction(tx=>reconcile(tx,id))).matches).toBe(true);
  });
  it("settles a pre-expiry hold, and never uses welcome credits to offset a paid refund",async()=>{
    const id=(await new AuthService(db,policy).signInWithOAuth(identity(12))).session.user.id;
    await addJob(id,"held","image");
    await db.transaction(tx=>reserve(tx,id,"held",1));
    await db.transaction(tx=>credit(tx,id,2,"paid","purchase"));
    await db.transaction(tx=>refund(tx,id,3,"refund"));
    expect(await snapshot(id)).toMatchObject({balance:3,reserved:1,welcome_balance:3,welcome_reserved:1,debt:1});
    await db.query("UPDATE credit_wallets SET welcome_expires_at=now()-interval '1 second' WHERE user_id=$1",[id]);
    await db.transaction(tx=>capture(tx,id,"held"));
    expect(await snapshot(id)).toMatchObject({balance:0,reserved:0,welcome_balance:0,welcome_reserved:0,debt:1});
    expect((await db.transaction(tx=>reconcile(tx,id))).matches).toBe(true);
  });
});

describe("welcome offer and maintenance",()=>{
  it("advertises only an open offer with budget left, without reserving anything",async()=>{
    expect(await publicWelcomeOffer(db,null,true)).toBeNull();
    expect(await publicWelcomeOffer(db,policy,false)).toBeNull();
    expect(await publicWelcomeOffer(db,policy,true)).toEqual({credits:3,validDays:7});
    const auth=new AuthService(db,policy);
    await auth.signInWithOAuth(identity(20));await auth.signInWithOAuth(identity(21));
    expect(await publicWelcomeOffer(db,policy,true)).toBeNull();
    await db.query("UPDATE welcome_credit_grants SET granted_at=now()-interval '2 days'");
    expect(await publicWelcomeOffer(db,policy,true)).not.toBeNull();
    await db.query("UPDATE generation_control SET paused=true WHERE id=1");
    expect(await publicWelcomeOffer(db,policy,true)).toBeNull();
    const paused=await auth.signInWithOAuth(identity(23));
    expect(await balance(paused.session.user.id)).toBe(0);
  });
  it("posts expired unheld credits once and preserves paid balances and held jobs",async()=>{
    const id=(await new AuthService(db,policy).signInWithOAuth(identity(22))).session.user.id;
    await db.transaction(tx=>credit(tx,id,4,"paid","purchase"));
    await db.query("INSERT INTO generation_jobs(id,user_id,request,idempotency_key,credits,cost_micros) VALUES('hold',$1,'{}','hold',1,100)",[id]);
    await db.transaction(tx=>reserve(tx,id,"hold",1));
    await db.query("UPDATE credit_wallets SET welcome_expires_at=now()-interval '1 second' WHERE user_id=$1",[id]);
    expect(await sweepExpiredWelcome(db)).toEqual({wallets:1,credits:2});
    expect(await sweepExpiredWelcome(db)).toEqual({wallets:0,credits:0});
    expect((await db.query("SELECT balance,reserved,welcome_balance FROM credit_wallets WHERE user_id=$1",[id])).rows[0]).toMatchObject({balance:5,reserved:1,welcome_balance:1});
    await db.transaction(tx=>release(tx,id,"hold"));
    expect(await balance(id)).toBe(4);
    expect((await db.transaction(tx=>reconcile(tx,id))).matches).toBe(true);
  });
});
