import { createTranslator } from "next-intl";
import { buildVideoSitemap } from "@/lib/video-seo";
import en from "@/messages/en.json";
import zh from "@/messages/zh.json";
import ja from "@/messages/ja.json";
import ko from "@/messages/ko.json";
import es from "@/messages/es.json";
import fr from "@/messages/fr.json";
import de from "@/messages/de.json";
const messages={en,zh,ja,ko,es,fr,de};
export function GET(){
 const xml=buildVideoSitemap((locale,item)=>{
  const labels:Record<string,string>=messages[locale].liveGallery;
  const name=labels[item.id];
  if(!name)throw new Error("Missing localized video name: "+item.id);
  const t=createTranslator({locale,messages:{liveGallery:messages[locale].liveGallery},namespace:"liveGallery"});
  return {name:t("detailTitle",{name}),description:t("detailDescription",{name,width:item.width,height:item.height})};
 });
 return new Response(xml,{headers:{"Content-Type":"application/xml; charset=utf-8","Cache-Control":"public, max-age=300"}});
}
