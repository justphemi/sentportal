"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAppState } from "../app-state/app-state-provider";
import { pathForState } from "../app-state/screen-paths";
import { CenteredPanel } from "../components/centered-panel";
import { ProblemText } from "../components/problem-text";

// the first page the app opens. it waits for the app state, then moves on
// to the page that matches it.
export default function StartPage() {
  const { state, problem } = useAppState();
  const router = useRouter();

  useEffect(() => {
    if (state) {
      router.replace(pathForState(state));
    }
  }, [state, router]);

  return (
    <CenteredPanel>
      <ProblemText message={problem} />
    </CenteredPanel>
  );
}
