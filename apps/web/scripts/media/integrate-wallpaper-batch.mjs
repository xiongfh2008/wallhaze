#!/usr/bin/env node
/** Compile a human-approved batch into the existing static gallery.
 * Dry run by default; explicit local apply on a clean development branch only.
 * Never commits, deploys, invokes AI or approves a licence. */
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {lstat,realpath,readFile,writeFile,rm} from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
import sharp from "sharp";
import {inspectWallpaper} from "./import-wallpaper-batch.mjs";
import {preflightWallpaperBatch} from "./preflight-wallpaper-batch.mjs";
import {scanWallpaperSimilarity} from "./prepare-wallpaper-release.mjs";

const ROOT=path.resolve(import.meta.dirname,"../..");
const LOCALES=["en","zh","ja","ko","es","fr","de"];
const sha=b=>createHash("sha256").update(b).digest("hex");
const json=v=>JSON.stringify(v,null,2)+"\n";
const text=v=>typeof v==="string"&&v.trim().length>0;
const MAX_TOTAL=256*1024*1024;
const copyKeys=["title","alt","description","seoTitle","seoDescription"];
const allowedTags=new Set(["blue","purple","pink","black","yellow","green","red","orange","white","night","rain","forest","ocean","animals","characters","vehicles","city","space","mountains","water","sky","flowers","architecture","abstract","desert","cozy","dreamy","playful","dark"]);
async function safeDirectory(p){
 if(!(await lstat(p)).isDirectory()||await realpath(p)!==p)throw new Error("Unsafe directory: "+p);
}
async function safeRead(p,limit){
 await safeDirectory(path.dirname(p));
 const stat=await lstat(p);
 if(!stat.isFile()||await realpath(p)!==p||stat.size>limit)throw new Error("Unsafe or oversized file: "+p);
 return readFile(p);
}
async function absent(p){
 try{await lstat(p);throw new Error("Existing destination: "+p);}
 catch(e){if(e.code!=="ENOENT")throw e;}
}
function insert(source,marker,addition){
 if(source.indexOf(marker)<0||source.indexOf(marker)!==source.lastIndexOf(marker))throw new Error("Expected unique source marker: "+marker);
 return source.replace(marker,()=>addition+marker);
}
function rights(row){
 const r=row.review,self=r.licenseType==="self-authored";
 if(self){
  if(r.author!=="WallHaze"||!["self-authored","project-generated-ai"].includes(r.sourceType)||r.sourceUrl)throw new Error("Self-authored intake requires WallHaze ownership and supported source type");
  if(r.aiGenerated!== (r.sourceType==="project-generated-ai")||(r.aiGenerated&&!text(r.provider)))throw new Error("AI provenance/provider mismatch");
 }else{
  const u=new URL(r.sourceUrl);
  if(r.sourceType!=="wikimedia-cc0"||u.protocol!=="https:"||u.hostname!=="commons.wikimedia.org"||r.aiGenerated!==false)throw new Error("CC0 intake currently requires a reviewed non-AI Wikimedia Commons source");
 }
 if(!text(r.thirdPartyRights))throw new Error("Explicit third-party rights review notes required");
 if(row.tags.length===0||new Set(row.tags).size!==row.tags.length||row.tags.some(t=>!allowedTags.has(t)))throw new Error("Use existing editorial tags without duplicates");
 const record={assetId:"incoming.wallpaper."+row.slug,path:row.proposedPublicPath,privatePath:null,mime:row.mime,bytes:row.bytes,sha256:row.sha256,usage:"gallery-wallpaper",sourceType:r.sourceType,sourceUrl:self?null:r.sourceUrl,sourceFileUrl:null,sourceTitle:row.copy.en.title,author:r.author,licenseType:self?"self-authored":"CC0",licenseUrl:self?null:"https://creativecommons.org/publicdomain/zero/1.0/",licenseEvidence:r.licenseEvidence,auditCheckedAt:null,auditVerified:self?null:true,attributionRequired:self?null:false,attributionText:self?null:r.author+" · CC0",modificationNotes:"Original bytes preserved; responsive previews are re-encoded.",thirdPartyRights:r.thirdPartyRights,aiGenerated:r.aiGenerated,reviewStatus:"verified",canPubliclyDisplay:true,canOfferDownload:true,publiclyAccessible:true,externalAccessible:false,parentAssetIds:[],reviewedAt:r.reviewedAt,reviewedBy:r.reviewedBy,notes:"V1.6 reviewed intake; human decision recorded."};
 if(r.aiGenerated)record.provider=r.provider;
 return record;
}
export async function buildIntegration({root=ROOT,batch}){
 root=await realpath(root);
 if(typeof batch!=="string"||!/^[a-z0-9][a-z0-9-]{0,63}$/.test(batch))throw new Error("Invalid batch ID");
 const stage=path.join(root,"wallpaper-imports"),dir=path.join(stage,batch),originals=path.join(dir,"originals");
 for(const p of [stage,dir,originals])await safeDirectory(p);
 const manifestPath=path.join(dir,"review.json");
 const manifest=await safeRead(manifestPath,4*1024*1024);
 const review=JSON.parse(manifest);
 const preflight=await preflightWallpaperBatch({root,batch});
 if(!preflight.ok)throw new Error("Release preflight failed");
 const scan=await scanWallpaperSimilarity({root,batch});
 if(!scan.complete||scan.matches.length)throw new Error("Similarity review unresolved");
 if(!(await safeRead(manifestPath,4*1024*1024)).equals(manifest))throw new Error("Review manifest changed");
 const changes=[],sources=new Map();
 async function load(rel){
  const before=await safeRead(path.join(root,rel),8*1024*1024);
  sources.set(rel,before);return before.toString("utf8");
 }
 const registry=JSON.parse(await load("data/media-rights.json"));
 let gallery=await load("lib/wallpapers.ts"),tags=await load("lib/wallpaper-discovery.ts");
 const variantSource=await load("lib/image-variants.generated.ts");
 const variantMarker="export const IMAGE_VARIANTS: Record<string, ImageVariantEntry> = ";
 const start=variantSource.indexOf(variantMarker);
 if(start<0||!variantSource.trimEnd().endsWith(";"))throw new Error("Variant manifest format changed");
 const variants=JSON.parse(variantSource.trimEnd().slice(start+variantMarker.length,-1));
 const messages={};
 for(const l of LOCALES)messages[l]=JSON.parse(await load("messages/"+l+".json"));
 let total=0;
 const addImage=async(name,bytes)=>{
  total+=bytes.length;
  if(total>MAX_TOTAL)throw new Error("Integration exceeds 256 MiB; split the batch");
  const rel="public/images/wallpapers/"+name;
  await safeDirectory(path.dirname(path.join(root,rel)));
  await absent(path.join(root,rel));
  if(changes.some(c=>c.rel===rel))throw new Error("Duplicate destination");
  changes.push({rel,before:null,after:bytes});
 };
 for(const row of review.accepted){
  const id=row.slug,record=rights(row);
  if(!/^[a-z0-9][a-z0-9-]{0,65}-h[a-f0-9]{10}$/.test(id)||![".jpg",".png",".webp"].includes(row.extension))throw new Error("Invalid draft ID");
  const name=id+row.extension;
  if(row.original!=="originals/"+name||row.proposedPublicPath!=="/images/wallpapers/"+name)throw new Error("Invalid source path");
  if(gallery.includes('"'+id+'"')||tags.includes('"'+id+'"')||Object.hasOwn(variants,row.proposedPublicPath))throw new Error("Gallery identifier already exists");
  if(registry.assets.some(a=>a.assetId===record.assetId||a.sha256===row.sha256||a.path===record.path))throw new Error("Registry collision");
  const bytes=await safeRead(path.join(originals,name),24*1024*1024);
  const info=await inspectWallpaper(bytes,name);
  if(["sha256","bytes","mime","width","height","extension"].some(k=>info[k]!==row[k]))throw new Error("Original facts changed");
  const seed={id,title:row.copy.en.title,styleId:row.styleId,alt:row.copy.en.alt,imageOverride:row.proposedPublicPath,license:record.licenseType==="CC0"?"verified":"self-authored"};
  if(record.licenseType==="CC0")seed.source={title:record.sourceTitle,pageUrl:record.sourceUrl,author:record.author,license:"CC0",licenseUrl:record.licenseUrl};
  gallery=insert(gallery,"\n] satisfies readonly PresetWallpaperSeed[];","\n  "+JSON.stringify(seed)+",");
  gallery=insert(gallery,"const IMAGE_DIMENSIONS: Record<string, { width: number; height: number }> = {","").replace("const IMAGE_DIMENSIONS: Record<string, { width: number; height: number }> = {",()=> "const IMAGE_DIMENSIONS: Record<string, { width: number; height: number }> = {\n  "+JSON.stringify(id)+": { width: "+info.width+", height: "+info.height+" },");
  tags=insert(tags,"const tags: Record<string, readonly Tag[]> = {","").replace("const tags: Record<string, readonly Tag[]> = {",()=> "const tags: Record<string, readonly Tag[]> = {\n  "+JSON.stringify(id)+": "+JSON.stringify(row.tags)+",");
  registry.assets.push(record);
  for(const l of LOCALES){
   const m=messages[l].galleryWallpapers;
   if(!m||Object.hasOwn(m,id))throw new Error("Translation collision: "+l);
   m[id]=Object.fromEntries(copyKeys.map(k=>[k,row.copy[l][k]]));
  }
  await addImage(name,bytes);
  const widths=[];
  for(const width of [640,960,1280,1920]){
   if(width>info.width)continue;
   const derivative=await sharp(bytes,{limitInputPixels:40_000_000}).resize({width,withoutEnlargement:true}).webp({quality:80}).toBuffer();
   await addImage(id+"-"+width+".webp",derivative);widths.push(width);
  }
  if(widths.length)variants[row.proposedPublicPath]={widths,natural:info.width};
 }
 registry.counts={total:registry.assets.length};
 for(const s of ["verified","pending","restricted","rejected","removed"])registry.counts[s]=registry.assets.filter(a=>a.reviewStatus===s).length;
 const outputs={"data/media-rights.json":json(registry),"lib/wallpapers.ts":gallery,"lib/wallpaper-discovery.ts":tags,"lib/image-variants.generated.ts":variantSource.slice(0,start+variantMarker.length)+JSON.stringify(variants,null,2)+";\n"};
 for(const l of LOCALES)outputs["messages/"+l+".json"]=json(messages[l]);
 for(const [rel,after] of Object.entries(outputs))changes.push({rel,before:sources.get(rel),after:Buffer.from(after)});
 if(!(await safeRead(manifestPath,4*1024*1024)).equals(manifest))throw new Error("Review manifest changed");
 return {root,batch,manifestPath,manifest,changes,imported:review.accepted.length};
}
function git(root,...args){return execFileSync("git",args,{cwd:root,encoding:"utf8",stdio:["ignore","pipe","pipe"]}).trim();}
function cleanDevelopment(root){
 const branch=git(root,"branch","--show-current");
 if(!/^feat\/wallpaper-growth-/.test(branch))throw new Error("Use a WallHaze development branch");
 if(git(root,"status","--porcelain","--untracked-files=normal"))throw new Error("Working tree must be clean before local integration");
}
export async function integrateWallpaperBatch({root=ROOT,batch,apply=false}){
 root=await realpath(root);
 if(apply)cleanDevelopment(root);
 const plan=await buildIntegration({root,batch});
 const result={batch,imported:plan.imported,files:plan.changes.map(c=>c.rel),appliedLocally:false,deployed:false};
 if(!apply)return result;
 cleanDevelopment(root);
 if(!(await safeRead(plan.manifestPath,4*1024*1024)).equals(plan.manifest))throw new Error("Review manifest changed");
 for(const c of plan.changes){
  const p=path.join(root,c.rel);
  await safeDirectory(path.dirname(p));
  if(c.before===null)await absent(p);
  else if(!(await safeRead(p,8*1024*1024)).equals(c.before))throw new Error("Tracked file changed: "+c.rel);
 }
 const written=[];
 try{
  for(const c of plan.changes){
   const p=path.join(root,c.rel);
   // Existing files are backed up in memory; new files exclusively created.
   if(c.before===null){await writeFile(p,c.after,{flag:"wx"});written.push(c);}
   else{written.push(c);await writeFile(p,c.after);}
  }
  execFileSync(process.execPath,["scripts/media/check-rights.mjs"],{cwd:root,stdio:"pipe"});
 }catch(e){
  const rollbackErrors=[];
  for(const c of written.reverse()){
   try{const p=path.join(root,c.rel);if(c.before===null)await rm(p);else await writeFile(p,c.before);}
   catch(error){rollbackErrors.push(c.rel+": "+error.message);}
  }
  if(rollbackErrors.length)throw new Error("Rollback incomplete: "+rollbackErrors.join(", "));
  throw e;
 }
 return {...result,appliedLocally:true};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [flag,batch,...rest]=process.argv.slice(2);
 if(flag!=="--batch"||!batch||rest.length>1||(rest.length&&rest[0]!=="--apply-local")){console.error("Usage: wallpapers:integrate -- --batch ID [--apply-local]");process.exitCode=1;}
 else integrateWallpaperBatch({batch,apply:rest.length===1}).then(r=>console.log(json(r))).catch(e=>{console.error("[wallpapers:integrate]",e.message);process.exitCode=1;});
}
