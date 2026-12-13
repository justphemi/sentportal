import { useId, type InputHTMLAttributes } from "react";
import styles from "./text-field.module.css";

type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> & {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  // for codes, where every character matters
  readonly isMonospace?: boolean;
  // inside a table row the column heading already says what it is, so the
  // label is kept for screen readers only
  readonly isLabelHidden?: boolean;
};

// a labelled text input
export function TextField({ label, value, onChange, isMonospace = false, isLabelHidden = false, ...rest }: TextFieldProps) {
  const id = useId();
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={isLabelHidden ? styles.hiddenLabel : styles.label}>
        {label}
      </label>
      <input
        {...rest}
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`${styles.input} ${isMonospace ? styles.monospace : ""}`}
      />
    </div>
  );
}
