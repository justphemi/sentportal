import { describe, expect, it } from "vitest";
import { classesInSession } from "../cohorts/classes-in-session";
import { sessionForDate } from "../cohorts/session-for-date";
import { readSessionName, type SessionName } from "../cohorts/session-name";

const session = (text: string) => readSessionName(text) as SessionName;

describe("classes in session", () => {
  it("are the five entry sessions from 100 to 500 level", () => {
    expect(classesInSession(session("2025/2026"))).toEqual(["2025/2026", "2024/2025", "2023/2024", "2022/2023", "2021/2022"]);
  });

  it("guesses the session from the date, starting in september", () => {
    expect(sessionForDate(new Date(2026, 7, 31))).toBe("2025/2026");
    expect(sessionForDate(new Date(2026, 8, 1))).toBe("2026/2027");
    expect(sessionForDate(new Date(2027, 0, 15))).toBe("2026/2027");
  });
});
