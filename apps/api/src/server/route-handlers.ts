import type { ApiRoutes, RouteName } from "@sentportal/shared";
import { addAdvisor } from "../routes/advisors/add-advisor";
import { changeAdvisor } from "../routes/advisors/change-advisor";
import { listAdvisors } from "../routes/advisors/list-advisors";
import { setAdvisorActive } from "../routes/advisors/set-advisor-active";
import { addClass } from "../routes/classes/add-class";
import { advanceSession } from "../routes/classes/advance-session";
import { assignAdvisor } from "../routes/classes/assign-advisor";
import { listClasses } from "../routes/classes/list-classes";
import { removeClass } from "../routes/classes/remove-class";
import { setCurrentSession } from "../routes/classes/set-current-session";
import { approveDevice } from "../routes/devices/approve-device";
import { listDevices } from "../routes/devices/list-devices";
import { rejectDevice } from "../routes/devices/reject-device";
import { revokeDevice } from "../routes/devices/revoke-device";
import { logOut } from "../routes/login/log-out";
import { requestLoginCode } from "../routes/login/request-login-code";
import { verifyLoginCode } from "../routes/login/verify-login-code";
import { findRegNumbersElsewhere } from "../routes/students/find-reg-numbers-elsewhere";
import { listStudents } from "../routes/students/list-students";
import { saveClassListChanges } from "../routes/students/save-class-list-changes";
import { findSheetLayoutWithAi } from "../routes/results/find-sheet-layout-with-ai";
import { listSemesterResults } from "../routes/results/list-semester-results";
import { saveSemesterResults } from "../routes/results/save-semester-results";
import { listClassResults } from "../routes/results/list-class-results";
import { listCourses } from "../routes/courses/list-courses";
import { saveCourse } from "../routes/courses/save-course";
import { listAuditEntries } from "../routes/audit/list-audit-entries";
import { listActivity } from "../routes/activity/list-activity";
import { listTranscripts } from "../routes/transcripts/list-transcripts";
import { makeTranscript } from "../routes/transcripts/make-transcript";
import { getTranscript } from "../routes/transcripts/get-transcript";
import { submitTranscript } from "../routes/transcripts/submit-transcript";
import { returnTranscript } from "../routes/transcripts/return-transcript";
import { signTranscript } from "../routes/transcripts/sign-transcript";
import { getSignedPdf } from "../routes/transcripts/get-signed-pdf";
import { sendTranscriptToStudent } from "../routes/transcripts/send-transcript-to-student";
import { getSignature } from "../routes/signature/get-signature";
import { saveSignature } from "../routes/signature/save-signature";
import { stillHere } from "../routes/session/still-here";
import { whoAmI } from "../routes/session/who-am-i";
import { getRecoveryLockedKey } from "../routes/setup/get-recovery-locked-key";
import { recoverThisDevice } from "../routes/setup/recover-this-device";
import { setUpDepartment } from "../routes/setup/set-up-department";
import { startKeyChange } from "../routes/key-change/start-key-change";
import { readForKeyChange } from "../routes/key-change/read-for-key-change";
import { writeForKeyChange } from "../routes/key-change/write-for-key-change";
import { finishKeyChange } from "../routes/key-change/finish-key-change";
import type { RouteHandler } from "./route-handler";

// one handler for every route in the shared contract. if a route is added
// to the contract and not handled here, this file stops compiling.
export const routeHandlers: { [Name in RouteName]: RouteHandler<ApiRoutes[Name]> } = {
  requestLoginCode,
  verifyLoginCode,
  logOut,
  whoAmI,
  stillHere,
  setUpDepartment,
  getRecoveryLockedKey,
  recoverThisDevice,
  listDevices,
  approveDevice,
  rejectDevice,
  revokeDevice,
  listAdvisors,
  addAdvisor,
  changeAdvisor,
  setAdvisorActive,
  listClasses,
  addClass,
  removeClass,
  assignAdvisor,
  setCurrentSession,
  advanceSession,
  listStudents,
  findRegNumbersElsewhere,
  saveClassListChanges,
  listSemesterResults,
  saveSemesterResults,
  findSheetLayoutWithAi,
  listClassResults,
  listCourses,
  saveCourse,
  listAuditEntries,
  listActivity,
  makeTranscript,
  listTranscripts,
  getTranscript,
  submitTranscript,
  returnTranscript,
  signTranscript,
  getSignedPdf,
  sendTranscriptToStudent,
  getSignature,
  saveSignature,
  startKeyChange,
  readForKeyChange,
  writeForKeyChange,
  finishKeyChange,
};
