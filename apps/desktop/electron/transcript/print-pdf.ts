import { BrowserWindow, session } from "electron";
import { escapeHtml } from "./escape-html";

// an in-memory browser session used only for printing. it can load nothing
// from anywhere: the page and its images are all inside one data url, so a
// transcript is made the same way with or without internet.
const printPartition = "transcript-print";
let isPrintSessionReady = false;

function readyPrintSession(): void {
  if (isPrintSessionReady) return;
  session.fromPartition(printPartition).webRequest.onBeforeRequest((details, callback) => {
    callback({ cancel: !details.url.startsWith("data:") });
  });
  isPrintSessionReady = true;
}

// prints an html page to an a4 pdf in a hidden window with no scripts.
// the footer line is shown at the bottom of every page with the page number.
export async function printPdf(html: string, footerLine: string): Promise<Buffer> {
  readyPrintSession();
  const window = new BrowserWindow({
    show: false,
    webPreferences: { partition: printPartition, javascript: false, sandbox: true, contextIsolation: true, nodeIntegration: false },
  });
  try {
    await window.loadURL(`data:text/html;charset=utf-8;base64,${Buffer.from(html, "utf8").toString("base64")}`);
    return await window.webContents.printToPDF({
      pageSize: "A4",
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: "<span></span>",
      footerTemplate: `<div style="width:100%;font-family:Helvetica,Arial,sans-serif;font-size:8px;color:#555555;padding:0 0.6in;display:flex;justify-content:space-between;">
<span>${escapeHtml(footerLine)}</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>`,
      margins: { top: 0.6, bottom: 0.7, left: 0.6, right: 0.6 },
    });
  } finally {
    window.destroy();
  }
}
