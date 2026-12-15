import { describe, it, expect } from "vitest";
import { creationRestoreHref, saveCreationTicket, takeCreationTicket, resolveCreationRestore } from "@/lib/studio/creation-restore";
import type { CloudCreation } from "@/lib/api/creations";

function storage() {
  const map = new Map<string,string>();
  return { map, getItem:(key:string)=>map.get(key)??null, setItem:(key:string,value:string)=>{map.set(key,value);}, removeItem:(key:string)=>{map.delete(key);} };
}
const record: CloudCreation = {
  id:"private-id", createdAt:"2026-12-15", prompt:"private text", motionPrompt:"slow pan",
  styleId:null, device:"desktop", ratio:"16:9", width:1920, height:1080, mediaType:"video",
  durationSeconds:4, imageUrl:null, videoUrl:"https://example.invalid/private", status:"succeeded", mock:false,
};
describe("cloud creation restore",()=>{
  it("uses only a short-lived one-shot lookup and never puts private details in the URL",()=>{
    const s=storage();
    expect(saveCreationTicket(s,record.id,"video",100)).toBe(true);
    expect(creationRestoreHref("video")).toBe("/studio?media=video&resume=creation");
    expect([...s.map.values()].join()).not.toContain(record.prompt);
    const ticket=takeCreationTicket(s,"video",101)!;
    expect(ticket.id).toBe(record.id);
    expect(takeCreationTicket(s,"video",102)).toBeNull();
    expect(resolveCreationRestore(record,ticket)).toEqual({media:"video",draft:{prompt:"private text",motionPrompt:"slow pan",styleId:null,device:"desktop",ratio:"16:9",duration:4,sourceMode:"text"}});
  });
  it("rejects expired, malformed and wrong-mode tickets",()=>{
    const s=storage();
    saveCreationTicket(s,record.id,"video",100);
    expect(takeCreationTicket(s,"video",60100)).toBeNull();
    saveCreationTicket(s,record.id,"video",100);
    expect(takeCreationTicket(s,"image",101)).toBeNull();
    expect(saveCreationTicket(s,"../private","image",100)).toBe(false);
    expect(saveCreationTicket({...s,setItem:()=>{throw new Error("blocked");}},record.id,"video",100)).toBe(false);
  });
  it("restores only valid settings from the matching succeeded record",()=>{
    const ticket={id:record.id,media:"image" as const,expires:60100};
    const image={...record,mediaType:"image" as const,ratio:"9:16",durationSeconds:null};
    expect(resolveCreationRestore(image,ticket)).toMatchObject({media:"image",draft:{resumeCreation:true,ratio:"16:9",ref:null,presetId:null}});
    expect(resolveCreationRestore({...image,id:"other"},ticket)).toBeNull();
    expect(resolveCreationRestore({...image,status:"failed"},ticket)).toBeNull();
    expect(resolveCreationRestore(record,ticket)).toBeNull();
    expect(resolveCreationRestore({...record,durationSeconds:9},{...ticket,media:"video"})).toBeNull();
  });
});
