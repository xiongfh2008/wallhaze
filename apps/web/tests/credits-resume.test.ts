import { describe, expect, it } from "vitest";
import { saveCreditsDraft, readCreditsDraft } from "@/lib/studio/credits-resume";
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
