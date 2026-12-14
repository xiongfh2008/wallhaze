import { absoluteLocaleUrl, SITE_URL } from "@/lib/seo";
import { routing, type Locale } from "@/i18n/routing";
import type { LiveDemo } from "@/lib/live-demos";
import { publicLiveWallpapers } from "@/lib/public-live-wallpapers";

export type VideoCopy={name:string;description:string};
export function videoStructuredData(item:LiveDemo,locale:Locale,copy:VideoCopy){
 const url=absoluteLocaleUrl(locale,"/live-wallpapers/"+item.id);
 return {"@context":"https://schema.org","@type":"VideoObject",
  name:copy.name,description:copy.description,thumbnailUrl:[SITE_URL+item.poster],
  contentUrl:SITE_URL+item.video,url,mainEntityOfPage:url,
  duration:"PT"+item.durationSeconds+"S",width:item.width,height:item.height,
  encodingFormat:"video/mp4",isAccessibleForFree:true,
  // First publication date must be verified before adding uploadDate.
 };
}
const XML_ESCAPES:Record<string,string>={"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"};
const xmlEscape=(value:string)=>value.replace(/[&<>"']/g,c=>XML_ESCAPES[c]);
/** Separate video sitemap independent of framework metadata serialization. */
export function buildVideoSitemap(copy:(locale:Locale,item:LiveDemo)=>VideoCopy,items:readonly LiveDemo[]=publicLiveWallpapers()):string{
 const rows=items.flatMap(item=>routing.locales.map(locale=>{
  const meta=videoStructuredData(item,locale,copy(locale,item));
  return "<url><loc>"+xmlEscape(meta.url)+"</loc><video:video>"+
    "<video:thumbnail_loc>"+xmlEscape(meta.thumbnailUrl[0])+"</video:thumbnail_loc>"+
    "<video:title>"+xmlEscape(meta.name)+"</video:title>"+
    "<video:description>"+xmlEscape(meta.description)+"</video:description>"+
    "<video:content_loc>"+xmlEscape(meta.contentUrl)+"</video:content_loc>"+
    "</video:video></url>";
 }));
 return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">'+rows.join("\n")+"</urlset>";
}
