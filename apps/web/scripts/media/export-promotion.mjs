#!/usr/bin/env node
/** Local, manual social promotion drafts. Never uploads, posts, calls AI or
 * alters public files. External promotion permission is a human decision. */
import {createHash} from "node:crypto";
import {lstat,mkdir,readFile,realpath,rm,writeFile} from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
import sharp from "sharp";
import { LIVE_DEMOS } from "../../lib/live-demos.ts";

const ROOT=path.resolve(import.meta.dirname,"../..");
const SITE="https://wallhaze.com";
const MAX_BYTES=24*1024*1024;
const MAX_PIXELS=40_000_000;
const sha=b=>createHash("sha256").update(b).digest("hex");
const LOCALES={
 en:"Browse and download the free original wallpaper:",
 zh:"浏览并免费下载原始壁纸：",
 ja:"オリジナルの無料壁紙を閲覧・ダウンロード：",
 ko:"무료 원본 배경화면 보기 및 다운로드:",
 es:"Explora y descarga el fondo original gratis:",
 fr:"Découvrez et téléchargez le fond original gratuit :",
 de:"Das kostenlose Original-Hintergrundbild ansehen und herunterladen:"
};
const LIVE_ACTION={
 en:"Watch and download this free MP4 live wallpaper",
 zh:"预览并免费下载这款 MP4 动态壁纸",
 ja:"動く壁紙をプレビューしてMP4を無料ダウンロード",
 ko:"움직이는 배경화면을 미리 보고 MP4로 무료 다운로드하세요",
 es:"Mira y descarga gratis este fondo animado en MP4",
 fr:"Découvrez ce fond d’écran animé et téléchargez gratuitement le MP4",
 de:"Animiertes Hintergrundbild ansehen und kostenlos als MP4 herunterladen"
};
const FORMATS={pinterest:{width:1000,height:1500},bluesky:{width:1200,height:900}};
const clean=v=>typeof v==="string"?v.replace(/[\u0000-\u001f\u007f]/g," ").replace(/\s+/g," ").trim():"";
const graphemes=v=>Array.from(new Intl.Segmenter(undefined,{granularity:"grapheme"}).segment(v),x=>x.segment);
function clip(v,max){const a=graphemes(v);return a.length<=max?v:a.slice(0,Math.max(0,max-1)).join("").trimEnd()+"…";}
function validate({slug,locale,week,channel}){
 if(typeof slug!=="string"||!/^[a-z0-9][a-z0-9-]{0,79}$/.test(slug))throw Error("Invalid wallpaper ID");
 if(!Object.hasOwn(LOCALES,locale))throw Error("Unsupported locale");
 if(typeof week!=="string"||!/^(0[1-9]|[1-4][0-9]|5[0-3])$/.test(week))throw Error("Week must be 01–53");
 if(channel!=="both"&&!Object.hasOwn(FORMATS,channel))throw Error("Unsupported channel");
}
async function realDirectory(dir){
 if(!(await lstat(dir)).isDirectory()||await realpath(dir)!==dir)throw Error("Unsafe directory");
}
async function safeRead(file,max=MAX_BYTES){
 await realDirectory(path.dirname(file));
 const st=await lstat(file);
 if(!st.isFile()||st.size<1||st.size>max||await realpath(file)!==file)throw Error("Unsafe or oversized file");
 return readFile(file);
}
export function selectPromotionAsset(registry,slug){
 if(typeof slug!=="string"||!/^[a-z0-9][a-z0-9-]{0,79}$/.test(slug)||!Array.isArray(registry?.assets))throw Error("Invalid asset selection");
 const matches=registry.assets.filter(a=>a.assetId==="wallpaper."+slug||a.assetId==="incoming.wallpaper."+slug);
 const eligible=matches.filter(a=>a.reviewStatus==="verified"&&a.publiclyAccessible===true&&a.canPubliclyDisplay===true&&a.canOfferDownload===true);
 if(eligible.length!==1)throw Error("Exactly one cleared public original is required");
 const asset=eligible[0];
 if(![".jpg",".jpeg",".png",".webp"].some(ext=>asset.path==="/images/wallpapers/"+slug+ext)||!/^[a-f0-9]{64}$/.test(asset.sha256??"")||!Number.isSafeInteger(asset.bytes)||asset.bytes<1||asset.bytes>MAX_BYTES||!clean(asset.licenseEvidence))throw Error("Invalid original registry record");
 // Narrower than gallery publication: exclude unknown/provider-unverified
 // terms, owner-release-only uploads and display-only live posters.
 const self=asset.licenseType==="self-authored"&&["self-authored","self-authored-ai","project-generated-ai"].includes(asset.sourceType);
 const cc0=asset.licenseType==="CC0"&&asset.sourceType==="wikimedia-cc0"&&asset.auditVerified===true&&clean(asset.author)&&clean(asset.sourceUrl)&&clean(asset.licenseUrl);
 if(!self&&!cc0)throw Error("Off-site reuse requires separate review; licence outside supported promotion policy");
 return asset;
}
// An active MP4 may be exported locally after a second rights check.
// Its poster is display-only and must never be included in the packet.
async function inspectLive({root,slug,locale,week,channel,registry,messages}){
 const demo=LIVE_DEMOS.find(item=>item.id===slug);
 if(!demo || demo.video!=="/videos/live-demos/"+slug+".mp4" || demo.poster!=="/videos/live-demos/"+slug+".jpg")throw Error("Unknown or archived live wallpaper");
 async function readAsset(kind,url,mime){
  const id=kind+"."+slug;
  const matches=registry.assets.filter(a=>a.assetId===id||a.path===url);
  const a=matches[0];
  if(matches.length!==1||a.assetId!==id||a.path!==url||a.mime!==mime||
   a.reviewStatus!=="verified"||a.publiclyAccessible!==true||a.canPubliclyDisplay!==true||
   (kind==="video"&&a.canOfferDownload!==true))throw Error("Missing or ambiguous live rights for "+kind);
  const bytes=await safeRead(path.join(root,"public",url));
  if(bytes.length!==a.bytes||sha(bytes)!==a.sha256)throw Error("Live "+kind+" hash or byte count changed");
  return {asset:a,bytes};
 }
 const {asset,bytes}=await readAsset("video",demo.video,"video/mp4");
 if(asset.licenseType!=="self-authored"||!["self-authored-ai","self-authored","project-generated-ai"].includes(asset.sourceType)||
    !clean(asset.licenseEvidence)||!clean(asset.thirdPartyRights)||bytes.toString("ascii",4,8)!=="ftyp")throw Error("Unsupported live source or provenance");
 await readAsset("poster",demo.poster,"image/jpeg");
 const localized=messages.gallery?.liveDemos?.[slug];
 const meta={width:demo.width,height:demo.height,durationSeconds:demo.durationSeconds};
 const copies=(channel==="both"?Object.keys(FORMATS):[channel]).map(platform=>
  promotionCopy({slug,locale,week,channel:platform,title:localized?.title,alt:localized?.alt,attribution:asset.attributionText??asset.author??"",...meta,live:true}));
 return {root,asset,video:bytes,meta,copies};
}
export function promotionCopy({slug,locale,week,channel,title,alt,attribution="",width,height,live=false}){
 validate({slug,locale,week,channel});
 if(channel==="both"||!clean(title)||!clean(alt)||!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1)throw Error("Missing verified copy or dimensions");
 const ratio=width/height;
 const device=live?"live":ratio<=.65?"phone":ratio<=1.12?"tablet":"desktop";
 const canonical=SITE+(locale==="en"?"":"/"+locale)+(live?"/live-wallpapers/":"/wallpapers/")+slug;
 const url=new URL(canonical);
 url.searchParams.set("utm_source",channel);
 url.searchParams.set("utm_medium","social");
 url.searchParams.set("utm_campaign",device+"_wallpapers_w"+week);
 url.searchParams.set("utm_content",slug);
 const link=url.toString();
 const line=clean(title)+" · "+width+" × "+height+(live?" · MP4":"");
 const action=live?LIVE_ACTION[locale]:LOCALES[locale];
 const credit=clean(attribution);
 const description=clip([clean(alt),line,action,credit].filter(Boolean).join("\n"),400);
 const footer="\n"+action+"\n"+link+(credit?"\n"+credit:"");
 const allowance=280-graphemes(footer).length;
 if(channel==="bluesky"&&allowance<1)throw Error("Link and credit exceed draft length budget");
 const post=channel==="bluesky"?clip(line,allowance)+footer:null;
 return {channel,canonical,url:link,device,title:clip(clean(title),100),description,alt:clip(clean(alt),900),post,attribution:credit,originalDimensions:{width,height}};
}
export async function inspectPromotion({root=ROOT,slug,locale="en",week,channel="both",kind="image"}){
 validate({slug,locale,week,channel});
 root=await realpath(root);
 if(kind!=="image"&&kind!=="video")throw Error("Unsupported media kind");
 const folder=kind==="video"?"videos":"images";
 const publicDir=path.join(root,"public"),imageDir=path.join(publicDir,folder,kind==="video"?"live-demos":"wallpapers");
 for(const d of [publicDir,path.join(publicDir,folder),imageDir,path.join(root,"data"),path.join(root,"messages")])await realDirectory(d);
 const registry=JSON.parse(await safeRead(path.join(root,"data","media-rights.json"),8*1024*1024));
 const messages=JSON.parse(await safeRead(path.join(root,"messages",locale+".json"),8*1024*1024));
 if(kind==="video")return inspectLive({root,slug,locale,week,channel,registry,messages});
 const asset=selectPromotionAsset(registry,slug);
 const localized=Object.hasOwn(messages.galleryWallpapers??{},slug)?messages.galleryWallpapers[slug]:null;
 if(!clean(localized?.title)||!clean(localized?.alt))throw Error("Missing localized gallery title or alt text");
 const original=await safeRead(path.join(imageDir,path.basename(asset.path)));
 if(original.length!==asset.bytes||sha(original)!==asset.sha256)throw Error("Original hash or byte count changed");
 const input=sharp(original,{limitInputPixels:MAX_PIXELS,failOn:"warning"});
 const meta=await input.metadata();
 const expected={jpeg:"image/jpeg",png:"image/png",webp:"image/webp"}[meta.format];
 if(!expected||asset.mime!==expected||(meta.pages??1)!==1||!Number.isSafeInteger(meta.width)||!Number.isSafeInteger(meta.height)||meta.width<128||meta.height<128||(meta.orientation??1)!==1)throw Error("Unsupported original image");
 const copies=(channel==="both"?Object.keys(FORMATS):[channel]).map(platform=>
  promotionCopy({slug,locale,week,channel:platform,title:localized.title,alt:localized.alt,attribution:asset.attributionText??asset.author??"",width:meta.width,height:meta.height}));
 return {root,asset,input,meta,copies};
}
export async function exportPromotion({root=ROOT,slug,locale="en",week,channel="both",reviewedForPromotion=false,campaign,kind="image"}){
 if(reviewedForPromotion!==true)throw Error("Review external promotional and derivative rights first; explicit operator acknowledgement required");
 const inspected=await inspectPromotion({root,slug,locale,week,channel,kind});
 const {asset,input,meta,copies}=inspected;
 let outputRoot=path.join(inspected.root,"promotion-drafts");
 try{await mkdir(outputRoot);}catch(e){if(e.code!=="EEXIST")throw e;}
 await realDirectory(outputRoot);
 if(campaign!==undefined){
  if(typeof campaign!=="string"||!/^campaign-[a-z0-9-]{1,64}$/.test(campaign))throw Error("Invalid campaign folder");
  outputRoot=path.join(outputRoot,campaign);
  await realDirectory(outputRoot);
 }
 const target=path.join(outputRoot,(kind==="video"?"live-":"")+slug+"-"+locale+"-w"+week+"-"+channel);
 // Exclusive output, no accidental replacement of reviewed drafts.
 await mkdir(target);
 try{
  const drafts=[];
  for(const copy of copies){
   const platform=copy.channel;
   let draft;
   if(kind==="video"){
    const filename=platform+".mp4";
    await writeFile(path.join(target,filename),inspected.video,{flag:"wx"});
    draft={...copy,filename,artwork:meta,sha256:asset.sha256};
   }else{
    const {width,height}=FORMATS[platform];
    // Fit inside a padded promotional canvas. Never crop, stretch, or
    // upscale the original. The output is not a native wallpaper variant.
    const image=await input.clone().flatten({background:"#151521"}).toColourspace("srgb").resize({width,height,fit:"inside",withoutEnlargement:true}).toBuffer({resolveWithObject:true});
    const left=Math.floor((width-image.info.width)/2),top=Math.floor((height-image.info.height)/2);
    const bytes=await sharp({create:{width,height,channels:3,background:"#151521"}}).composite([{input:image.data,left,top}]).jpeg({quality:88,mozjpeg:true}).toBuffer();
    const filename=platform+".jpg";
    await writeFile(path.join(target,filename),bytes,{flag:"wx"});
    draft={...copy,filename,canvas:{width,height},artwork:{width:image.info.width,height:image.info.height},sha256:sha(bytes)};
   }
   const body=platform==="pinterest"?[copy.title,copy.description,copy.url,"Alt: "+copy.alt].join("\n\n"):[copy.post,"Alt: "+copy.alt].join("\n\n");
   await writeFile(path.join(target,platform+".txt"),body+"\n",{flag:"wx"});
   drafts.push(draft);
  }
  const manifest={version:1,kind,slug,locale,week,sourceSha256:asset.sha256,license:asset.licenseType,sourceUrl:asset.sourceUrl??null,originalDimensions:{width:meta.width,height:meta.height},reviewBeforePosting:true,posted:false,drafts};
  await writeFile(path.join(target,"promotion.json"),JSON.stringify(manifest,null,2)+"\n",{flag:"wx"});
  return {directory:target,...manifest};
 }catch(e){await rm(target,{recursive:true,force:true});throw e;}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2),options={};
 const names={"--kind":"kind","--slug":"slug","--locale":"locale","--week":"week","--channel":"channel"};
 try{
  for(let i=0;i<args.length;i++){
   const flag=args[i];
   if(flag==="--reviewed-for-promotion"){
    if(options.reviewedForPromotion)throw Error("Duplicate flag");
    options.reviewedForPromotion=true;continue;
   }
   if(!Object.hasOwn(names,flag)||Object.hasOwn(options,names[flag])||!args[i+1]||args[i+1].startsWith("--"))throw Error("Invalid or duplicate option");
   options[names[flag]]=args[++i];
  }
  const result=await exportPromotion(options);
  console.log(JSON.stringify(result,null,2));
 }catch(e){console.error("[wallpapers:promote]",e.message);process.exitCode=1;}
}
