"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import type { Account } from "@sentportal/shared";
import { useAppState } from "../app-state/app-state-provider";
import { useBridge } from "../bridge/use-bridge";
import styles from "./app-shell.module.css";
import { Button } from "./button";
import { Wordmark } from "./wordmark";

type NavItem = { readonly href: string; readonly label: string; readonly hodOnly: boolean };

// the pages in the top bar. more are added here as features are built.
const navItems: readonly NavItem[] = [
  { href: "/home/", label: "Home", hodOnly: false },
  { href: "/students/", label: "Students", hodOnly: false },
  { href: "/class-list/", label: "Class list", hodOnly: false },
  { href: "/results/", label: "Results", hodOnly: false },
  { href: "/history/", label: "History", hodOnly: false },
  { href: "/courses/", label: "Courses", hodOnly: false },
  { href: "/transcripts/", label: "Transcripts", hodOnly: false },
  { href: "/classes/", label: "Classes", hodOnly: true },
  { href: "/advisors/", label: "Advisors", hodOnly: true },
  { href: "/devices/", label: "Devices", hodOnly: true },
];

// the frame around every page once the app is ready: name, pages, who is
// logged in, and log out
export function AppShell({ account, children }: { readonly account: Account; readonly children: ReactNode }) {
  const bridge = useBridge();
  const { refresh } = useAppState();
  const pathname = usePathname();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const logOut = async () => {
    setIsLoggingOut(true);
    await bridge.login.logOut();
    await refresh();
  };

  return (
    <div className={styles.shell}>
      <header className={styles.bar}>
        <Wordmark />
        <nav className={styles.nav}>
          {navItems
            .filter((item) => !item.hodOnly || account.role === "hod")
            .map((item) => (
              <Link key={item.href} href={item.href} className={`${styles.link} ${pathname === item.href ? styles.current : ""}`}>
                {item.label}
              </Link>
            ))}
        </nav>
        <div className={styles.account}>
          <span>{account.name}</span>
          <Button kind="quiet" onClick={logOut} isBusy={isLoggingOut} busyText="Logging out">
            Log out
          </Button>
        </div>
      </header>
      <main className={styles.content}>{children}</main>
    </div>
  );
}
