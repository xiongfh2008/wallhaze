import { MEDIA_RIGHTS, type MediaRightsRecord } from "@/lib/media-rights";
import type { PresetWallpaper } from "@/lib/wallpapers";
import { absoluteLocaleUrl, SITE_URL } from "@/lib/seo";
import type { Locale } from "@/i18n/routing";

/** One source of truth for visible file facts and structured metadata. */
export function publicImageFacts(w:PresetWallpaper,rights:readonly MediaRightsRecord[]=MEDIA_RIGHTS){
 if(!w.canPubliclyDisplay||!w.image||w.reviewStatus!=="verified")return null;
 const record=rights.find(r=>r.path===w.image&&r.reviewStatus==="verified"&&r.publiclyAccessible&&r.canPubliclyDisplay&&r.mime.startsWith("image/"));
 if(!record)return null;
 return {record,format:record.mime==="image/jpeg"?"JPEG":record.mime==="image/png"?"PNG":record.mime==="image/webp"?"WebP":record.mime==="image/avif"?"AVIF":record.mime,downloadable:w.canOfferDownload&&record.canOfferDownload};
}
export function wallpaperImageMetadata(w:PresetWallpaper,locale:Locale,copy:{name:string;description:string},rights:readonly MediaRightsRecord[]=MEDIA_RIGHTS){
 const facts=publicImageFacts(w,rights);
 if(!facts||!w.image)return null;
 const {record,downloadable}=facts;
 const url=absoluteLocaleUrl(locale,"/wallpapers/"+w.id);
 const terms=absoluteLocaleUrl(locale,"/terms")+"#downloads";
 // Only link the site's license for files whose audited record grants download.
 const license=w.source?.licenseUrl??record.licenseUrl??(w.license==="self-authored"&&downloadable?terms:null);
 const author=w.source?.author??(w.license==="self-authored"?"WallHaze":record.author);
 return {"@context":"https://schema.org","@type":"ImageObject",
  "@id":url+"#image",url,mainEntityOfPage:url,name:copy.name,description:copy.description,
  contentUrl:w.image.startsWith("https://")?w.image:SITE_URL+w.image,
  encodingFormat:record.mime,width:{"@type":"QuantitativeValue",value:w.width,unitCode:"E37"},
  height:{"@type":"QuantitativeValue",value:w.height,unitCode:"E37"},
  ...(record.bytes&&record.bytes>0?{contentSize:record.bytes+" bytes"}:{}),
  ...(author?{creditText:author,...(w.license==="self-authored"?{creator:{"@type":"Organization",name:author}}:w.source?{creator:{"@type":"Person",name:author}}:{})}:{}),
  ...(license?{license}:{}),
  ...(downloadable&&license?{acquireLicensePage:terms,isAccessibleForFree:true}:{}),
  ...(w.license==="self-authored"&&record.aiGenerated===false?{copyrightNotice:"© WallHaze"}:{}),
  ...(record.aiGenerated===true?{digitalSourceType:"https://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia"}:{})
 };
}
