import type { LayerTileActivity, LayerTileTiming } from "./LayerTileActivity";

const CAPTURE_MS = 30_000;
const MAX_TILE_TIMINGS = 25_000;

export async function captureMapDiagnostics(activity: LayerTileActivity, signal: AbortSignal) {
  const startedAt = new Date().toISOString();
  const start = performance.now();
  signal.throwIfAborted();
  const tiles: LayerTileTiming[] = [];
  const longTasks: { atMs: number; durationMs: number }[] = [];
  const frames: { atMs: number; durationMs: number }[] = [];
  let droppedTileTimings = 0;
  let frameId = 0;
  let previousFrame = start;

  function collectTasks(entries: PerformanceEntry[]): void {
    for (const entry of entries) {
      longTasks.push({ atMs: entry.startTime - start, durationMs: entry.duration });
    }
  }

  const longTasksSupported = typeof PerformanceObserver !== "undefined" &&
    PerformanceObserver.supportedEntryTypes.includes("longtask");
  const observer = longTasksSupported
    ? new PerformanceObserver((entries) => collectTasks(entries.getEntries()))
    : undefined;
  const detach = activity.onTiming((record) => {
    if (tiles.length < MAX_TILE_TIMINGS)
      tiles.push({ ...record, atMs: record.atMs - start });
    else droppedTileTimings += 1;
  });
  function frame(at: number): void {
    frames.push({ atMs: at - start, durationMs: Math.max(0, at - previousFrame) });
    previousFrame = at;
    frameId = requestAnimationFrame(frame);
  }

  try {
    observer?.observe({ entryTypes: ["longtask"] });
    frameId = requestAnimationFrame(frame);
    await new Promise<void>((resolve, reject) => {
      const abort = () => {
        window.clearTimeout(timer);
        reject(signal.reason);
      };
      const timer = window.setTimeout(() => {
        signal.removeEventListener("abort", abort);
        resolve();
      }, CAPTURE_MS);
      signal.addEventListener("abort", abort, { once: true });
    });
    if (observer) collectTasks(observer.takeRecords());
    return { startedAt, durationMs: performance.now() - start, tiles,
      droppedTileTimings, longTasksSupported, longTasks, frames };
  } finally {
    observer?.disconnect();
    cancelAnimationFrame(frameId);
    detach();
  }
}
