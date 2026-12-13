"use client";

import { useEffect, useState, type ReactNode } from "react";

// the screens are built ahead of time as static files, but everything they
// show depends on the desktop app (the bridge). this renders nothing while
// building and only fills in once running inside the app.
export function ClientOnly({ children }: { readonly children: ReactNode }) {
  const [isRunning, setIsRunning] = useState(false);
  useEffect(() => setIsRunning(true), []);
  return isRunning ? <>{children}</> : null;
}
