import {describe,it,expect} from "vitest";
import {buildVideoSitemap,videoStructuredData} from "@/lib/video-seo";
import {publicLiveWallpapers} from "@/lib/public-live-wallpapers";
import robots from "@/app/robots";
describe("video SEO",()=>{
 it("includes all localized cleared videos, safely escapes XML, and advertises the sitemap",()=>{
  const xml=buildVideoSitemap((locale,item)=>({name:locale+" "+item.id+" & <test>",description:"Original & free"}));
  expect(xml.match(/<video:video>/g)).toHaveLength(publicLiveWallpapers().length*7);
  expect(xml).toContain("&amp; &lt;test&gt;");
  expect(xml).toContain("https://wallhaze.com/zh/live-wallpapers/haunted-manor");
  expect(xml).not.toContain("night-sakura.mp4");
  expect(buildVideoSitemap(()=>({name:"",description:""}),[])).not.toContain("<video:video>");
  expect(robots().sitemap).toContain("https://wallhaze.com/video-sitemap.xml");
 });
 it("uses the actual source, poster, duration and canonical; never invents a publication date",()=>{
  const item=publicLiveWallpapers()[0];
  const data=videoStructuredData(item,"de",{name:"Original",description:"MP4"});
  expect(data).toMatchObject({"@type":"VideoObject",url:"https://wallhaze.com/de/live-wallpapers/"+item.id,contentUrl:"https://wallhaze.com"+item.video,thumbnailUrl:["https://wallhaze.com"+item.poster],duration:"PT"+item.durationSeconds+"S"});
  expect(data).not.toHaveProperty("uploadDate");
 });
});
