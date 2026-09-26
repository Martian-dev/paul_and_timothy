export function sheetColumnName(columnCount: number) {
  let value = columnCount;
  let result = "";
  while (value > 0) {
    value -= 1;
    result = String.fromCharCode(65 + (value % 26)) + result;
    value = Math.floor(value / 26);
  }
  return result;
}

export function safeSheetCell(value: unknown): string | number | boolean {
  if (value === null || value === undefined) return "";
  if (typeof value === "number" || typeof value === "boolean") return value;
  const text = typeof value === "string" ? value : JSON.stringify(value);
  const limited = text.length > 45_000 ? `${text.slice(0, 44_980)}…[truncated]` : text;
  return /^[=+\-@]/.test(limited) ? `'${limited}` : limited;
}
