import type { ConversionJobResources } from "@/app/core/net/api/response";

export type ConversionResourceInput = number | "";

const gibibyte = 2 ** 30;
const gigabyte = 10 ** 9;
const decimal = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });

export function conversionMemoryBytes(memoryGiB: ConversionResourceInput): number | undefined {
  return memoryGiB === "" ? undefined : Math.round(memoryGiB * gibibyte);
}

export function conversionResourceError(threads: ConversionResourceInput, memoryGiB: ConversionResourceInput): string {
  if (threads !== "" && (!Number.isSafeInteger(threads) || threads < 1 || threads > 2147483647)) {
    return "Enter a positive whole number for Threads or leave it blank for Automatic.";
  }
  if (memoryGiB !== "" && (memoryGiB < 0.25 || !Number.isSafeInteger(conversionMemoryBytes(memoryGiB)))) {
    return "Memory limit must be at least 0.25 GiB.";
  }
  return "";
}

export function formatConversionResources(resources?: ConversionJobResources): string {
  if (!resources) return "";
  const threads = `${resources.threads} ${resources.threads === 1 ? "thread" : "threads"}`;
  if (resources.reservedMemoryBytes === undefined) return threads;
  return `${threads} · memory ${decimal.format(resources.reservedMemoryBytes / gigabyte)} of ${decimal.format(resources.memoryBudgetBytes / gigabyte)} GB`;
}
