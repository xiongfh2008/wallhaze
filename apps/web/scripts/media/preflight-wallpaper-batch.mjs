#!/usr/bin/env node
/** Read-only V1.6 release preflight. A passing result is not publication
 * or a licence determination. No public, registry or draft writes. */
import {lstat,readFile,realpath,readdir} from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {inspectWallpaper} from "./import-wallpaper-batch.mjs";

const ROOT=path.resolve(import.meta.dirname,"../..");
const LOCALES=["en","zh","ja","ko","es","fr","de"];
const COPY=["title","alt","description","seoTitle","seoDescription"];
const text=v=>typeof v==="string"&&v.trim().length>0;
const https=v=>{try{return new URL(v).protocol==="https:";}catch{return false;}};
async function realDirectory(dir){
 if(!(await lstat(dir)).isDirectory()||await realpath(dir)!==dir)throw new Error("Unsafe directory: "+path.basename(dir));
}
async function regularFile(file,max){
 const st=await lstat(file);
 if(!st.isFile()||st.size===0||st.size>max||await realpath(file)!==file)throw new Error("Unsafe or oversized file");
 return readFile(file);
}
export async function preflightWallpaperBatch({root=ROOT,batch}){
 if(typeof batch!=="string"||!/^[a-z0-9][a-z0-9-]{0,63}$/.test(batch))throw new Error("Invalid batch ID");
 root=await realpath(root);
 const stage=path.join(root,"wallpaper-imports"),dir=path.join(stage,batch),originals=path.join(dir,"originals");
 for(const d of [stage,dir,originals])await realDirectory(d);
 const report=JSON.parse(await regularFile(path.join(dir,"review.json"),4*1024*1024));
 if(report.version!==1||report.batch!==batch||report.publiclyAccessible!==false||report.canOfferDownload!==false||!Array.isArray(report.accepted)||report.accepted.length===0||report.accepted.length>100)throw new Error("Invalid private review manifest");
 const registry=JSON.parse(await readFile(path.join(root,"data","media-rights.json"),"utf8"));
 if(!Array.isArray(registry.assets))throw new Error("Invalid rights registry");
 const hashes=new Set(registry.assets.map(a=>a.sha256));
 const publicNames=new Set(registry.assets.flatMap(a=>[a.path,a.privatePath]).filter(v=>typeof v==="string").map(v=>path.basename(v).toLowerCase()));
 const publicDir=path.join(root,"public","images","wallpapers");
 await realDirectory(publicDir);
 for(const name of await readdir(publicDir))publicNames.add(name.toLowerCase());
 const styles=await readFile(path.join(root,"lib","styles.ts"),"utf8");
 const styleUnion=styles.match(/export type StyleId\s*=\s*([\s\S]*?);/);
 if(!styleUnion)throw new Error("Unable to read existing StyleId union");
 const ids=new Set(Array.from(styleUnion[1].matchAll(/"([a-z0-9-]+)"/g),m=>m[1]));
 if(!ids.size)throw new Error("Empty StyleId union");
 const rows=[],slugs=new Set();
 for(const row of report.accepted){
  const errors=[];
  const reject=(condition,message)=>{if(condition)errors.push(message);};
  if(!row||typeof row!=="object"){rows.push({slug:null,errors:["Invalid review row"]});continue;}
  const slug=row.slug,ext=row.extension,review=row.review??{};
  const safeSlug=typeof slug==="string"&&/^[a-z0-9][a-z0-9-]{0,65}-h[a-f0-9]{10}$/.test(slug);
  const safeExt=[".jpg",".png",".webp"].includes(ext);
  reject(!safeSlug||!safeExt,"Invalid slug or extension");
  reject(slugs.has(slug),"Duplicate slug in batch");slugs.add(slug);
  reject(row.reviewStatus!=="approved"||row.publiclyAccessible!==false||row.canOfferDownload!==false,"Explicit private approval required");
  reject(review.approvedDisplay!==true||review.approvedDownload!==true||review.metadataReviewed!==true,"Display, download and metadata review required");
  reject(!text(review.reviewedBy)||!text(review.reviewedAt)||!Number.isFinite(Date.parse(review.reviewedAt)),"Reviewer and valid review date required");
  reject(!text(review.sourceType)||!text(review.author)||!text(review.licenseEvidence)||typeof review.aiGenerated!=="boolean","Source, author, provenance and AI status required");
  reject(!["CC0","CC0-1.0","self-authored"].includes(review.licenseType),"Licence outside current conservative intake policy");
  reject(["CC0","CC0-1.0"].includes(review.licenseType)&&!https(review.sourceUrl),"CC0 requires an HTTPS source page");
  reject(!ids.has(row.styleId),"Unknown style ID");
  reject(!Array.isArray(row.tags)||row.tags.some(t=>!text(t)),"Invalid tags");
  for(const locale of LOCALES)for(const key of COPY)reject(!text(row.copy?.[locale]?.[key]),"Missing "+locale+"."+key);
  if(safeSlug&&safeExt){
   const name=slug+ext;
   reject(row.original!=="originals/"+name||row.proposedPublicPath!=="/images/wallpapers/"+name,"Original or public path mismatch");
   reject(Array.from(publicNames).some(n=>n===name||n.startsWith(slug+".")||n.startsWith(slug+"-")),"Existing registry or public filename collision");
   reject(registry.assets.some(a=>a.assetId==="wallpaper."+slug||a.assetId==="incoming.wallpaper."+slug),"Existing registry asset ID");
   try{
    const bytes=await regularFile(path.join(originals,name),24*1024*1024);
    const info=await inspectWallpaper(bytes,name);
    reject(info.sha256!==row.sha256||!slug.endsWith("-h"+info.sha256.slice(0,10)),"Original hash mismatch");
    for(const key of ["width","height","bytes","mime","extension","nativeDevice","originalMetadataPresent"])reject(info[key]!==row[key],"Original "+key+" mismatch");
    reject(hashes.has(info.sha256),"Duplicate original hash in registry or batch");hashes.add(info.sha256);
   }catch{errors.push("Original missing, unsafe or undecodable");}
  }
  rows.push({slug:safeSlug?slug:null,errors});
 }
 return {batch,ok:rows.every(r=>r.errors.length===0),total:rows.length,ready:rows.filter(r=>!r.errors.length).length,rows,published:false};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2);
 if(args.length!==2||args[0]!=="--batch"){console.error("Usage: wallpapers:preflight -- --batch ID");process.exitCode=1;}
 else preflightWallpaperBatch({batch:args[1]}).then(r=>{console.log(JSON.stringify(r,null,2));if(!r.ok)process.exitCode=2;}).catch(e=>{console.error("[wallpapers:preflight]",e.message);process.exitCode=1;});
}
