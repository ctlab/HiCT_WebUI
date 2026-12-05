/*
 Copyright (c) 2021-2026 Aleksandr Serdiukov, Anton Zamyatin, Aleksandr Sinitsyn, Vitalii Dravgelis and Computer Technologies Laboratory ITMO University team.

 Permission is hereby granted, free of charge, to any person obtaining a copy of
 this software and associated documentation files (the "Software"), to deal in
 the Software without restriction, including without limitation the rights to
 use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
 the Software, and to permit persons to whom the Software is furnished to do so,
 subject to the following conditions:

 The above copyright notice and this permission notice shall be included in all
 copies or substantial portions of the Software.

 THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
 FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
 COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
 IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
 CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

import type { Coordinate } from "ol/coordinate";
import { containsCoordinate, intersects } from "ol/extent";
import { getKeyZXY } from "ol/tilecoord";
import { readLayerTileMetadata, type LayerTileMetadata } from "./mapmanagers/LayerTileActivity";
import type { TileSignals } from "./visualization/tileSignalRange";
import { ImageTile } from "ol";
import TileState from "ol/TileState";
import XYZ, { type Options as XYZOptions } from "ol/source/XYZ";
import { unref } from "vue";
import { getUid } from "ol/util";
import type Projection from "ol/proj/Projection";
import type { LayerHalf } from "./net/api/request";
import type {
  HiCViewAndLayersManager,
  MatrixSourceName,
} from "./mapmanagers/HiCViewAndLayersManager";
import { CurrentSignalRangeResponseDTO } from "./net/dto/responseDTO";
import type { CurrentSignalRangeResponse } from "./net/api/response";
import { useUiSettingsStore } from "@/app/stores/uiSettingsStore";
import { useVisualizationOptionsStore } from "@/app/stores/visualizationOptionsStore";
import { useStyleStore } from "@/app/stores/styleStore";
import SimpleLinearGradient from "@/app/core/visualization/colormap/SimpleLinearGradient";
import { prepareColorFraction, type CurveMode } from "@/app/core/visualization/colorMidpoint";

const PROJECTED_TILE_CACHE_BYTES = 48 * 1024 * 1024;

type SignalExtrema = { min: number; max: number };
type TileResponseStatistics = {
  signals?: TileSignals;
  nativeSignals?: TileSignals;
  layerSignalRange?: SignalExtrema;
};

class VersionedXYZContactMapSource extends XYZ {
  protected sourceVersion: number;
  private pixelRevision = 0;
  private tileGeneration = 0;
  private readonly figureTileContexts = new WeakMap<object, string>();
  private tileRequestEpoch = 0;
  private readonly activeTileRequests = new Set<XMLHttpRequest>();
  private readonly tileMetadata = new WeakMap<ImageTile, LayerTileMetadata>();
  private readonly tileFailure = new WeakMap<ImageTile, string>();
  private pendingSignalRanges?: CurrentSignalRangeResponse;
  private signalRangeFrame?: number;
  private loadsPaused = false;
  private readonly maximumTileImageLength: number;

  constructor(
    protected readonly layersManager: HiCViewAndLayersManager,
    protected readonly zoomLevel: number,
    protected readonly bpResolution: number,
    protected readonly sourceName: MatrixSourceName = "PRIMARY",
    readonly xyzOptions?: XYZOptions,
    private readonly grid?: { bpResolution: number; sampleFactor: number },
    private readonly sequenceScale = false,
    private readonly layerRequest?: { id: string; half: LayerHalf }
  ) {
    // Matrix tiles represent discrete coordinate versions. Cross-fading old
    // and edited matrices blends unrelated contacts and adds a 250 ms delay.
    // Callers can still explicitly request a transition for other use cases.
    super({ transition: 0, ...xyzOptions });
    this.sourceVersion = 0;
    const tileSize = this.getTileGrid()?.getTileSize(0) ?? 256;
    const pixels =
      typeof tileSize === "number" ? tileSize ** 2 : tileSize[0] * tileSize[1];
    this.maximumTileImageLength = 1024 + Math.ceil((pixels * 4 * 1.02 * 4) / 3);
    if (this.grid || this.sequenceScale)
      this.tileCache.setSize(this.projectedCacheLimit(pixels));
    this.on("tileloadend", () => ++this.pixelRevision);
    this.on("tileloaderror", ({ tile }) => this.failFigureTile(tile));
    this.setTileLoadFunction((tile, src) => {
      const captureId = new URL(src, window.location.href).searchParams.get(
        "renderCapture"
      );
      if (captureId) this.figureTileContexts.set(tile, captureId);
      else this.figureTileContexts.delete(tile);
      console.assert(tile instanceof ImageTile);
      const imageTile: ImageTile = tile as ImageTile;
      if (this.loadsPaused) {
        imageTile.setState(TileState.EMPTY);
        return;
      }
      const image: HTMLImageElement | HTMLVideoElement =
        imageTile.getImage() as HTMLImageElement | HTMLVideoElement;
      const uiSettingsStore = useUiSettingsStore();
      if (
        !this.layersManager.figureRenderCaptureId &&
        !this.sequenceScale &&
        !this.layerRequest &&
        uiSettingsStore.binaryTileTransportEnabled &&
        useVisualizationOptionsStore().signalDisplayMode === "OBSERVED" &&
        useVisualizationOptionsStore().colormap.colormapType === "SimpleLinearGradient" &&
        this.sourceName === "PRIMARY" &&
        !this.layersManager.hasSecondarySource()
      ) {
        this.loadBinarySignalTile(imageTile, image, src);
        return;
      }
      this.loadPngTile(imageTile, image, src);
    });
    this.do_reload();
  }

  public get loadedPixelRevision(): number {
    return this.pixelRevision;
  }

  public backingPixelRatio(deviceRatio: number, viewResolution: number): number {
    // A CSS-pixel canvas still samples every source pixel at these zoom levels.
    // Keep device-pixel sampling for smaller cells and for figure capture.
    const cellSize = this.getTileGrid()?.getResolution(0) ?? 0;
    return deviceRatio > 1 && cellSize >= viewResolution &&
      !this.layersManager.figureRenderCaptureId && !this.layersManager.mapManager.isExporting
      ? 1 : deviceRatio;
  }

  public override getTile(
    z: number,
    x: number,
    y: number,
    pixelRatio: number,
    projection: Projection
  ) {
    const tile = super.getTile(z, x, y, pixelRatio, projection);
    if (this.loadsPaused && tile.getState() === TileState.IDLE) {
      // The outgoing layer is a snapshot of already decoded imagery. Mark new
      // cells empty before OpenLayers queues them, even after cache eviction.
      tile.setState(TileState.EMPTY);
    }
    return tile;
  }

  private projectedCacheLimit(pixels: number): number {
    // Include both decoded RGBA and the retained data URL and its JSON string.
    const estimatedBytes = pixels * 4 + 2 * this.maximumTileImageLength;
    return Math.max(1, Math.floor(PROJECTED_TILE_CACHE_BYTES / estimatedBytes));
  }

  public override updateCacheSize(
    tileCount: number,
    projection: Projection
  ): void {
    if (!this.grid && !this.sequenceScale) {
      super.updateCacheSize(tileCount, projection);
      return;
    }
    const tileSize = this.getTileGrid()?.getTileSize(0) ?? 256;
    const pixels =
      typeof tileSize === "number" ? tileSize ** 2 : tileSize[0] * tileSize[1];
    this.getTileCacheForProjection(projection).setSize(
      Math.max(tileCount, this.projectedCacheLimit(pixels))
    );
  }

  /**
   * A viewport loads dozens of tiles at once. Listeners only need the newest ranges, and each
   * call triggers UI work, so they are notified once per animation frame.
   */
  private queueSignalRanges(ranges: CurrentSignalRangeResponse): void {
    this.pendingSignalRanges = ranges;
    if (this.signalRangeFrame !== undefined) return;
    this.signalRangeFrame = window.requestAnimationFrame(() => {
      this.signalRangeFrame = undefined;
      const latest = this.pendingSignalRanges;
      this.pendingSignalRanges = undefined;
      if (!latest) return;
      this.layersManager.callbackFns.contrastSliderRangesCallbacks.forEach(
        (callbackFn: (ranges: CurrentSignalRangeResponse) => void) => {
          callbackFn(latest);
        }
      );
    });
  }

  private loadedViewportStatistics(extent: number[]): TileResponseStatistics[] {
    const values: TileResponseStatistics[] = [];
    const grid = this.getTileGrid();
    if (!grid) return values;
    this.tileCache.forEach((tile) => {
      if (!intersects(extent, grid.getTileCoordExtent(tile.getTileCoord())))
        return;
      const response = (tile as ImageTile & { lastResponse?: TileResponseStatistics }).lastResponse;
      if (response) values.push(response);
    });
    return values;
  }

  public loadedViewportSignals(extent: number[]): TileSignals[] {
    return this.loadedViewportStatistics(extent).flatMap(({ signals, nativeSignals }) =>
      signals ? [signals] : nativeSignals ? [nativeSignals] : []);
  }

  public loadedViewportLayerRanges(extent: number[]): SignalExtrema[] {
    return this.loadedViewportStatistics(extent).flatMap(({ layerSignalRange, signals, nativeSignals }) => {
      const stats = signals ?? nativeSignals;
      const range = layerSignalRange ?? stats?.processed[0]?.range ?? stats?.raw;
      if (range?.min == null || range.max == null || !Number.isFinite(range.min) || !Number.isFinite(range.max)) {
        return [];
      }
      return [{ min: range.min, max: range.max }];
    });
  }

  private failFigureTile(tile: object): void {
    const id = this.figureTileContexts.get(tile);
    if (id && id === this.layersManager.figureRenderCaptureId) {
      const error = (this.layersManager.figureRenderCaptureError ??= new Error(
        "A map tile failed during figure capture. Retry after loading completes."
      ));
      this.layersManager.figureRenderCaptureFailed?.(error);
    }
  }

  public metadataForTile(tile: ImageTile): LayerTileMetadata | undefined {
    return this.tileMetadata.get(tile);
  }

  public readTileAt(coordinate: Coordinate, viewResolution: number) {
    const grid = this.getTileGrid();
    const extent = grid?.getExtent();
    if (!grid || (extent && !containsCoordinate(extent, coordinate))) return undefined;
    const z = grid.getZForResolution(viewResolution);
    const [level, x, y] = grid.getTileCoordForCoordAndZ(coordinate, z);
    const tile = this.tileCache.peek(getKeyZXY(level, x, y)) as ImageTile | undefined;
    const current = tile?.key === this.getKey() ? tile : undefined;
    const state = current?.getState();
    return {
      pixelResolution: grid.getResolution(z),
      metadata: current && this.metadataForTile(current),
      state: (current && this.tileFailure.get(current)) ??
        (state === TileState.LOADED ? "loaded"
          : state === TileState.ERROR ? "Couldn’t decode tile"
          : state === TileState.EMPTY ? "cancelled" : "loading…"),
    };
  }

  private loadPngTile(
    tile: ImageTile,
    image: HTMLImageElement | HTMLVideoElement,
    src: string
  ): void {
    const xhr = new XMLHttpRequest();
    this.tileFailure.delete(tile);
    const layerId = this.layerRequest?.id ?? this.sourceName;
    const activity = this.layersManager.tileActivity;
    const requestEpoch = this.tileRequestEpoch;
    let settled = false;
    const settle = (callback: () => void): void => {
      if (settled) return;
      settled = true;
      this.activeTileRequests.delete(xhr);
      if (requestEpoch !== this.tileRequestEpoch) {
        // Release the map's loading slot even when this source generation is obsolete.
        tile.setState(TileState.EMPTY);
        return;
      }
      callback();
    };
    xhr.responseType = "json";
    xhr.addEventListener("load", () =>
      settle(() => {
        const data = xhr.response;
        const metadata = readLayerTileMetadata(xhr);
        if (metadata) this.tileMetadata.set(tile, metadata);
        if (
          data?.cancelled === true ||
          xhr.getResponseHeader("x-hict-cancelled") === "true"
        ) {
          this.tileFailure.set(tile, "cancelled");
          this.failFigureTile(tile);
          tile.setState(TileState.EMPTY);
          if (this.layerRequest && !this.figureTileContexts.has(tile)) {
            this.layersManager.recoverCancelledLayerTiles(this.layerRequest.id, this);
          }
          return;
        }
        if (metadata) activity.recordTiming(layerId, metadata, this.grid);
        if (
          xhr.status >= 200 &&
          xhr.status < 300 &&
          typeof data?.image === "string" &&
          (!(this.grid || this.sequenceScale) ||
            data.image.length <= this.maximumTileImageLength)
        ) {
          activity.success(src);
          image.src = data.image;
          // ImageTile's load/decode listener marks it ready. Receiving JSON is
          // not image completion; rendercomplete must wait for decoded pixels.
          // @ts-expect-error Adding field to object is ok in JS but not in TS
          tile.lastResponse = data;
          this.queueSignalRanges(
            new CurrentSignalRangeResponseDTO(data.ranges).toEntity()
          );
        } else {
          const message = typeof data?.error === "string" ? data.error
            : typeof data?.message === "string" ? data.message
            : xhr.status >= 400 ? `Tile failed (HTTP ${xhr.status})` : "Couldn’t read tile";
          this.tileFailure.set(tile, message);
          activity.failure(layerId, src);
          this.failFigureTile(tile);
          // @ts-expect-error If tile was loaded successfully at least once, last response is saved
          if (tile.lastResponse) {
            // @ts-expect-error If tile was loaded successfully at least once, last response is saved
            image.src = tile.lastResponse.image;
          } else {
            tile.setState(TileState.ERROR);
          }
        }
      })
    );
    xhr.addEventListener("error", () =>
      settle(() => {
        this.tileFailure.set(tile, "Tile request failed");
        activity.failure(layerId, src);
        this.failFigureTile(tile);
        // @ts-expect-error If tile was loaded successfully at least once, last response is saved
        if (tile.lastResponse) {
          // @ts-expect-error If tile was loaded successfully at least once, last response is saved
          image.src = tile.lastResponse.image;
        } else {
          tile.setState(TileState.ERROR);
        }
      })
    );
    xhr.addEventListener("abort", () =>
      settle(() => {
        this.tileFailure.set(tile, "cancelled");
        this.failFigureTile(tile);
        tile.setState(TileState.EMPTY);
      })
    );
    xhr.open("GET", src);
    this.activeTileRequests.add(xhr);
    activity.start(layerId, src);
    xhr.send();
  }

  private loadBinarySignalTile(
    tile: ImageTile,
    image: HTMLImageElement | HTMLVideoElement,
    src: string
  ): void {
    const parsed = this.parseTileUrl(src);
    if (!parsed) {
      this.loadPngTile(tile, image, src);
      return;
    }
    const host = `${unref(
      this.layersManager.mapManager.networkManager.host
    )}`.replace(/\/+$/, "");
    const payload = {
      bpResolution: this.bpResolution,
      unit: "PIXELS",
      startRowPx: parsed.startRowPx,
      endRowPx: parsed.endRowPx,
      startColPx: parsed.startColPx,
      endColPx: parsed.endColPx,
      source: this.sourceName,
      signalMode: "PIPELINE_SIGNAL",
      format: "BINARY_FLOAT32",
      includeTileStatistics: true,
      respectDiagonalMask: true,
    };
    const xhr = new XMLHttpRequest();
    const requestEpoch = this.tileRequestEpoch;
    let settled = false;
    const settle = (callback: () => void): void => {
      if (settled) return;
      settled = true;
      this.activeTileRequests.delete(xhr);
      if (requestEpoch !== this.tileRequestEpoch) {
        tile.setState(TileState.EMPTY);
        return;
      }
      callback();
    };
    xhr.responseType = "arraybuffer";
    xhr.addEventListener("load", () =>
      settle(() => {
        if (xhr.getResponseHeader("x-hict-cancelled") === "true") {
          tile.setState(TileState.EMPTY);
          return;
        }
        const rows = Number.parseInt(
          xhr.getResponseHeader("x-hict-rows") || "0",
          10
        );
        const cols = Number.parseInt(
          xhr.getResponseHeader("x-hict-cols") || "0",
          10
        );
        const response = xhr.response;
        if (
          xhr.status >= 200 &&
          xhr.status < 300 &&
          response instanceof ArrayBuffer &&
          rows > 0 &&
          cols > 0
        ) {
          const values = this.decodeFloat32Array(response, rows * cols);
          const dataUrl = this.renderSignalTile(values, rows, cols);
          image.src = dataUrl;
          // @ts-expect-error dynamic cache field
          tile.lastResponse = {
            image: dataUrl,
            signals: this.decodeTileStatistics(
              xhr.getResponseHeader("x-hict-tile-statistics")
            ),
          };
          return;
        }
        // @ts-expect-error dynamic cache field
        if (tile.lastResponse?.image) {
          // @ts-expect-error dynamic cache field
          image.src = tile.lastResponse.image;
        } else {
          tile.setState(TileState.ERROR);
        }
      })
    );
    xhr.addEventListener("error", () =>
      settle(() => {
        // @ts-expect-error dynamic cache field
        if (tile.lastResponse?.image) {
          // @ts-expect-error dynamic cache field
          image.src = tile.lastResponse.image;
        } else {
          tile.setState(TileState.ERROR);
        }
      })
    );
    xhr.addEventListener("abort", () =>
      settle(() => tile.setState(TileState.EMPTY))
    );
    xhr.open("POST", `${host}/matrix/query`);
    xhr.setRequestHeader("Content-Type", "application/json");
    this.activeTileRequests.add(xhr);
    xhr.send(JSON.stringify(payload));
  }

  private decodeTileStatistics(header: string | null): TileSignals | undefined {
    if (!header) return;
    try {
      return JSON.parse(header) as TileSignals;
    } catch {
      return;
    }
  }

  private parseTileUrl(src: string): {
    startRowPx: number;
    endRowPx: number;
    startColPx: number;
    endColPx: number;
  } | null {
    try {
      const url = new URL(src, window.location.href);
      const row = Number.parseInt(url.searchParams.get("row") || "0", 10);
      const col = Number.parseInt(url.searchParams.get("col") || "0", 10);
      const tileSize = Number.parseInt(
        url.searchParams.get("tile_size") ||
          String(unref(this.layersManager.tileSize)),
        10
      );
      if (
        !Number.isFinite(row) ||
        !Number.isFinite(col) ||
        !Number.isFinite(tileSize) ||
        tileSize <= 0
      ) {
        return null;
      }
      return {
        startRowPx: row * tileSize,
        endRowPx: (row + 1) * tileSize,
        startColPx: col * tileSize,
        endColPx: (col + 1) * tileSize,
      };
    } catch (error) {
      return null;
    }
  }

  private decodeFloat32Array(
    buffer: ArrayBuffer,
    expectedLength: number
  ): Float32Array {
    const view = new DataView(buffer);
    const valueCount = Math.min(
      expectedLength,
      Math.floor(buffer.byteLength / 4)
    );
    const out = new Float32Array(valueCount);
    for (let idx = 0; idx < valueCount; idx += 1) {
      out[idx] = view.getFloat32(idx * 4, true);
    }
    return out;
  }

  private renderSignalTile(
    values: Float32Array,
    rows: number,
    cols: number
  ): string {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, cols);
    canvas.height = Math.max(1, rows);
    const context = canvas.getContext("2d");
    if (!context) {
      return "";
    }
    const imageData = context.createImageData(canvas.width, canvas.height);
    const visualizationOptionsStore = useVisualizationOptionsStore();
    const styleStore = useStyleStore();
    const colormap = visualizationOptionsStore.colormap;
    let minSignal = 0;
    let maxSignal = 1;
    let gamma = 1;
    let curve: number[] | undefined;
    let curveMode: CurveMode | undefined;
    let start = this.parseRgba("rgba(0,255,0,0.0)");
    let end = this.parseRgba("rgba(0,96,0,1.0)");
    if (colormap instanceof SimpleLinearGradient) {
      minSignal = colormap.minSignal;
      maxSignal = colormap.maxSignal;
      gamma = colormap.gamma;
      curve = colormap.curve;
      curveMode = colormap.curveMode;
      start = this.parseRgba(
        colormap.startColorRGBA?.RGBA || "rgba(0,255,0,0.0)"
      );
      end = this.parseRgba(colormap.endColorRGBA?.RGBA || "rgba(0,96,0,1.0)");
    }
    const backgroundColor =
      ((styleStore.mapBackgroundColor as unknown as { RGBA?: string })?.RGBA as
        | string
        | undefined) ?? "rgba(255,255,255,1.0)";
    const background = this.parseRgba(backgroundColor);
    const signalRange = curveMode && maxSignal > minSignal ? maxSignal - minSignal : Math.max(1e-9, maxSignal - minSignal);
    const colorFraction = prepareColorFraction(gamma, curve, curveMode);
    const pixelCount = Math.min(values.length, rows * cols);
    for (let idx = 0; idx < pixelCount; idx += 1) {
      if (visualizationOptionsStore.diagonalMask.enabled && !Number.isFinite(values[idx])) continue;
      const signal = Number.isFinite(values[idx]) ? values[idx] : 0;
      const normalized = Math.max(
        0,
        Math.min(1, (signal - minSignal) / signalRange)
      );
      const mix = colorFraction(normalized);
      const alpha = (start[3] + (end[3] - start[3]) * mix) / 255.0;
      const colorR = start[0] + (end[0] - start[0]) * mix;
      const colorG = start[1] + (end[1] - start[1]) * mix;
      const colorB = start[2] + (end[2] - start[2]) * mix;
      const dstR = Math.round(colorR * alpha + background[0] * (1 - alpha));
      const dstG = Math.round(colorG * alpha + background[1] * (1 - alpha));
      const dstB = Math.round(colorB * alpha + background[2] * (1 - alpha));
      const pixelIndex = idx * 4;
      imageData.data[pixelIndex] = dstR;
      imageData.data[pixelIndex + 1] = dstG;
      imageData.data[pixelIndex + 2] = dstB;
      imageData.data[pixelIndex + 3] = 255;
    }
    context.putImageData(imageData, 0, 0);
    return canvas.toDataURL("image/png");
  }

  private parseRgba(color: string): [number, number, number, number] {
    const trimmed = (color ?? "").trim();
    const rgbaMatch = trimmed.match(
      /^rgba\(\s*([+-]?\d*\.?\d+)\s*,\s*([+-]?\d*\.?\d+)\s*,\s*([+-]?\d*\.?\d+)\s*,\s*([+-]?\d*\.?\d+)\s*\)$/i
    );
    if (rgbaMatch) {
      return [
        this.clampByte(Number.parseFloat(rgbaMatch[1])),
        this.clampByte(Number.parseFloat(rgbaMatch[2])),
        this.clampByte(Number.parseFloat(rgbaMatch[3])),
        this.clampByte(Number.parseFloat(rgbaMatch[4]) * 255.0),
      ];
    }
    const rgbMatch = trimmed.match(
      /^rgb\(\s*([+-]?\d*\.?\d+)\s*,\s*([+-]?\d*\.?\d+)\s*,\s*([+-]?\d*\.?\d+)\s*\)$/i
    );
    if (rgbMatch) {
      return [
        this.clampByte(Number.parseFloat(rgbMatch[1])),
        this.clampByte(Number.parseFloat(rgbMatch[2])),
        this.clampByte(Number.parseFloat(rgbMatch[3])),
        255,
      ];
    }
    return [255, 255, 255, 255];
  }

  private clampByte(value: number): number {
    if (!Number.isFinite(value)) {
      return 0;
    }
    return Math.max(0, Math.min(255, Math.round(value)));
  }

  public do_reload(keepLoaded = false) {
    this.reloadWithVersion(this.sourceVersion + 1, keepLoaded);
  }

  public reloadWithVersion(version: number, keepLoaded = false) {
    this.invalidatePendingTileRequests();
    if (!keepLoaded) {
      this.tileCache.expireCache({});
      this.tileCache.clear();
    }
    this.sourceVersion = Math.max(0, Math.floor(version));
    this.installTileUrlFunction();
    this.changed();
  }

  public resumeLoading(): void {
    if (!this.loadsPaused) return;
    this.loadsPaused = false;
    this.do_reload();
  }

  public pauseLoading(): void {
    this.loadsPaused = true;
    this.invalidatePendingTileRequests();
  }

  /** Only keep a detached view if it has no queued or in-flight tile requests. */
  public readyCacheSize(): number {
    if (this.loadsPaused || this.activeTileRequests.size) return 0;
    const tiles = this.tileCache.getValues();
    if (!tiles.length || tiles.some(tile => tile.getState() !== TileState.LOADED)) return 0;
    const size = unref(this.layersManager.tileSize);
    return tiles.length * size * size * 6;
  }

  protected override disposeInternal(): void {
    this.invalidatePendingTileRequests();
    if (this.signalRangeFrame !== undefined) {
      window.cancelAnimationFrame(this.signalRangeFrame);
      this.signalRangeFrame = undefined;
    }
    this.pendingSignalRanges = undefined;
    this.clear();
    super.disposeInternal();
  }

  private invalidatePendingTileRequests(): void {
    ++this.tileRequestEpoch;
    const requests = [...this.activeTileRequests];
    this.activeTileRequests.clear();
    requests.forEach((request) => request.abort());
  }

  private installTileUrlFunction(): void {
    const urlFunction = this.create_tile_url_function();
    // TileQueue indexes by tile.getKey(), not source identity. An omitted key
    // gives different resolutions and edited versions the same coordinate key.
    // A late response can then finish another generation's queue entry, leaving
    // rendering permanently incomplete. A new generation also covers explicit
    // reloads with an unchanged server version (e.g. visualization changes).
    this.setTileUrlFunction(
      urlFunction,
      `${getUid(this)}:${++this.tileGeneration}:${urlFunction([0, 0, 0])}`
    );
  }

  protected create_tile_url_function() {
    const captureId = this.layersManager.figureRenderCaptureId;
    return (coord_zxy: number[]) => {
      const col = coord_zxy[1];
      const row = coord_zxy[2];
      const host = `${unref(
        this.layersManager.mapManager.networkManager.host
      )}`.replace(/\/+$/, "");
      return (
        `${host}` +
        `/get_tile?version=${this.sourceVersion}` +
        `&level=${1 + this.zoomLevel}` +
        `&bpResolution=${this.bpResolution}` +
        `&source=${encodeURIComponent(this.layerRequest?.id ?? this.sourceName)}` +
        (this.layerRequest ? `&half=${this.layerRequest.half.toLowerCase()}` : "") +
        (captureId ? `&renderCapture=${encodeURIComponent(captureId)}` : "") +
        (this.sequenceScale ? "&sequenceScale=true" : "") +
        (this.grid
          ? `&gridBpResolution=${this.grid.bpResolution}&gridSampleFactor=${this.grid.sampleFactor}`
          : "") +
        `&row=${row}` +
        `&col=${col}` +
        `&tile_size=${unref(this.layersManager.tileSize)}`
      );
    };
  }
}

export { VersionedXYZContactMapSource };
