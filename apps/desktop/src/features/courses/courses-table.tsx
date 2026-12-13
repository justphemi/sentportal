"use client";

import { useState } from "react";
import type { CourseList } from "../../../electron/bridge/bridge-types";
import { Button } from "../../components/button";
import tableStyles from "../../components/data-table.module.css";
import { CourseTitleForm } from "./course-title-form";

// every course code seen in a result sheet, with its titles over the years
export function CoursesTable({ list, onSaved }: { readonly list: CourseList; readonly onSaved: () => void }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = list.courses.find((course) => course.courseId === editingId);

  if (list.courses.length === 0) {
    return <p className={tableStyles.empty}>No courses yet. They are added as result sheets are saved.</p>;
  }
  return (
    <>
      {editing && (
        <CourseTitleForm
          course={editing}
          sessions={list.sessions}
          onDone={(saved) => {
            setEditingId(null);
            if (saved) onSaved();
          }}
        />
      )}
      <div className={tableStyles.wrapper}>
        <table className={tableStyles.table}>
          <thead>
            <tr>
              <th>Code</th>
              <th>Title now</th>
              <th>All titles</th>
              <th>First seen</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.courses.map((course) => (
              <tr key={course.courseId}>
                <td>{course.code}</td>
                <td>{course.currentTitle ?? <span className={tableStyles.muted}>No title yet</span>}</td>
                <td>
                  {course.titles.length === 0
                    ? "-"
                    : course.titles.map((entry) => (
                        <div key={entry.fromSession}>
                          {entry.title} <span className={tableStyles.muted}>from {entry.fromSession}</span>
                        </div>
                      ))}
                </td>
                <td>
                  {course.firstSeenSession}, {course.firstSeenLevel} level
                </td>
                <td>
                  <Button kind="quiet" disabled={editingId !== null} onClick={() => setEditingId(course.courseId)}>
                    Set title
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
