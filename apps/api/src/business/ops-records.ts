import type {Sql} from "../db/database.js";
import {AppError} from "../errors/app-error.js";

export const PAGE_SIZE=30;
export type RecordKind="users"|"wallets"|"ledger"|"orders"|"jobs";
const choices={
  users:["active","suspended","deletion_requested"],
  wallets:[],
  ledger:["purchase","refund","generation.captured","generation.reserved","generation.released","generation.mock","welcome.granted","welcome.expired","ops.grant"],
  orders:["pending","paid","failed","canceled","refunded","disputed"],
  jobs:["queued","running","succeeded","failed"]
} satisfies Record<RecordKind,string[]>;
export const RECORD_LABELS:Record<RecordKind,string>={users:"用户管理",wallets:"积分余额",ledger:"积分流水",orders:"支付订单",jobs:"AI 创作订单"};
export function isRecordKind(value:unknown):value is RecordKind{
  return typeof value==="string"&&Object.hasOwn(RECORD_LABELS,value);
}
export interface RecordFilter{page:number;userId:string;status:string;id:string}
export function parseRecordFilter(kind:RecordKind,raw:unknown):RecordFilter{
  const q=(raw??{}) as Record<string,unknown>;
  function field(key:string){const v=q[key];if(v===undefined)return "";if(typeof v!=="string")throw new AppError("VALIDATION_ERROR","Invalid record filter");return v;}
  const p=field("page"),userId=field("userId"),status=field("status"),id=field("id");
  const page=p===""?1:Number(p);
  if((p!==""&&!/^\d{1,4}$/.test(p))||!Number.isSafeInteger(page)||page<1||page>1000||[id,userId].some(x=>x!==""&&!/^[A-Za-z0-9_-]{1,100}$/.test(x))||(status&&!choices[kind].includes(status))||(kind==="wallets"&&id)||(kind==="users"&&userId))throw new AppError("VALIDATION_ERROR","Invalid record filter");
  return {page,userId,status,id};
}
export function recordStatuses(kind:RecordKind):readonly string[]{return choices[kind];}
type Spec={headers:string[];sql:string;userColumn:string;idColumn:string;statusColumn:string;sort:string;fields:string[]};
const specs:Record<RecordKind,Spec>={
 users:{headers:["用户 ID","账号状态","语言","注册时间（UTC）","Google 已绑定","密码已设置"],sql:`SELECT u.id,u.status,u.locale,u.created_at,
 EXISTS(SELECT 1 FROM auth_accounts a WHERE a.user_id=u.id AND a.provider='google') AS google,
 EXISTS(SELECT 1 FROM auth_accounts a WHERE a.user_id=u.id AND a.provider='password') AS password
 FROM users u`,userColumn:"u.id",idColumn:"u.id",statusColumn:"u.status",sort:"u.created_at DESC,u.id DESC",fields:["id","status","locale","created_at","google","password"]},
 wallets:{headers:["用户 ID","账面余额","冻结积分","可用体验积分","可用非赠送积分","债务","体验积分到期（UTC）"],sql:`SELECT w.user_id,w.balance,w.reserved,w.debt,w.welcome_expires_at,
 CASE WHEN w.welcome_expires_at>now() THEN w.welcome_balance-w.welcome_reserved ELSE 0 END AS welcome_available,
 w.balance-w.reserved-(w.welcome_balance-w.welcome_reserved) AS paid_available FROM credit_wallets w`,userColumn:"w.user_id",idColumn:"w.user_id",statusColumn:"",sort:"w.updated_at DESC,w.user_id DESC",fields:["user_id","balance","reserved","welcome_available","paid_available","debt","welcome_expires_at"]},
 ledger:{headers:["流水 ID","用户 ID","类型","积分数量","余额变动","冻结变动","债务变动","入账时间（UTC）"],sql:"SELECT l.id,l.user_id,l.reason,l.amount,l.balance_delta,l.reserved_delta,l.debt_delta,l.created_at FROM credit_ledger l",userColumn:"l.user_id",idColumn:"l.id",statusColumn:"l.reason",sort:"l.created_at DESC,l.id DESC",fields:["id","user_id","reason","amount","balance_delta","reserved_delta","debt_delta","created_at"]},
 orders:{headers:["订单 ID","用户 ID","渠道","套餐","状态","币种","金额（最小单位）","积分","创建时间（UTC）","更新时间（UTC）"],sql:"SELECT o.id,o.user_id,o.provider,o.package_id,o.status,o.currency,o.amount_minor,o.credits,o.created_at,o.updated_at FROM payment_orders o",userColumn:"o.user_id",idColumn:"o.id",statusColumn:"o.status",sort:"o.created_at DESC,o.id DESC",fields:["id","user_id","provider","package_id","status","currency","amount_minor","credits","created_at","updated_at"]},
 jobs:{headers:["订单 ID","用户 ID","媒体","模式","状态","模拟","积分","成本上限（USD 微单位）","错误码","创建时间（UTC）","更新时间（UTC）"],sql:`SELECT j.id,j.user_id,j.media_type,j.generation_mode,j.status,COALESCE(j.request->>'_mock','false')='true' AS mock,j.credits,j.cost_micros,j.error_code,j.created_at,j.updated_at FROM generation_jobs j`,userColumn:"j.user_id",idColumn:"j.id",statusColumn:"j.status",sort:"j.created_at DESC,j.id DESC",fields:["id","user_id","media_type","generation_mode","status","mock","credits","cost_micros","error_code","created_at","updated_at"]}
};
function cell(value:unknown):string|number|boolean|null{
 if(value===null||value===undefined)return null;
 if(value instanceof Date)return value.toISOString();
 if(typeof value==="number"||typeof value==="boolean")return value;
 return String(value);
}
/** Fixed SQL projections only; never expose credentials, prompts, email, provider payloads or URLs. */
export async function queryOpsRecords(db:Sql,kind:RecordKind,filter:RecordFilter){
  const spec=specs[kind],params:unknown[]=[],where:string[]=[];
  function add(column:string,value:string){if(value){params.push(value);where.push(column+"=$"+params.length);}}
  add(spec.userColumn,filter.userId);add(spec.idColumn,filter.id);add(spec.statusColumn,filter.status);
  params.push(PAGE_SIZE+1,(filter.page-1)*PAGE_SIZE);
  const result=await db.query(spec.sql+(where.length?" WHERE "+where.join(" AND "):"")+" ORDER BY "+spec.sort+" LIMIT $"+(params.length-1)+" OFFSET $"+params.length,params);
  return {kind,filter,headers:spec.headers,fields:spec.fields,rows:result.rows.slice(0,PAGE_SIZE).map(row=>spec.fields.map(key=>cell(row[key]))),hasNext:result.rows.length>PAGE_SIZE&&filter.page<1000};
}
