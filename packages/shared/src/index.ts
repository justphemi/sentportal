// types and rules shared by the desktop app and the api

export * from "./result";
export * from "./branded";
export * from "./accounts/email-address";
export * from "./accounts/account-types";
export * from "./api/api-failures";
export * from "./api/define-route";
export * from "./api/api-routes";
export { deviceDetailsSchema } from "./api/routes/login-routes";
export { departmentStateSchema, type DepartmentState } from "./api/routes/session-routes";
export { deviceListItemSchema, type DeviceListItem } from "./api/routes/device-routes";
export {
  advisorListItemSchema,
  personNameSchema,
  type AdvisorListItem,
} from "./api/routes/advisor-routes";
export { newCohortSchema, type NewCohort, type StoredCohort } from "./api/routes/class-routes";
export * from "./api/read-api-reply";
export * from "./cohorts/session-name";
export * from "./cohorts/cohort-level";
export * from "./students/reg-number";
export * from "./students/student-details";
export * from "./students/audit-details";
export { auditActionSchema, type AuditAction, type StoredStudent } from "./api/routes/student-routes";
export { type StoredCourse } from "./api/routes/course-routes";
export { mostAuditEntries, type AuditEntry } from "./api/routes/audit-routes";
export { mostActivityEntries, type ActivityEntry } from "./api/routes/activity-routes";
export { sheetColumnGuessSchema, type SheetColumnGuess, type SheetColumnRole, type StoredResult } from "./api/routes/result-routes";
export * from "./cohorts/sessions-studied";
export * from "./results/course-code";
export * from "./results/grade";
export * from "./results/gpa-text";
export * from "./results/semester";
export * from "./results/semester-result";
export * from "./results/course-details";
export * from "./results/course-title-for";
export * from "./results/set-course-title";
export * from "./transcripts/transcript-snapshot";
export * from "./transcripts/transcript-serial";
export { mostListedTranscripts, type StoredTranscript, type TranscriptStatus } from "./api/routes/transcript-routes";
export { keyChangeTables, type KeyChangeTable, type KeyChangeRow } from "./api/routes/key-change-routes";
export { classesInSession } from "./cohorts/classes-in-session";
export { sessionForDate } from "./cohorts/session-for-date";
