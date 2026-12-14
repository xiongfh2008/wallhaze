import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,mkdir,writeFile,readFile,readdir,rm,symlink} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import sharp from "sharp";
import {importWallpaperBatch,inspectWallpaper} from "./import-wallpaper-batch.mjs";
async function fixture(t){
 const temp=await mkdtemp(path.join(tmpdir(),"wallhaze-intake-"));
 t.after(()=>rm(temp,{recursive:true,force:true}));
 const root=path.join(temp,"repo","apps","web"),inbox=path.join(temp,"inbox");
 await mkdir(path.join(root,"data"),{recursive:true});await mkdir(path.join(root,"public"));await mkdir(inbox);
 const registry=path.join(root,"data","media-rights.json");
 await writeFile(registry,JSON.stringify({assets:[]}));
 return {root,inbox,registry};
}
const image=(width=192,height=320,color="#c0a0ff")=>sharp({create:{width,height,channels:3,background:color}}).png().toBuffer();
test("measured dimensions, bounded previews and original SHA",async()=>{
 const bytes=await image(1920,1080);
 const result=await inspectWallpaper(bytes,"example.png");
 assert.equal(result.width,1920);assert.equal(result.height,1080);assert.equal(result.nativeDevice,"desktop");
 assert.equal(result.previewWidth,640);assert.equal(result.previewHeight,360);
 assert.match(result.slug,/-h[a-f0-9]{10}$/);assert.match(result.sha256,/^[a-f0-9]{64}$/);assert.equal(result.bytes,bytes.length);
 await assert.rejects(inspectWallpaper(bytes,"fake.jpg"));
 await assert.rejects(inspectWallpaper(Buffer.from("not an image"),"invalid.png"));
 await assert.rejects(inspectWallpaper(await image(64,64),"small.png"));
});
test("dry run is read-only, stage is private and originals remain byte-identical",async t=>{
 const {root,inbox,registry}=await fixture(t);
 const original=await image();
 await writeFile(path.join(inbox,"night.png"),original);
 await writeFile(path.join(inbox,"same.png"),original);
 await writeFile(path.join(inbox,"bad.png"),"invalid");
 await writeFile(path.join(inbox,"notes.txt"),"ignore");
 const before=await readFile(registry);
 const options={root,inbox,batch:"test-batch"};
 const dry=await importWallpaperBatch(options);
 assert.equal(dry.accepted.length,1);assert.equal(dry.duplicates.length,1);assert.equal(dry.rejected.length,1);assert.equal(dry.ignored.length,1);
 assert.deepEqual((await readdir(root)).sort(),["data","public"]);
 const report=await importWallpaperBatch({...options,dryRun:false});
 const row=report.accepted[0],dest=path.join(root,"wallpaper-imports","test-batch");
 assert.equal(row.nativeDevice,"phone");assert.equal(row.reviewStatus,"pending");assert.equal(row.canOfferDownload,false);
 assert.deepEqual(Object.keys(row.copy),["en","zh","ja","ko","es","fr","de"]);
 assert.equal(row.copy.en.alt,"");assert.equal(row.review.approvedDisplay,false);
 assert.deepEqual(await readFile(path.join(dest,row.original)),original);
 assert.equal(JSON.parse(await readFile(path.join(dest,"review.json"),"utf8")).accepted[0].sha256,row.sha256);
 assert.deepEqual(await readFile(registry),before);assert.deepEqual(await readdir(path.join(root,"public")),[]);
 await assert.rejects(importWallpaperBatch({...options,dryRun:false}),/already exists/);
});
test("blocks known registry hashes, unsafe directories and path escape",async t=>{
 const {root,inbox,registry}=await fixture(t);
 const bytes=await image();
 const info=await inspectWallpaper(bytes,"test.png");
 await writeFile(registry,JSON.stringify({assets:[{sha256:info.sha256,assetId:"known",path:"/images/wallpapers/known.png"}]}));
 await writeFile(path.join(inbox,"new.png"),bytes);
 const report=await importWallpaperBatch({root,inbox,batch:"known"});
 assert.equal(report.accepted.length,0);assert.equal(report.duplicates[0].duplicateOf,"known");
 await assert.rejects(importWallpaperBatch({root,inbox,batch:"../escape"}));
 await assert.rejects(importWallpaperBatch({root,inbox:path.join(root,"public"),batch:"public"}));
 if(process.platform!=="win32"){
  await symlink(path.join(inbox,"new.png"),path.join(inbox,"link.png"));
  const linked=await importWallpaperBatch({root,inbox,batch:"link"});
  assert.ok(linked.rejected.some(x=>x.file==="link.png"));
 }
});


test("release preflight requires explicit review and rechecks bytes without publishing",async t=>{
 const {preflightWallpaperBatch}=await import("./preflight-wallpaper-batch.mjs");
 const {root,inbox,registry}=await fixture(t);
 await mkdir(path.join(root,"lib"));
 await writeFile(path.join(root,"lib","styles.ts"),'export type StyleId = "nature" | "dark";');
 await mkdir(path.join(root,"public","images","wallpapers"),{recursive:true});
 const bytes=await image();
 await writeFile(path.join(inbox,"forest.png"),bytes);
 const report=await importWallpaperBatch({root,inbox,batch:"release",dryRun:false});
 const dir=path.join(root,"wallpaper-imports","release"),manifest=path.join(dir,"review.json");
 const options={root,batch:"release"};
 const pending=await preflightWallpaperBatch(options);
 assert.equal(pending.ok,false);
 const row=report.accepted[0];
 row.reviewStatus="approved";row.styleId="nature";
 Object.assign(row.review,{sourceType:"original",author:"Test author",aiGenerated:false,licenseType:"self-authored",licenseEvidence:"Test fixture only",reviewedBy:"Test reviewer",reviewedAt:"2026-12-14",approvedDisplay:true,approvedDownload:true,metadataReviewed:true});
 for(const locale of Object.keys(row.copy))for(const key of Object.keys(row.copy[locale]))row.copy[locale][key]="Test "+locale+" "+key;
 const save=()=>writeFile(manifest,JSON.stringify(report));
 await save();
 const before=await readFile(manifest),rights=await readFile(registry);
 assert.deepEqual(await preflightWallpaperBatch(options),{batch:"release",ok:true,total:1,ready:1,rows:[{slug:row.slug,errors:[]}],published:false});
 assert.deepEqual(await readFile(manifest),before);
 assert.deepEqual(await readFile(registry),rights);
 assert.deepEqual(await readdir(path.join(root,"public","images","wallpapers")),[]);
 row.copy.ja.alt="";await save();
 assert.ok((await preflightWallpaperBatch(options)).rows[0].errors.includes("Missing ja.alt"));
 row.copy.ja.alt="Test ja alt";row.styleId="unknown";await save();
 assert.ok((await preflightWallpaperBatch(options)).rows[0].errors.includes("Unknown style ID"));
 row.styleId="nature";row.original="../escape.png";await save();
 assert.ok((await preflightWallpaperBatch(options)).rows[0].errors.includes("Original or public path mismatch"));
 row.original="originals/"+row.slug+row.extension;await save();
 await writeFile(registry,JSON.stringify({assets:[{sha256:row.sha256,assetId:"existing",path:"/images/wallpapers/existing.png"}]}));
 assert.ok((await preflightWallpaperBatch(options)).rows[0].errors.includes("Duplicate original hash in registry or batch"));
 await writeFile(registry,rights);
 await writeFile(path.join(dir,row.original),await image(192,320,"#ff0000"));
 assert.ok((await preflightWallpaperBatch(options)).rows[0].errors.includes("Original hash mismatch"));
 await assert.rejects(preflightWallpaperBatch({root,batch:"../escape"}));
});
