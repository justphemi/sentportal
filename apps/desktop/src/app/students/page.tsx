"use client";

import { useMemo, useState } from "react";
import { ScreenGate } from "../../app-state/screen-gate";
import { AppShell } from "../../components/app-shell";
import { Button } from "../../components/button";
import { ProblemText } from "../../components/problem-text";
import { useBridge } from "../../bridge/use-bridge";
import { exportRows } from "../../features/students/export-rows";
import { filterStudents, noFilter, type StudentFilter } from "../../features/students/filter-students";
import { StudentFilterForm } from "../../features/students/student-filter-form";
import { StudentsBrowseTable } from "../../features/students/students-browse-table";
import { useAllRecords } from "../../features/students/use-all-records";
import { messageFor } from "../../messages/failure-messages";

// every student this person can see, filtered and searched in the app
function StudentsContent() {
  const bridge = useBridge();
  const { records, problem } = useAllRecords();
  const [filter, setFilter] = useState<StudentFilter>(noFilter);
  const [exportNote, setExportNote] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const filtered = useMemo(() => (records ? filterStudents(records.students, filter) : []), [records, filter]);

  const exportTable = async () => {
    setIsExporting(true);
    setExportNote(null);
    const table = exportRows(filtered);
    const result = await bridge.records.exportTable("SENTPORTAL students", table.headings, table.rows);
    setIsExporting(false);
    if (!result.ok) {
      setExportNote(messageFor(result.reason));
    } else if (result.value) {
      setExportNote(`Saved ${table.rows.length} rows.`);
    }
  };

  return (
    <section>
      <h1>Students</h1>
      <ProblemText message={problem} />
      {!records && !problem && <p className="muted">Reading the records</p>}
      {records && (
        <>
          <StudentFilterForm records={records} filter={filter} onChange={setFilter} />
          <div>
            <Button kind="quiet" onClick={() => setFilter(noFilter)}>
              Clear filters
            </Button>
          </div>
          <p>
            {filtered.length} of {records.students.length} students
          </p>
          <div>
            <Button disabled={filtered.length === 0} isBusy={isExporting} busyText="Exporting" onClick={() => void exportTable()}>
              Export to Excel
            </Button>
          </div>
          {exportNote && <p>{exportNote}</p>}
          <StudentsBrowseTable filtered={filtered} />
        </>
      )}
    </section>
  );
}

export default function StudentsPage() {
  return (
    <ScreenGate allow="ready">
      {(state) => (
        <AppShell account={state.account}>
          <StudentsContent />
        </AppShell>
      )}
    </ScreenGate>
  );
}
