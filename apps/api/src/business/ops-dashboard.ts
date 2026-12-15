import type { FastifyInstance,FastifyRequest,FastifyReply } from "fastify";
import { isRecordKind,parseRecordFilter,queryOpsRecords,recordStatuses,RECORD_LABELS,type RecordKind } from "./ops-records.js";
import type { Database,Sql } from "../db/database.js";
import type { AuthService } from "./auth.js";
import { authGuard,type AuthenticatedRequest } from "../middleware/auth.js";
import { AppError } from "../errors/app-error.js";
import { businessReport,validateReportPeriod,validateFeeScenario,type ReportPeriod,type FeeScenario } from "./business-report.js";

type Report=Awaited<ReturnType<typeof businessReport>>;
export function parseOpsUserIds(raw:string|undefined):ReadonlySet<string>{
  if(!raw?.trim())return new Set();
  const ids=raw.split(",").map(x=>x.trim());
  // Reject the entire configuration if any token is malformed. Never email,
  // role supplied by a client, prefix matches or automatic first-user admin.
  if(ids.some(id=>!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)))return new Set();
  return new Set(ids);
}
function queryOptions(raw:unknown):{period:ReportPeriod;fee?:FeeScenario}{
  const q=(raw??{}) as Record<string,unknown>;
  const now=new Date(),today=now.toISOString().slice(0,10);
  const tomorrow=new Date(Date.parse(today)+86400000).toISOString().slice(0,10);
  const fromDefault=new Date(Date.parse(tomorrow)-30*86400000).toISOString().slice(0,10);
  try{
    const from=q.from===undefined?fromDefault:q.from,to=q.to===undefined?tomorrow:q.to;
    if(typeof from!=="string"||typeof to!=="string")throw new Error();
    const period=validateReportPeriod({from,to});
    const b=q.feeBps,f=q.feeFixed;
    if((b===undefined||b==="")&&(f===undefined||f===""))return {period};
    if(typeof b!=="string"||typeof f!=="string"||!/^\d+$/.test(b)||!/^\d+$/.test(f))throw new Error();
    return {period,fee:validateFeeScenario({basisPoints:Number(b),fixedMinor:Number(f)})};
  }catch{throw new AppError("VALIDATION_ERROR","Invalid dates or fee scenario. Use UTC dates, end exclusive, up to 366 days.");}
}
const HTML_ESCAPES:Record<string,string>={"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"};
const esc=(value:unknown)=>String(value??"").replace(/[&<>"']/g,c=>HTML_ESCAPES[c]);
const n=(value:number)=>value.toLocaleString("zh-CN");
const money=(value:number,currency:string)=>currency==="USD"?"USD "+(value/100).toFixed(2):currency+" "+n(value)+" (最小货币单位)";
const micros=(value:number)=>"USD "+(value/1000000).toFixed(6);
function table(head:string[],rows:unknown[][]):string{
  return '<div class="table"><table><thead><tr>'+head.map(x=>'<th scope="col">'+esc(x)+'</th>').join("")+'</tr></thead><tbody>'+
    (rows.length?rows.map(row=>'<tr>'+row.map(x=>'<td>'+esc(x)+'</td>').join("")+'</tr>').join(""):'<tr><td colspan="'+head.length+'">该区间无记录</td></tr>')+'</tbody></table></div>';
}
function card(label:string,value:string,sub:string):string{
  return '<article><h3>'+esc(label)+'</h3><strong>'+esc(value)+'</strong><small>'+esc(sub)+'</small></article>';
}
function nav():string{
 return '<nav aria-label="运营菜单" style="display:flex;flex-wrap:wrap;gap:16px;margin:12px 0"><a href="/ops/dashboard">经营概览</a>'+Object.entries(RECORD_LABELS).map(([key,label])=>'<a href="/ops/records/'+key+'">'+esc(label)+'</a>').join("")+'</nav>';
}
export function renderOpsDashboard(report:Report,fee?:FeeScenario):string{
  const usd=report.payments.find(x=>x.currency==="USD");
  const cells=[
    card("已入账充值（USD）",usd?money(usd.grossMinor,"USD"):"无记录","非结算收入"),
    card("已入账退款（USD）",usd?money(usd.refundedMinor,"USD"):"无记录","仅已应用的全额退款"),
    card("净收款（USD）",usd?money(usd.netCollectedMinor,"USD"):"无记录","充值减退款"),
    card("已记录 AI 预算消耗",micros(report.aiCosts.recordedBudgetSpentMicros),"估算账本，含可能计费失败"),
    card("成功生成成本上限",micros(report.aiCosts.successfulCostBoundMicros),"配置上限，与预算消耗不相加"),
    card("实际净利润","待对账","需要 PSP、AI 账单及其他支出")
  ].join("");
  const p=report.welcomeCredits,q=report.paymentQuality;
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>WallHaze · 运营管理</title><style>
  *{box-sizing:border-box}body{margin:0;background:#101019;color:#e8e7ee;font:15px/1.6 system-ui,sans-serif}main{max-width:1180px;margin:auto;padding:24px}header{border-bottom:1px solid #363545;margin-bottom:24px;padding-bottom:16px}h1{margin:0;font-size:28px}h2{font-size:20px;margin:28px 0 12px}h3{font-size:13px;color:#b5b2c5;margin:0;font-weight:500}p,small{color:#aaa7b8}strong{display:block;font-size:24px;margin:6px 0;overflow-wrap:anywhere}small{display:block}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}article,form{background:#1c1b28;border:1px solid #353344;border-radius:14px;padding:16px}form{display:flex;gap:12px;align-items:end;flex-wrap:wrap}label{display:flex;flex-direction:column;gap:4px;color:#c5c2d3;font-size:13px}input,button{font:inherit;border:1px solid #555168;border-radius:8px;padding:9px;color:#f1eff8;background:#242232;color-scheme:dark}input[type=number]{width:150px}button{cursor:pointer;background:#7253be;color:white;min-height:44px}button.secondary{background:#302c42}.table{overflow-x:auto;border:1px solid #353344;border-radius:12px}table{border-collapse:collapse;width:100%;white-space:nowrap;text-align:left}th,td{padding:10px 12px;border-bottom:1px solid #353344}th{background:#252333;color:#c6c2d4;font-size:13px}tr:last-child td{border:0}ul{padding-left:22px}a{color:#c4b5fd}footer{margin-top:30px;color:#aaa7b8;font-size:12px}.warn{border-left:3px solid #e7b15d;padding:10px 14px;background:#211e24}.tag{font-size:12px;color:#c4b5fd} @media(max-width:600px){main{padding:16px}h1{font-size:23px}strong{font-size:21px}}
  </style></head><body><main><header><span class="tag">PRIVATE · READ ONLY</span><h1>WallHaze 运营管理</h1><p>经营概览 · UTC 时间 · 仅授权运营账号</p>${nav()}</header>
  <form method="get" action="/ops/dashboard"><label>开始日期<input name="from" type="date" required value="${esc(report.period.from)}"></label><label>结束日期（不含当天）<input name="to" type="date" required value="${esc(report.period.to)}"></label><label>假设费率（基点）<input type="number" name="feeBps" min="0" max="10000" step="1" placeholder="390" value="${esc(fee?.basisPoints)}"></label><label>假设固定费（美分）<input type="number" name="feeFixed" min="0" step="1" placeholder="50" value="${esc(fee?.fixedMinor)}"></label><button>查询</button><button class="secondary" formaction="/ops/report.json">查看 JSON</button></form>
  <p>费用参数可全部留空。390 基点 = 3.9%；50 美分 = USD 0.50。未验证渠道实际费率。</p>
  <div class="grid">${cells}</div>
  ${report.feeScenario?'<h2>手续费情景</h2><div class="grid">'+card("预计手续费",money(report.feeScenario.estimatedFeeMinor,"USD"),"仅按输入假设估算")+card("净收款减预计手续费",money(report.feeScenario.netCollectedLessEstimatedFeesMinor,"USD"),"未扣 AI 等其他费用")+'</div>':""}
  <h2>首购与复购</h2>
  <p>统计区间内已入账的 Waffo 充值，按账户跨币种去重。老客指区间开始前已有充值的用户。首购后在本期再次充值也计入复购人数。退款单独统计。</p>
  ${table(["充值人数","首购人数","老客充值人数","复购人数","复购笔数"],[[
    report.purchaseCohorts.buyers,report.purchaseCohorts.firstTimeBuyers,report.purchaseCohorts.returningBuyers,
    report.purchaseCohorts.repeatBuyers,report.purchaseCohorts.repeatOrders,
  ].map(n)])}
  <h2>支付汇总（按币种）</h2>${table(["渠道","币种","充值笔数","充值金额","退款笔数","退款金额","净收款"],report.payments.map(r=>[r.provider,r.currency,n(r.purchaseCount),money(r.grossMinor,r.currency),n(r.refundCount),money(r.refundedMinor,r.currency),money(r.netCollectedMinor,r.currency)]))}
  <h2>每日充值与退款</h2>${table(["UTC 日期","币种","充值笔数","充值金额","退款笔数","退款金额","净收款"],report.dailyPayments.map(r=>[r.day,r.currency,n(r.purchaseCount),money(r.grossMinor,r.currency),n(r.refundCount),money(r.refundedMinor,r.currency),money(r.netCollectedMinor,r.currency)]))}
  <h2>AI 生成订单（创建区间）</h2>${table(["媒体","模式","当前状态","模拟","数量"],report.jobsCreated.map(r=>[r.mediaType,r.mode,r.status,r.mock?"是":"否",n(r.count)]))}
  <h2>已扣积分的真实生成</h2>${table(["媒体","模式","订单","消耗积分","赠送积分","非赠送积分","成本上限"],report.capturedGenerations.map(r=>[r.mediaType,r.mode,n(r.jobs),n(r.credits),n(r.welcomeCredits),n(r.nonPromotionalCredits),micros(r.successfulCostBoundMicros)]))}
  <h2>免费体验活动</h2><div class="grid">${card("领取账号",n(p.accounts),"本期发放")}${card("发放积分",n(p.issued),"本期发放")}${card("消耗积分",n(p.captured),"本期扣减")}${card("过期积分",n(p.expired),"本期账本已记录")}</div>
  <h2>对账与数据质量</h2><div class="warn">待人工处理支付事件（全部历史）：${esc(n(q.outstandingManualReviewEventsAllTime))} · 未匹配账本事件：${esc(n(q.unmatchedLedgerEvents))} · 排除模拟事件：${esc(n(q.excludedMockEvents))} · 排除其他渠道：${esc(n(q.excludedOtherProviderEvents))}</div>
  <ul>${report.limitations.map(x=>'<li>'+esc(x)+'</li>').join("")}</ul><footer>只读报表 · 不执行充值、退款、积分发放、AI 生成或数据库迁移。</footer></main></body></html>`;
}
type RecordResult=Awaited<ReturnType<typeof queryOpsRecords>>;
function recordHref(kind:RecordKind,filter:RecordResult["filter"],page:number):string{
 const q=new URLSearchParams();
 if(filter.userId)q.set("userId",filter.userId);
 if(filter.id)q.set("id",filter.id);
 if(filter.status)q.set("status",filter.status);
 q.set("page",String(page));
 return "/ops/records/"+kind+"?"+q.toString();
}
export function renderRecords(result:RecordResult):string{
 const {kind,filter,headers,rows,hasNext}=result;
 const title=RECORD_LABELS[kind],path="/ops/records/"+kind;
 const status=recordStatuses(kind);
 const cellText=(v:unknown)=>typeof v==="boolean"?(v?"是":"否"):v===null?"—":v;
 const body=rows.map(row=>{
   const userId=String(row[result.fields.indexOf(kind==="users"?"id":"user_id")]??"");
   const links=kind==="users"?["wallets","ledger","orders","jobs"].map(k=>'<a href="/ops/records/'+k+'?userId='+esc(encodeURIComponent(userId))+'">'+esc(RECORD_LABELS[k as RecordKind])+'</a>').join(" · "):'<a href="/ops/records/users?id='+esc(encodeURIComponent(userId))+'">用户详情</a>';
   return "<tr>"+row.map(v=>"<td>"+esc(cellText(v))+"</td>").join("")+"<td>"+links+"</td></tr>";
 }).join("");
 return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${esc(title)} · WallHaze</title><style>
 *{box-sizing:border-box}body{margin:0;background:#101019;color:#e8e7ee;font:14px/1.6 system-ui,sans-serif}main{max-width:1350px;margin:auto;padding:24px}a{color:#c4b5fd}h1{font-size:26px;margin:0}p{color:#b5b2c5}form{display:flex;flex-wrap:wrap;align-items:end;gap:12px;padding:16px;background:#1c1b28;border:1px solid #353344;border-radius:12px}label{display:flex;flex-direction:column;gap:4px}input,select,button{font:inherit;max-width:100%;color:#eee;background:#272437;border:1px solid #555168;border-radius:8px;padding:10px;color-scheme:dark}button{background:#7253be;cursor:pointer}.table{overflow-x:auto;border:1px solid #353344;border-radius:12px;margin:20px 0}table{border-collapse:collapse;width:100%;text-align:left;white-space:nowrap}th,td{padding:10px;border-bottom:1px solid #353344}th{background:#252333}footer{display:flex;gap:18px;align-items:center} @media(max-width:600px){main{padding:14px}label{width:100%}}
 </style></head><body><main><p>PRIVATE · READ ONLY</p><h1>${esc(title)}</h1>${nav()}
 <form method="get" action="${path}">${kind!=="users"?'<label>用户 ID<input name="userId" maxlength="100" value="'+esc(filter.userId)+'"></label>':""}${kind!=="wallets"?'<label>精确记录 ID<input name="id" maxlength="100" value="'+esc(filter.id)+'"></label>':""}${status.length?'<label>状态／类型<select name="status"><option value="">全部</option>'+status.map(s=>'<option value="'+esc(s)+'"'+(filter.status===s?" selected":"")+'>'+esc(s)+'</option>').join("")+'</select></label>':""}<button>查询</button><a href="${path}">清除筛选</a></form>
 <p>每页最多 30 条；按最新记录排序。用户以内部 ID 标识，不显示邮箱、密码、提示词或渠道原始报文。${kind==="wallets"?"账面余额可能包含尚未记账清理的过期体验积分，可用余额以分类列为准。":""}</p>
 <div class="table"><table><thead><tr>${[...headers,"关联查询"].map(h=>'<th scope="col">'+esc(h)+'</th>').join("")}</tr></thead><tbody>${body||'<tr><td colspan="'+(headers.length+1)+'">暂无符合条件的记录</td></tr>'}</tbody></table></div>
 <footer>${filter.page>1?'<a href="'+esc(recordHref(kind,filter,filter.page-1))+'">上一页</a>':""}<span>第 ${filter.page} 页 · 本页 ${rows.length} 条</span>${hasNext?'<a href="'+esc(recordHref(kind,filter,filter.page+1))+'">下一页</a>':""}</footer>
 </main></body></html>`;
}
export async function registerOpsDashboard(app:FastifyInstance,options:{db:Database;auth:AuthService;userIds:ReadonlySet<string>}):Promise<void>{
  if(!options.userIds.size)return;
  const authenticate=authGuard(options.auth);
  const guard=async(request:FastifyRequest,reply:FastifyReply)=>{
    reply.header("cache-control","private, no-store, max-age=0");
    reply.header("x-robots-tag","noindex, nofollow");
    reply.header("x-content-type-options","nosniff");
    reply.header("referrer-policy","no-referrer");
    reply.header("x-frame-options","DENY");
    reply.header("content-security-policy","default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
    await authenticate(request);
    if(!options.userIds.has((request as AuthenticatedRequest).user.id))throw new AppError("FORBIDDEN","Operations access denied");
  };
  let busy=false;
  const readOnly=async<T>(fn:(tx:Sql)=>Promise<T>):Promise<T>=>{
    if(busy)throw new AppError("SERVICE_UNAVAILABLE","Report is busy; try again");
    busy=true;
    try{
      return await options.db.transaction(async tx=>{
        await tx.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
        await tx.query("SET LOCAL statement_timeout = '10s'");
        return fn(tx);
      });
    }finally{busy=false;}
  };
  const load=async(request:FastifyRequest)=>{
    const {period,fee}=queryOptions(request.query);
    return {report:await readOnly(tx=>businessReport(tx,period,fee)),fee};
  };
  app.get("/ops/dashboard",{preHandler:guard},async(request,reply)=>{
    const {report,fee}=await load(request);
    return reply.type("text/html; charset=utf-8").send(renderOpsDashboard(report,fee));
  });
  app.get("/ops/records/:kind",{preHandler:guard},async(request,reply)=>{
    const {kind}=(request.params??{}) as {kind?:unknown};
    if(!isRecordKind(kind))throw new AppError("NOT_FOUND","Operations page not found");
    const filter=parseRecordFilter(kind,request.query);
    const result=await readOnly(tx=>queryOpsRecords(tx,kind,filter));
    return reply.type("text/html; charset=utf-8").send(renderRecords(result));
  });
  app.get("/ops/report.json",{preHandler:guard},async(request)=>{
    const {report}=await load(request);
    return report;
  });
}
