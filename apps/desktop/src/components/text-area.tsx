import { useId, type TextareaHTMLAttributes } from "react";
import styles from "./text-field.module.css";

type TextAreaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "onChange" | "value"> & {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
};

// a labelled box for a sentence or two, like the reason for a change
export function TextArea({ label, value, onChange, rows = 2, ...rest }: TextAreaProps) {
  const id = useId();
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <textarea {...rest} id={id} rows={rows} value={value} onChange={(event) => onChange(event.target.value)} className={styles.input} />
    </div>
  );
}
