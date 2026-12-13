import { describe, expect, it } from "vitest";
import { cleanRegNumber } from "../students/reg-number";

describe("cleaning a reg number", () => {
  it("removes spaces and uppercases", () => {
    expect(cleanRegNumber(" sen/2022/001 ")).toEqual({ ok: true, value: "SEN/2022/001" });
    expect(cleanRegNumber("SEN / 2022 / 001")).toEqual({ ok: true, value: "SEN/2022/001" });
    expect(cleanRegNumber("20201234567")).toEqual({ ok: true, value: "20201234567" });
  });

  it("refuses what can't be a reg number", () => {
    expect(cleanRegNumber("   ")).toEqual({ ok: false, reason: "empty" });
    expect(cleanRegNumber("Chinedu Okafor")).toEqual({ ok: false, reason: "not-a-reg-number" });
    expect(cleanRegNumber("SEN/12")).toEqual({ ok: false, reason: "not-a-reg-number" });
    expect(cleanRegNumber("2.0201E+10")).toEqual({ ok: false, reason: "scientific-notation" });
  });
});
