export function autosaveBasename(path: string): string {
  return path.split(/[\\/]/).pop() ?? path;
}

export function formatAutosaveTime(timestamp: string): string {
  return new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .format(new Date(timestamp));
}

export function formatAutosaveDate(timestamp: string): string {
  const date = new Date(timestamp);
  const now = new Date();
  const yesterday = new Date();
  yesterday.setDate(now.getDate() - 1);
  const day = date.toDateString() === now.toDateString() ? "today"
    : date.toDateString() === yesterday.toDateString() ? "yesterday"
    : new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date);
  return `${day} ${formatAutosaveTime(timestamp)}`;
}
