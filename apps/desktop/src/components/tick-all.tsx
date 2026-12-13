"use client";

import { CheckBox } from "./check-box";

// a tick box in a table's heading that ticks or clears its whole section
export function TickAll({
  label,
  keys,
  ticked,
  onChange,
}: {
  readonly label: string;
  readonly keys: readonly string[];
  readonly ticked: ReadonlySet<string>;
  readonly onChange: (keys: readonly string[], tick: boolean) => void;
}) {
  return <CheckBox label={label} isLabelHidden checked={keys.length > 0 && keys.every((key) => ticked.has(key))} onChange={(tick) => onChange(keys, tick)} />;
}
