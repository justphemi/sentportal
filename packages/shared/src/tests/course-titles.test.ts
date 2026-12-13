import { describe, expect, it } from "vitest";
import { readSessionName, type SessionName } from "../cohorts/session-name";
import type { CourseDetails } from "../results/course-details";
import { courseTitleFor } from "../results/course-title-for";
import { setCourseTitle } from "../results/set-course-title";

const session = (text: string): SessionName => {
  const read = readSessionName(text);
  if (!read) throw new Error(text);
  return read;
};

const course: CourseDetails = { code: "SEN 301", firstSeenSession: "2020/2021", firstSeenLevel: 300, titles: [] };

describe("course titles over the years", () => {
  it("gives each session the latest title that started on or before it", () => {
    const titled = setCourseTitle(setCourseTitle(course, "Software Testing", session("2020/2021")), "Software Quality", session("2023/2024"));
    expect(courseTitleFor(course, session("2022/2023"))).toBeNull();
    expect(courseTitleFor(titled, session("2019/2020"))).toBeNull();
    expect(courseTitleFor(titled, session("2022/2023"))).toBe("Software Testing");
    expect(courseTitleFor(titled, session("2023/2024"))).toBe("Software Quality");
    expect(courseTitleFor(titled, session("2026/2027"))).toBe("Software Quality");
  });

  it("replaces titles from the chosen session onwards and keeps older ones", () => {
    const titled = setCourseTitle(setCourseTitle(course, "Software Testing", session("2020/2021")), "Software Quality", session("2023/2024"));
    const fromLater = setCourseTitle(titled, " Testing and Quality ", session("2025/2026"));
    expect(fromLater.titles.map((entry) => entry.title)).toEqual(["Software Testing", "Software Quality", "Testing and Quality"]);
    const fromStart = setCourseTitle(titled, "Testing", session("2020/2021"));
    expect(fromStart.titles).toEqual([{ title: "Testing", fromSession: "2020/2021" }]);
  });
});
