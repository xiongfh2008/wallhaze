#!/usr/bin/env node
/** V1.6 local similarity review and private release bundle. No public writes. */
import {createHash} from "node:crypto";
import {lstat,realpath,readFile,mkdir,writeFile,rm} from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
import sharp from "sharp";
import {inspectWallpaper} from "./import-wallpaper-batch.mjs";
import {preflightWallpaperBatch} from "./preflight-wallpaper-batch.mjs";

const ROOT=path.resolve(import.meta.dirname,"../..");
const MAX_BYTES=24*1024*1024;
const sha=b=>createHash("sha256").update(b).digest("hex");
const json=x=>JSON.stringify(x,null,2)+"\n";
async function directory(p){
 if(!(await lstat(p)).isDirectory()||await realpath(p)!==p)throw new Error("Unsafe directory");
}
async function readSafe(p,max=MAX_BYTES){
 const st=await lstat(p);
 if(!st.isFile()||st.size===0||st.size>max||await realpath(p)!==p)throw new Error("Unsafe file");
 return readFile(p);
}
async function context(root,batch){
 if(typeof batch!=="string"||!/^[a-z0-9][a-z0-9-]{0,63}$/.test(batch))throw new Error("Invalid batch ID");
 root=await realpath(root);
 const stage=path.join(root,"wallpaper-imports"),dir=path.join(stage,batch),originals=path.join(dir,"originals");
 for(const p of [stage,dir,originals])await directory(p);
 const manifest=await readSafe(path.join(dir,"review.json"),4*1024*1024);
 const report=JSON.parse(manifest);
 if(report.version!==1||report.batch!==batch||report.publiclyAccessible!==false||report.canOfferDownload!==false||!Array.isArray(report.accepted)||!report.accepted.length||report.accepted.length>100)throw new Error("Invalid private manifest");
 return {root,dir,originals,manifest,report};
}
async function draft(ctx,row){
 if(typeof row?.slug!=="string"||!/^[a-z0-9][a-z0-9-]{0,65}-h[a-f0-9]{10}$/.test(row.slug)||![".jpg",".png",".webp"].includes(row.extension))throw new Error("Invalid draft ID");
 const name=row.slug+row.extension;
 if(row.original!=="originals/"+name||row.proposedPublicPath!=="/images/wallpapers/"+name)throw new Error("Invalid draft path");
 const bytes=await readSafe(path.join(ctx.originals,name));
 const info=await inspectWallpaper(bytes,name);
 if(info.sha256!==row.sha256||!row.slug.endsWith("-h"+info.sha256.slice(0,10))||info.width!==row.width||info.height!==row.height)throw new Error("Draft original drift");
 return {name,bytes,info};
}
/** 64-bit luminance difference hash + average RGB + aspect ratio.
 * Heuristic only: similar composition, resized or re-encoded originals. */
export async function fingerprint(bytes){
 const input=sharp(bytes,{limitInputPixels:40_000_000,failOn:"warning"});
 const meta=await input.metadata();
 if((meta.pages??1)!==1||!meta.width||!meta.height)throw new Error("Unsupported image");
 const gray=await input.clone().flatten({background:"#ffffff"}).resize(9,8,{fit:"fill"}).greyscale().raw().toBuffer();
 const rgb=await input.clone().flatten({background:"#ffffff"}).toColourspace("srgb").resize(1,1,{fit:"fill"}).removeAlpha().raw().toBuffer();
 let bits=0n;
 for(let y=0;y<8;y++)for(let x=0;x<8;x++)bits=(bits<<1n)|BigInt(gray[y*9+x]>gray[y*9+x+1]);
 return {bits,color:[rgb[0],rgb[1],rgb[2]],ratio:meta.width/meta.height};
}
export function similarity(a,b){
 let x=a.bits^b.bits,distance=0;
 while(x){distance++;x&=x-1n;}
 const colorDistance=Math.sqrt(a.color.reduce((s,c,i)=>s+(c-b.color[i])**2,0));
 return {distance,colorDistance:Math.round(colorDistance),candidate:distance<=6&&colorDistance<=32&&Math.abs(Math.log(a.ratio/b.ratio))<=0.08};
}
export async function scanWallpaperSimilarity({root=ROOT,batch}){
 const ctx=await context(root,batch);
 const registry=JSON.parse(await readFile(path.join(ctx.root,"data","media-rights.json"),"utf8"));
 if(!Array.isArray(registry.assets))throw new Error("Invalid rights registry");
 // A few public gallery entries reuse style originals. Include cleared
 // downloadable style files, never display-only style thumbnails.
 const assets=registry.assets.filter(a=>a.publiclyAccessible===true&&a.reviewStatus==="verified"&&typeof a.path==="string"
  && /^\/images\/(wallpapers|styles)\/[a-z0-9-]+\.(jpg|jpeg|png|webp)$/i.test(a.path)
  && (a.path.startsWith("/images/wallpapers/")||(a.canPubliclyDisplay===true&&a.canOfferDownload===true)));
 if(assets.length>2000)throw new Error("Gallery exceeds scan limit; use an indexed scan");
 const publicDir=path.join(ctx.root,"public","images","wallpapers");
 await directory(publicDir);
 const known=[],skipped=[],matches=[];
 for(const a of assets){
  try{
   const bytes=await readSafe(path.join(ctx.root,"public",a.path));
   if(sha(bytes)!==a.sha256)throw new Error("Registry hash drift");
   known.push({id:a.assetId,scope:"gallery",fp:await fingerprint(bytes)});
  }catch{skipped.push(a.assetId);}
 }
 const seen=new Set();
 for(const row of ctx.report.accepted){
  if(seen.has(row?.slug))throw new Error("Duplicate draft ID");
  seen.add(row?.slug);
  const {bytes}=await draft(ctx,row),fp=await fingerprint(bytes);
  for(const other of known){
   const score=similarity(fp,other.fp);
   if(score.candidate)matches.push({slug:row.slug,similarTo:other.id,scope:other.scope,distance:score.distance,colorDistance:score.colorDistance});
  }
  known.push({id:row.slug,scope:"batch",fp});
 }
 return {batch,scannedDrafts:ctx.report.accepted.length,scannedGallery:assets.length-skipped.length,skippedGallery:skipped,matches,complete:skipped.length===0,published:false};
}
export async function prepareWallpaperRelease({root=ROOT,batch}){
 const ctx=await context(root,batch);
 const checked=await preflightWallpaperBatch({root:ctx.root,batch});
 if(!checked.ok)throw new Error("Release preflight failed");
 const scan=await scanWallpaperSimilarity({root:ctx.root,batch});
 if(!scan.complete)throw new Error("Similarity scan incomplete");
 if(scan.matches.length)throw new Error("Similarity candidates require human review; remove duplicates or separate batch for manual release");
 if(!(await readSafe(path.join(ctx.dir,"review.json"),4*1024*1024)).equals(ctx.manifest))throw new Error("Review manifest changed; retry");
 // Exclusive directory creation: never overwrite a previous bundle.
 const target=path.join(ctx.dir,"release-candidate");
 await mkdir(target);
 try{
  await mkdir(path.join(target,"images"));
  const entries=[];
  for(const row of ctx.report.accepted){
   const {name,bytes,info}=await draft(ctx,row);
   await writeFile(path.join(target,"images",name),bytes,{flag:"wx"});
   const derivatives=[];
   for(const width of [640,960,1280,1920]){
    if(width>info.width)continue;
    const filename=row.slug+"-"+width+".webp";
    const buffer=await sharp(bytes,{limitInputPixels:40_000_000}).resize({width,withoutEnlargement:true}).webp({quality:80}).toBuffer();
    await writeFile(path.join(target,"images",filename),buffer,{flag:"wx"});
    derivatives.push({filename,width,sha256:sha(buffer),bytes:buffer.length});
   }
   entries.push({slug:row.slug,original:name,sha256:info.sha256,width:info.width,height:info.height,mime:info.mime,bytes:info.bytes,proposedPublicPath:row.proposedPublicPath,styleId:row.styleId,tags:row.tags,copy:row.copy,derivatives});
  }
  const result={version:1,batch,reviewManifestSha256:sha(ctx.manifest),published:false,entries};
  await writeFile(path.join(target,"release.json"),json(result),{flag:"wx"});
  return result;
 }catch(e){await rm(target,{recursive:true,force:true});throw e;}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [mode,flag,batch,...rest]=process.argv.slice(2);
 if(!["scan","prepare"].includes(mode)||flag!=="--batch"||!batch||rest.length){console.error("Usage: scan|prepare --batch ID");process.exitCode=1;}
 else (mode==="scan"?scanWallpaperSimilarity:prepareWallpaperRelease)({batch}).then(r=>{console.log(json(r));if(mode==="scan"&&(!r.complete||r.matches.length))process.exitCode=2;}).catch(e=>{console.error("[wallpapers:release]",e.message);process.exitCode=1;});
}
