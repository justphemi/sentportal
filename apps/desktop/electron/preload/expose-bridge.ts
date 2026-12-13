import { contextBridge, ipcRenderer } from "electron";
import { openLinkChannel, type BridgeChannel, type SentportalBridge } from "../bridge/bridge-types";

// the preload script runs before the screens load and puts a small, fixed
// set of functions on window.sentportal. the screens get nothing else from
// electron or node: no file access, no ipc of their own.

// sends one bridge call to the main process and waits for its result
function ask(channel: BridgeChannel, ...args: unknown[]) {
  return ipcRenderer.invoke(channel, ...args);
}

const bridge: SentportalBridge = {
  login: {
    requestCode: (email) => ask("login.requestCode", email),
    verifyCode: (email, code) => ask("login.verifyCode", email, code),
    logOut: () => ask("login.logOut"),
  },
  session: {
    currentState: () => ask("session.currentState"),
  },
  setup: {
    setUpDepartment: () => ask("setup.setUpDepartment"),
    recoverWithCode: (typedCode) => ask("setup.recoverWithCode", typedCode),
  },
  devices: {
    list: () => ask("devices.list"),
    approve: (deviceId) => ask("devices.approve", deviceId),
    reject: (deviceId) => ask("devices.reject", deviceId),
    revoke: (deviceId) => ask("devices.revoke", deviceId),
  },
  advisors: {
    list: () => ask("advisors.list"),
    add: (email, name) => ask("advisors.add", email, name),
    change: (advisorId, email, name) => ask("advisors.change", advisorId, email, name),
    setActive: (advisorId, isActive) => ask("advisors.setActive", advisorId, isActive),
  },
  classes: {
    overview: () => ask("classes.overview"),
    add: (entrySession) => ask("classes.add", entrySession),
    remove: (cohortId) => ask("classes.remove", cohortId),
    assignAdvisor: (cohortId, advisorId) => ask("classes.assignAdvisor", cohortId, advisorId),
    setCurrentSession: (session, expectedVersion) => ask("classes.setCurrentSession", session, expectedVersion),
    advanceSession: (expectedVersion) => ask("classes.advanceSession", expectedVersion),
  },
  classList: {
    students: (cohortId) => ask("classList.students", cohortId),
    chooseFile: () => ask("classList.chooseFile"),
    preview: (cohortId, columns) => ask("classList.preview", cohortId, columns),
    save: (previewId, keys, reason) => ask("classList.save", previewId, keys, reason),
    cancel: () => ask("classList.cancel"),
  },
  results: {
    sessions: (cohortId) => ask("results.sessions", cohortId),
    saved: (choice) => ask("results.saved", choice),
    chooseFile: (choice) => ask("results.chooseFile", choice),
    askAi: () => ask("results.askAi"),
    preview: (layout) => ask("results.preview", layout),
    save: (previewId, keys, reason) => ask("results.save", previewId, keys, reason),
    cancel: () => ask("results.cancel"),
  },
  records: {
    all: () => ask("records.all"),
    student: (cohortId, studentId) => ask("records.student", cohortId, studentId),
    editStudent: (cohortId, studentId, name, email, reason) => ask("records.editStudent", cohortId, studentId, name, email, reason),
    saveSemester: (cohortId, studentId, edit, reason) => ask("records.saveSemester", cohortId, studentId, edit, reason),
    exportTable: (suggestedName, headings, rows) => ask("records.exportTable", suggestedName, headings, rows),
  },
  history: {
    forClass: (cohortId) => ask("history.forClass", cohortId),
  },
  courses: {
    list: () => ask("courses.list"),
    setTitle: (courseId, title, fromSession, reason) => ask("courses.setTitle", courseId, title, fromSession, reason),
  },
  transcripts: {
    check: (cohortId, studentId) => ask("transcripts.check", cohortId, studentId),
    make: (cohortId, studentId) => ask("transcripts.make", cohortId, studentId),
    list: () => ask("transcripts.list"),
    get: (transcriptId) => ask("transcripts.get", transcriptId),
    savePdf: (transcriptId) => ask("transcripts.savePdf", transcriptId),
    submit: (transcriptId) => ask("transcripts.submit", transcriptId),
    returnWithComment: (transcriptId, comment) => ask("transcripts.returnWithComment", transcriptId, comment),
    sign: (transcriptId) => ask("transcripts.sign", transcriptId),
    sendToStudent: (transcriptId) => ask("transcripts.sendToStudent", transcriptId),
  },
  signature: {
    get: () => ask("signature.get"),
    choose: () => ask("signature.choose"),
    save: (dataUrl) => ask("signature.save", dataUrl),
  },
  keyChange: {
    isUnderWay: () => ask("keyChange.isUnderWay"),
    run: () => ask("keyChange.run"),
  },
  activity: {
    list: (filter) => ask("activity.list", filter),
  },
  onOpenLink(listener) {
    const handle = (_event: Electron.IpcRendererEvent, path: string) => listener(path);
    ipcRenderer.on(openLinkChannel, handle);
    return () => ipcRenderer.removeListener(openLinkChannel, handle);
  },
};

contextBridge.exposeInMainWorld("sentportal", bridge);
