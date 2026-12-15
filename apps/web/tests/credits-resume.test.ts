import { describe, expect, it } from "vitest";
import { saveCreditsDraft, readCreditsDraft, saveVideoCreditsDraft, readVideoCreditsDraft } from "@/lib/studio/credits-resume";
function storage() {
  const data = new Map<string,string>();
  return { getItem: (k:string)=>data.get(k) ?? null, setItem:(k:string,v:string)=>{data.set(k,v)}, removeItem:(k:string)=>{data.delete(k)} };
}
const input = { prompt:"quiet forest", styleId:"minimalist", device:"desktop" as const, ratio:"16:9" as const, presetId:"desktop-1920x1080" };
describe("credits return draft", () => {
  it("restores settings once on explicit return", () => {
    const s=storage();
    expect(saveCreditsDraft(input,s,100)).toBe(true);
    expect(readCreditsDraft(s,false,101)).toMatchObject({prompt:input.prompt,device:input.device,ratio:input.ratio,presetId:input.presetId,resumeCredits:true});
    expect(readCreditsDraft(s,true,102)).not.toBeNull();
    expect(readCreditsDraft(s,false,103)).toBeNull();
  });
  it("expires after two hours", () => {
    const s=storage(); saveCreditsDraft(input,s,100);
    expect(readCreditsDraft(s,false,100+7200000)).toBeNull();
  });
  it("restores approved similar references without private data", () => {
    const s=storage(); saveCreditsDraft({...input, similar:{wallpaperId:"room-for-a-happy-dance",variantId:"faithful",refPath:"/images/wallpapers/room-for-a-happy-dance.png"}},s,100);
    expect(readCreditsDraft(s,true,101)).toMatchObject({createSimilar:{wallpaperId:"room-for-a-happy-dance",variantId:"faithful"},ref:"/images/wallpapers/room-for-a-happy-dance.png"});
  });
});

describe("video credits return draft", () => {
  const video = {prompt:"forest",motionPrompt:"slow rain",styleId:null,device:"desktop" as const,ratio:"16:9" as const,duration:5 as const,sourceMode:"image" as const};
  it("restores motion and selected settings, not private sources", () => {
    const s=storage();
    const withPrivate={...video,sourceCreationId:"secret-id",refImageUrl:"data:private"};
    expect(saveVideoCreditsDraft(withPrivate,s,100)).toBe(true);
    expect(readCreditsDraft(s,false,101)).toBeNull();
    expect(readVideoCreditsDraft(s,false,101)).toEqual(video);
    expect(readVideoCreditsDraft(s,true,102)).toEqual(video);
    expect(readVideoCreditsDraft(s,false,103)).toBeNull();
  });
  it("restores a supported four-second video", () => {
    const s=storage();
    saveVideoCreditsDraft({...video,duration:4},s,100);
    expect(readVideoCreditsDraft(s,true,101)?.duration).toBe(4);
  });
  it("expires and replaces the prior mode", () => {
    const s=storage();saveCreditsDraft(input,s,100);saveVideoCreditsDraft(video,s,101);
    expect(readCreditsDraft(s,false,102)).toBeNull();
    expect(readVideoCreditsDraft(s,false,7200101)).toBeNull();
    saveVideoCreditsDraft(video,s,200);saveCreditsDraft(input,s,201);
    expect(readVideoCreditsDraft(s,false,202)).toBeNull();
    expect(readCreditsDraft(s,false,202)?.prompt).toBe(input.prompt);
  });
});
