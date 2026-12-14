import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppStateProvider } from "../app-state/app-state-provider";
import { LinkListener } from "../app-state/link-listener";
import { ClientOnly } from "../components/client-only";
import { themeBeforePaint } from "../theme/theme-choice";
import "./global.css";

export const metadata: Metadata = {
  title: "SENTPORTAL",
};

// the frame every page sits in
export default function RootLayout({ children }: { readonly children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBeforePaint }} />
      </head>
      <body>
        <ClientOnly>
          <AppStateProvider>
            <LinkListener />
            {children}
          </AppStateProvider>
        </ClientOnly>
      </body>
    </html>
  );
}
