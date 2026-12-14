// light, dark, or whatever the computer is set to. light unless changed.
// kept on this computer only; it is a matter of taste, not department data.

export type ThemeChoice = "light" | "dark" | "system";

const storageKey = "sentportal-theme";

export function savedThemeChoice(): ThemeChoice {
  const saved = window.localStorage.getItem(storageKey);
  return saved === "dark" || saved === "system" ? saved : "light";
}

// puts the choice on the page and remembers it
export function applyThemeChoice(choice: ThemeChoice): void {
  if (choice === "system") {
    delete document.documentElement.dataset["theme"];
  } else {
    document.documentElement.dataset["theme"] = choice;
  }
  window.localStorage.setItem(storageKey, choice);
}

// the same, as a tiny script that runs before the page is drawn, so the
// page never flashes the wrong theme first
export const themeBeforePaint = `try{var t=localStorage.getItem("${storageKey}");if(t!=="system")document.documentElement.dataset.theme=t==="dark"?"dark":"light"}catch(e){document.documentElement.dataset.theme="light"}`;
