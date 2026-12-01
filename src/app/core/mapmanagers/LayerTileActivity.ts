type TileEvent = "requests" | "errors" | "retries";
type TimedTileEvent = { type: TileEvent; at: number };

export interface LayerTileMetadata {
  path: "native" | "projected" | "sequence-bp";
  nativeBp: number;
  readCells: number;
  serverMs: number;
}

export type LayerTileTiming = LayerTileMetadata & {
  layerId: string;
  atMs: number;
  gridBp?: number;
  sampleFactor?: number;
};

export function readLayerTileMetadata(response: XMLHttpRequest): LayerTileMetadata | undefined {
  if (response.status < 200 || response.status >= 300) return;
  const headers = new Map<string, string>();
  for (const line of response.getAllResponseHeaders().split(/\r?\n/)) {
    const separator = line.indexOf(":");
    if (line.startsWith("x-hict-tile-") && separator > 0)
      headers.set(line.slice(0, separator), line.slice(separator + 1).trim());
  }
  const path = headers.get("x-hict-tile-path");
  if (path !== "native" && path !== "projected" && path !== "sequence-bp") return;
  const nativeBp = Number(headers.get("x-hict-tile-native-bp"));
  const readCells = Number(headers.get("x-hict-tile-read-cells"));
  const serverMs = Number(headers.get("x-hict-tile-ms"));
  if (nativeBp <= 0 || ![nativeBp, readCells, serverMs].every(Number.isFinite)) return;
  return { path, nativeBp, readCells, serverMs };
}

export class LayerTileActivity {
  private readonly recent = new Map<string, TimedTileEvent[]>();
  private readonly failed = new Map<string, string>();
  private readonly listeners = new Set<(tile: LayerTileTiming) => void>();

  onTiming(listener: (tile: LayerTileTiming) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  recordTiming(layerId: string, metadata: LayerTileMetadata, grid?: {
    bpResolution: number;
    sampleFactor: number;
  }): void {
    if (!this.listeners.size) return;
    const timing = { ...metadata, layerId, atMs: performance.now(),
      gridBp: grid?.bpResolution, sampleFactor: grid?.sampleFactor };
    for (const listener of this.listeners) listener(timing);
  }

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
