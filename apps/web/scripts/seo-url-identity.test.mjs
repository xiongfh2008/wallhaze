import test from "node:test";
import assert from "node:assert/strict";
import {internalUrl,isInternalPage} from "./seo-url-identity.mjs";
const base="http://127.0.0.1:3100",origin="https://wallhaze.com";
const options={base,origin,documentUrl:base+"/zh/wallpapers/abc"};
test("external and non-web links never become internal",()=>{
 for(const raw of ["https://github.com/example","https://support.apple.com/guide","//example.com/terms","mailto:a@example.com","javascript:alert(1)","https://wallhaze.com.evil.test/","https://user@wallhaze.com/"])assert.equal(internalUrl(raw,options),null);
});
test("resolve relative links against the actual document and preserve query",()=>{
 assert.equal(internalUrl("../wallpapers?style=anime#grid",options),origin+"/zh/wallpapers?style=anime");
 assert.equal(internalUrl("/zh/#top",options),origin+"/zh/");
 assert.equal(internalUrl(origin+"/terms#downloads",options),origin+"/terms");
 assert.equal(internalUrl(base+"/",options),origin+"/");
});
test("media paths do not masquerade as page links",()=>{
 assert.equal(isInternalPage(origin+"/videos/live-demos/a.mp4"),false);
 assert.equal(isInternalPage(origin+"/video-sitemap.xml"),false);
 assert.equal(isInternalPage(origin+"/wallpapers/collections/nature"),true);
});
