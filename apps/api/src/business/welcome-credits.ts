import { createHash } from "node:crypto";
import type { Sql } from "../db/database.js";
import { creditWelcome } from "./wallet.js";

export interface WelcomeCreditPolicy {
  amount: number;
  dailyLimit: number;
  totalLimit: number;
  validDays: number;
}

/** No grant unless every independent safety control is explicitly configured. */
export function welcomePolicy(input: {
  enabled: boolean; studioOpen: boolean; amount?: number; dailyLimit?: number;
  totalLimit?: number; validDays?: number; platformCostLimit?: number; userCostLimit?: number;
}): WelcomeCreditPolicy | null {
  const {amount,dailyLimit,totalLimit,validDays,platformCostLimit,userCostLimit}=input;
  const positive=(v:number|undefined):v is number=>typeof v==="number" && Number.isSafeInteger(v) && v>0 && v<=2147483647;
  if (!input.enabled || !input.studioOpen || !positive(amount) || !positive(dailyLimit) || !positive(totalLimit)
    || !positive(validDays) || validDays>90 || !positive(platformCostLimit) || !positive(userCostLimit) || amount>dailyLimit || dailyLimit>totalLimit) return null;
  return {amount,dailyLimit,totalLimit,validDays};
}

/** Called ONLY inside the new, verified Google account creation transaction.
 * Both audit row and wallet ledger are committed together. Budget counts
 * issued credits (not spend or cash), in UTC, including all historical grants.
 */
export async function grantWelcomeCredits(tx: Sql, userId: string, subject: string, policy: WelcomeCreditPolicy | null): Promise<boolean> {
  if (!policy) return false;
  const {amount,dailyLimit,totalLimit,validDays}=policy;
  if (![amount,dailyLimit,totalLimit].every(v=>Number.isSafeInteger(v)&&v>0&&v<=2147483647) || !Number.isInteger(validDays) || validDays<1 || validDays>90 || amount>dailyLimit || dailyLimit>totalLimit || !subject) return false;
  const identityHash=createHash("sha256").update("google:"+subject).digest("hex");
  const lock=await tx.query("SELECT id FROM welcome_credit_control WHERE id=1 FOR UPDATE");
  if (!lock.rows.length) return false;
  const control=(await tx.query<{paused:boolean}>("SELECT paused FROM generation_control WHERE id=1 FOR SHARE")).rows[0];
  if (!control || control.paused) return false;
  const prior=await tx.query("SELECT user_id FROM welcome_credit_grants WHERE user_id=$1 OR identity_hash=$2",[userId,identityHash]);
  if (prior.rows.length) return false;
  if (!(await welcomeBudgetAvailable(tx,policy))) return false;
  await tx.query("INSERT INTO welcome_credit_grants(user_id,identity_hash,credits) VALUES($1,$2,$3)",[userId,identityHash,amount]);
  await creditWelcome(tx,userId,amount,validDays);
  return true;
}

/** Advisory for marketing; issuance rechecks under the singleton row lock. */
export async function welcomeBudgetAvailable(tx:Sql,policy:WelcomeCreditPolicy):Promise<boolean> {
  const {amount,dailyLimit,totalLimit}=policy;
  const totals=(await tx.query<{total:string|number;today:string|number}>(
    "SELECT COALESCE(SUM(credits),0) AS total, COALESCE(SUM(credits) FILTER (WHERE granted_at >= date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'),0) AS today FROM welcome_credit_grants"
  )).rows[0];
  return !!totals && Number(totals.total)+amount<=totalLimit && Number(totals.today)+amount<=dailyLimit;
}

/** Public snapshot, not a reservation or a promise to any particular user. */
export async function publicWelcomeOffer(db:Sql,policy:WelcomeCreditPolicy|null|undefined,googleConfigured:boolean):Promise<{credits:number;validDays:number}|null> {
  if (!policy || !googleConfigured) return null;
  const control=(await db.query<{paused:boolean}>("SELECT paused FROM generation_control WHERE id=1")).rows[0];
  if (!control || control.paused || !(await welcomeBudgetAvailable(db,policy))) return null;
  return {credits:policy.amount,validDays:policy.validDays};
}
