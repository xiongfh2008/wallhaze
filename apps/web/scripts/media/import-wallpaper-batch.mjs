#!/usr/bin/env node
/** Local-only, unapproved wallpaper intake. No public/ writes, no registry
 * mutation, no AI/provider calls. Each immutable original is copied as-is.
 */
import {createHash,randomUUID} from "node:crypto";
import {lstat,mkdir,readdir,readFile,realpath,rename,rm,writeFile} from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
import sharp from "sharp";

const WEB_ROOT=path.resolve(import.meta.dirname,"../..");
const LIMIT_FILES=100, LIMIT_BYTES=24*1024*1024, LIMIT_PIXELS=40_000_000;
const LOCALES=["en","zh","ja","ko","es","fr","de"];
const formats={jpeg:{extension:".jpg",mime:"image/jpeg"},png:{extension:".png",mime:"image/png"},webp:{extension:".webp",mime:"image/webp"}};
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
const json=value=>JSON.stringify(value,null,2)+"\n";
function within(root,file){const relative=path.relative(root,file);return relative===""||(!relative.startsWith(".."+path.sep)&&relative!==".."&&!path.isAbsolute(relative));}
async function existing(file){try{await lstat(file);return true;}catch(e){if(e.code==="ENOENT")return false;throw e;}}
function slugFor(name,hash){
 const base=path.basename(name,path.extname(name)).normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,65).replace(/-+$/,"");
 // Names ending in -WIDTH.webp would be mistaken for responsive derivatives.
 return (base||"wallpaper")+"-h"+hash.slice(0,10);
}
function device(width,height){const ratio=width/height;return ratio<=.65?"phone":ratio<=1.12?"tablet":"desktop";}
function sourceExtensionMatches(name,format){const ext=path.extname(name).toLowerCase();return format==="jpeg"?[".jpg",".jpeg"].includes(ext):formats[format]?.extension===ext;}
export async function inspectWallpaper(bytes,name){
 if(bytes.length===0||bytes.length>LIMIT_BYTES)throw new Error("File exceeds allowed byte size or is empty");
 const input=sharp(bytes,{limitInputPixels:LIMIT_PIXELS,failOn:"warning"});
 const meta=await input.metadata();
 if(!Object.hasOwn(formats,meta.format)||!sourceExtensionMatches(name,meta.format))throw new Error("Only matching JPG, PNG and WebP files are accepted");
 if((meta.pages??1)!==1)throw new Error("Animated or multipage images are not accepted");
 if(!Number.isSafeInteger(meta.width)||!Number.isSafeInteger(meta.height)||meta.width<128||meta.height<128||meta.width*meta.height>LIMIT_PIXELS)throw new Error("Invalid or unsupported image dimensions");
 if(meta.orientation!==undefined&&meta.orientation!==1)throw new Error("EXIF orientation requires manual correction before intake");
 const hash=sha(bytes),slug=slugFor(name,hash);
 // Decode source and create a bounded private review image; metadata is
 // removed by sharp by default. No upscale and no original modification.
 const preview=await input.resize({width:640,height:640,fit:"inside",withoutEnlargement:true}).webp({quality:80}).toBuffer();
 const previewMeta=await sharp(preview).metadata();
 return {slug,sha256:hash,bytes:bytes.length,mime:formats[meta.format].mime,extension:formats[meta.format].extension,
  width:meta.width,height:meta.height,nativeDevice:device(meta.width,meta.height),
  originalMetadataPresent:Boolean(meta.exif||meta.iptc||meta.xmp),preview,previewWidth:previewMeta.width,previewHeight:previewMeta.height};
}
function parseRegistry(registry){
 if(!Array.isArray(registry?.assets))throw new Error("Invalid media rights registry");
 const hashes=new Map(),paths=new Set();
 for(const a of registry.assets){
  if(typeof a.sha256==="string"&&/^[a-f0-9]{64}$/.test(a.sha256))hashes.set(a.sha256,a.assetId);
  if(typeof a.path==="string")paths.add(a.path);
 }
 return {hashes,paths};
}
async function checkedInputDir(root,inbox){
 const absolute=path.resolve(inbox);
 if(!(await lstat(absolute)).isDirectory())throw new Error("Inbox must be a real directory, not a symlink");
 const actual=await realpath(absolute);
 const repo=path.resolve(root,"../..");
 const protectedDirs=[path.join(root,"public"),path.join(root,"wallpaper-imports"),path.join(root,"private-media"),path.join(repo,"wallhaze"),path.join(repo,".git")];
 if(protectedDirs.some(d=>within(d,actual)||within(actual,d)))throw new Error("Use a dedicated input folder, outside protected and public directories");
 return actual;
}
export async function importWallpaperBatch({root=WEB_ROOT,inbox,batch,dryRun=true}){
 if(!inbox||typeof batch!=="string"||!/^[a-z0-9][a-z0-9-]{0,63}$/.test(batch))throw new Error("Use a dedicated --inbox and a lowercase --batch ID");
 root=await realpath(root);
 const source=await checkedInputDir(root,inbox);
 const registry=JSON.parse(await readFile(path.join(root,"data","media-rights.json"),"utf8"));
 const {hashes,paths}=parseRegistry(registry);
 const stageRoot=path.join(root,"wallpaper-imports");
 if(await existing(stageRoot)){
  if(!(await lstat(stageRoot)).isDirectory()||(await realpath(stageRoot))!==stageRoot)throw new Error("Unsafe staging root");
 }
 const destination=path.join(stageRoot,batch);
 if(await existing(destination))throw new Error("Batch already exists; use a new ID. Never overwrite reviewed originals.");
 const entries=(await readdir(source,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name,"en"));
 if(entries.length>LIMIT_FILES)throw new Error("Inbox exceeds 100 entries; split into smaller batches");
 const report={version:1,batch,reviewStatus:"pending",publiclyAccessible:false,canOfferDownload:false,accepted:[],duplicates:[],rejected:[],ignored:[]};
 let temp=null;
 try{
  if(!dryRun){
   await mkdir(stageRoot,{recursive:true});
   temp=path.join(stageRoot,".intake-"+randomUUID());
   await mkdir(temp);
   await mkdir(path.join(temp,"originals"));
   await mkdir(path.join(temp,"previews"));
  }
  for(const entry of entries){
   if(!entry.isFile()){report.rejected.push({file:entry.name,reason:"Not a regular file; symlinks and subdirectories are not read"});continue;}
   if(!/\.(jpe?g|png|webp)$/i.test(entry.name)){report.ignored.push({file:entry.name,reason:"Unsupported extension"});continue;}
   let bytes,info;
   try{
    const filename=path.join(source,entry.name);
    const stat=await lstat(filename);
    if(!stat.isFile()||stat.size>LIMIT_BYTES||stat.size===0)throw new Error("Not a regular file or invalid file size");
    bytes=await readFile(filename);
    info=await inspectWallpaper(bytes,entry.name);
   }catch(error){report.rejected.push({file:entry.name,reason:error instanceof Error?error.message:"Image inspection failed"});continue;}
   const existing=hashes.get(info.sha256);
   if(existing){report.duplicates.push({file:entry.name,sha256:info.sha256,duplicateOf:existing});continue;}
   const publicPath="/images/wallpapers/"+info.slug+info.extension;
   if(paths.has(publicPath)||report.accepted.some(a=>a.slug===info.slug)){report.rejected.push({file:entry.name,reason:"Proposed path or slug collision"});continue;}
   const {preview,...facts}=info;
   const original="originals/"+info.slug+info.extension,previewPath="previews/"+info.slug+".webp";
   if(temp){await writeFile(path.join(temp,original),bytes,{flag:"wx"});await writeFile(path.join(temp,previewPath),preview,{flag:"wx"});}
   hashes.set(info.sha256,"batch:"+info.slug);paths.add(publicPath);
   report.accepted.push({sourceFilename:entry.name,...facts,original,preview:previewPath,
    proposedPublicPath:publicPath,reviewStatus:"pending",publiclyAccessible:false,canOfferDownload:false,
    styleId:null,tags:[],seriesId:null,
    copy:Object.fromEntries(LOCALES.map(l=>[l,{title:"",alt:"",description:"",seoTitle:"",seoDescription:""}])),
    review:{sourceType:null,sourceUrl:null,author:null,provider:null,aiGenerated:"unknown",licenseType:null,licenseEvidence:null,reviewedBy:null,reviewedAt:null,approvedDisplay:false,approvedDownload:false,metadataReviewed:false}});
  }
  if(temp){
   await writeFile(path.join(temp,"review.json"),json(report),{flag:"wx"});
   if(await existing(destination))throw new Error("Batch already exists");
   await rename(temp,destination);temp=null;
  }
  return report;
 }finally{if(temp)await rm(temp,{recursive:true,force:true});}
}
async function main(){
 const args=process.argv.slice(2);
 let inbox,batch,stage=false;
 for(let i=0;i<args.length;i++){
  const arg=args[i];
  if(arg==="--stage"){stage=true;continue;}
  if(arg==="--inbox"||arg==="--batch"){
   const value=args[++i];if(!value||value.startsWith("--"))throw new Error("Missing value for "+arg);
   if(arg==="--inbox")inbox=value;else batch=value;
  }else throw new Error("Unknown argument "+arg);
 }
 const report=await importWallpaperBatch({inbox,batch,dryRun:!stage});
 console.log(json({mode:stage?"private-stage":"dry-run",...report}));
 if(report.rejected.length)process.exitCode=2;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error("[wallpapers:import]",e.message);process.exitCode=1;});
