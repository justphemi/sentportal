"use client";

import { standingLabel, type Role } from "@sentportal/shared";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { ClassesOverview } from "../../../electron/bridge/bridge-types";
import { useBridge } from "../../bridge/use-bridge";
import { ProblemText } from "../../components/problem-text";
import { messageFor } from "../../messages/failure-messages";

// the first thing on the home page: the current session for the hod, and
// the advisor's own class for an advisor
export function ClassSummary({ role }: { readonly role: Role }) {
  const bridge = useBridge();
  const [overview, setOverview] = useState<ClassesOverview | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    void bridge.classes.overview().then((result) => {
      if (result.ok) setOverview(result.value);
      else setProblem(messageFor(result.reason));
    });
  }, [bridge]);

  if (problem) {
    return <ProblemText message={problem} />;
  }
  if (!overview) {
    return null;
  }

  if (role === "hod") {
    return overview.currentSession ? (
      <p>Current session {overview.currentSession}</p>
    ) : (
      <p>
        No current session is set. Set it on the <Link href="/classes/">Classes</Link> page.
      </p>
    );
  }

  const myClass = overview.classes[0];
  if (!myClass) {
    return <p>You haven&apos;t been given a class yet. Ask the HOD.</p>;
  }
  return (
    <p>
      Your class: {myClass.entrySession ?? "Unreadable"}
      {myClass.standing ? `, ${standingLabel(myClass.standing)}` : ""}
    </p>
  );
}
