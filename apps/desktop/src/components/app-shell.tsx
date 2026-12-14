"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import type { Account } from "@sentportal/shared";
import { useAppState } from "../app-state/app-state-provider";
import { useBridge } from "../bridge/use-bridge";
import { ThemeSwitch } from "../theme/theme-switch";
import styles from "./app-shell.module.css";
import { Button } from "./button";
import { Wordmark } from "./wordmark";

type NavItem = { readonly href: string; readonly label: string };
type NavGroup = { readonly title: string; readonly hodOnly: boolean; readonly items: readonly NavItem[] };

// the pages in the side menu, in the order work usually happens
const navGroups: readonly NavGroup[] = [
  {
    title: "Records",
    hodOnly: false,
    items: [
      { href: "/home/", label: "Home" },
      { href: "/students/", label: "Students" },
      { href: "/class-list/", label: "Class list" },
      { href: "/results/", label: "Results" },
      { href: "/courses/", label: "Courses" },
      { href: "/history/", label: "History" },
    ],
  },
  {
    title: "Transcripts",
    hodOnly: false,
    items: [{ href: "/transcripts/", label: "Transcripts" }],
  },
  {
    title: "Department",
    hodOnly: true,
    items: [
      { href: "/classes/", label: "Classes" },
      { href: "/advisors/", label: "Advisors" },
      { href: "/devices/", label: "Devices" },
    ],
  },
];

// pages reached from another page count as being under it in the menu
function isUnder(pathname: string, href: string): boolean {
  if (pathname === href) return true;
  if (href === "/students/") return pathname.startsWith("/student/");
  if (href === "/transcripts/") return pathname.startsWith("/transcript/") || pathname.startsWith("/signature/");
  if (href === "/home/") return pathname.startsWith("/activity/");
  return false;
}

// the frame around every page once the app is ready: the side menu with
// who is logged in, the theme and log out, then the page itself. on a
// narrow window the menu folds behind a button at the top.
export function AppShell({ account, children }: { readonly account: Account; readonly children: ReactNode }) {
  const bridge = useBridge();
  const { refresh } = useAppState();
  const pathname = usePathname();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  // going to another page closes the folded menu
  useEffect(() => {
    setIsMenuOpen(false);
  }, [pathname]);

  const logOut = async () => {
    setIsLoggingOut(true);
    await bridge.login.logOut();
    await refresh();
  };

  return (
    <div className={styles.shell}>
      <aside className={`${styles.side} ${isMenuOpen ? styles.open : ""}`}>
        <div className={styles.top}>
          <Wordmark />
          <button type="button" className={styles.menuButton} aria-expanded={isMenuOpen} onClick={() => setIsMenuOpen(!isMenuOpen)}>
            {isMenuOpen ? "Close" : "Menu"}
          </button>
        </div>
        <div className={styles.fold}>
          <nav className={styles.nav}>
            {navGroups
              .filter((group) => !group.hodOnly || account.role === "hod")
              .map((group) => (
                <div key={group.title} className={styles.group}>
                  <p className={styles.groupTitle}>{group.title}</p>
                  {group.items.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`${styles.link} ${isUnder(pathname, item.href) ? styles.current : ""}`}
                      aria-current={isUnder(pathname, item.href) ? "page" : undefined}
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              ))}
          </nav>
          <div className={styles.foot}>
            <div>
              <p className={styles.name}>{account.name}</p>
              <p className={styles.role}>{account.role === "hod" ? "Head of Department" : "Class advisor"}</p>
            </div>
            <ThemeSwitch />
            <Button kind="quiet" onClick={logOut} isBusy={isLoggingOut} busyText="Logging out">
              Log out
            </Button>
          </div>
        </div>
      </aside>
      <main className={styles.main}>
        <div key={pathname} className={styles.page}>
          {children}
        </div>
      </main>
    </div>
  );
}
