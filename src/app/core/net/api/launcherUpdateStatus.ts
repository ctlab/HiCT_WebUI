export interface LauncherUpdateStatus {
  current: string;
  available: string | null;
  channel: "stable" | "development" | null;
  checkedAt: string | null;
}

const versionNumber = /^[0-9]+\.[0-9]+\.[0-9]+(?:[-.+][A-Za-z0-9._+-]+)?$/;
const noticeKey = "hict.ui.update.notified";

export function parseLauncherUpdateStatus(
  reply: unknown
): LauncherUpdateStatus | null {
  if (!reply || typeof reply !== "object") return null;
  const { current, available, channel, checkedAt } = reply as Record<
    string,
    unknown
  >;
  if (
    typeof current !== "string" ||
    current.length > 120 ||
    (available !== null &&
      (typeof available !== "string" ||
        available.length > 120 ||
        !versionNumber.test(available) ||
        available === current)) ||
    (channel !== null && channel !== "stable" && channel !== "development") ||
    (checkedAt !== null &&
      (typeof checkedAt !== "string" || !Number.isFinite(Date.parse(checkedAt))))
  ) {
    return null;
  }
  if (available && (channel === null || checkedAt === null)) return null;
  return { current, available, channel, checkedAt };
}

export function claimLauncherUpdateNotice(
  version: string,
  seen: Set<string>,
  readStorage: () => Pick<Storage, "getItem" | "setItem">
): boolean {
  if (seen.has(version)) return false;
  seen.add(version);
  try {
    const storage = readStorage();
    let history: unknown;
    try {
      history = JSON.parse(storage.getItem(noticeKey) ?? "[]");
    } catch {
      history = [];
    }
    const notified = Array.isArray(history)
      ? history.filter(
          (value): value is string =>
            typeof value === "string" &&
            value.length <= 120 &&
            versionNumber.test(value)
        )
      : [];
    if (notified.includes(version)) return false;
    storage.setItem(noticeKey, JSON.stringify([...notified, version]));
  } catch {
    // A private or restricted browser still deduplicates during this page load.
  }
  return true;
}
