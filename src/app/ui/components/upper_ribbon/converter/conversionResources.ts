import type { ConversionJobResources } from "@/app/core/net/api/response";
import { formatEstimateBytes } from "@/app/core/sequence/formatEstimateBytes";

export type ConversionResourceInput = number | "";

const gibibyte = 2 ** 30;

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

export function formatConversionResources(resources?: ConversionJobResources, completed = false): string {
  if (!resources) return "";
  const { requestedThreads, threads, threadLimitReason, memoryBudgetBytes, reservedMemoryBytes, peakReservedMemoryBytes } = resources;
  const requested = requestedThreads !== undefined && requestedThreads > 0 ? String(requestedThreads) : "Automatic";
  const threadSummary = requestedThreads === undefined
    ? `${threads} ${threads === 1 ? "thread" : "threads"}`
    : `Threads: requested ${requested} · used ${threads}${threadLimitReason ? ` (${threadLimitReason})` : ""}`;
  if (completed) return peakReservedMemoryBytes === undefined ? threadSummary
    : `${threadSummary} · Peak reserved memory: ${formatEstimateBytes(peakReservedMemoryBytes)}`;
  if (reservedMemoryBytes === undefined) return threadSummary;
  const budget = memoryBudgetBytes === undefined ? "" : ` of ${formatEstimateBytes(memoryBudgetBytes)}`;
  return `${threadSummary} · Reserved memory: ${formatEstimateBytes(reservedMemoryBytes)}${budget}`;
}
