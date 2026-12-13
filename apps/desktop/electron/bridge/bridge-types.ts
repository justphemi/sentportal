import type {
  Account,
  AdvisorListItem,
  CohortStanding,
  DeviceListItem,
  Result,
  Semester,
  SessionName,
  StudiedSession,
  TranscriptSnapshot,
  TranscriptStatus,
} from "@sentportal/shared";

// the bridge is the only way the screens can talk to the rest of the app.
// the screens never see the session token, the device's private key or the
// department key: those stay in the main process, and the screens only get
// back plain results.
//
// this file is imported by the main process, the preload script and the
// screens, so all three agree on every call.

// a failure reason from the bridge. the screens turn it into a message.
export type BridgeResult<Value> = Result<Value, string>;

// where the app should be, worked out from who is logged in and what state
// their device and the department are in
export type AppState =
  | { readonly screen: "logged-out" }
  // the hod's first device, before the department has a key
  | { readonly screen: "needs-setup"; readonly account: Account }
  // a device the hod hasn't approved yet. the hod's own new device can
  // also use the recovery code from here.
  | { readonly screen: "waiting"; readonly account: Account; readonly canRecover: boolean }
  // approved and unlocked: the app is ready to use
  | { readonly screen: "ready"; readonly account: Account; readonly deviceId: string }
  // the server can't be reached and nothing is saved on this device yet
  | { readonly screen: "offline" };

// one class, decrypted and with its level worked out
export type ClassRow = {
  readonly id: string;
  // null if the saved value can't be decrypted
  readonly entrySession: SessionName | null;
  // null if there is no current session to measure against, or no entry session
  readonly standing: CohortStanding | null;
  readonly advisorId: string | null;
  readonly advisorName: string | null;
};

// the current session and the classes this person can see
export type ClassesOverview = {
  readonly currentSession: SessionName | null;
  // what advancing would move the department to
  readonly nextSession: SessionName | null;
  // passed back when changing the session, so a change made on another
  // computer in the meantime is noticed instead of overwritten
  readonly sessionVersion: number;
  // newest class first; any unreadable class last
  readonly classes: readonly ClassRow[];
};

// a saved student, decrypted, for the class list table
export type StudentRow = {
  readonly id: string;
  readonly regNumber: string;
  readonly name: string;
  readonly email: string | null;
};

// which column holds what in an uploaded class list. column numbers start at 0.
export type ColumnChoice = {
  readonly headerRow: number | null;
  readonly regNumber: number;
  readonly nameParts: readonly number[];
  readonly email: number | null;
};

// one column of the uploaded file, so the advisor can see what's in it
export type FileColumn = {
  readonly index: number;
  // "B: REG. NO." or "B" when the file has no titles
  readonly label: string;
  // the first value under the title, to help tell columns apart
  readonly sample: string;
};

// a class list file that has just been opened
export type OpenedClassList = {
  readonly fileName: string;
  readonly sheetName: string;
  readonly columns: readonly FileColumn[];
  // the columns the app found by itself, or null if it couldn't tell
  readonly detected: ColumnChoice | null;
  // the row numbers the titles could be on, for the advisor to correct
  readonly rowCount: number;
};

// a row that will not be saved as it is, and why
export type ClassListProblem = {
  readonly row: number;
  readonly kind:
    | "no-reg-number"
    | "bad-reg-number"
    | "excel-rounded-reg-number"
    | "no-name"
    | "bad-email"
    | "repeated-reg-number"
    | "in-another-class";
  readonly text: string;
  readonly firstRow?: number;
};

// what saving the uploaded list would change. each line has a key the
// screens send back for the lines the advisor ticks.
export type ClassListPreview = {
  readonly previewId: string;
  readonly problems: readonly ClassListProblem[];
  readonly blankRows: number;
  readonly added: readonly { readonly key: string; readonly row: number; readonly regNumber: string; readonly name: string; readonly email: string | null }[];
  readonly changed: readonly {
    readonly key: string;
    readonly regNumber: string;
    readonly name: { readonly from: string; readonly to: string } | null;
    readonly email: { readonly from: string | null; readonly to: string | null } | null;
  }[];
  readonly missing: readonly { readonly key: string; readonly regNumber: string; readonly name: string }[];
  readonly unchanged: number;
};

export type SavedCounts = { readonly added: number; readonly changed: number; readonly removed: number };

// which semester the results page is showing
export type SemesterChoice = { readonly cohortId: string; readonly session: string; readonly semester: Semester };

// a class's saved results for one semester, decrypted, for the results table.
// courses are in the order the sheets listed them; a student's grades
// follow the same order, null where they have none for that course.
export type SavedResults = {
  readonly courseCodes: readonly string[];
  readonly rows: readonly {
    readonly regNumber: string;
    readonly name: string;
    readonly grades: readonly (string | null)[];
    readonly previousGpa: string | null;
    readonly gpa: string | null;
    readonly cgpa: string | null;
  }[];
  // students on the class list with no results for this semester
  readonly withoutResults: number;
};

// which column holds what, as the screens send it back. column numbers
// start at 0; firstDataRow is the first row with a student, counted from 0.
export type LayoutChoice = {
  readonly firstDataRow: number;
  readonly regNumber: number;
  readonly name: number | null;
  readonly previousGpa: number | null;
  readonly gpa: number | null;
  readonly cgpa: number | null;
  readonly courses: readonly { readonly column: number; readonly code: string }[];
  readonly decimalPlaces: number;
};

// an opened result sheet: its columns, and the layout found for it
export type OpenedResultSheet = {
  readonly fileName: string;
  readonly sheetName: string;
  // each column's title (joined over the title rows) and its first value
  readonly columns: readonly FileColumn[];
  readonly rowCount: number;
  readonly layout: LayoutChoice;
  // true when the titles gave everything a transcript needs. when false,
  // the advisor is offered the ai.
  readonly isConfident: boolean;
};

// a row of the result sheet that wasn't used, and why
export type ResultProblem =
  | { readonly row: number; readonly kind: "bad-reg-number" | "excel-rounded-reg-number" | "no-reg-number" | "no-results"; readonly text: string }
  | { readonly row: number; readonly kind: "repeated-reg-number"; readonly text: string; readonly firstRow: number }
  | { readonly row: number; readonly kind: "bad-grade"; readonly text: string; readonly course: string; readonly value: string }
  | { readonly row: number; readonly kind: "bad-gpa"; readonly text: string; readonly field: string; readonly value: string }
  | { readonly row: number; readonly kind: "not-on-class-list"; readonly text: string };

// what saving the uploaded sheet would add or change. each line has a key
// the screens send back for the lines the advisor ticks.
export type ResultsPreview = {
  readonly previewId: string;
  readonly problems: readonly ResultProblem[];
  // the sheet's name differs from the class list's. the results are still
  // saved under the class list's name; this is a check for a wrong column.
  readonly namesDiffer: readonly { readonly row: number; readonly regNumber: string; readonly onSheet: string; readonly onClassList: string }[];
  readonly added: readonly {
    readonly key: string;
    readonly row: number;
    readonly regNumber: string;
    readonly name: string;
    readonly courses: number;
    readonly gpa: string | null;
    readonly cgpa: string | null;
  }[];
  readonly changed: readonly {
    readonly key: string;
    readonly regNumber: string;
    readonly name: string;
    readonly differences: readonly { readonly what: string; readonly from: string | null; readonly to: string | null }[];
  }[];
  readonly unchanged: number;
  // students with saved results who aren't on this sheet; left as they are
  readonly notInFile: number;
  readonly courseCodes: readonly string[];
  // the sheet's courses with no title for this session in the course list
  readonly untitledCourses: readonly string[];
};

// one semester of a student's results, decrypted, with each course's title
// for that session from the course list (null if it has none yet)
export type SemesterView = {
  readonly recordId: string;
  readonly session: string;
  readonly semester: Semester;
  readonly level: number;
  readonly previousGpa: string | null;
  readonly gpa: string | null;
  readonly cgpa: string | null;
  readonly courses: readonly { readonly code: string; readonly grade: string; readonly title: string | null }[];
};

// a student with every semester of their results, oldest semester first
export type StudentRecord = {
  readonly studentId: string;
  readonly cohortId: string;
  readonly entrySession: string;
  // "400 level", "Graduated", or "" if the class has no standing yet
  readonly standing: string;
  readonly regNumber: string;
  readonly name: string;
  readonly email: string | null;
  readonly semesters: readonly SemesterView[];
};

// every student this person can see, for browsing and filtering
export type AllRecords = {
  readonly classes: readonly ClassRow[];
  readonly students: readonly StudentRecord[];
};

// one change from the audit log, decrypted and described
export type HistoryLine = {
  readonly auditId: string;
  readonly happenedAt: string;
  readonly byName: string;
  // "Added to the class list", "Results changed, 2024/2025 first semester", ...
  readonly what: string;
  readonly source: "upload" | "hand";
  readonly reason: string;
  readonly studentId: string | null;
  // who it was about, when known: "20221000001 OKAFOR CHINEDU" or "SEN 301"
  readonly about: string;
  readonly changes: readonly { readonly what: string; readonly from: string | null; readonly to: string | null }[];
};

// one student's page: their record, their history, and the semesters
// results can still be added for by hand
export type StudentPage = {
  readonly record: StudentRecord;
  readonly history: readonly HistoryLine[];
  readonly semestersWithout: readonly { readonly session: string; readonly semester: Semester; readonly level: number }[];
};

// a semester's results as typed on a student's page
export type SemesterEdit = {
  readonly session: string;
  readonly semester: Semester;
  readonly previousGpa: string;
  readonly gpa: string;
  readonly cgpa: string;
  readonly courses: readonly { readonly code: string; readonly grade: string }[];
};

// a course in the course list, decrypted
export type CourseRow = {
  readonly courseId: string;
  readonly code: string;
  readonly firstSeenSession: string;
  readonly firstSeenLevel: number;
  // oldest first
  readonly titles: readonly { readonly title: string; readonly fromSession: string }[];
  // the title for the current session
  readonly currentTitle: string | null;
};

export type CourseList = {
  readonly courses: readonly CourseRow[];
  // sessions a title can start from, newest first
  readonly sessions: readonly string[];
  readonly history: readonly HistoryLine[];
};

// the activity log for the hod, filtered by person and dates
export type ActivityFilter = { readonly accountId: string | null; readonly since: string | null; readonly until: string | null };
export type ActivityView = {
  readonly entries: readonly {
    readonly id: string;
    readonly happenedAt: string;
    readonly who: string;
    readonly computer: string;
    readonly action: string;
    readonly details: readonly { readonly label: string; readonly value: string }[];
  }[];
  readonly people: readonly { readonly accountId: string; readonly name: string }[];
};

// a transcript in a list: on a student's page, or under Transcripts
export type TranscriptRow = {
  readonly transcriptId: string;
  readonly cohortId: string;
  readonly studentId: string;
  readonly classLabel: string;
  readonly serial: string;
  readonly status: TranscriptStatus;
  readonly regNumber: string;
  readonly name: string;
  readonly madeAt: string;
  readonly madeByName: string;
  readonly submittedAt: string | null;
  readonly signedAt: string | null;
  readonly sentAt: string | null;
};

// one transcript's page: what it shows, where it is in the workflow, and
// the hod's comments from each time it was returned
export type TranscriptView = TranscriptRow & {
  readonly signedByName: string | null;
  readonly pdfHash: string | null;
  readonly snapshot: TranscriptSnapshot;
  readonly returns: readonly { readonly returnedAt: string; readonly byName: string; readonly comment: string }[];
  // the student's email on the class list now, for sending the signed pdf
  readonly studentEmail: string | null;
  // the address the qr code on the signed transcript opens
  readonly verifyAddress: string;
};

// what a student's page shows before a transcript is made
export type TranscriptCheck = {
  readonly warnings: readonly string[];
  // false when the student has no results at all
  readonly canMake: boolean;
  readonly made: readonly TranscriptRow[];
};

export type SentportalBridge = {
  readonly login: {
    requestCode(email: string): Promise<BridgeResult<true>>;
    verifyCode(email: string, code: string): Promise<BridgeResult<AppState>>;
    logOut(): Promise<BridgeResult<true>>;
  };
  readonly session: {
    // checks with the server and unlocks the department key if this device has it
    currentState(): Promise<BridgeResult<AppState>>;
  };
  readonly setup: {
    // makes the department key and the recovery code, and sends the server
    // only the locked copies. returns the recovery code to show once.
    setUpDepartment(): Promise<BridgeResult<{ recoveryCode: string }>>;
    recoverWithCode(typedCode: string): Promise<BridgeResult<AppState>>;
  };
  readonly devices: {
    list(): Promise<BridgeResult<readonly DeviceListItem[]>>;
    approve(deviceId: string): Promise<BridgeResult<true>>;
    reject(deviceId: string): Promise<BridgeResult<true>>;
    revoke(deviceId: string): Promise<BridgeResult<true>>;
  };
  readonly advisors: {
    list(): Promise<BridgeResult<readonly AdvisorListItem[]>>;
    add(email: string, name: string): Promise<BridgeResult<true>>;
    change(advisorId: string, email: string, name: string): Promise<BridgeResult<true>>;
    setActive(advisorId: string, isActive: boolean): Promise<BridgeResult<true>>;
  };
  readonly classes: {
    overview(): Promise<BridgeResult<ClassesOverview>>;
    add(entrySession: string): Promise<BridgeResult<true>>;
    remove(cohortId: string): Promise<BridgeResult<true>>;
    assignAdvisor(cohortId: string, advisorId: string | null): Promise<BridgeResult<true>>;
    setCurrentSession(session: string, expectedVersion: number): Promise<BridgeResult<true>>;
    advanceSession(expectedVersion: number): Promise<BridgeResult<true>>;
  };
  readonly classList: {
    students(cohortId: string): Promise<BridgeResult<readonly StudentRow[]>>;
    // opens the file picker. null if the advisor closed it without choosing.
    chooseFile(): Promise<BridgeResult<OpenedClassList | null>>;
    preview(cohortId: string, columns: ColumnChoice): Promise<BridgeResult<ClassListPreview>>;
    // saves the ticked lines of the preview, with one reason for all of them
    save(previewId: string, keys: readonly string[], reason: string): Promise<BridgeResult<SavedCounts>>;
    // forgets the opened file without saving
    cancel(): Promise<BridgeResult<true>>;
  };
  readonly results: {
    // the sessions a class has studied in, latest first, with the level it was at
    sessions(cohortId: string): Promise<BridgeResult<readonly StudiedSession[]>>;
    saved(choice: SemesterChoice): Promise<BridgeResult<SavedResults>>;
    // opens the file picker for this semester's sheet. null if closed without choosing.
    chooseFile(choice: SemesterChoice): Promise<BridgeResult<OpenedResultSheet | null>>;
    // sends only the opened sheet's title rows to the ai, and returns its layout
    askAi(): Promise<BridgeResult<LayoutChoice>>;
    preview(layout: LayoutChoice): Promise<BridgeResult<ResultsPreview>>;
    save(previewId: string, keys: readonly string[], reason: string): Promise<BridgeResult<SavedCounts>>;
    cancel(): Promise<BridgeResult<true>>;
  };
  readonly records: {
    all(): Promise<BridgeResult<AllRecords>>;
    student(cohortId: string, studentId: string): Promise<BridgeResult<StudentPage>>;
    // name and email; the reg number can't be changed by hand
    editStudent(cohortId: string, studentId: string, name: string, email: string, reason: string): Promise<BridgeResult<true>>;
    // adds or changes one semester of a student's results
    saveSemester(cohortId: string, studentId: string, edit: SemesterEdit, reason: string): Promise<BridgeResult<true>>;
    // asks where to save, then writes the table as an excel file. false if
    // the save dialog was closed.
    exportTable(suggestedName: string, headings: readonly string[], rows: readonly (readonly string[])[]): Promise<BridgeResult<boolean>>;
  };
  readonly history: {
    forClass(cohortId: string): Promise<BridgeResult<readonly HistoryLine[]>>;
  };
  readonly courses: {
    list(): Promise<BridgeResult<CourseList>>;
    setTitle(courseId: string, title: string, fromSession: string, reason: string): Promise<BridgeResult<true>>;
  };
  readonly transcripts: {
    check(cohortId: string, studentId: string): Promise<BridgeResult<TranscriptCheck>>;
    // makes a draft transcript with a new serial
    make(cohortId: string, studentId: string): Promise<BridgeResult<{ transcriptId: string; serial: string }>>;
    // every transcript of the classes this person can see, newest first
    list(): Promise<BridgeResult<readonly TranscriptRow[]>>;
    get(transcriptId: string): Promise<BridgeResult<TranscriptView>>;
    // asks where to save, then writes the pdf: the signed one once signed,
    // otherwise an unsigned copy. false if the save dialog was closed.
    savePdf(transcriptId: string): Promise<BridgeResult<boolean>>;
    submit(transcriptId: string): Promise<BridgeResult<{ emailed: boolean }>>;
    returnWithComment(transcriptId: string, comment: string): Promise<BridgeResult<{ emailed: boolean }>>;
    sign(transcriptId: string): Promise<BridgeResult<true>>;
    sendToStudent(transcriptId: string): Promise<BridgeResult<{ sentTo: string }>>;
  };
  readonly signature: {
    get(): Promise<BridgeResult<{ dataUrl: string | null }>>;
    // opens a file dialog for a png or jpeg. null if it was closed.
    choose(): Promise<BridgeResult<{ dataUrl: string } | null>>;
    save(dataUrl: string): Promise<BridgeResult<true>>;
  };
  readonly activity: {
    list(filter: ActivityFilter): Promise<BridgeResult<ActivityView>>;
  };
  readonly keyChange: {
    // true if a change was started and not finished
    isUnderWay(): Promise<BridgeResult<boolean>>;
    // changes the department key (or finishes a change). gives the new
    // recovery code, to show once.
    run(): Promise<BridgeResult<{ recoveryCode: string }>>;
  };
  // called when a sentportal:// link opens the app. returns a function that stops listening.
  onOpenLink(listener: (path: string) => void): () => void;
};

// the name of every bridge call, as "group.call", used for the ipc channels
export type BridgeChannel = {
  [Group in Exclude<keyof SentportalBridge, "onOpenLink">]: `${Group}.${Extract<keyof SentportalBridge[Group], string>}`;
}[Exclude<keyof SentportalBridge, "onOpenLink">];

// the ipc channel used to tell the screens a link was opened
export const openLinkChannel = "app.open-link";
