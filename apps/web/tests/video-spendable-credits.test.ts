import {describe,it,expect} from "vitest";
import {videoSpendableCredits} from "@/lib/api/credits";
describe("video spendable credits",()=>{
  const base={credits:10,reserved:2,updatedAt:null};
  it("uses only non-promotional available balance",()=>{
    expect(videoSpendableCredits({...base,paidCredits:3,welcomeCredits:5})).toBe(3);
    expect(videoSpendableCredits({...base,paidCredits:0,welcomeCredits:8})).toBe(0);
  });
  it("supports old servers and fails closed on incomplete split",()=>{
    expect(videoSpendableCredits(base)).toBe(8);
    expect(videoSpendableCredits({...base,welcomeCredits:3})).toBe(0);
    expect(videoSpendableCredits({...base,paidCredits:NaN})).toBe(0);
    expect(videoSpendableCredits({...base,paidCredits:100})).toBe(8);
  });
});
