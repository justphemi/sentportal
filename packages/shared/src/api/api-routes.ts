import * as activityRoutes from "./routes/activity-routes";
import * as advisorRoutes from "./routes/advisor-routes";
import * as auditRoutes from "./routes/audit-routes";
import * as classRoutes from "./routes/class-routes";
import * as courseRoutes from "./routes/course-routes";
import * as deviceRoutes from "./routes/device-routes";
import * as loginRoutes from "./routes/login-routes";
import * as resultRoutes from "./routes/result-routes";
import * as studentRoutes from "./routes/student-routes";
import * as transcriptRoutes from "./routes/transcript-routes";
import * as keyChangeRoutes from "./routes/key-change-routes";
import * as sessionRoutes from "./routes/session-routes";
import * as setupRoutes from "./routes/setup-routes";

// every route the api has, by name. the app calls them by these names.
export const apiRoutes = {
  requestLoginCode: loginRoutes.requestLoginCode,
  verifyLoginCode: loginRoutes.verifyLoginCode,
  logOut: loginRoutes.logOut,
  whoAmI: sessionRoutes.whoAmI,
  stillHere: sessionRoutes.stillHere,
  setUpDepartment: setupRoutes.setUpDepartment,
  getRecoveryLockedKey: setupRoutes.getRecoveryLockedKey,
  recoverThisDevice: setupRoutes.recoverThisDevice,
  listDevices: deviceRoutes.listDevices,
  approveDevice: deviceRoutes.approveDevice,
  rejectDevice: deviceRoutes.rejectDevice,
  revokeDevice: deviceRoutes.revokeDevice,
  listAdvisors: advisorRoutes.listAdvisors,
  addAdvisor: advisorRoutes.addAdvisor,
  changeAdvisor: advisorRoutes.changeAdvisor,
  setAdvisorActive: advisorRoutes.setAdvisorActive,
  listClasses: classRoutes.listClasses,
  addClass: classRoutes.addClass,
  removeClass: classRoutes.removeClass,
  assignAdvisor: classRoutes.assignAdvisor,
  setCurrentSession: classRoutes.setCurrentSession,
  advanceSession: classRoutes.advanceSession,
  listStudents: studentRoutes.listStudents,
  findRegNumbersElsewhere: studentRoutes.findRegNumbersElsewhere,
  saveClassListChanges: studentRoutes.saveClassListChanges,
  listSemesterResults: resultRoutes.listSemesterResults,
  saveSemesterResults: resultRoutes.saveSemesterResults,
  findSheetLayoutWithAi: resultRoutes.findSheetLayoutWithAi,
  listClassResults: resultRoutes.listClassResults,
  listCourses: courseRoutes.listCourses,
  saveCourse: courseRoutes.saveCourse,
  listAuditEntries: auditRoutes.listAuditEntries,
  listActivity: activityRoutes.listActivity,
  makeTranscript: transcriptRoutes.makeTranscript,
  listTranscripts: transcriptRoutes.listTranscripts,
  getTranscript: transcriptRoutes.getTranscript,
  submitTranscript: transcriptRoutes.submitTranscript,
  returnTranscript: transcriptRoutes.returnTranscript,
  signTranscript: transcriptRoutes.signTranscript,
  getSignedPdf: transcriptRoutes.getSignedPdf,
  sendTranscriptToStudent: transcriptRoutes.sendTranscriptToStudent,
  getSignature: transcriptRoutes.getSignature,
  startKeyChange: keyChangeRoutes.startKeyChange,
  readForKeyChange: keyChangeRoutes.readForKeyChange,
  writeForKeyChange: keyChangeRoutes.writeForKeyChange,
  finishKeyChange: keyChangeRoutes.finishKeyChange,
  saveSignature: transcriptRoutes.saveSignature,
} as const;

export type ApiRoutes = typeof apiRoutes;
export type RouteName = keyof ApiRoutes;
