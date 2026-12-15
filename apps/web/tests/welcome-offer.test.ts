import {describe,expect,it} from "vitest";
import {verifiedWelcomeOffer} from "@/lib/api/auth";
describe("welcome offer validation",()=>{
  const offer={credits:5,validDays:7};
  it("only shows server-confirmed valid offers",()=>{
    expect(verifiedWelcomeOffer({google:true,welcomeOffer:offer})).toEqual(offer);
    expect(verifiedWelcomeOffer(null)).toBeNull();
    expect(verifiedWelcomeOffer({google:false,welcomeOffer:offer})).toBeNull();
    expect(verifiedWelcomeOffer({google:true})).toBeNull();
    for(const invalid of [{credits:0,validDays:7},{credits:1.5,validDays:7},{credits:5,validDays:91},{credits:5,validDays:0}]) expect(verifiedWelcomeOffer({google:true,welcomeOffer:invalid})).toBeNull();
  });
});
