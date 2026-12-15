// Local-only campaign preparation. Never contacts a social network or approves rights.
import { createHash } from "node:crypto";
import { lstat, mkdir, readdir, readFile, realpath, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { exportPromotion, inspectPromotion } from "./export-promotion.mjs";

const ROOT = path.resolve(import.meta.dirname, "../..");
const fingerprint = value => createHash("sha256").update(value).digest("hex");
const json = value => JSON.stringify(value, null, 2) + "\n";
const safeName = name => typeof name === "string" && /^[a-z0-9][a-z0-9-]{0,47}$/.test(name);
const states = ["draft", "held", "ready", "published", "cancelled"];

async function directory(dir) {
  if (!(await lstat(dir)).isDirectory() || await realpath(dir) !== dir) throw Error("Unsafe draft directory");
}
async function read(file) {
  const st = await lstat(file);
  if (!st.isFile() || st.size > 1024 * 1024 || await realpath(file) !== file) throw Error("Invalid draft manifest");
  return JSON.parse(await readFile(file, "utf8"));
}
function identity(locale, sourceSha256, copy) {
  // Exclude the campaign URL and week. A tracking change is not new copy.
  const content = copy.channel === "bluesky" ? copy.post.replace(copy.url, "") : copy.title + " " + copy.description;
  const text = content.normalize("NFKC").toLowerCase().replace(/\s+/gu, " ").trim();
  return { locale, channel: copy.channel, sourceSha256, copySha256: fingerprint(text) };
}
async function history(dir) {
  const prior = [];
  // Check legacy single exports and completed batch manifests. Do not trust
  // file paths from a manifest, or follow links in the local outbox.
  for (const entry of await readdir(dir, {withFileTypes:true})) {
    if (entry.isSymbolicLink()) throw Error("Symlink in draft root");
    if (!entry.isDirectory()) continue;
    const sub = path.join(dir, entry.name);
    await directory(sub);
    const names = await readdir(sub);
    if (names.includes("campaign.json")) {
      const previous = await read(path.join(sub, "campaign.json"));
      prior.push(...previous.items);
    } else if (names.includes("promotion.json")) {
      const previous = await read(path.join(sub, "promotion.json"));
      for (const draft of previous.drafts) prior.push(identity(previous.locale, previous.sourceSha256, draft));
    } else if (entry.name.startsWith("campaign-")) throw Error("Incomplete draft folder, review before continuing");
  }
  return prior;
}

export async function campaign({root=ROOT, plan, reviewedForPromotion=false}) {
  if (!safeName(plan?.id) || !safeName(plan.topic) || !Array.isArray(plan.items) ||
      plan.items.length < 1 || plan.items.length > 30 || typeof plan.week !== "string") {
    throw Error("Expected campaign id, topic, week and 1–30 items");
  }
  root = await realpath(root);
  const out = path.join(root, "promotion-drafts");
  const folder = "campaign-" + plan.id;
  const dir = path.join(out, folder);
  let prior = [];
  try { await directory(out); prior = await history(out); }
  catch (e) {
    if (e.code !== "ENOENT") throw e;
    // A missing file inside an existing draft must not disable deduplication.
    if (e.path !== out) throw e;
  }
  const rows = [], sources = [];
  for (const request of plan.items) {
    const { slug, locale, channel, kind="image" } = request ?? {};
    if (typeof locale !== "string" || typeof channel !== "string") throw Error("Missing locale or channel");
    const opts = {root, slug, locale, channel, kind, week:plan.week};
    const {asset, copies} = await inspectPromotion(opts);
    for (const copy of copies) {
      const item = identity(locale, asset.sha256, copy);
      if (prior.some(p => p.locale === locale && p.channel === item.channel &&
          (p.sourceSha256 === item.sourceSha256 || p.copySha256 === item.copySha256))) {
        throw Error("Duplicate artwork or copy: " + [slug, locale, item.channel].join(" / "));
      }
      prior.push(item);
      rows.push({ ...item, slug, kind, task: String(rows.length + 1).padStart(3,"0"), status:"draft", url:copy.url });
    }
    sources.push(opts);
  }
  const result = {version:1, id:plan.id, topic:plan.topic, week:plan.week, items:rows};
  if (reviewedForPromotion !== true) return {...result, dryRun:true};

  await mkdir(out, {recursive:true});
  await directory(out);
  // Single operator. Acquire the output folder exclusively before writing.
  await mkdir(dir);
  try {
    let i = 0;
    for (const opts of sources) {
      const bundle = await exportPromotion({...opts, reviewedForPromotion:true, campaign:folder});
      for (const draft of bundle.drafts) {
        const row = rows[i++];
        if (row.sourceSha256 !== bundle.sourceSha256 ||
            row.copySha256 !== identity(opts.locale, bundle.sourceSha256, draft).copySha256) {
          throw Error("Source or copy changed during export");
        }
        row.folder = path.basename(bundle.directory);
        row.assetVersion = draft.sha256;
      }
    }
    await writeFile(path.join(dir,"campaign.json"), json(result), {flag:"wx"});
    return {...result, dryRun:false};
  } catch (error) {
    await rm(dir, {recursive:true,force:true});
    throw error;
  }
}

// Only a dated operator note. An immutable draft never becomes evidence that a post was sent.
export async function recordManualStatus({root=ROOT,id,task,status}) {
  if (!safeName(id) || typeof task !== "string" || !/^\d{3}$/.test(task) || !states.includes(status)) {
    throw Error("Invalid manual status");
  }
  const out = path.join(await realpath(root),"promotion-drafts"), dir = path.join(out,"campaign-"+id);
  await directory(out);
  await directory(dir);
  const data = await read(path.join(dir,"campaign.json"));
  const row = data.items.find(r=>r.task===task);
  if (data.id !== id || !row) throw Error("Unknown campaign task");
  const record = {id,task,status,source:"operator",at:new Date().toISOString(),assetVersion:row.assetVersion};
  // Append-only, no rewrites of the draft or previous records.
  const index = (await readdir(dir)).filter(name=>name.startsWith("status-")).length + 1;
  await writeFile(path.join(dir, "status-"+String(index).padStart(5,"0")+".json"), json(record), {flag:"wx"});
  return record;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [op,...args] = process.argv.slice(2);
    let result;
    if (op === "mark" && args.length === 3) {
      result = await recordManualStatus({id:args[0], task:args[1], status:args[2]});
    } else if (op && op !== "mark" && (!args.length || (args.length === 1 && args[0] === "--reviewed-for-promotion"))) {
      result = await campaign({plan:await read(await realpath(op)), reviewedForPromotion:args.length===1});
    } else throw Error("Expected plan.json [--reviewed-for-promotion] or mark ID TASK STATUS");
    console.log(json(result));
  } catch (e) { console.error("[wallpapers:campaign]",e.message); process.exitCode=1; }
}
