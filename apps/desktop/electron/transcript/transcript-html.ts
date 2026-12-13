import { semesterLabels, type TranscriptSnapshot } from "@sentportal/shared";
import { escapeHtml } from "./escape-html";
import type { Letterhead } from "./placeholder-letterhead";

// what goes on a transcript besides the snapshot
export type TranscriptCover = {
  readonly serial: string;
  // "13 December 2026"
  readonly madeOn: string;
  // only on a signed transcript
  readonly signing: TranscriptSigning | null;
};

export type TranscriptSigning = {
  // the hod's signature as a png or jpeg data url, already checked
  readonly signatureDataUrl: string;
  readonly signedOn: string;
  readonly verifyAddress: string;
  // the qr code for the verify address, as svg
  readonly qrSvg: string;
};

const styles = `
@page { size: A4; }
* { box-sizing: border-box; }
body { margin: 0; font-family: "Helvetica Neue", Helvetica, Arial, sans-serif; font-size: 10pt; color: #0d0d0d; }
.letterhead { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding-bottom: 10px; border-bottom: 2px solid #0a993a; }
.letterhead .lines { text-align: center; flex: 1; }
.letterhead .lines div { font-size: 10pt; }
.letterhead .lines div:first-child { font-size: 14pt; font-weight: 700; text-transform: uppercase; }
.letterhead .lines div:nth-child(2) { font-size: 12pt; font-weight: 700; color: #0a993a; }
h1 { font-size: 13pt; text-align: center; letter-spacing: 1px; margin: 16px 0 12px; }
.details { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
.details td { padding: 3px 0; vertical-align: top; }
.details td.label { width: 22%; font-weight: 700; }
.semester { break-inside: avoid; margin-bottom: 12px; }
.semester h2 { font-size: 10.5pt; margin: 0 0 4px; }
.courses { width: 100%; border-collapse: collapse; }
.courses th { text-align: left; font-weight: 700; border-bottom: 1px solid #0d0d0d; padding: 3px 4px; }
.courses td { border-bottom: 1px solid #dcdcdc; padding: 3px 4px; }
.courses .code { width: 18%; }
.courses .grade { width: 12%; text-align: center; }
.gpa { margin: 4px 0 0; }
.final { font-size: 11pt; font-weight: 700; margin: 14px 0; padding: 8px 0; border-top: 2px solid #0a993a; border-bottom: 2px solid #0a993a; }
.signature { break-inside: avoid; display: flex; justify-content: space-between; align-items: flex-end; margin-top: 36px; gap: 24px; }
.signature .line { width: 36%; }
.signature .mark { height: 56px; display: flex; align-items: flex-end; }
.signature .mark img { max-height: 56px; max-width: 100%; }
.signature .label { border-top: 1px solid #0d0d0d; padding-top: 4px; }
.verify { width: 22%; text-align: center; font-size: 7.5pt; color: #555555; }
.verify svg { display: block; margin: 0 auto 4px; }
.note { margin-top: 18px; font-size: 8.5pt; color: #555555; }
`;

const dash = (value: string | null) => (value === null ? "-" : escapeHtml(value));

// the signature line and date; on a signed transcript, the signature, the
// date signed and a qr code for the verify page
function signatureBlock(cover: TranscriptCover): string {
  const signing = cover.signing;
  // the data url was checked to be a png or jpeg in base64, so it is safe here
  const mark = signing ? `<img src="${signing.signatureDataUrl}" alt="Signature">` : "";
  const date = signing ? escapeHtml(signing.signedOn) : "";
  const verify = signing
    ? `<div class="verify">${signing.qrSvg}Check this transcript at ${escapeHtml(signing.verifyAddress)}</div>`
    : "";
  return `<div class="signature">
<div class="line"><div class="mark">${mark}</div><div class="label">Head of Department</div></div>
<div class="line"><div class="mark">${date}</div><div class="label">Date</div></div>
${verify}
</div>`;
}

// the whole transcript as one html page, ready to print to pdf. every
// piece of the snapshot is escaped; the letterhead's marks are trusted html.
export function transcriptHtml(snapshot: TranscriptSnapshot, cover: TranscriptCover, letterhead: Letterhead): string {
  const details: [string, string][] = [
    ["Name", snapshot.name],
    ["Reg number", snapshot.regNumber],
    ["Entry session", snapshot.entrySession],
    ["Standing", snapshot.standing || "-"],
    ["Serial", cover.serial],
    ["Date", cover.madeOn],
  ];
  const semesters = snapshot.semesters
    .map(
      (semester) => `<section class="semester">
<h2>${escapeHtml(semester.session)}, ${escapeHtml(semesterLabels[semester.semester])}, ${semester.level} level</h2>
<table class="courses"><thead><tr><th class="code">Course code</th><th>Course title</th><th class="grade">Grade</th></tr></thead><tbody>
${semester.courses.map((course) => `<tr><td class="code">${escapeHtml(course.code)}</td><td>${dash(course.title)}</td><td class="grade">${escapeHtml(course.grade)}</td></tr>`).join("\n")}
</tbody></table>
<p class="gpa">Previous GPA ${dash(semester.previousGpa)}, GPA ${dash(semester.gpa)}, CGPA ${dash(semester.cgpa)}</p>
</section>`,
    )
    .join("\n");

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
<title>Transcript ${escapeHtml(cover.serial)}</title>
<style>${styles}</style></head>
<body>
<header class="letterhead">
<div>${letterhead.leftMark}</div>
<div class="lines">${letterhead.lines.map((line) => `<div>${escapeHtml(line)}</div>`).join("")}</div>
<div>${letterhead.rightMark}</div>
</header>
<h1>UNOFFICIAL TRANSCRIPT</h1>
<table class="details"><tbody>
${details.map(([label, value]) => `<tr><td class="label">${label}</td><td>${escapeHtml(value)}</td></tr>`).join("\n")}
</tbody></table>
${semesters || "<p>No results saved.</p>"}
<p class="final">Final CGPA: ${dash(snapshot.finalCgpa)}</p>
${signatureBlock(cover)}
<p class="note">This is an unofficial transcript made by the Department of Software Engineering. It is valid only when signed by the Head of Department. Grades and GPA values are shown exactly as the department recorded them.</p>
</body></html>`;
}
