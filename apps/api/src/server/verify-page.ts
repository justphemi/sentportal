import { randomBytes } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import type { Hono } from "hono";
import { transcriptsTable } from "../database/tables/transcripts-table";
import type { ApiTools } from "./api-tools";

// the public page a transcript's qr code opens: /verify/SEN-2026-000042.
// it says whether that serial was signed and when, and shows the signed
// pdf's fingerprint. it shows no student details (the server can't read
// them). someone holding the pdf can choose it on the page to compare
// fingerprints; the file is read in their browser and never uploaded.

const serialPattern = /^SEN-(\d{4})-(\d{6})$/;

const escape = (text: string) => text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

function page(nonce: string, title: string, body: string, fingerprint: string | null): string {
  const script = fingerprint
    ? `<script nonce="${nonce}">
const input = document.getElementById("pdf");
const answer = document.getElementById("answer");
input.addEventListener("change", async () => {
  const file = input.files && input.files[0];
  if (!file) return;
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  const hex = Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
  answer.textContent = hex === "${fingerprint}"
    ? "This file is the transcript that was signed."
    : "This file is not the transcript that was signed. It may have been changed.";
});
</script>`
    : "";
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title>
<style nonce="${nonce}">
body { margin: 0; font-family: system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif; color: #0d0d0d; background: #ffffff; }
main { max-width: 640px; margin: 0 auto; padding: 32px 20px; }
.name { color: #0a993a; font-weight: 700; letter-spacing: 1px; margin-bottom: 24px; }
h1 { font-size: 22px; margin: 0 0 16px; }
code { font-family: ui-monospace, Consolas, monospace; word-break: break-all; display: block; padding: 8px 0; }
label { display: block; font-weight: 600; margin: 24px 0 8px; }
#answer { font-weight: 600; }
.muted { color: #555555; }
</style></head>
<body><main><div class="name">SENTPORTAL</div>
<h1>${escape(title)}</h1>
${body}
</main>${script}</body></html>`;
}

export function registerVerifyPage(app: Hono, tools: ApiTools): void {
  app.get("/verify/:serial", async (context) => {
    const nonce = randomBytes(16).toString("base64");
    context.header("Content-Security-Policy", `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`);
    context.header("Cache-Control", "no-store");

    const serial = context.req.param("serial").toUpperCase();
    const match = serialPattern.exec(serial);
    const [row] = match
      ? await tools.database
          .select({ signedAt: transcriptsTable.signedAt, pdfHash: transcriptsTable.pdfHash })
          .from(transcriptsTable)
          .where(
            and(
              eq(transcriptsTable.serialNumber, Number(match[2])),
              sql`extract(year from ${transcriptsTable.madeAt} at time zone 'UTC') = ${Number(match[1])}`,
              inArray(transcriptsTable.status, ["signed", "sent"]),
            ),
          )
          .limit(1)
      : [];

    if (!row?.signedAt || !row.pdfHash) {
      return context.html(
        page(nonce, "Not a signed transcript", `<p>No signed transcript has the serial ${escape(serial)}. Check the serial on the document.</p>`, null),
        404,
      );
    }
    const signedOn = row.signedAt.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" });
    return context.html(
      page(
        nonce,
        `${serial} is a signed transcript`,
        `<p>Signed by the Head of Department, Department of Software Engineering, on ${escape(signedOn)}.</p>
<p>Fingerprint of the signed PDF (SHA-256):</p><code>${row.pdfHash}</code>
<label for="pdf">Check a PDF against it</label>
<input id="pdf" type="file" accept="application/pdf">
<p id="answer" role="status"></p>
<p class="muted">The file is checked on this device and is not uploaded. This page shows no student details; compare the serial and the student's details with the document in hand.</p>`,
        row.pdfHash,
      ),
    );
  });
}
