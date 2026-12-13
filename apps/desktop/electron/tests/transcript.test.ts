import { describe, expect, it } from "vitest";
import type { StudentRecord } from "../bridge/bridge-types";
import { buildTranscriptSnapshot } from "../transcript/build-transcript-snapshot";
import { letterhead } from "../transcript/placeholder-letterhead";
import { transcriptHtml } from "../transcript/transcript-html";
import { transcriptWarnings } from "../transcript/transcript-warnings";
import { qrSvg } from "../transcript/qr-svg";
import { largestSignatureBytes, readSignatureDataUrl, signatureFromBytes } from "../signature/signature-image";

const record: StudentRecord = {
  studentId: "s1",
  cohortId: "c1",
  entrySession: "2022/2023",
  standing: "400 level",
  regNumber: "20221000001",
  name: "OKAFOR <CHINEDU> & SONS",
  email: null,
  semesters: [
    {
      recordId: "r1",
      session: "2024/2025",
      semester: "first",
      level: 300,
      previousGpa: "3.67",
      gpa: "4.25",
      cgpa: "3.88",
      courses: [
        { code: "SEN 301", grade: "A", title: "Software Testing" },
        { code: "SEN 303", grade: "B", title: null },
      ],
    },
    { recordId: "r2", session: "2024/2025", semester: "second", level: 300, previousGpa: "3.88", gpa: null, cgpa: null, courses: [{ code: "SEN 302", grade: "C", title: null }] },
  ],
};

describe("transcripts", () => {
  it("keeps every value as saved, and the final cgpa is the latest one there is", () => {
    const snapshot = buildTranscriptSnapshot(record, "2025/2026");
    expect(snapshot.finalCgpa).toBe("3.88");
    expect(snapshot.semesters.map((semester) => semester.cgpa)).toEqual(["3.88", null]);
    expect(snapshot.semesters[0]?.courses[0]).toEqual({ code: "SEN 301", title: "Software Testing", grade: "A" });
  });

  it("warns about missing semesters, untitled courses and missing gpa values, oldest first", () => {
    const snapshot = buildTranscriptSnapshot(record, "2025/2026");
    const missing = [
      { session: "2025/2026", semester: "first" as const, level: 400 },
      { session: "2022/2023", semester: "first" as const, level: 100 },
    ];
    expect(transcriptWarnings(snapshot, missing)).toEqual([
      "No results saved for 2022/2023 first semester, 100 level.",
      "No results saved for 2025/2026 first semester, 400 level.",
      "SEN 303, SEN 302 have no title for the session they were taken in. Add titles on the Courses page.",
      "2024/2025 second semester has no GPA or CGPA.",
    ]);
  });

  it("escapes everything from the record in the page", () => {
    const html = transcriptHtml(buildTranscriptSnapshot(record, null), { serial: "SEN-2026-000001", madeOn: "13 December 2026", signing: null }, letterhead);
    expect(html).toContain("OKAFOR &lt;CHINEDU&gt; &amp; SONS");
    expect(html).not.toContain("<CHINEDU>");
    expect(html).toContain("Final CGPA: 3.88");
    expect(html).toContain("default-src 'none'");
  });
});

describe("signing", () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

  it("only takes a png or jpeg as a signature, by its bytes", () => {
    expect(signatureFromBytes(png)).toEqual({ ok: true, dataUrl: `data:image/png;base64,${png.toString("base64")}` });
    expect(signatureFromBytes(Buffer.from("<svg onload=alert(1)>"))).toEqual({ ok: false, reason: "signature-not-an-image" });
    expect(signatureFromBytes(Buffer.alloc(largestSignatureBytes + 1, 0xff))).toEqual({ ok: false, reason: "signature-too-big" });
    expect(readSignatureDataUrl(`data:image/svg+xml;base64,${png.toString("base64")}`).ok).toBe(false);
    expect(readSignatureDataUrl(`data:image/png;base64,${Buffer.from("not a png").toString("base64")}`).ok).toBe(false);
  });

  it("puts the signature, the date and a qr code on a signed transcript", () => {
    const signature = `data:image/png;base64,${png.toString("base64")}`;
    const html = transcriptHtml(
      buildTranscriptSnapshot(record, null),
      {
        serial: "SEN-2026-000001",
        madeOn: "13 December 2026",
        signing: { signatureDataUrl: signature, signedOn: "14 December 2026", verifyAddress: "https://x.example/verify/SEN-2026-000001", qrSvg: qrSvg("https://x.example/verify/SEN-2026-000001", 80) },
      },
      letterhead,
    );
    expect(html).toContain(`<img src="${signature}"`);
    expect(html).toContain("14 December 2026");
    expect(html).toContain("Check this transcript at https://x.example/verify/SEN-2026-000001");
    expect(html).toMatch(/<svg[^>]+viewBox="0 0 \d+ \d+"/);
  });
});
