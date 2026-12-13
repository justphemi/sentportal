import { describe, expect, it } from "vitest";
import { readSessionName } from "../cohorts/session-name";
import { sessionsStudied } from "../cohorts/sessions-studied";
import { readCourseCode } from "../results/course-code";
import { readGpa, roundDecimalText } from "../results/gpa-text";
import { readGrade } from "../results/grade";

describe("course codes", () => {
  it("reads the usual ways a code is written in a sheet's titles", () => {
    expect(readCourseCode("SEN 301")).toBe("SEN 301");
    expect(readCourseCode("sen301")).toBe("SEN 301");
    expect(readCourseCode("GST-111")).toBe("GST 111");
    expect(readCourseCode("SEN 301 (3)")).toBe("SEN 301");
    expect(readCourseCode("SEN301/3")).toBe("SEN 301");
    expect(readCourseCode("MTH 101B")).toBe("MTH 101B");
  });

  it("refuses titles that aren't course codes", () => {
    for (const title of ["CGPA", "REG NO", "Name", "SEN", "SEN 30", "SEN 3011", "2022100001"]) {
      expect(readCourseCode(title)).toBeNull();
    }
  });
});

describe("grades", () => {
  it("reads A to F and nothing else", () => {
    expect(readGrade(" b ")).toBe("B");
    expect(readGrade("F")).toBe("F");
    for (const cell of ["", "AB", "G", "65", "A+", "NR"]) {
      expect(readGrade(cell)).toBeNull();
    }
  });
});

describe("gpa values", () => {
  it("rounds the way excel shows numbers", () => {
    expect(roundDecimalText("3.4545454545454546", 2)).toBe("3.45");
    expect(roundDecimalText("3.4500000000000002", 2)).toBe("3.45");
    expect(roundDecimalText("1.005", 2)).toBe("1.01");
    expect(roundDecimalText("2.675", 2)).toBe("2.68");
    expect(roundDecimalText("4.995", 2)).toBe("5.00");
    expect(roundDecimalText("3", 2)).toBe("3.00");
    expect(roundDecimalText("0.004", 2)).toBe("0.00");
    expect(roundDecimalText("3.14159", 0)).toBe("3");
    expect(roundDecimalText("2.5", 0)).toBe("3");
  });

  it("keeps gpa as text, empty as nothing, and flags what can't be a gpa", () => {
    expect(readGpa("3.5", 2)).toEqual({ ok: true, value: "3.50" });
    expect(readGpa(" ", 2)).toEqual({ ok: true, value: null });
    expect(readGpa("A", 2)).toEqual({ ok: false, reason: "not-a-number" });
    expect(readGpa("3.5.1", 2)).toEqual({ ok: false, reason: "not-a-number" });
    expect(readGpa("45", 2)).toEqual({ ok: false, reason: "out-of-range" });
  });
});

describe("sessions a class has studied in", () => {
  it("lists each session with its level, latest first, stopping at 500 level", () => {
    const session = (text: string) => {
      const read = readSessionName(text);
      if (!read) throw new Error(text);
      return read;
    };
    expect(sessionsStudied(session("2023/2024"), session("2025/2026"))).toEqual([
      { session: "2025/2026", level: 300 },
      { session: "2024/2025", level: 200 },
      { session: "2023/2024", level: 100 },
    ]);
    expect(sessionsStudied(session("2018/2019"), session("2025/2026")).map((each) => each.level)).toEqual([500, 400, 300, 200, 100]);
    expect(sessionsStudied(session("2026/2027"), session("2025/2026"))).toEqual([]);
  });
});
