import { fail } from "@sentportal/shared";
import { loadHistory } from "../history/load-history";
import { callApi } from "../main/call-api";
import { heldDepartmentKey } from "../main/department-key-holder";
import { readStoredStudent } from "../class-list/student-encryption";
import { handleBridgeCall, isText } from "./handle-bridge-call";

// the audit log of a class
export function registerHistoryHandlers(): void {
  handleBridgeCall("history.forClass", async (cohortId: unknown) => {
    const unlocked = heldDepartmentKey();
    if (!unlocked) return fail("not-unlocked");
    if (!isText(cohortId, 100)) return fail("class-not-found");
    // the class's students name the results entries
    const students = await callApi("listStudents", { cohortId });
    if (!students.ok) return students;
    const labels = new Map<string, string>();
    for (const stored of students.value.students) {
      const student = readStoredStudent(unlocked.locker, stored);
      if (student) labels.set(student.id, `${student.regNumber} ${student.name}`);
    }
    return loadHistory({ kind: "class", cohortId, studentId: null }, labels);
  });
}
