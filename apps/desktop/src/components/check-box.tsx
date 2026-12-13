import { useId } from "react";
import styles from "./check-box.module.css";

// a tick box with its label to the right. in a table the column already
// says what it is, so the label can be kept for screen readers only.
export function CheckBox({
  label,
  checked,
  onChange,
  isLabelHidden = false,
  disabled = false,
}: {
  readonly label: string;
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
  readonly isLabelHidden?: boolean;
  readonly disabled?: boolean;
}) {
  const id = useId();
  return (
    <span className={styles.field}>
      <input
        id={id}
        type="checkbox"
        className={styles.box}
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <label htmlFor={id} className={isLabelHidden ? styles.hiddenLabel : styles.label}>
        {label}
      </label>
    </span>
  );
}
