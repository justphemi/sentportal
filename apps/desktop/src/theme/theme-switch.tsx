"use client";

import { useEffect, useState } from "react";
import styles from "./theme-switch.module.css";
import { applyThemeChoice, savedThemeChoice, type ThemeChoice } from "./theme-choice";

const choices: readonly { readonly value: ThemeChoice; readonly label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "Auto" },
];

// three plain words side by side; the chosen one is filled in. auto
// follows the computer's own light or dark setting.
export function ThemeSwitch() {
  const [choice, setChoice] = useState<ThemeChoice>("light");

  useEffect(() => {
    setChoice(savedThemeChoice());
  }, []);

  const choose = (next: ThemeChoice) => {
    setChoice(next);
    applyThemeChoice(next);
  };

  return (
    <div className={styles.switch} role="radiogroup" aria-label="Theme">
      {choices.map((each) => (
        <button
          key={each.value}
          type="button"
          role="radio"
          aria-checked={choice === each.value}
          className={`${styles.option} ${choice === each.value ? styles.chosen : ""}`}
          onClick={() => choose(each.value)}
        >
          {each.label}
        </button>
      ))}
    </div>
  );
}
