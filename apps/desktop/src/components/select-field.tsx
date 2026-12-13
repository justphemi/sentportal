import { useId, type SelectHTMLAttributes } from "react";
import styles from "./select-field.module.css";

export type SelectOption = { readonly value: string; readonly label: string };

type SelectFieldProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, "onChange" | "value"> & {
  readonly label: string;
  readonly value: string;
  readonly options: readonly SelectOption[];
  readonly onChange: (value: string) => void;
  // inside a table row the column heading already says what it is, so the
  // label is kept for screen readers only
  readonly isLabelHidden?: boolean;
};

// a labelled drop down list
export function SelectField({ label, value, options, onChange, isLabelHidden = false, ...rest }: SelectFieldProps) {
  const id = useId();
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={isLabelHidden ? styles.hiddenLabel : styles.label}>
        {label}
      </label>
      <select {...rest} id={id} value={value} onChange={(event) => onChange(event.target.value)} className={styles.select}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
