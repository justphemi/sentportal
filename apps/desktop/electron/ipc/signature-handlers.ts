import { readFile, stat } from "node:fs/promises";
import { fail, succeed } from "@sentportal/shared";
import { BrowserWindow, dialog } from "electron";
import { callApi } from "../main/call-api";
import { heldDepartmentKey } from "../main/department-key-holder";
import { encryptSignature, readSignature } from "../signature/signature-encryption";
import { cleanSignaturePhoto, largestPhotoBytes } from "../signature/clean-signature-photo";
import { largestSignatureBytes, readSignatureDataUrl } from "../signature/signature-image";
import { handleBridgeCall, isText } from "./handle-bridge-call";

// the hod's signature: shown, drawn, or taken from a photo with the paper
// removed, and saved encrypted
export function registerSignatureHandlers(): void {
  handleBridgeCall("signature.get", async () => {
    const unlocked = heldDepartmentKey();
    if (!unlocked) return fail("not-unlocked");
    const reply = await callApi("getSignature", {});
    if (!reply.ok) return reply;
    const encrypted = reply.value.encryptedSignature;
    return succeed({ dataUrl: encrypted ? readSignature(unlocked.locker, encrypted) : null });
  });

  handleBridgeCall("signature.choose", async () => {
    const window = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
    const options: Electron.OpenDialogOptions = {
      title: "Choose a photo or scan of your signature",
      properties: ["openFile"],
      filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg"] }],
    };
    const picked = window ? await dialog.showOpenDialog(window, options) : await dialog.showOpenDialog(options);
    const path = picked.filePaths[0];
    if (picked.canceled || !path) return succeed(null);
    if ((await stat(path)).size > largestPhotoBytes) return fail("photo-too-big");
    // the paper is taken out here, on this computer, before anything is shown or saved
    const cleaned = cleanSignaturePhoto(await readFile(path));
    return cleaned.ok ? succeed({ dataUrl: cleaned.dataUrl }) : fail(cleaned.reason);
  });

  handleBridgeCall("signature.save", async (dataUrl: unknown) => {
    const unlocked = heldDepartmentKey();
    if (!unlocked) return fail("not-unlocked");
    if (!isText(dataUrl, largestSignatureBytes * 2)) return fail("signature-too-big");
    const read = readSignatureDataUrl(dataUrl);
    if (!read.ok) return fail(read.reason);
    const reply = await callApi("saveSignature", { encryptedSignature: encryptSignature(unlocked.locker, read.dataUrl) });
    return reply.ok ? succeed(true) : reply;
  });
}
