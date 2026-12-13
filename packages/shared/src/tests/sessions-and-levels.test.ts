import { describe, expect, it } from "vitest";
import { standingOf } from "../cohorts/cohort-level";
import { readSessionName, sessionAfter, type SessionName } from "../cohorts/session-name";

// a session we know is valid, for the level tests
function session(typed: string): SessionName {
  const read = readSessionName(typed);
  if (!read) throw new Error(`not a session: ${typed}`);
  return read;
}

describe("reading a session", () => {
  it("accepts the usual ways of writing one", () => {
    expect(readSessionName("2024/2025")).toBe("2024/2025");
    expect(readSessionName(" 2024 / 2025 ")).toBe("2024/2025");
    expect(readSessionName("2024-2025")).toBe("2024/2025");
    expect(readSessionName("2024/25")).toBe("2024/2025");
    expect(readSessionName("2099/00")).toBe("2099/2100");
  });

  it("refuses anything that isn't one session", () => {
    for (const typed of ["", "2024", "2024/2026", "2025/2024", "24/25", "2024/2025/2026", "abcd/efgh", "202/2023", "3024/3025"]) {
      expect(readSessionName(typed)).toBeNull();
    }
  });

  it("knows the next session", () => {
    expect(sessionAfter(session("2025/2026"))).toBe("2026/2027");
  });
});

describe("working out a cohort's level", () => {
  const current = session("2025/2026");

  it("counts up from 100 level in the entry session", () => {
    expect(standingOf(session("2025/2026"), current)).toEqual({ kind: "level", level: 100 });
    expect(standingOf(session("2023/2024"), current)).toEqual({ kind: "level", level: 300 });
    expect(standingOf(session("2021/2022"), current)).toEqual({ kind: "level", level: 500 });
  });

  it("calls a cohort graduated after five years", () => {
    expect(standingOf(session("2020/2021"), current)).toEqual({ kind: "graduated" });
    expect(standingOf(session("2001/2002"), current)).toEqual({ kind: "graduated" });
  });

  it("calls a cohort from a later session not started", () => {
    expect(standingOf(session("2026/2027"), current)).toEqual({ kind: "not-started" });
  });

  it("moves the 500 level cohort to graduated when the session advances", () => {
    const entry = session("2021/2022");
    expect(standingOf(entry, current)).toEqual({ kind: "level", level: 500 });
    expect(standingOf(entry, sessionAfter(current))).toEqual({ kind: "graduated" });
  });
});
