import { loadEnvFile } from "./config/env.js";
import { createPostgresDatabase } from "./db/database.js";
import { businessReport,validateReportPeriod,validateFeeScenario } from "./business/business-report.js";

function arg(name:string):string|undefined {
  const i=process.argv.indexOf(name);
  if(i<0)return undefined;
  const value=process.argv[i+1];
  if(!value||value.startsWith("--"))throw new Error("Missing value for "+name);
  return value;
}
async function main(){
  const from=arg("--from"),to=arg("--to");
  if(!from||!to)throw new Error("Usage: npm run report:business -- --from YYYY-MM-DD --to YYYY-MM-DD [--fee-bps N --fee-fixed-minor N]");
  const period=validateReportPeriod({from,to});
  const bps=arg("--fee-bps"),fixed=arg("--fee-fixed-minor");
  if((bps===undefined)!==(fixed===undefined))throw new Error("Specify both fee scenario parameters or neither");
  const fee=bps===undefined?undefined:validateFeeScenario({basisPoints:Number(bps),fixedMinor:Number(fixed)});
  loadEnvFile();
  // Deliberately no migrations, no PGlite repair, no payment/provider calls.
  // Prefer a dedicated reporting replica or SELECT-only database credential.
  const url=process.env.REPORT_DATABASE_URL;
  if(!url)throw new Error("REPORT_DATABASE_URL (read-only PostgreSQL credential) is required");
  const db=createPostgresDatabase(url);
  try{
    const result=await db.transaction(async tx=>{
      await tx.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
      return businessReport(tx,period,fee);
    });
    console.log(JSON.stringify(result,null,2));
  }finally{await db.close();}
}
void main().catch(error=>{console.error("[business-report]",error instanceof Error?error.message:"report failed");process.exitCode=1;});
