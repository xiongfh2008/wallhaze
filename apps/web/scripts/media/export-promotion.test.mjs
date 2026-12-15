import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {mkdtemp,mkdir,readFile,writeFile,rm,readdir} from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import sharp from "sharp";
import {exportPromotion,promotionCopy,selectPromotionAsset} from "./export-promotion.mjs";

const hash=b=>createHash("sha256").update(b).digest("hex");
async function fixture(t){
 const root=await mkdtemp(path.join(os.tmpdir(),"wallhaze-promo-"));
 t.after(()=>rm(root,{recursive:true,force:true}));
 for(const d of ["data","messages","public/images/wallpapers"])await mkdir(path.join(root,d),{recursive:true});
 const bytes=await sharp({create:{width:200,height:320,channels:3,background:"#928cfe"}}).png().toBuffer();
 const asset={assetId:"wallpaper.sample",path:"/images/wallpapers/sample.png",mime:"image/png",bytes:bytes.length,sha256:hash(bytes),reviewStatus:"verified",publiclyAccessible:true,canPubliclyDisplay:true,canOfferDownload:true,licenseType:"self-authored",sourceType:"self-authored",licenseEvidence:"Synthetic test fixture, not a publishable asset",author:"Fixture"};
 const registry=path.join(root,"data/media-rights.json"),original=path.join(root,"public/images/wallpapers/sample.png");
 await writeFile(registry,JSON.stringify({assets:[asset]}));
 await writeFile(original,bytes);
 await writeFile(path.join(root,"messages/zh.json"),JSON.stringify({galleryWallpapers:{sample:{title:"测试壁纸",alt:"测试图像"}}}));
 return {root,registry,asset,original,bytes};
}
test("social promotion requires a separate operator acknowledgement and never writes public assets",async t=>{
 const f=await fixture(t),opts={root:f.root,slug:"sample",week:"03",locale:"zh"};
 const before=await readFile(f.registry);
 await assert.rejects(exportPromotion(opts),/acknowledgement/);
 const result=await exportPromotion({...opts,reviewedForPromotion:true});
 assert.equal(result.posted,false);
 assert.equal(result.drafts.length,2);
 for(const draft of result.drafts){
  const u=new URL(draft.url);
  assert.equal(u.pathname,"/zh/wallpapers/sample");
  assert.equal(u.searchParams.get("utm_source"),draft.channel);
  assert.equal(u.searchParams.get("utm_campaign"),"phone_wallpapers_w03");
  assert.equal(u.searchParams.get("utm_content"),"sample");
  assert.deepEqual(draft.artwork,{width:200,height:320});
  const file=await readFile(path.join(result.directory,draft.filename));
  assert.equal(hash(file),draft.sha256);
  const meta=await sharp(file).metadata();
  assert.equal(meta.width,draft.canvas.width);assert.equal(meta.height,draft.canvas.height);
 }
 assert.deepEqual(await readFile(f.original),f.bytes);
 assert.deepEqual(await readFile(f.registry),before);
 assert.deepEqual(await readdir(path.dirname(f.original)),["sample.png"]);
 await assert.rejects(exportPromotion({...opts,reviewedForPromotion:true}),/EEXIST/);
});
test("rejects withdrawn, ambiguous, unknown rights and path traversal records",async t=>{
 const {asset}=await fixture(t);
 for(const changed of [{reviewStatus:"pending"},{canOfferDownload:false},{licenseType:"unverified-provider-terms; owner release"},{path:"/images/wallpapers/../sample.png"}]){
  assert.throws(()=>selectPromotionAsset({assets:[{...asset,...changed}]},"sample"));
 }
 assert.throws(()=>selectPromotionAsset({assets:[asset,{...asset,assetId:"incoming.wallpaper.sample"}]},"sample"));
 assert.throws(()=>selectPromotionAsset({assets:[asset]},"../sample"));
});
test("checks source bytes again before creating any draft",async t=>{
 const f=await fixture(t);
 await writeFile(f.original,Buffer.from("changed"));
 await assert.rejects(exportPromotion({root:f.root,slug:"sample",locale:"zh",week:"03",reviewedForPromotion:true}),/hash or byte count/);
 await assert.rejects(readdir(path.join(f.root,"promotion-drafts")),/ENOENT/);
});
test("copy uses only bounded supported parameters and preserves full campaign link",()=>{
 for(const locale of ["en","zh","ja","ko","es","fr","de"]){
  const copy=promotionCopy({slug:"sample",locale,week:"53",channel:"bluesky",title:"🌌".repeat(400),alt:"sample",width:1920,height:1080});
  assert.ok(copy.post.includes(copy.url));
  assert.ok([...new Intl.Segmenter().segment(copy.post)].length<=280);
  assert.equal(new URL(copy.url).searchParams.get("utm_campaign"),"desktop_wallpapers_w53");
  assert.equal(new URL(copy.canonical).search,"");
 }
 assert.throws(()=>promotionCopy({slug:"sample",locale:"en",week:"54",channel:"bluesky",title:"sample",alt:"sample",width:1,height:1}),/Week/);
});

test("a campaign is private, read-only by default and deduplicated across channels and weeks", async t => {
 const {campaign,recordManualStatus}=await import("./promotion-campaign.mjs");
 const {root}=await fixture(t);
 const plan={id:"sample-01",topic:"nature",week:"03",items:[{slug:"sample",locale:"zh",channel:"both"}]};
 const preview=await campaign({root,plan});
 assert.equal(preview.dryRun,true);
 assert.deepEqual(preview.items.map(x=>x.channel),["pinterest","bluesky"]);
 await assert.rejects(readdir(path.join(root,"promotion-drafts")),/ENOENT/);
 await assert.rejects(campaign({root,plan:{...plan,id:"../unsafe"}}),/Expected/);
 await assert.rejects(campaign({root,plan:{...plan,items:[...plan.items,...plan.items]}}),/Duplicate/);
 await assert.rejects(campaign({root,reviewedForPromotion:true,plan:{...plan,items:[...plan.items,{slug:"unapproved",locale:"zh",channel:"both"}]}}),/cleared public/);
 await assert.rejects(readdir(path.join(root,"promotion-drafts")),/ENOENT/);
 const actual=await campaign({root,plan,reviewedForPromotion:true});
 const folder=path.join(root,"promotion-drafts","campaign-"+plan.id);
 const original=await readFile(path.join(folder,"campaign.json"));
 for (const item of actual.items) {
   assert.equal(item.status,"draft");
   assert.equal(hash(await readFile(path.join(folder,item.folder,item.channel+".jpg"))),item.assetVersion);
 }
 await assert.rejects(campaign({root,plan:{...plan,id:"next",week:"42"}}),/Duplicate/);
 await assert.rejects(recordManualStatus({root,id:plan.id,task:"999",status:"ready"}),/Unknown/);
 await assert.rejects(recordManualStatus({root,id:plan.id,task:"001",status:"send"}),/Invalid/);
 for (const status of ["held","ready"]) {
   const saved=await recordManualStatus({root,id:plan.id,task:"001",status});
   assert.equal(saved.status,status);
   assert.equal(saved.assetVersion,actual.items[0].assetVersion);
 }
 assert.deepEqual(await readFile(path.join(folder,"campaign.json")),original);
 assert.equal((await readdir(folder)).filter(name=>name.startsWith("status-")).length,2);
});
test("campaign catches past single drafts and identical localized copy on changed artwork", async t => {
 const {campaign}=await import("./promotion-campaign.mjs");
 const {root,registry,asset}=await fixture(t);
 const source={slug:"sample",locale:"zh",channel:"pinterest"};
 await exportPromotion({...source,root,reviewedForPromotion:true,week:"04"});
 const plan={id:"test-2",topic:"anime",week:"09",items:[source]};
 await assert.rejects(campaign({root,plan}),/Duplicate/);
 const bytes=await sharp({create:{width:200,height:320,channels:3,background:"#664411"}}).png().toBuffer();
 await writeFile(path.join(root,"public/images/wallpapers/sample.png"),bytes);
 await writeFile(registry,JSON.stringify({assets:[{...asset,bytes:bytes.length,sha256:hash(bytes)}]}));
 await assert.rejects(campaign({root,plan}),/Duplicate/);
 assert.equal((await campaign({root,plan:{...plan,items:[{...source,channel:"bluesky"}]}})).dryRun,true);
});
