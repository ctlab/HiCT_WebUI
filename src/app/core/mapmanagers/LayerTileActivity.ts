type TileEvent = "requests" | "errors" | "retries";
type TimedTileEvent = { type: TileEvent; at: number };

export interface LayerTileMetadata {
  path: "native" | "projected" | "sequence-bp";
  nativeBp: number;
  readCells: number;
  serverMs: number;
}

export function readLayerTileMetadata(response: XMLHttpRequest): LayerTileMetadata | undefined {
  const path = response.getResponseHeader("x-hict-tile-path");
  if (path !== "native" && path !== "projected" && path !== "sequence-bp") return;
  const nativeBp = Number(response.getResponseHeader("x-hict-tile-native-bp") ?? NaN);
  const readCells = Number(response.getResponseHeader("x-hict-tile-read-cells") ?? NaN);
  const serverMs = Number(response.getResponseHeader("x-hict-tile-ms") ?? NaN);
  if (nativeBp <= 0 || ![nativeBp, readCells, serverMs].every(Number.isFinite)) return;
  return { path, nativeBp, readCells, serverMs };
}

export class LayerTileActivity {
  private readonly recent = new Map<string, TimedTileEvent[]>();
  private readonly failed = new Map<string, string>();

  private events(layerId: string, now: number): TimedTileEvent[] {
    const events = this.recent.get(layerId);
    if (events?.length && now - events[0].at < 1000) return events;
    const active = events?.filter(({ at }) => now - at < 1000) ?? [];
    this.recent.set(layerId, active);
    return active;
  }

  start(layerId: string, url: string): void {
    const now = performance.now();
    const events = this.events(layerId, now);
    events.push({ type: "requests", at: now });
    if (this.failed.get(url) === layerId) events.push({ type: "retries", at: now });
  }

  failure(layerId: string, url: string): void {
    const now = performance.now();
    this.events(layerId, now).push({ type: "errors", at: now });
    this.failed.delete(url);
    this.failed.set(url, layerId);
    if (this.failed.size > 512) {
      const oldest = this.failed.keys().next().value;
      if (oldest !== undefined) this.failed.delete(oldest);
    }
  }

  success(url: string): void {
    this.failed.delete(url);
  }

  perSecond(layerId: string): Record<TileEvent, number> {
    const count = { requests: 0, errors: 0, retries: 0 };
    for (const { type } of this.events(layerId, performance.now())) count[type] += 1;
    return count;
  }

  remove(layerId: string): void {
    this.recent.delete(layerId);
    for (const [url, owner] of this.failed) {
      if (owner === layerId) this.failed.delete(url);
    }
  }
}
