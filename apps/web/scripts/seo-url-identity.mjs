/** URL identities for the internal crawl graph. Never convert external origins
 * to local paths. Query-bearing links are checked as-is, not silently counted
 * as canonical page inbound links. Fragments are navigation, not new pages. */
export function internalUrl(raw,{base,origin,documentUrl=base}){
 try{
  const u=new URL(raw,documentUrl);
  if(!["http:","https:"].includes(u.protocol)||u.username||u.password)return null;
  if(![new URL(base).origin,new URL(origin).origin].includes(u.origin))return null;
  u.hash="";
  return new URL(origin).origin+u.pathname+u.search;
 }catch{return null;}
}
export function isInternalPage(url){
 const u=new URL(url);
 return !/\.(png|jpe?g|webp|avif|gif|svg|ico|css|js|mjs|json|xml|txt|webmanifest|mp4|webm|mov|zip|woff2?|ttf|pdf)$/i.test(u.pathname)&&!/^\/(api|_next|assets|media|fonts|images|favicons|videos)\//i.test(u.pathname);
}
