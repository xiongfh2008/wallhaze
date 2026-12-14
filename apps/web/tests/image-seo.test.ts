import {describe,it,expect} from "vitest";
import {PUBLIC_WALLPAPERS,PRESET_WALLPAPERS} from "@/lib/wallpapers";
import {publicImageFacts,wallpaperImageMetadata} from "@/lib/image-seo";
import {MEDIA_RIGHTS} from "@/lib/media-rights";
import {WALLPAPER_COLLECTIONS,relatedCollections,getCollectionWallpapers} from "@/lib/collections";
describe("public image metadata",()=>{
 it("matches actual public asset records and dimensions",()=>{
  for(const w of PUBLIC_WALLPAPERS){
   const facts=publicImageFacts(w);
   expect(facts,w.id).not.toBeNull();
   const data=wallpaperImageMetadata(w,"zh",{name:w.title,description:w.alt});
   expect(data?.encodingFormat).toBe(facts?.record.mime);
   expect(data?.width.value).toBe(w.width);
   expect(data?.height.value).toBe(w.height);
   expect(data?.url).toBe("https://wallhaze.com/zh/wallpapers/"+w.id);
   if(facts?.record.aiGenerated===true)expect(data).not.toHaveProperty("copyrightNotice");
  }
 });
 it("excludes withdrawn and display-only download claims",()=>{
  const w=PUBLIC_WALLPAPERS.find(x=>x.canOfferDownload)!;
  expect(wallpaperImageMetadata(w,"en",{name:w.title,description:w.alt},[])).toBeNull();
  for(const pending of PRESET_WALLPAPERS.filter(x=>!x.canPubliclyDisplay))expect(publicImageFacts(pending)).toBeNull();
  const rights=MEDIA_RIGHTS.map(r=>r.path===w.image?{...r,canOfferDownload:false}:r);
  const data=wallpaperImageMetadata(w,"en",{name:w.title,description:w.alt},rights);
  expect(data).not.toHaveProperty("acquireLicensePage");
  expect(data).not.toHaveProperty("isAccessibleForFree");
 });
 it("links only to overlapping published collections",()=>{
  for(const c of WALLPAPER_COLLECTIONS){
   const ids=new Set(getCollectionWallpapers(c).map(w=>w.id));
   for(const r of relatedCollections(c)){
    expect(r.collection.slug).not.toBe(c.slug);
    expect(r.shared).toBe(getCollectionWallpapers(r.collection).filter(w=>ids.has(w.id)).length);
    expect(r.shared).toBeGreaterThan(0);
   }
  }
 });
});
