import { createHash, randomUUID } from "node:crypto";
import { makeLookupHash } from "@sentportal/crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestApi, type TestApi } from "./test-api";
import { setUpTestDepartment, type TestDepartment } from "./test-department";

// transcripts against a real database: serials, who may make them, listing

let api: TestApi;
let department: TestDepartment;
let adaToken = "";
let classA = "";
let classB = "";
let okafor = "";
let bello = "";

const snapshot = (transcriptId: string) =>
  department.locker.encryptJson({ name: "OKAFOR" }, { table: "transcripts", rowId: transcriptId, field: "snapshot" });

// adds one student to a class, as the hod
async function addStudent(cohortId: string, regNumber: string): Promise<string> {
  const studentId = randomUUID();
  const auditId = randomUUID();
  const saved = await api.call(
    "saveClassListChanges",
    {
      cohortId,
      added: [
        {
          studentId,
          regNumberLookup: makeLookupHash(department.departmentKey, "reg-number", regNumber),
          encryptedDetails: department.locker.encryptJson({ regNumber, name: "X", email: null }, { table: "students", rowId: studentId, field: "details" }),
        },
      ],
      changed: [],
      removed: [],
      audit: [{ auditId, studentId, action: "student-added", encryptedDetails: department.locker.encryptJson({}, { table: "audit_log", rowId: auditId, field: "details" }) }],
    },
    department.hodToken,
  );
  if (!saved.ok) throw new Error(saved.reason);
  return studentId;
}

beforeAll(async () => {
  api = await createTestApi();
  department = await setUpTestDepartment(api);
  const ada = await department.addApprovedAdvisor("ada@example.com", "Ada Obi");
  adaToken = ada.token;
  const a = department.newClass("2022/2023");
  const b = department.newClass("2023/2024");
  classA = a.cohortId;
  classB = b.cohortId;
  for (const cohort of [a, b]) {
    const added = await api.call("addClass", cohort, department.hodToken);
    if (!added.ok) throw new Error(added.reason);
  }
  await api.call("assignAdvisor", { cohortId: classA, advisorId: ada.advisorId }, department.hodToken);
  okafor = await addStudent(classA, "20221000001");
  bello = await addStudent(classB, "20231000001");
});

afterAll(async () => {
  await api.close();
});

describe("transcripts", () => {
  it("gives each transcript the next serial, with the year it was made", async () => {
    const year = new Date().getUTCFullYear();
    const make = (token: string) => {
      const transcriptId = randomUUID();
      return api.call("makeTranscript", { transcriptId, cohortId: classA, studentId: okafor, encryptedSnapshot: snapshot(transcriptId) }, token);
    };
    const first = await make(adaToken);
    const second = await make(department.hodToken);
    expect(first.ok && first.value.serial).toBe(`SEN-${year}-000001`);
    expect(second.ok && second.value.serial).toBe(`SEN-${year}-000002`);
  });

  it("is only made for a student of a class this person has", async () => {
    const transcriptId = randomUUID();
    const input = { transcriptId, cohortId: classB, studentId: bello, encryptedSnapshot: snapshot(transcriptId) };
    expect(await api.call("makeTranscript", input, adaToken)).toEqual({ ok: false, reason: "not-your-class" });
    // a student of another class, sent with this class's id
    expect(await api.call("makeTranscript", { ...input, cohortId: classA }, adaToken)).toEqual({ ok: false, reason: "student-not-found" });
  });

  it("lists a student's transcripts newest first, with who made each", async () => {
    const listed = await api.call("listTranscripts", { cohortId: classA, studentId: okafor }, adaToken);
    if (!listed.ok) throw new Error(listed.reason);
    expect(listed.value.transcripts.map((each) => [each.serial.slice(-6), each.madeByName, each.status])).toEqual([
      ["000002", "Test HOD", "draft"],
      ["000001", "Ada Obi", "draft"],
    ]);
    expect(await api.call("listTranscripts", { cohortId: classB, studentId: null }, adaToken)).toEqual({ ok: false, reason: "not-your-class" });
    const none = await api.call("listTranscripts", { cohortId: classB, studentId: null }, department.hodToken);
    expect(none.ok && none.value.transcripts).toEqual([]);
  });
});

describe("the transcript workflow", () => {
  let transcriptId = "";
  let serial = "";
  const pdf = Buffer.from("%PDF-1.4 signed transcript");
  const pdfHash = createHash("sha256").update(pdf).digest("hex");
  const comment = (returnId: string) =>
    department.locker.encryptJson({ comment: "Fix the name" }, { table: "transcript_returns", rowId: returnId, field: "comment" });

  it("is submitted by the advisor, and the hod is emailed a link with no student details", async () => {
    transcriptId = randomUUID();
    const made = await api.call("makeTranscript", { transcriptId, cohortId: classA, studentId: okafor, encryptedSnapshot: snapshot(transcriptId) }, adaToken);
    if (!made.ok) throw new Error(made.reason);
    serial = made.value.serial;
    expect(await api.call("submitTranscript", { transcriptId }, adaToken)).toEqual({ ok: true, value: { emailed: true } });
    const email = api.sentEmails.filter((sent) => sent.to === "hod@example.com").at(-1);
    expect(email?.text).toContain(`sentportal://transcripts/${transcriptId}`);
    expect(email?.text).not.toContain("OKAFOR");
    expect(await api.call("submitTranscript", { transcriptId }, adaToken)).toEqual({ ok: false, reason: "wrong-status" });
  });

  it("can only be returned or signed by the hod", async () => {
    const returnId = randomUUID();
    expect((await api.call("returnTranscript", { transcriptId, returnId, encryptedComment: comment(returnId) }, adaToken)).ok).toBe(false);
    expect((await api.call("signTranscript", { transcriptId, pdfHash, encryptedSignedPdf: "x" }, adaToken)).ok).toBe(false);
  });

  it("goes back to a draft with the hod's comment, and the advisor is emailed", async () => {
    const returnId = randomUUID();
    expect(await api.call("returnTranscript", { transcriptId, returnId, encryptedComment: comment(returnId) }, department.hodToken)).toEqual({
      ok: true,
      value: { emailed: true },
    });
    expect(api.sentEmails.filter((sent) => sent.to === "ada@example.com").at(-1)?.subject).toContain("returned");
    const got = await api.call("getTranscript", { transcriptId }, adaToken);
    if (!got.ok) throw new Error(got.reason);
    expect(got.value.transcript.status).toBe("draft");
    expect(got.value.transcript.returns.map((each) => [each.returnId, each.byName])).toEqual([[returnId, "Test HOD"]]);
  });

  it("is signed by the hod, with the signed pdf kept and its fingerprint on the verify page", async () => {
    expect((await api.call("submitTranscript", { transcriptId }, adaToken)).ok).toBe(true);
    const before = await api.app.request(`/verify/${serial}`);
    expect(before.status).toBe(404);

    const signed = await api.call("signTranscript", { transcriptId, pdfHash, encryptedSignedPdf: "encrypted-pdf" }, department.hodToken);
    expect(signed.ok).toBe(true);
    expect(await api.call("getSignedPdf", { transcriptId }, adaToken)).toEqual({ ok: true, value: { encryptedSignedPdf: "encrypted-pdf" } });
    expect(await api.call("signTranscript", { transcriptId, pdfHash, encryptedSignedPdf: "again" }, department.hodToken)).toEqual({
      ok: false,
      reason: "wrong-status",
    });

    const page = await api.app.request(`/verify/${serial.toLowerCase()}`);
    expect(page.status).toBe(200);
    const html = await page.text();
    expect(html).toContain(pdfHash);
    expect(html).not.toContain("OKAFOR");
    expect(page.headers.get("content-security-policy")).toContain("default-src 'none'");
    expect((await api.app.request("/verify/SEN-1999-000001")).status).toBe(404);
    expect((await api.app.request("/verify/<script>")).status).toBe(404);
  });

  it("sends only the signed pdf to the student, by email with the pdf attached", async () => {
    const send = (bytes: Buffer) =>
      api.call("sendTranscriptToStudent", { transcriptId, email: "okafor@student.example.com", signedPdf: bytes.toString("base64") }, department.hodToken);
    expect(await send(Buffer.from("something else"))).toEqual({ ok: false, reason: "not-the-signed-pdf" });
    expect((await send(pdf)).ok).toBe(true);
    const email = api.sentEmails.filter((sent) => sent.to === "okafor@student.example.com").at(-1);
    expect(email?.attachments?.[0]?.filename).toBe(`${serial}.pdf`);
    expect(email?.text).toContain(`https://verify.example.com/verify/${serial}`);
    const got = await api.call("getTranscript", { transcriptId }, department.hodToken);
    expect(got.ok && got.value.transcript.status).toBe("sent");
    // still verifiable once sent
    expect((await api.app.request(`/verify/${serial}`)).status).toBe(200);
  });

  it("lists every class's transcripts for the hod, and only the advisor's own class for the advisor", async () => {
    const other = randomUUID();
    await api.call("makeTranscript", { transcriptId: other, cohortId: classB, studentId: bello, encryptedSnapshot: snapshot(other) }, department.hodToken);
    const forHod = await api.call("listTranscripts", { cohortId: null, studentId: null }, department.hodToken);
    const forAda = await api.call("listTranscripts", { cohortId: null, studentId: null }, adaToken);
    expect(forHod.ok && new Set(forHod.value.transcripts.map((each) => each.cohortId))).toEqual(new Set([classA, classB]));
    expect(forAda.ok && new Set(forAda.value.transcripts.map((each) => each.cohortId))).toEqual(new Set([classA]));
    expect(await api.call("getTranscript", { transcriptId: other }, adaToken)).toEqual({ ok: false, reason: "not-your-class" });
  });

  it("keeps the hod's signature, and only the hod can see or change it", async () => {
    expect(await api.call("getSignature", {}, department.hodToken)).toEqual({ ok: true, value: { encryptedSignature: null } });
    expect((await api.call("saveSignature", { encryptedSignature: "sig" }, adaToken)).ok).toBe(false);
    expect((await api.call("getSignature", {}, adaToken)).ok).toBe(false);
    await api.call("saveSignature", { encryptedSignature: "sig" }, department.hodToken);
    expect(await api.call("getSignature", {}, department.hodToken)).toEqual({ ok: true, value: { encryptedSignature: "sig" } });
  });
});
