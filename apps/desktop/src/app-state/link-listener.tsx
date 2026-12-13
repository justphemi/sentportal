"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useBridge } from "../bridge/use-bridge";

// the pages are static, so a link to one transcript,
// sentportal://transcripts/<id>, opens /transcript/?id=<id>
function screenFor(path: string): string {
  const transcript = /^\/transcripts\/([0-9a-f-]{36})\/$/i.exec(path);
  return transcript ? `/transcript/?id=${transcript[1]}` : path;
}

// when a sentportal:// link opens the app, go to that page.
// the page's own screen gate still decides whether it can be shown.
export function LinkListener() {
  const bridge = useBridge();
  const router = useRouter();

  useEffect(() => bridge.onOpenLink((path) => router.push(screenFor(path))), [bridge, router]);

  return null;
}
