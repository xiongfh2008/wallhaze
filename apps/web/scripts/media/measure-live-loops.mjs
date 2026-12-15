// Read-only local QA for the current public demos. No generation or network.
// Run with the project's Node version, ffmpeg and ffprobe on PATH.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, realpathSync } from "node:fs";
import { join, resolve } from "node:path";
import sharp from "sharp";
import { LIVE_DEMOS } from "../../lib/live-demos.ts";

const root = realpathSync(resolve(import.meta.dirname, "../.."));
const {assets} = JSON.parse(readFileSync(join(root,"data/media-rights.json"),"utf8"));

function checkedFile(url, video) {
  if (!/^\/videos\/live-demos\/[a-z0-9-]+\.(mp4|jpg)$/.test(url)) throw Error("Unexpected demo path");
  const matches = assets.filter(a => a.path === url);
  const [asset] = matches;
  if (matches.length !== 1 || asset.reviewStatus !== "verified" || !asset.publiclyAccessible ||
      !asset.canPubliclyDisplay || (video && !asset.canOfferDownload) ||
      asset.mime !== (video ? "video/mp4" : "image/jpeg")) throw Error("Unavailable demo asset " + url);
  const file = join(root,"public",url);
  if (realpathSync(file) !== file) throw Error("Unsafe asset path");
  const bytes = readFileSync(file);
  if (asset.bytes !== bytes.length || asset.sha256 !== createHash("sha256").update(bytes).digest("hex")) {
    throw Error("Asset integrity failure " + url);
  }
  return file;
}
const stride = 96 * 54;
function delta(a,b) {
  let total = 0;
  for (let i=0; i<stride; i++) total+=Math.abs(a[i]-b[i]);
  return total/stride;
}
const round = x => Math.round(x * 100) / 100;

const results = [];
for (const item of LIVE_DEMOS) {
  const video = checkedFile(item.video,true);
  const poster = await sharp(checkedFile(item.poster,false)).metadata();
  const options = {timeout:60000, maxBuffer:16*1024*1024};
  const info = JSON.parse(execFileSync("ffprobe",["-v","error","-select_streams","v:0",
    "-show_entries","stream=width,height,duration,codec_name,nb_frames","-of","json",video],options));
  const [v] = info.streams;
  if (!v || v.width !== item.width || v.height !== item.height ||
      !Number.isFinite(Number(v.duration)) || Math.abs(Number(v.duration) - item.durationSeconds) > 0.1 ||
      v.codec_name !== "h264" || poster.format !== "jpeg" ||
      poster.width !== item.width || poster.height !== item.height) throw Error("Demo metadata mismatch " + item.id);
  const pixels = execFileSync("ffmpeg",["-v","error","-xerror","-threads","1","-i",video,
    "-vf","scale=96:54","-pix_fmt","gray","-fps_mode","passthrough","-f","rawvideo","pipe:1"],options);
  const count = pixels.length/stride;
  if (count < 2 || count !== Number(v.nb_frames)) throw Error("Incomplete decode " + item.id);
  const frame = i => pixels.subarray(i * stride, (i+1) * stride);
  const steps = [];
  for (let n=1; n<count; n++) steps.push(delta(frame(n-1),frame(n)));
  steps.sort((a,b)=>a-b);
  const p95 = steps[Math.floor(steps.length * 0.95)];
  const seam = delta(frame(count-1),frame(0));
  results.push({ id:item.id, width:v.width, height:v.height, codec:v.codec_name, seconds:Number(v.duration),
    frames:count, p95:round(p95), seam:round(seam), reviewSeam:seam>Math.max(2,3*p95) });
}
console.log(JSON.stringify(results,null,2));
