// a transcript's serial as printed on it, e.g. "SEN-2026-000042": the year
// it was made and the number the server gave it, which never repeats
export function transcriptSerial(serialNumber: number, madeAt: Date): string {
  return `SEN-${madeAt.getUTCFullYear()}-${String(serialNumber).padStart(6, "0")}`;
}
