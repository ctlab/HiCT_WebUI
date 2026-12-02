import {
  cropSelectionScene,
  exportPixelSpan,
  includeMapCaptions,
  visibleMapBounds,
} from "../export/SelectionScene";
import { FigureSnapshotLibrary } from "../export/FigureSnapshotLibrary";
import { sourceResolutionLabel } from "../visualization/sourceResolutionInfo";
import type { FigurePrintOptions } from "../export/FigurePrintSize";
import { watchMapRenderCompletion } from "./mapRenderCompletion";
import { clipVectorLayer } from "./viewportVectorGeometry";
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

import { Map, View } from "ol";
import {
  prepareFileSave,
  cancelledFileSave,
  type FileSaveResult,
} from "../export/FileSave";
import { ZoomSlider } from "ol/control";
import { DoubleClickZoom, DragPan, Interaction, KeyboardPan } from "ol/interaction";
import { useUiSettingsStore } from "@/app/stores/uiSettingsStore";
import TileLayer from "ol/layer/Tile";
import VectorLayer from "ol/layer/Vector";
import VectorSource from "ol/source/Vector";
import Feature from "ol/Feature";
import Polygon, { fromExtent } from "ol/geom/Polygon";
import Stroke from "ol/style/Stroke";
import Style from "ol/style/Style";
import { transform, transformExtent, Projection } from "ol/proj";
import { getCenter, getHeight, getWidth, intersects } from "ol/extent";
import { unByKey } from "ol/Observable";
import type { EventsKey } from "ol/events";
import {
  selectOverviewResolution,
  type LayerResolutionDescriptor,
} from "./resolutionModel";
import ContigDimensionHolder from "./ContigDimensionHolder";
import { ScaffoldHolder } from "./ScaffoldHolder";
import { HiCViewAndLayersManager } from "./HiCViewAndLayersManager";
import OSM from "ol/source/OSM";
import type { OpenFileResponse } from "../net/netcommon";
import type { NetworkManager } from "../net/NetworkManager";
import type { ContigDescriptor } from "../domain/ContigDescriptor";
import { CommonEventManager } from "./CommonEventManager";
import { CurrentSignalRangeResponse } from "../net/api/response";
import { VisualizationManager } from "./VisualizationManager";
import { Ref, markRaw } from "vue";
import { VersionedXYZContactMapSource } from "../VersionedXYZSource";
import { AlignmentDetailLayer } from "./AlignmentDetailLayer";
import { LinearTrackManager } from "./LinearTrackManager";
import { useStyleStore } from "@/app/stores/styleStore";
import { useLayersStore } from "@/app/stores/layersStore";
import { layerLegendEntry, type LayerLegendEntry } from "@/app/ui/components/sidebar/layerLabels";
import type { FrozenFigure } from "../export/FrozenFigure";

export interface FigureCaptureOptions {
  backgroundColor?: string;
  metadata?: Record<string, unknown>;
  scope?: "viewport" | "whole-map" | "selection";
  cropToMap?: boolean;
  includeRulers?: boolean;
  includeTracks?: boolean;
  includeSecondary?: boolean;
  includeLayerLegend?: boolean;
  fitSmallWholeMap?: boolean;
  signal?: AbortSignal;
}

class ContactMapManager {
  private disposed = false;
  private readonly stopCompletionWatch: () => void;

  public get isDisposed(): boolean {
    return this.disposed;
  }
  public readonly map: Map;
  public readonly contigDimensionHolder: ContigDimensionHolder;
  public readonly figureSnapshots = markRaw(new FigureSnapshotLibrary());
  public readonly scaffoldHolder: ScaffoldHolder;
  public readonly viewAndLayersManager: HiCViewAndLayersManager;
  public readonly networkManager: NetworkManager;
  public readonly eventManager: CommonEventManager;
  public sizeObserver?: ResizeObserver;
  public readonly toastHandlers: (() => void)[] = [];
  public readonly visualizationManager: VisualizationManager;
  public readonly linearTrackManager: LinearTrackManager;
  public minimap: Map | null;
  private minimapViewportFeature: Feature<Polygon> | null;
  private minimapResolutionDescriptor?: LayerResolutionDescriptor;
  private minimapResizeObserver: ResizeObserver | null;
  private minimapSyncListeners: EventsKey[];
  private minimapPointerCleanup: (() => void)[];
  private minimapDragPointerId: number | null;
  private minimapRenderFramePending: boolean;
  private workspaceLayoutRefreshFramePending: boolean;
  private workspaceLayoutRefreshShouldRenderTracks: boolean;

  constructor(
    protected readonly options: {
      readonly response: OpenFileResponse;
      readonly filename: string;
      readonly fastaFilename: string;
      readonly tileSize: number;
      readonly contigBorderColor: string;
      readonly mapTargetSelector: string;
      readonly networkManager: NetworkManager;
      readonly minimapTarget: Ref<HTMLElement | null>;
    }
  ) {
    const contigDescriptors: ContigDescriptor[] =
      options.response.assemblyInfo.contigDescriptors;
    this.contigDimensionHolder = new ContigDimensionHolder(contigDescriptors);
    this.scaffoldHolder = new ScaffoldHolder(
      this.contigDimensionHolder,
      options.response.assemblyInfo.scaffoldDescriptors
    );

    this.eventManager = new CommonEventManager(this);

    this.networkManager = options.networkManager;

    this.viewAndLayersManager = new HiCViewAndLayersManager(
      this,
      options.response
    );

    // OpenLayers owns its observable object graph. Vue must not recursively
    // proxy native renderer objects and their geometry/event-listener arrays.
    this.map = markRaw(
      new Map({
        layers: [],
        interactions: [],
        // Share four image transfers with the minimap, leaving HTTP/1 connections
        // available for interactive controls and viewport signal queries.
        maxTilesLoading: 3,
      })
    );
    this.stopCompletionWatch = watchMapRenderCompletion(this.map);

    this.visualizationManager = new VisualizationManager(this);
    this.visualizationManager.fetchVisualizationOptions();
    this.linearTrackManager = markRaw(new LinearTrackManager(this));

    this.minimap = null;
    this.minimapViewportFeature = null;
    this.minimapResizeObserver = null;
    this.minimapSyncListeners = [];
    this.minimapPointerCleanup = [];
    this.minimapDragPointerId = null;
    this.minimapRenderFramePending = false;
    this.workspaceLayoutRefreshFramePending = false;
    this.workspaceLayoutRefreshShouldRenderTracks = false;
  }

  public alignmentDetail?: AlignmentDetailLayer;

  public initializeMap(): void {
    this.map.setTarget(this.options.mapTargetSelector);
    this.sizeObserver = new ResizeObserver(() => {
      this.scheduleWorkspaceLayoutRefresh({ renderTracks: false });
    });
    this.sizeObserver.observe(
      document.querySelector("#" + this.options.mapTargetSelector) as Element
    );
    this.map.setView(this.viewAndLayersManager.getView());
    this.viewAndLayersManager.initializeMapsDataLayers();
    void this.viewAndLayersManager.refreshRegisteredLayers();
    this.viewAndLayersManager.initializeTracks();
    this.initializeMapInteractions();
    this.initializeMapControls();
    this.alignmentDetail = markRaw(new AlignmentDetailLayer(this));
    void this.linearTrackManager.refreshTrackList();
  }

  public initializeMapInteractions(): void {
    this.map.addInteraction(new DoubleClickZoom());
    this.map.addInteraction(new DragPan());
    const settings = useUiSettingsStore();
    this.map.addInteraction(new Interaction({
      handleEvent: (event) => {
        if (event.type !== "keydown" || settings.mapAnchorTopLeft) return true;
        const key = event.originalEvent as KeyboardEvent;
        const target = this.map.getTargetElement();
        if (key.target !== target || target !== document.activeElement ||
            key.altKey || key.ctrlKey || key.metaKey) return true;
        const horizontal = key.key === "ArrowLeft" || key.key === "ArrowRight";
        const vertical = key.key === "ArrowUp" || key.key === "ArrowDown";
        const size = this.map.getSize();
        if (!size || (!horizontal && !vertical)) return true;
        const pixels = size[horizontal ? 0 : 1] * (key.shiftKey ? 1 / 2 : 1 / 8);
        // OpenLayers handles the pan and prevents page scrolling.
        return new KeyboardPan({ pixelDelta: pixels, condition: () => true }).handleEvent(event);
      },
    }));
    this.viewAndLayersManager.initializeMapInteractions();
  }

  /** Step around the current center with the view's active resolution limits. */
  public stepZoom(direction: 1 | -1): boolean {
    const view = this.map.getView();
    const zoom = view.getZoom();
    if (zoom === undefined) return false;
    const target = view.getConstrainedZoom(zoom + direction);
    const resolution = view.getResolution();
    const limit = direction > 0 ? view.getMinResolution() : view.getMaxResolution();
    if (target === undefined || Math.abs(target - zoom) < 1e-9
        || (resolution !== undefined && Math.abs(resolution - limit) <= limit * 1e-9)) {
      return false;
    }
    view.animate({ zoom: target, duration: 250 });
    return true;
  }

  public initializeMapControls(): void {
    this.map.addControl(new ZoomSlider());
    for (const [className, zoomOut] of [
      [".ol-zoom-in", false],
      [".ol-zoom-out", true],
    ] as const) {
      this.map
        .getViewport()
        .querySelector(className)
        ?.addEventListener(
          "click",
          (event) => {
            const view = this.map.getView();
            const current = view.getResolution();
            const limit = zoomOut
              ? view.getMaxResolution()
              : view.getMinResolution();
            if (
              current !== undefined &&
              Math.abs(current - limit) <= limit * 1e-9
            ) {
              event.preventDefault();
              event.stopImmediatePropagation();
            }
          },
          { capture: true }
        );
    }
    const zoomThumb = this.map
      .getViewport()
      .querySelector<HTMLButtonElement>(".ol-zoomslider-thumb");
    if (zoomThumb) {
      zoomThumb.tabIndex = -1;
      zoomThumb.setAttribute("aria-hidden", "true");
    }
    // this.map.addInteraction(
    //   new SplitRulesInteraction({
    //     mapManager: this,
    //     selectionCallback: this.eventManager.onClickInScissorsMode,
    //   })
    // );
    /*
    // No more scale line in kilometers:
    this.map.addControl(
      new ScaleLine({
        bar: true,
        text: true,
      })
    );
    */
    this.viewAndLayersManager.initializeMapControls();
  }

  public addOverviewMapTarget(target: HTMLElement | string) {
    this.clearOverviewMapTarget();
    const resolvedTarget =
      typeof target === "string" ? document.getElementById(target) : target;
    if (!resolvedTarget) {
      return;
    }
    this.applyMinimapBackground(resolvedTarget);
    const coarsestLayer = this.createCoarsestMinimapLayer();
    const source = coarsestLayer?.getSource();
    const sourceProjection = source?.getProjection();
    const projectionExtent = source?.getTileGrid()?.getExtent();
    const projection =
      sourceProjection && projectionExtent
        ? new Projection({
            code: sourceProjection.getCode(),
            units: "pixels",
            extent: [...projectionExtent],
          })
        : undefined;
    if (!coarsestLayer || !source || !projection || !projectionExtent) {
      return;
    }

    const viewportSource = new VectorSource();
    const viewportFeature = new Feature<Polygon>(fromExtent(projectionExtent));
    viewportSource.addFeature(viewportFeature);
    const viewportLayer = new VectorLayer({
      source: viewportSource,
      updateWhileAnimating: true,
      updateWhileInteracting: true,
      style: [
        new Style({
          stroke: new Stroke({
            color: "rgba(255, 255, 255, 0.9)",
            width: 5,
          }),
        }),
        new Style({
          stroke: new Stroke({
            color: "#0673ff",
            width: 2,
          }),
        }),
      ],
    });
    viewportLayer.set("geometryRole", "minimap-viewport");
    clipVectorLayer(viewportLayer);

    const projectionExtentTuple = projectionExtent as [
      number,
      number,
      number,
      number
    ];
    const minimap = markRaw(
      new Map({
        target: resolvedTarget,
        maxTilesLoading: 1,
        controls: [],
        interactions: [],
        layers: [coarsestLayer, viewportLayer],
        view: new View({
          projection,
          center: getCenter(projectionExtentTuple),
          resolution: this.estimateMinimapResolution(
            projectionExtentTuple,
            resolvedTarget
          ),
          // The default View maximum assumes a 256-pixel viewport. A smaller
          // minimap needs to zoom farther out to display its entire projection.
          maxResolution: Math.max(
            getWidth(projectionExtentTuple),
            getHeight(projectionExtentTuple)
          ),
          showFullExtent: true,
          constrainResolution: false,
          extent: projectionExtentTuple,
        }),
      })
    );
    this.minimap = minimap;
    this.minimapViewportFeature = viewportFeature;
    this.fitMinimapToFullExtent();
    this.bindMinimapPointerInteractions(resolvedTarget);
    this.minimapResizeObserver = new ResizeObserver(() => {
      this.minimap?.updateSize();
      this.fitMinimapToFullExtent();
      this.scheduleMinimapViewportSync();
    });
    this.minimapResizeObserver.observe(resolvedTarget);

    const mainView = this.map.getView();
    this.minimapSyncListeners.push(
      this.map.on("moveend", () => this.scheduleMinimapViewportSync())
    );
    this.minimapSyncListeners.push(
      mainView.on("change:center", () => this.scheduleMinimapViewportSync())
    );
    this.minimapSyncListeners.push(
      mainView.on("change:resolution", () => this.scheduleMinimapViewportSync())
    );
    this.scheduleMinimapViewportSync();
  }

  public clearOverviewMapTarget(): void {
    this.minimapResizeObserver?.disconnect();
    this.minimapResizeObserver = null;
    this.teardownMinimapPointerInteractions();
    if (this.minimapSyncListeners.length > 0) {
      unByKey(this.minimapSyncListeners);
      this.minimapSyncListeners = [];
    }
    this.minimapViewportFeature = null;
    if (!this.minimap) {
      return;
    }
    this.minimap.setTarget(undefined);
    try {
      for (const layer of this.minimap.getLayers().getArray().slice()) {
        (
          layer as unknown as {
            getSource?: () => { clear?: () => void; dispose?: () => void };
          }
        )
          .getSource?.()
          ?.clear?.();
      }
      this.minimap.getLayers().clear();
      this.minimap.getInteractions().clear();
      this.minimap.dispose();
    } catch (error) {
      console.debug("Overview map resources were not fully released", error);
    }
    this.minimap = null;
  }

  public getOptions() {
    return this.options;
  }

  public getMap(): Map {
    return this.map;
  }

  public getMiniMap(): Map {
    const minimap = this.minimap;
    if (minimap) {
      return minimap;
    } else {
      throw Error("Minimap is not yet initialized?");
    }
  }

  public getView(): View {
    return this.viewAndLayersManager.getView();
  }

  public getLayersManager(): HiCViewAndLayersManager {
    return this.viewAndLayersManager;
  }

  public getContigDimensionHolder(): ContigDimensionHolder {
    return this.contigDimensionHolder;
  }

  public setMapTarget(target?: string | HTMLElement): void {
    this.map.setTarget(target);
  }

  public reloadTiles(): void {
    this.viewAndLayersManager.reloadTiles();
    void this.linearTrackManager.clearCachesAndRender();
    this.viewAndLayersManager.updateCurrentHiCViewState();
    this.scheduleWorkspaceLayoutRefresh({ renderTracks: false });
    this.scheduleMinimapViewportSync();
  }

  public async reloadTilesFromBackend(): Promise<void> {
    const version =
      await this.networkManager.requestManager.reloadTilesVersion();
    if (this.disposed) return;
    this.viewAndLayersManager.reloadTiles(version);
    void this.linearTrackManager.clearCachesAndRender();
    this.viewAndLayersManager.updateCurrentHiCViewState();
    this.scheduleWorkspaceLayoutRefresh({ renderTracks: false });
    this.scheduleMinimapViewportSync();
  }

  public async stabilizeInitialViewport(options?: {
    fit?: boolean;
  }): Promise<void> {
    await this.waitForNextAnimationFrame();
    await this.waitForNextAnimationFrame();
    if (this.disposed) return;
    this.map.updateSize();
    if (options?.fit === false) {
      this.viewAndLayersManager.updateCurrentHiCViewState();
      this.viewAndLayersManager.scheduleRulerRender();
      this.map.changed();
    } else {
      this.viewAndLayersManager.fitViewToActiveExtent();
    }
    await this.linearTrackManager.render({ allowFetch: true }).catch(() => {
      // Track rendering is best-effort during startup; map tiles must still appear.
    });
    if (this.disposed) return;
    this.scheduleMinimapViewportSync();
    this.map.renderSync();
  }

  public scheduleWorkspaceLayoutRefresh(options?: {
    renderTracks?: boolean;
  }): void {
    if (this.disposed) return;
    if (options?.renderTracks !== false) {
      this.workspaceLayoutRefreshShouldRenderTracks = true;
    }
    if (this.workspaceLayoutRefreshFramePending) {
      return;
    }
    this.workspaceLayoutRefreshFramePending = true;
    this.scheduleAnimationFrame(() => {
      const renderTracks = this.workspaceLayoutRefreshShouldRenderTracks;
      this.workspaceLayoutRefreshShouldRenderTracks = false;
      this.workspaceLayoutRefreshFramePending = false;
      this.refreshWorkspaceLayout({ renderTracks });
    });
  }

  private refreshWorkspaceLayout(options?: { renderTracks?: boolean }): void {
    if (this.disposed) return;
    // A map shown fully zoomed out (fitted) should stay fitted when the window
    // or side panels resize, instead of being cropped or left off-centre.
    const view = this.map.getView();
    const resolution = view.getResolution();
    const maxResolution = view.getMaxResolution();
    const wasFitted =
      !this.exportInProgress &&
      resolution !== undefined &&
      Number.isFinite(maxResolution) &&
      resolution >= maxResolution * 0.999;
    this.map.updateSize();
    this.viewAndLayersManager.updateZoomLimit();
    if (wasFitted && view.getMaxResolution() !== maxResolution) {
      this.viewAndLayersManager.fitViewToActiveExtent();
    }
    this.viewAndLayersManager.updateCurrentHiCViewState();
    this.viewAndLayersManager.scheduleRulerRender();
    if (options?.renderTracks !== false) {
      void this.linearTrackManager.render({ allowFetch: true });
    }
    if (this.disposed) return;
    this.scheduleMinimapViewportSync();
    this.map.renderSync();
  }

  private waitForNextAnimationFrame(): Promise<void> {
    return new Promise((resolve) => {
      this.scheduleAnimationFrame(() => resolve());
    });
  }

  private scheduleAnimationFrame(callback: () => void): void {
    if (
      typeof window !== "undefined" &&
      typeof window.requestAnimationFrame === "function"
    ) {
      window.requestAnimationFrame(callback);
      return;
    }
    setTimeout(callback, 0);
  }

  private resolveExportMapSizePx(
    bpResolution: number,
    configuredMapSizePx: number
  ): number {
    const safeConfiguredSize = Math.max(
      1,
      Math.round(configuredMapSizePx || 1)
    );
    const prefixPx = this.contigDimensionHolder.prefix_sum_px.get(bpResolution);
    const assemblyMapSizePx =
      prefixPx?.[this.contigDimensionHolder.contig_count] ?? safeConfiguredSize;
    return Math.max(
      1,
      Math.min(safeConfiguredSize, Math.round(assemblyMapSizePx))
    );
  }

  private async buildCurrentMapSvg(
    progressCallback?: (progress: number) => void,
    options?: {
      backgroundColor?: string;
      metadata?: Record<string, unknown>;
      includeWorkspaceComposite?: boolean;
    }
  ): Promise<string> {
    if (options?.includeWorkspaceComposite ?? true) {
      const composite = await this.renderWorkspaceCompositeCanvas(
        options?.backgroundColor
      );
      const dataUrl = composite.toDataURL("image/png");
      progressCallback?.(1);
      let svg =
        `<?xml version="1.0" encoding="UTF-8"?>` +
        `<svg xmlns="http://www.w3.org/2000/svg" ` +
        `xmlns:xlink="http://www.w3.org/1999/xlink" ` +
        `width="${composite.width}" height="${composite.height}" viewBox="0 0 ${composite.width} ${composite.height}">`;
      svg += `<rect width="${composite.width}" height="${
        composite.height
      }" fill="${options?.backgroundColor ?? "rgba(255,255,255,1)"}" />`;
      if (options?.metadata) {
        const metaJson = JSON.stringify(options.metadata);
        svg += `<metadata><![CDATA[${metaJson}]]></metadata>`;
      }
      svg += `<image x="0" y="0" width="${composite.width}" height="${
        composite.height
      }" href="${ContactMapManager.escapeXml(dataUrl)}" />`;
      svg += `</svg>`;
      return svg;
    }

    const descriptor =
      this.viewAndLayersManager.currentViewState.resolutionDesciptor;
    const mapSizePx = this.resolveExportMapSizePx(
      descriptor.bpResolution,
      this.viewAndLayersManager.imageSizes[descriptor.imageSizeIndex] ?? 1
    );
    const pixelBounds = this.viewAndLayersManager.getActiveMapPixelBounds(
      descriptor.bpResolution
    );
    const mapWidthPx = Math.max(
      1,
      Math.min(mapSizePx, pixelBounds.colEndPx) - pixelBounds.colStartPx
    );
    const mapHeightPx = Math.max(
      1,
      Math.min(mapSizePx, pixelBounds.rowEndPx) - pixelBounds.rowStartPx
    );
    const tileSize = this.options.tileSize;

    const layer =
      this.viewAndLayersManager.layersHolder.bpResolutionToHiCDataLayer.get(
        descriptor.bpResolution
      );
    if (!layer) {
      throw new Error(
        `Cannot export SVG: no data layer for resolution ${descriptor.bpResolution}`
      );
    }
    const source = layer.getSource();
    if (!(source instanceof VersionedXYZContactMapSource)) {
      throw new Error("Cannot export SVG: unexpected data source type");
    }

    const tileUrlFn = source.getTileUrlFunction();
    const projection = this.map.getView().getProjection();
    const pixelRatio = window.devicePixelRatio ?? 1;
    const tiles: { col: number; row: number; url: string }[] = [];
    const firstTileCol = Math.floor(pixelBounds.colStartPx / tileSize);
    const lastTileCol = Math.ceil(pixelBounds.colEndPx / tileSize) - 1;
    const firstTileRow = Math.floor(pixelBounds.rowStartPx / tileSize);
    const lastTileRow = Math.ceil(pixelBounds.rowEndPx / tileSize) - 1;
    for (let row = firstTileRow; row <= lastTileRow; row++) {
      for (let col = firstTileCol; col <= lastTileCol; col++) {
        const url = tileUrlFn([0, col, row], pixelRatio, projection);
        if (url) {
          const withPriority =
            url.indexOf("?") >= 0
              ? `${url}&priority=low`
              : `${url}?priority=low`;
          tiles.push({ col, row, url: withPriority });
        }
      }
    }

    const width = mapWidthPx;
    const height = mapHeightPx;
    const backgroundColor = options?.backgroundColor ?? "rgba(255,255,255,0)";
    const escapeAttr = ContactMapManager.escapeXml;
    const svgImages: string[] = [];
    let completed = 0;
    let nextIndex = 0;
    const concurrency = 8;
    const worker = async () => {
      for (;;) {
        const idx = nextIndex++;
        if (idx >= tiles.length) {
          return;
        }
        const tile = tiles[idx];
        try {
          const response = await fetch(tile.url);
          const data = await response.json();
          if (data && data.image) {
            const x = tile.col * tileSize - pixelBounds.colStartPx;
            const y = tile.row * tileSize - pixelBounds.rowStartPx;
            svgImages.push(
              `<image x="${x}" y="${y}" width="${tileSize}" height="${tileSize}" href="${escapeAttr(
                String(data.image)
              )}" />`
            );
          }
          completed += 1;
          if (progressCallback) {
            progressCallback(completed / Math.max(tiles.length, 1));
          }
        } catch (e) {
          console.error("Failed to export tile", tile, e);
          completed += 1;
          if (progressCallback) {
            progressCallback(completed / Math.max(tiles.length, 1));
          }
        }
      }
    };

    await Promise.all(Array.from({ length: concurrency }, () => worker()));

    let svg =
      `<?xml version="1.0" encoding="UTF-8"?>` +
      `<svg xmlns="http://www.w3.org/2000/svg" ` +
      `xmlns:xlink="http://www.w3.org/1999/xlink" ` +
      `width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`;

    svg += `<rect width="${width}" height="${height}" fill="${backgroundColor}" />`;
    if (options?.metadata) {
      const metaJson = JSON.stringify(options.metadata);
      svg += `<metadata><![CDATA[${metaJson}]]></metadata>`;
    }

    svg += svgImages.join("");
    svg += this.exportTracksSvg(descriptor.bpResolution, pixelBounds);
    svg += `</svg>`;

    if (typeof DOMParser !== "undefined") {
      const parser = new DOMParser();
      const doc = parser.parseFromString(svg, "image/svg+xml");
      const errorNode = doc.querySelector("parsererror");
      if (errorNode) {
        const errorText = errorNode.textContent ?? "Unknown SVG parse error";
        let context = "";
        const match = errorText.match(/line\s+(\d+)\s+at\s+column\s+(\d+)/i);
        if (match) {
          const column = Number(match[2]);
          if (Number.isFinite(column)) {
            const idx = Math.max(0, column - 1);
            const start = Math.max(0, idx - 200);
            const end = Math.min(svg.length, idx + 200);
            context = svg.slice(start, end);
          }
        }
        throw new Error(
          `SVG export failed validation: ${errorText}${
            context ? `\nContext:\n${context}` : ""
          }`
        );
      }
    }

    return svg;
  }

  private async loadSvgImage(svg: string): Promise<HTMLImageElement> {
    const blob = new Blob([svg], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    try {
      return await this.loadImageUrl(url);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  private async loadImageUrl(url: string): Promise<HTMLImageElement> {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = (error) => reject(error);
      image.src = url;
    });
    return image;
  }

  private async cropTileImageDataUrl(
    dataUrl: string,
    targetWidth: number,
    targetHeight: number
  ): Promise<string> {
    const width = Math.max(1, Math.round(targetWidth));
    const height = Math.max(1, Math.round(targetHeight));
    const image = await this.loadImageUrl(dataUrl);
    const naturalWidth = image.naturalWidth || image.width;
    const naturalHeight = image.naturalHeight || image.height;
    if (naturalWidth === width && naturalHeight === height) {
      return dataUrl;
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) {
      return dataUrl;
    }
    context.clearRect(0, 0, width, height);
    const sourceWidth = Math.min(width, Math.max(1, naturalWidth));
    const sourceHeight = Math.min(height, Math.max(1, naturalHeight));
    context.drawImage(
      image,
      0,
      0,
      sourceWidth,
      sourceHeight,
      0,
      0,
      sourceWidth,
      sourceHeight
    );
    return canvas.toDataURL("image/png");
  }

  private drawOutlinedCanvasText(
    context: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number
  ): void {
    context.strokeText(text, x, y);
    context.fillText(text, x, y);
  }

  private niceStep(value: number): number {
    if (!Number.isFinite(value) || value <= 0) {
      return 1;
    }
    const exponent = Math.floor(Math.log10(value));
    const base = Math.pow(10, exponent);
    const normalized = value / base;
    const multiplier =
      normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
    return multiplier * base;
  }

  private buildRulerTickPositions(pixelSpan: number): number[] {
    const desiredTickCount = Math.max(
      3,
      Math.min(12, Math.floor(pixelSpan / 90))
    );
    const stepPx = this.niceStep(pixelSpan / Math.max(1, desiredTickCount - 1));
    const ticks: number[] = [0];
    for (let value = stepPx; value < pixelSpan; value += stepPx) {
      ticks.push(Math.round(value));
    }
    ticks.push(pixelSpan);
    return [
      ...new Set(ticks.map((value) => Math.max(0, Math.min(pixelSpan, value)))),
    ].sort((a, b) => a - b);
  }

  private formatRulerTickLabel(
    bpValue: number,
    previousRawLabel: string | null,
    previousBpValue: number | null
  ): { text: string; compact: boolean; rawLabel: string } {
    const rawLabel = this.formatBpLabel(bpValue, 0);
    if (previousRawLabel === rawLabel && previousBpValue !== null) {
      const delta = Math.max(0, Math.round(bpValue - previousBpValue));
      if (delta > 0) {
        return {
          text: this.formatBpLabel(bpValue, 1),
          compact: true,
          rawLabel,
        };
      }
    }
    return {
      text: rawLabel,
      compact: false,
      rawLabel,
    };
  }

  private formatBpLabel(bpValue: number, precision: number): string {
    const value = Math.max(0, Math.round(bpValue));
    const units: Array<[number, string]> = [
      [1_000_000_000, "G"],
      [1_000_000, "M"],
      [1_000, "K"],
    ];
    const [scale, suffix] = units.find(([candidate]) => value >= candidate) ?? [
      1,
      "",
    ];
    const scaled = value / scale;
    const digits = precision > 0 && scaled < 100 ? precision : 0;
    return `${scaled.toFixed(digits).replace(/\.0+$/, "")}${suffix}`;
  }

  private drawFullExtentExportRulers(
    context: CanvasRenderingContext2D,
    options: {
      mapOffset: number;
      mapWidthPx: number;
      mapHeightPx: number;
      colStartPx: number;
      rowStartPx: number;
      trackPanelSizePx: number;
      rulerPanelSizePx: number;
      bpResolution: number;
      backgroundColor: string;
    }
  ): void {
    const {
      mapOffset,
      mapWidthPx,
      mapHeightPx,
      colStartPx,
      rowStartPx,
      trackPanelSizePx,
      rulerPanelSizePx,
      bpResolution,
    } = options;
    const palette = (() => {
      const darkBackground = useStyleStore().mapBackgroundColor.L <= 55;
      return darkBackground
        ? {
            line: "rgba(239,244,251,0.95)",
            text: "rgba(245,248,252,0.96)",
            outline: "rgba(0,0,0,0.88)",
          }
        : {
            line: "rgba(16,24,36,0.92)",
            text: "rgba(22,28,38,0.94)",
            outline: "rgba(255,255,255,0.92)",
          };
    })();

    context.save();
    context.fillStyle = options.backgroundColor;
    context.fillRect(mapOffset, trackPanelSizePx, mapWidthPx, rulerPanelSizePx);
    context.fillRect(
      trackPanelSizePx,
      mapOffset,
      rulerPanelSizePx,
      mapHeightPx
    );

    const axisY = trackPanelSizePx + rulerPanelSizePx - 8;
    context.strokeStyle = palette.line;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(mapOffset, axisY);
    context.lineTo(mapOffset + mapWidthPx, axisY);
    context.stroke();

    const axisX = trackPanelSizePx + rulerPanelSizePx - 8;
    context.beginPath();
    context.moveTo(axisX, mapOffset);
    context.lineTo(axisX, mapOffset + mapHeightPx);
    context.stroke();

    const horizontalTickPositions = this.buildRulerTickPositions(mapWidthPx);
    const verticalTickPositions = this.buildRulerTickPositions(mapHeightPx);
    context.strokeStyle = palette.line;
    context.fillStyle = palette.text;
    context.lineWidth = 1.5;
    context.textAlign = "center";
    context.textBaseline = "top";
    context.strokeStyle = palette.outline;

    let previousHorizontalRaw: string | null = null;
    let previousHorizontalBp: number | null = null;
    for (const tickPx of horizontalTickPositions) {
      const mapPx = Math.max(0, Math.min(mapWidthPx - 1, tickPx));
      const bpValue = this.contigDimensionHolder.getStartBpOfPx(
        colStartPx + mapPx,
        bpResolution
      );
      const label = this.formatRulerTickLabel(
        bpValue,
        previousHorizontalRaw,
        previousHorizontalBp
      );
      previousHorizontalRaw = label.rawLabel;
      previousHorizontalBp = bpValue;

      const x = mapOffset + tickPx;
      context.beginPath();
      context.moveTo(x + 0.5, axisY);
      context.lineTo(x + 0.5, axisY - 8);
      context.stroke();

      context.save();
      context.translate(x + 2, axisY - 12);
      context.rotate(-Math.PI / 5);
      context.font = label.compact ? "9px sans-serif" : "bold 11px sans-serif";
      context.lineWidth = label.compact ? 2 : 2.5;
      this.drawOutlinedCanvasText(context, label.text, 0, 0);
      context.restore();
    }

    let previousVerticalRaw: string | null = null;
    let previousVerticalBp: number | null = null;
    for (const tickPx of verticalTickPositions) {
      const mapPx = Math.max(0, Math.min(mapHeightPx - 1, tickPx));
      const bpValue = this.contigDimensionHolder.getStartBpOfPx(
        rowStartPx + mapPx,
        bpResolution
      );
      const label = this.formatRulerTickLabel(
        bpValue,
        previousVerticalRaw,
        previousVerticalBp
      );
      previousVerticalRaw = label.rawLabel;
      previousVerticalBp = bpValue;

      const y = mapOffset + tickPx;
      context.beginPath();
      context.moveTo(axisX, y + 0.5);
      context.lineTo(axisX - 8, y + 0.5);
      context.stroke();

      context.save();
      context.translate(axisX - 10, y + 2);
      context.rotate(-Math.PI / 2);
      context.textAlign = "left";
      context.font = label.compact ? "9px sans-serif" : "bold 11px sans-serif";
      context.lineWidth = label.compact ? 2 : 2.5;
      this.drawOutlinedCanvasText(context, label.text, 0, 0);
      context.restore();
    }
    context.restore();
  }

  private getCurrentViewportInMapPixels(
    mapSizePx: number
  ): { left: number; top: number; width: number; height: number } | null {
    const mapSize = this.map.getSize();
    if (!mapSize) {
      return null;
    }
    const mapView = this.map.getView();
    const activeHiCLayer = this.viewAndLayersManager.getActiveHiCDataLayer();
    const targetProjection =
      activeHiCLayer.getSource()?.getProjection() ?? mapView.getProjection();
    const extent = mapView.calculateExtent(mapSize);
    const pixelResolution = mapView.getResolution() ?? 1;
    const fixed = transform(
      extent,
      mapView.getProjection(),
      targetProjection
    ).map((coordinate) => coordinate / pixelResolution);
    const unclampedLeft = -fixed[0];
    const unclampedRight = fixed[2];
    const unclampedTop = fixed[3];
    const unclampedBottom = -fixed[1];
    const left = Math.max(0, Math.min(mapSizePx, unclampedLeft));
    const right = Math.max(left + 1, Math.min(mapSizePx, unclampedRight));
    const top = Math.max(0, Math.min(mapSizePx, unclampedTop));
    const bottom = Math.max(top + 1, Math.min(mapSizePx, unclampedBottom));
    return {
      left,
      top,
      width: Math.max(1, right - left),
      height: Math.max(1, bottom - top),
    };
  }

  private drawExportMinimap(
    context: CanvasRenderingContext2D,
    mapImage: HTMLImageElement,
    options: {
      mapSizePx: number;
      mapOffset: number;
      totalWidth: number;
      totalHeight: number;
      backgroundColor: string;
    }
  ): void {
    const minimapMaxWidth = Math.max(56, options.mapOffset - 16);
    const minimapMaxHeight = Math.max(56, options.mapOffset - 16);
    const minimapSize = Math.max(
      56,
      Math.min(
        180,
        Math.round(options.mapSizePx * 0.18),
        minimapMaxWidth,
        minimapMaxHeight
      )
    );
    const x = 8;
    const y = 8;
    context.save();
    context.fillStyle = options.backgroundColor;
    context.fillRect(x, y, minimapSize, minimapSize);
    context.strokeStyle = "rgba(31,41,55,0.55)";
    context.lineWidth = 1;
    context.strokeRect(x + 0.5, y + 0.5, minimapSize - 1, minimapSize - 1);
    const sourceSize = Math.max(
      1,
      Math.min(options.mapSizePx, mapImage.width, mapImage.height)
    );
    context.drawImage(
      mapImage,
      0,
      0,
      sourceSize,
      sourceSize,
      x,
      y,
      minimapSize,
      minimapSize
    );

    const viewport = this.getCurrentViewportInMapPixels(options.mapSizePx);
    if (viewport) {
      const scale = minimapSize / Math.max(1, options.mapSizePx);
      const rectX = x + viewport.left * scale;
      const rectY = y + viewport.top * scale;
      const rectW = Math.max(2, viewport.width * scale);
      const rectH = Math.max(2, viewport.height * scale);
      context.strokeStyle = "rgba(255,255,255,0.98)";
      context.lineWidth = 3;
      context.strokeRect(rectX, rectY, rectW, rectH);
      context.strokeStyle = "rgba(220,38,38,0.98)";
      context.lineWidth = 1.5;
      context.strokeRect(rectX, rectY, rectW, rectH);
    }
    context.restore();
  }

  private async buildDataDrivenExportCompositeCanvas(
    progressCallback?: (progress: number) => void,
    options?: {
      backgroundColor?: string;
      metadata?: Record<string, unknown>;
    }
  ): Promise<HTMLCanvasElement> {
    const descriptor =
      this.viewAndLayersManager.currentViewState.resolutionDesciptor;
    const bpResolution = descriptor.bpResolution;
    const configuredMapSizePx =
      this.viewAndLayersManager.imageSizes[descriptor.imageSizeIndex] ?? 1;
    const mapSizePx = this.resolveExportMapSizePx(
      bpResolution,
      configuredMapSizePx
    );
    const pixelBounds =
      this.viewAndLayersManager.getActiveMapPixelBounds(bpResolution);
    const mapWidthPx = Math.max(
      1,
      Math.min(mapSizePx, pixelBounds.colEndPx) - pixelBounds.colStartPx
    );
    const mapHeightPx = Math.max(
      1,
      Math.min(mapSizePx, pixelBounds.rowEndPx) - pixelBounds.rowStartPx
    );
    const visibleTrackCount = this.linearTrackManager
      .getTracksSnapshot()
      .filter((track) => track.visible).length;
    const trackPanelSizePx = visibleTrackCount > 0 ? 140 : 0;
    const rulerPanelSizePx = 44;
    const mapOffset = trackPanelSizePx + rulerPanelSizePx;
    const totalWidth = mapOffset + mapWidthPx;
    const totalHeight = mapOffset + mapHeightPx;
    const backgroundColor =
      options?.backgroundColor ?? useStyleStore().mapBackgroundColor.RGBA;

    const canvas = document.createElement("canvas");
    canvas.width = totalWidth;
    canvas.height = totalHeight;
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Cannot export: canvas context is unavailable");
    }
    context.clearRect(0, 0, totalWidth, totalHeight);
    context.fillStyle = backgroundColor;
    context.fillRect(0, 0, totalWidth, totalHeight);

    const mapSvg = await this.buildCurrentMapSvg(
      (progress) => progressCallback?.(progress * 0.64),
      {
        ...options,
        includeWorkspaceComposite: false,
      }
    );
    const mapImage = await this.loadSvgImage(mapSvg);
    const sourceWidth = Math.min(mapWidthPx, mapImage.width);
    const sourceHeight = Math.min(mapHeightPx, mapImage.height);
    context.drawImage(
      mapImage,
      0,
      0,
      sourceWidth,
      sourceHeight,
      mapOffset,
      mapOffset,
      mapWidthPx,
      mapHeightPx
    );
    progressCallback?.(0.68);

    if (visibleTrackCount > 0) {
      const [horizontalTrackCanvas, verticalTrackCanvas] = await Promise.all([
        this.linearTrackManager.renderFullExtentCanvasForExport("horizontal", {
          bpResolution,
          startPx: pixelBounds.colStartPx,
          endPx: pixelBounds.colEndPx,
          trackPanelSizePx,
        }),
        this.linearTrackManager.renderFullExtentCanvasForExport("vertical", {
          bpResolution,
          startPx: pixelBounds.rowStartPx,
          endPx: pixelBounds.rowEndPx,
          trackPanelSizePx,
        }),
      ]);
      if (horizontalTrackCanvas) {
        context.drawImage(
          horizontalTrackCanvas,
          mapOffset,
          0,
          mapWidthPx,
          trackPanelSizePx
        );
      }
      if (verticalTrackCanvas) {
        context.drawImage(
          verticalTrackCanvas,
          0,
          mapOffset,
          trackPanelSizePx,
          mapHeightPx
        );
      }
    }
    progressCallback?.(0.84);

    this.drawFullExtentExportRulers(context, {
      mapOffset,
      mapWidthPx,
      mapHeightPx,
      colStartPx: pixelBounds.colStartPx,
      rowStartPx: pixelBounds.rowStartPx,
      trackPanelSizePx,
      rulerPanelSizePx,
      bpResolution,
      backgroundColor,
    });

    // this.drawExportMinimap(context, mapImage, {
    //   mapSizePx,
    //   mapOffset,
    //   totalWidth,
    //   totalHeight,
    //   backgroundColor,
    // });
    progressCallback?.(1);
    return canvas;
  }

  private exportInProgress = false;
  private figureCapturePending = false;
  public get isExporting(): boolean {
    return this.exportInProgress;
  }
  public get isFigureCapturePending(): boolean {
    return this.figureCapturePending;
  }
  private sequenceViewExporter?: (options?: {
    metadata?: Record<string, unknown>;
    progress?: (value: number) => void;
  }) => Promise<{ svg: SVGSVGElement; canvas: HTMLCanvasElement }>;
  public registerSequenceViewExporter(
    exporter: NonNullable<ContactMapManager["sequenceViewExporter"]>
  ): () => void {
    this.sequenceViewExporter = exporter;
    return () => {
      if (this.sequenceViewExporter === exporter)
        this.sequenceViewExporter = undefined;
    };
  }
  private readonly sequenceRenderers = new Set<() => Promise<void>>();
  public registerSequenceRenderer(render: () => Promise<void>): () => void {
    this.sequenceRenderers.add(render);
    return () => {
      this.sequenceRenderers.delete(render);
    };
  }
  private async renderSequenceTracks(): Promise<void> {
    for (const render of this.sequenceRenderers) await render();
  }

  private async buildViewportExportSvg(options?: {
    backgroundColor?: string;
    metadata?: Record<string, unknown>;
    includeWorkspaceComposite?: boolean;
    scope?: "viewport" | "whole-map" | "selection";
    cropToMap?: boolean;
    includeRulers?: boolean;
    includeTracks?: boolean;
    includeSecondary?: boolean;
    legendEntries?: readonly LayerLegendEntry[];
    signal?: AbortSignal;
    fitSmallWholeMap?: boolean;
    progress?: (value: number) => void;
  }): Promise<{ svg: SVGSVGElement; canvas: HTMLCanvasElement }> {
    if (this.exportInProgress) throw new Error("An export is already running.");
    if (this.networkManager.requestManager.sequenceViewReadOnly) {
      if (!this.sequenceViewExporter || this.disposed)
        throw new Error(
          "Wait for the sequence view to finish loading before exporting."
        );
      this.exportInProgress = true;
      try {
        return await this.sequenceViewExporter(options);
      } finally {
        this.exportInProgress = false;
      }
    }
    const workspace = document.querySelector(
      ".interactive-workspace"
    ) as HTMLElement | null;
    if (!workspace || this.disposed)
      throw new Error("Open a map before exporting.");
    const view = this.map.getView(),
      center = view.getCenter()?.slice(),
      resolution = view.getResolution(),
      rotation = view.getRotation();
    const whole =
      options?.scope === "whole-map" ||
      options?.includeWorkspaceComposite === false;
    const selection =
      options?.scope === "selection"
        ? this.viewAndLayersManager.selectionInteractions.contigSelectExtent
            .getExtent()
            ?.slice()
        : undefined;
    if (
      options?.scope === "selection" &&
      (!selection ||
        selection[2] <= selection[0] ||
        selection[3] <= selection[1])
    )
      throw new Error("Select a nonempty rectangle before exporting.");
    const history = this.networkManager.requestManager.history.applied;
    const workspaceStyle = workspace.getAttribute("style");
    const customComposition =
      options?.includeRulers === false || options?.includeTracks === false;
    const hiddenPanels: [HTMLElement, string][] = [];
    const descriptor =
      this.viewAndLayersManager.currentViewState.resolutionDesciptor;
    const pixels = this.viewAndLayersManager.getActiveMapPixelBounds(
      descriptor.bpResolution
    );
    const dataExtent = [
      pixels.colStartPx * descriptor.pixelResolution,
      -pixels.rowEndPx * descriptor.pixelResolution,
      pixels.colEndPx * descriptor.pixelResolution,
      -pixels.rowStartPx * descriptor.pixelResolution,
    ];
    const interactions = this.map
      .getInteractions()
      .getArray()
      .map((item) => [item, item.getActive()] as const);
    const overviewLayers =
      this.minimap
        ?.getLayers()
        .getArray()
        .map((layer) => [layer, layer.getVisible()] as const) ?? [];
    let renderCapture: { id: string; [key: string]: unknown } | undefined;
    this.exportInProgress = true;
    try {
      options?.progress?.(0.05);
      interactions.forEach(([item]) => item.setActive(false));
      this.viewAndLayersManager.settleProjectedOverlayForFigure();
      if (options?.includeSecondary === false)
        this.viewAndLayersManager.setSecondaryCaptureVisible(false);
      // The overview shares a coarser source with the map but is excluded from
      // figure content. Suspend it so it cannot request another capture grid.
      overviewLayers.forEach(([layer]) => layer.setVisible(false));
      this.viewAndLayersManager.setSelectionPresentationVisible(false);
      if (customComposition) {
        const style = getComputedStyle(workspace);
        const columns = style.gridTemplateColumns
          .split(/\s+/)
          .map(Number.parseFloat);
        const rows = style.gridTemplateRows.split(/\s+/).map(Number.parseFloat);
        if (
          columns.length !== 3 ||
          rows.length !== 3 ||
          [...columns, ...rows].some((value) => !Number.isFinite(value))
        )
          throw Error(
            "The workspace layout is not ready for figure composition."
          );
        const keepTracks = options?.includeTracks !== false,
          keepRulers = options?.includeRulers !== false;
        const bounds = workspace.getBoundingClientRect();
        const width =
          bounds.width -
          (keepTracks ? 0 : columns[0]) -
          (keepRulers ? 0 : columns[1]);
        const height =
          bounds.height -
          (keepTracks ? 0 : rows[0]) -
          (keepRulers ? 0 : rows[1]);
        Object.assign(workspace.style, {
          gridTemplateColumns: `${keepTracks ? columns[0] : 0}px ${
            keepRulers ? columns[1] : 0
          }px minmax(0, 1fr)`,
          gridTemplateRows: `${keepTracks ? rows[0] : 0}px ${
            keepRulers ? rows[1] : 0
          }px minmax(0, 1fr)`,
          width: `${width}px`,
          height: `${height}px`,
          minWidth: `${width}px`,
          minHeight: `${height}px`,
          maxWidth: "none",
          maxHeight: "none",
          flexShrink: "0",
        });
        const selectors = [
          ...(!keepTracks
            ? [
                ".interactive-workspace_horizontal_tracks",
                ".interactive-workspace_vertical_tracks",
              ]
            : []),
          ...(!keepRulers
            ? [
                ".interactive-workspace_horizontal_ruler",
                ".interactive-workspace_vertical_ruler",
              ]
            : []),
        ];
        for (const selector of selectors)
          for (const panel of Array.from(
            workspace.querySelectorAll<HTMLElement>(selector)
          )) {
            hiddenPanels.push([panel, panel.style.visibility]);
            panel.style.visibility = "hidden";
          }
        await this.waitForNextAnimationFrame();
        this.map.updateSize();
      }
      if (whole) {
        const extent = dataExtent;
        const scale =
          this.viewAndLayersManager.currentViewState.resolutionDesciptor
            .pixelResolution;
        const mapRect = this.map.getViewport().getBoundingClientRect(),
          sceneRect = workspace.getBoundingClientRect();
        const tracks = this.viewAndLayersManager.track2DHolder;
        const padding = Math.ceil(
          Math.max(
            tracks.contigBordersTrack.labelExportPadding(
              this.getContigDimensionHolder().contigDescriptors.map(
                (c) => c.contigName
              )
            ),
            tracks.scaffoldBordersTrack.labelExportPadding(
              Array.from(this.scaffoldHolder.scaffoldTable.values()).map(
                (s) => s.scaffoldName
              )
            )
          )
        );
        const renderScale = options?.fitSmallWholeMap
          ? Math.min(
              scale,
              Math.max(
                (extent[2] - extent[0]) /
                  Math.max(1, mapRect.width - 2 * padding),
                (extent[3] - extent[1]) /
                  Math.max(1, mapRect.height - 2 * padding)
              )
            )
          : scale;
        const width =
          Math.ceil((extent[2] - extent[0]) / renderScale) + 2 * padding;
        const height =
          Math.ceil((extent[3] - extent[1]) / renderScale) + 2 * padding;
        const totalWidth = width + mapRect.left - sceneRect.left;
        const totalHeight = height + mapRect.top - sceneRect.top;
        if (
          totalWidth > 16384 ||
          totalHeight > 16384 ||
          totalWidth * totalHeight > 64 * 1024 * 1024
        )
          throw new Error(
            "The whole map is too large for an image at this resolution. Select a coarser resolution or export a selection."
          );
        workspace.style.width = `${totalWidth}px`;
        workspace.style.height = `${totalHeight}px`;
        workspace.style.maxWidth = "none";
        workspace.style.maxHeight = "none";
        workspace.style.minWidth = `${totalWidth}px`;
        workspace.style.minHeight = `${totalHeight}px`;
        workspace.style.flexShrink = "0";
        this.viewAndLayersManager.setExportMaxResolution(renderScale);
        await this.waitForNextAnimationFrame();
        this.map.updateSize();
        this.viewAndLayersManager.updateZoomLimit();
        view.setRotation(0);
        view.setCenter([
          (extent[0] + extent[2]) / 2,
          (extent[1] + extent[3]) / 2,
        ]);
        view.setResolution(renderScale);
        this.viewAndLayersManager.updateCurrentHiCViewState();
      }
      if (selection) {
        view.setRotation(0);
        view.fit(selection, {
          size: this.map.getSize(),
          padding: [1, 1, 1, 1],
        });
      }
      if (selection) {
        const a = this.map.getPixelFromCoordinate([selection[0], selection[3]]),
          b = this.map.getPixelFromCoordinate([selection[2], selection[1]]);
        const size = this.map.getSize()!;
        this.linearTrackManager.exportLabelBounds = {
          left: a[0] / size[0],
          right: b[0] / size[0],
          top: a[1] / size[1],
          bottom: b[1] / size[1],
        };
      }
      await document.fonts.ready;
      await this.linearTrackManager.render({ allowFetch: true });
      await this.renderSequenceTracks();
      options?.signal?.throwIfAborted();
      const fitBounds =
        this.visualizationManager.resolveExpectedProfileBounds();
      if (!fitBounds)
        throw new Error(
          "The map fitting grid is not ready. Retry after loading completes."
        );
      renderCapture =
        await this.networkManager.requestManager.createRenderCapture(fitBounds);
      options?.signal?.throwIfAborted();
      if (this.disposed)
        throw new Error("The map was closed during figure capture.");
      this.viewAndLayersManager.figureRenderCaptureError = undefined;
      this.viewAndLayersManager.figureRenderCaptureId = renderCapture.id;
      // A backend reload changes its generation and would invalidate this context.
      this.reloadTiles();
      options?.progress?.(0.2);
      await new Promise<void>((resolve, reject) => {
        const finish = (error?: unknown) => {
          window.clearTimeout(timer);
          this.map.un("rendercomplete", done);
          options?.signal?.removeEventListener("abort", abort);
          this.viewAndLayersManager.figureRenderCaptureFailed = undefined;
          if (error) reject(error);
          else resolve();
        };
        const abort = () =>
          finish(
            options?.signal?.reason ??
              new DOMException("Figure capture cancelled", "AbortError")
          );
        const done = () => finish();
        const timer = window.setTimeout(
          () =>
            finish(
              new Error(
                "The map did not finish rendering for export. Retry after loading completes."
              )
            ),
          60000
        );
        this.viewAndLayersManager.figureRenderCaptureFailed = finish;
        if (options?.signal?.aborted) {
          abort();
          return;
        }
        if (this.viewAndLayersManager.figureRenderCaptureError) {
          finish(this.viewAndLayersManager.figureRenderCaptureError);
          return;
        }
        options?.signal?.addEventListener("abort", abort, { once: true });
        this.map.once("rendercomplete", done);
        this.map.renderSync();
      });
      options?.progress?.(0.4);
      const viewportBounds = this.map.getViewport().getBoundingClientRect();
      const workspaceBounds = workspace.getBoundingClientRect();
      const { captureCanvasScene } = await import("../export/CanvasScene");
      const sourceResolutions =
        this.viewAndLayersManager.getDisplayedSourceResolutions();
      const provenance = options?.metadata?.provenance as
        | (Record<string, unknown> & { notes?: readonly string[] })
        | undefined;
      const svg = await captureCanvasScene(
        workspace,
        async () => {
          this.map.getLayers().forEach((layer) => layer.changed());
          this.map.renderSync();
          this.viewAndLayersManager.scheduleRulerRender();
          await this.linearTrackManager.render({ allowFetch: false });
          await this.renderSequenceTracks();
          await this.waitForNextAnimationFrame();
          await this.waitForNextAnimationFrame();
        },
        options?.metadata
          ? {
              ...options.metadata,
              ...(provenance && sourceResolutions.length > 1
                ? {
                    provenance: {
                      ...provenance,
                      notes: [
                        ...(Array.isArray(provenance.notes) ? provenance.notes : []),
                        "Resolution " + sourceResolutionLabel(sourceResolutions),
                      ],
                      sourceResolutions,
                    },
                  }
                : {}),
              renderCapture,
              renderedGrid: JSON.parse(
                JSON.stringify(
                  this.viewAndLayersManager.currentViewState.resolutionDesciptor
                )
              ),
              renderedView: {
                mapViewportSize: this.map.getSize()?.slice(),
                mapOffset: [
                  viewportBounds.left - workspaceBounds.left,
                  viewportBounds.top - workspaceBounds.top,
                ],
                center: view.getCenter()?.slice(),
                resolution: view.getResolution(),
                rotation: view.getRotation(),
              },
            }
          : undefined,
        {
          mapRoot: this.map.getViewport(),
          excludedRoots: this.minimap ? [this.minimap.getTargetElement()] : [],
        }
      );
      const { prepareSvgForEditors } = await import(
        "../export/SvgCompatibility"
      );
      prepareSvgForEditors(svg.svg);
      if (this.viewAndLayersManager.figureRenderCaptureError)
        throw this.viewAndLayersManager.figureRenderCaptureError;
      await this.networkManager.requestManager.validateRenderCapture(
        renderCapture.id
      );
      options?.signal?.throwIfAborted();
      options?.progress?.(0.65);
      if (history !== this.networkManager.requestManager.history.applied)
        throw new Error(
          "The assembly changed during export. Please export the updated view again."
        );
      const cropExtent =
        selection ?? (options?.cropToMap !== false ? dataExtent : undefined);
      const marginLeft = viewportBounds.left - workspaceBounds.left;
      const marginTop = viewportBounds.top - workspaceBounds.top;
      const legend = options?.legendEntries ?? [];
      const paintLegend = legend.length ? (await import("../export/LayerLegendScene")).paintLayerLegend : undefined;
      if (cropExtent) {
        const size = this.map.getSize()!;
        const bounds = visibleMapBounds(
          [
            [cropExtent[0], cropExtent[3]],
            [cropExtent[2], cropExtent[3]],
            [cropExtent[2], cropExtent[1]],
            [cropExtent[0], cropExtent[1]],
          ].map((point) => this.map.getPixelFromCoordinate(point)),
          size
        );
        if (!bounds)
          throw new Error(
            "The map is outside the viewport. Fit the map before exporting."
          );
        let crop = {
          left: marginLeft + bounds.left,
          top: marginTop + bounds.top,
          width: bounds.width,
          height: bounds.height,
        };
        if (!selection) {
          crop = includeMapCaptions(svg.svg, crop, {
            left: marginLeft,
            top: marginTop,
            width: size[0],
            height: size[1],
          });
        }
        const scene = cropSelectionScene(svg, { ...crop, marginLeft, marginTop });
        paintLegend?.(scene, legend, { left: marginLeft, top: marginTop, width: crop.width, height: crop.height });
        return scene;
      }
      paintLegend?.(svg, legend, { left: marginLeft, top: marginTop, width: viewportBounds.width, height: viewportBounds.height });
      return svg;
    } finally {
      if (options?.includeSecondary === false && !this.disposed)
        this.viewAndLayersManager.setSecondaryCaptureVisible(true);
      if (renderCapture) {
        this.viewAndLayersManager.figureRenderCaptureId = undefined;
        this.viewAndLayersManager.figureRenderCaptureError = undefined;
        if (!this.disposed) this.reloadTiles();
        // TTL is a backstop when the server or network disappears during cleanup.
        void this.networkManager.requestManager
          .releaseRenderCapture(renderCapture.id)
          .catch(() => undefined);
      }
      if (whole || customComposition) {
        this.viewAndLayersManager.setExportMaxResolution(undefined);
        if (workspaceStyle === null) workspace.removeAttribute("style");
        else workspace.setAttribute("style", workspaceStyle);
        this.map.updateSize();
        this.viewAndLayersManager.updateZoomLimit();
      }
      for (const [panel, visibility] of hiddenPanels)
        panel.style.visibility = visibility;
      this.linearTrackManager.exportLabelBounds = undefined;
      if ((whole || selection || customComposition) && !this.disposed) {
        view.setCenter(center);
        view.setResolution(resolution);
        view.setRotation(rotation);
        this.map.renderSync();
        this.viewAndLayersManager.scheduleRulerRender();
        void this.linearTrackManager.render();
      }
      overviewLayers.forEach(([layer, visible]) => layer.setVisible(visible));
      interactions.forEach(([item, active]) => item.setActive(active));
      this.viewAndLayersManager.setSelectionPresentationVisible(true);
      this.exportInProgress = false;
    }
  }

  /** Capture once so preview and subsequent formats keep the same assembly and pixels. */
  public async captureCurrentFigure(
    options: FigureCaptureOptions = {},
    progress?: (fraction: number) => void
  ): Promise<FrozenFigure> {
    options.signal?.throwIfAborted();
    if (this.disposed || this.exportInProgress || this.figureCapturePending)
      throw Error(
        "Wait for the current export to finish before capturing a figure."
      );
    this.figureCapturePending = true;
    try {
      return await this.prepareFigure(options, progress);
    } finally {
      this.figureCapturePending = false;
    }
  }

  private async prepareFigure(
    options: FigureCaptureOptions,
    progress?: (fraction: number) => void
  ): Promise<FrozenFigure> {
    await this.visualizationManager.waitForPendingOptionRequests();
    options.signal?.throwIfAborted();
    const api = this.networkManager.requestManager;
    const captured = api.history.applied;
    const { compactFigureProvenance } = await import(
      "../export/FigureProvenance"
    );
    progress?.(0.02);
    const provenance = compactFigureProvenance(
      await api.getSessionSnapshot(true, true, true)
    );
    options.signal?.throwIfAborted();
    if (this.disposed || api.history.applied !== captured)
      throw Error(
        "The assembly changed while preparing the figure. Capture it again."
      );
    const capturedAt = new Date().toISOString();
    const { captureWorkspace } = await import("./WorkspaceState");
    const presentation = captureWorkspace(this);
    const stack = useLayersStore();
    const visibleLayers = stack.layers.filter(layer => layer.visible && !layer.error);
    const includeLegend = !api.sequenceViewReadOnly && (options.includeLayerLegend ?? visibleLayers.length > 1);
    const legendEntries = includeLegend ? visibleLayers.filter(layer => layer.assembly || options.includeSecondary !== false)
      .map(layer => layerLegendEntry(layer, stack.visualization[layer.id])) : [];
    const descriptor =
      this.viewAndLayersManager.currentViewState.resolutionDesciptor;
    const metadata = JSON.parse(
      JSON.stringify({
        ...options.metadata,
        format: "hict-figure",
        version: 1,
        application: {
          webuiVersion: __HICT_WEBUI_BUILD_VERSION__,
          webuiCommit: __HICT_WEBUI_BUILD_COMMIT__,
          backend: await api.getBackendVersion(),
        },
        capturedAt,
        scope: options.scope ?? "viewport",
        wholeMapSizing:
          options.scope === "whole-map"
            ? options.fitSmallWholeMap === false
              ? "NATIVE_GRID"
              : "FIT_WINDOW"
            : null,
        cropToMap: options.cropToMap !== false,
        composition: {
          map: true,
          rulers: options.includeRulers !== false,
          tracks: options.includeTracks !== false,
          secondary: options.includeSecondary !== false,
          layerLegend: legendEntries.length > 0,
        },
        history: captured
          ? {
              session: captured.session,
              revision: captured.revision,
              currentId: captured.currentId,
            }
          : null,
        inputGrid: descriptor,
        axisScopes: this.viewAndLayersManager.getAxisScopes(),
        selectedRegion:
          options.scope === "selection"
            ? {
                coordinateSystem: "ZERO_BASED_HALF_OPEN",
                bounds:
                  this.viewAndLayersManager.getRegionBounds() ??
                  this.viewAndLayersManager.regionFromExtent(
                    this.viewAndLayersManager.selectionInteractions.contigSelectExtent.getExtent() ??
                      []
                  ),
              }
            : null,
        inputView: {
          center: this.map.getView().getCenter(),
          resolution: this.map.getView().getResolution(),
          rotation: this.map.getView().getRotation(),
        },
        provenance,
        presentation,
        ...(legendEntries.length ? { layerLegend: legendEntries } : {}),
      })
    ) as Record<string, unknown>;
    await this.reloadTilesFromBackend();
    options.signal?.throwIfAborted();
    const scene = await this.buildViewportExportSvg({
      ...options,
      legendEntries,
      fitSmallWholeMap: options.fitSmallWholeMap !== false,
      metadata,
      progress: (value) => progress?.(0.1 + value * 0.65),
    });
    options.signal?.throwIfAborted();
    const after = compactFigureProvenance(
      await api.getSessionSnapshot(true, true, true)
    );
    options.signal?.throwIfAborted();
    if (
      this.disposed ||
      api.history.applied !== captured ||
      JSON.stringify(after) !== JSON.stringify(provenance) ||
      JSON.stringify(captureWorkspace(this)) !== JSON.stringify(presentation)
    )
      throw Error(
        "The assembly, sources or visualization changed during capture. Capture the updated figure again."
      );
    progress?.(0.85);
    const { freezeFigureScene } = await import("../export/FrozenFigure");
    const figure = await freezeFigureScene(scene, capturedAt);
    options.signal?.throwIfAborted();
    progress?.(1);
    return figure;
  }

  /** Save the already captured figure, without reading or changing the current map. */
  public async saveCapturedFigure(
    figure: FrozenFigure,
    format: "png" | "svg" | "pdf",
    filename = `hict-figure.${format}`,
    progress?: (fraction: number) => void,
    printOptions?: FigurePrintOptions
  ): Promise<FileSaveResult> {
    const destination = await prepareFileSave(filename, "figure");
    if (!destination) return cancelledFileSave;
    const { encodeFrozenFigure } = await import("../export/FrozenFigure");
    const result = await destination.write(
      await encodeFrozenFigure(figure, format, progress, printOptions)
    );
    progress?.(1);
    return result;
  }

  public selectionExportEstimate() {
    const layers = this.viewAndLayersManager;
    const extent = layers.selectionInteractions.contigSelectExtent.getExtent();
    const size = this.map.getSize();
    const region =
      layers.getRegionBounds() ?? (extent && layers.regionFromExtent(extent));
    if (!extent || !region || !size)
      throw Error("Select a nonempty rectangle before exporting.");
    const w = extent[2] - extent[0],
      h = extent[3] - extent[1];
    const fit = this.getView().getConstrainedResolution(
      Math.max(w / Math.max(1, size[0] - 2), h / Math.max(1, size[1] - 2)),
      1
    );
    if (!fit || !Number.isFinite(fit))
      throw Error("Wait for the map to finish loading before exporting.");
    const map = this.map.getViewport().getBoundingClientRect();
    const scene = document
      .querySelector(".interactive-workspace")
      ?.getBoundingClientRect();
    const width = exportPixelSpan(
      Math.min(size[0], w / fit) + map.left - (scene?.left ?? map.left)
    );
    const height = exportPixelSpan(
      Math.min(size[1], h / fit) + map.top - (scene?.top ?? map.top)
    );
    const columns = region.columnEnd - region.columnStart,
      rows = region.rowEnd - region.rowStart;
    const current = layers.getVisibleSourceResolutionDescriptors();
    const fitted = layers.getVisibleSourceResolutionDescriptors(fit);
    const bin = Math.min(
      current.primary.bpResolution,
      current.secondary?.bpResolution ?? Infinity,
      fitted.primary.bpResolution,
      fitted.secondary?.bpResolution ?? Infinity
    );
    const nx = Math.ceil(columns / bin),
      ny = Math.ceil(rows / bin);
    return {
      width,
      height,
      columns,
      rows,
      bin,
      nx,
      ny,
      large:
        nx * ny >= 4_000_000 ||
        Math.max(nx, ny) >= 32768 ||
        width * height >= 4_000_000,
    };
  }

  private figureFilename(format: string, scope?: string) {
    const base = this.options.filename.split(/[\\/]/).pop() || "HiCT";
    return `${base}${scope === "selection" ? "-selection" : ""}.${format}`;
  }

  public async exportCurrentMapSvg(
    progressCallback?: (progress: number) => void,
    options?: {
      backgroundColor?: string;
      metadata?: Record<string, unknown>;
      includeWorkspaceComposite?: boolean;
      scope?: "viewport" | "whole-map" | "selection";
      cropToMap?: boolean;
    }
  ): Promise<FileSaveResult> {
    const destination = await prepareFileSave(
      this.figureFilename("svg", options?.scope),
      "figure"
    );
    if (!destination) return cancelledFileSave;
    const { svg } = await this.buildViewportExportSvg({
      ...options,
      progress: progressCallback,
    });
    const { embedSvgFonts } = await import("../rendering/MapFonts");
    await embedSvgFonts(svg);
    progressCallback?.(0.9);
    const result = await destination.write(
      new Blob([new XMLSerializer().serializeToString(svg)], {
        type: "image/svg+xml",
      })
    );
    progressCallback?.(1);
    return result;
  }

  public async exportCurrentMapPng(
    progressCallback?: (progress: number) => void,
    options?: {
      backgroundColor?: string;
      metadata?: Record<string, unknown>;
      includeWorkspaceComposite?: boolean;
      scope?: "viewport" | "whole-map" | "selection";
      cropToMap?: boolean;
    }
  ): Promise<FileSaveResult> {
    const destination = await prepareFileSave(
      this.figureFilename("png", options?.scope),
      "figure"
    );
    if (!destination) return cancelledFileSave;
    const blob = await this.renderCurrentMapPng({
      ...options,
      progress: progressCallback,
    });
    progressCallback?.(0.9);
    const result = await destination.write(blob);
    progressCallback?.(1);
    return result;
  }

  public async renderCurrentMapPng(
    options?: Parameters<ContactMapManager["buildViewportExportSvg"]>[0]
  ): Promise<Blob> {
    const { canvas } = await this.buildViewportExportSvg(options);
    return new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (value) =>
          value ? resolve(value) : reject(new Error("PNG encoding failed.")),
        "image/png"
      )
    );
  }

  public async exportCurrentMapPdf(
    progressCallback?: (progress: number) => void,
    options?: {
      backgroundColor?: string;
      metadata?: Record<string, unknown>;
      includeWorkspaceComposite?: boolean;
      scope?: "viewport" | "whole-map" | "selection";
      cropToMap?: boolean;
    }
  ): Promise<FileSaveResult> {
    const destination = await prepareFileSave(
      this.figureFilename("pdf", options?.scope),
      "figure"
    );
    if (!destination) return cancelledFileSave;
    const { svg } = await this.buildViewportExportSvg({
      ...options,
      progress: progressCallback,
    });
    const width = Number(svg.getAttribute("width")),
      height = Number(svg.getAttribute("height"));
    const { jsPDF } = await import("jspdf");
    await import("svg2pdf.js");
    const { embedPdfFonts, configureMapPdfFonts } = await import(
      "../rendering/MapFonts"
    );
    configureMapPdfFonts(jsPDF);
    const { renderSvgToPdf, configurePdfTransparency } = await import(
      "../export/PdfCompatibility"
    );
    const pdf = new jsPDF({
      compress: true,
      orientation: width >= height ? "landscape" : "portrait",
      unit: "px",
      format: [width, height],
      hotfixes: ["px_scaling"],
    });
    configurePdfTransparency(pdf);
    await embedPdfFonts(pdf);
    progressCallback?.(0.75);
    await this.waitForNextAnimationFrame();
    await renderSvgToPdf(pdf, svg, width, height);
    progressCallback?.(0.9);
    const result = await destination.write(pdf.output("blob"));
    progressCallback?.(1);
    return result;
  }

  private exportTracksSvg(
    bpResolution: number,
    pixelBounds = this.viewAndLayersManager.getActiveMapPixelBounds(
      bpResolution
    )
  ): string {
    const flags = this.viewAndLayersManager.getExportTrackFlags();
    if (
      !flags.contigBorders &&
      !flags.scaffoldBorders &&
      !flags.contigNames &&
      !flags.scaffoldNames
    ) {
      return "";
    }

    const contigTrack =
      this.viewAndLayersManager.track2DHolder.contigBordersTrack;
    const scaffoldTrack =
      this.viewAndLayersManager.track2DHolder.scaffoldBordersTrack;
    const pixelResolution =
      this.viewAndLayersManager.getPixelResolutionForBpResolution(
        bpResolution
      ) ?? 1;
    if (!Number.isFinite(pixelResolution) || pixelResolution <= 0) {
      return "";
    }
    const escapeXml = ContactMapManager.escapeXml;
    const escapeAttr = ContactMapManager.escapeXml;

    const toFont = (track: typeof contigTrack) => {
      const fontFamily =
        typeof window !== "undefined"
          ? window.getComputedStyle(document.body).fontFamily
          : "sans-serif";
      return `${
        track.getLabelBold() ? "bold " : ""
      }${track.getLabelSize()}px ${fontFamily}`;
    };
    const toFontFamily = (track: typeof contigTrack) =>
      toFont(track).replace(/^[^ ]+ /, "");
    const toSvgPoint = (coordinate: [number, number]): [number, number] => [
      coordinate[0] / pixelResolution - pixelBounds.colStartPx,
      -coordinate[1] / pixelResolution - pixelBounds.rowStartPx,
    ];
    const polylineSvg = (coordinates: [number, number][]): string =>
      coordinates
        .map((coordinate) => {
          const [x, y] = toSvgPoint(coordinate);
          return `${x},${y}`;
        })
        .join(" ");
    const renderTrackFeatures = (
      featureSource: typeof contigTrack,
      borderEnabled: boolean,
      namesEnabled: boolean,
      borderTrackType: "contigBorders" | "scaffoldBorders",
      namesTrackType: "contigNames" | "scaffoldNames",
      labelExtractor: (featureName: unknown) => string
    ): string => {
      const features = featureSource.features.get(bpResolution) ?? [];
      if (features.length === 0) {
        return "";
      }
      const strokeColor = featureSource.options.borderColor as string;
      const labelColor = featureSource.getLabelColor() as string;
      const strokeWidth = featureSource.options.width;
      const fillColor = featureSource.options.fillColor as string;
      const labelSize = featureSource.getLabelSize();
      const labelStroke = featureSource.getLabelOutline()
        ? `stroke="rgba(0,0,0,0.9)" stroke-width="${featureSource.getLabelOutlineWidth()}" paint-order="stroke fill" stroke-linejoin="round"`
        : "";
      let result = "";
      for (const feature of features) {
        const trackType = String(feature.get("trackType") ?? "");
        const geometry = feature.getGeometry();
        if (!geometry) {
          continue;
        }
        if (borderEnabled && trackType === borderTrackType) {
          const geometryType = geometry.getType();
          if (geometryType === "Polygon") {
            const ring = (
              geometry as unknown as { getCoordinates(): [number, number][][] }
            ).getCoordinates()[0] as [number, number][];
            result += `<polygon points="${polylineSvg(
              ring
            )}" fill="${escapeAttr(fillColor)}" stroke="${escapeAttr(
              strokeColor
            )}" stroke-width="${strokeWidth}" />`;
          } else if (geometryType === "LineString") {
            const line = (
              geometry as unknown as { getCoordinates(): [number, number][] }
            ).getCoordinates() as [number, number][];
            result += `<polyline points="${polylineSvg(
              line
            )}" fill="none" stroke="${escapeAttr(
              strokeColor
            )}" stroke-width="${strokeWidth}" />`;
          }
        } else if (namesEnabled && trackType === namesTrackType) {
          if (geometry.getType() !== "Point") {
            continue;
          }
          const point = (
            geometry as unknown as { getCoordinates(): [number, number] }
          ).getCoordinates();
          const [x, y] = toSvgPoint(point);
          const labelText = labelExtractor(feature.get("name"));
          result += `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle" fill="${escapeAttr(
            labelColor
          )}" font-size="${labelSize}" font-family="${escapeAttr(
            toFontFamily(featureSource)
          )}" font-weight="${
            featureSource.getLabelBold() ? "bold" : "normal"
          }" ${labelStroke}>${escapeXml(labelText)}</text>`;
        }
      }
      return result;
    };
    const extractFeatureName = (raw: unknown): string => {
      const value = String(raw ?? "");
      const firstDash = value.indexOf("-");
      const secondDash = value.lastIndexOf("-bp");
      if (firstDash >= 0 && secondDash > firstDash) {
        return value.slice(firstDash + 1, secondDash);
      }
      return value;
    };

    let svg = "";
    svg += renderTrackFeatures(
      contigTrack,
      flags.contigBorders,
      flags.contigNames,
      "contigBorders",
      "contigNames",
      extractFeatureName
    );
    svg += renderTrackFeatures(
      scaffoldTrack,
      flags.scaffoldBorders,
      flags.scaffoldNames,
      "scaffoldBorders",
      "scaffoldNames",
      extractFeatureName
    );

    return svg;
  }

  private static escapeXml(text: string): string {
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  private async renderWorkspaceCompositeCanvas(
    backgroundColor?: string
  ): Promise<HTMLCanvasElement> {
    const workspace = document.querySelector(
      ".interactive-workspace"
    ) as HTMLElement | null;
    if (!workspace) {
      throw new Error("Cannot export composite: workspace is not available");
    }
    const { default: html2canvas } = await import("html2canvas");
    return html2canvas(workspace, {
      backgroundColor: backgroundColor ?? null,
      useCORS: true,
      scale: Math.min(2, window.devicePixelRatio || 1),
      logging: false,
    });
  }

  public dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.stopCompletionWatch();
    this.alignmentDetail?.dispose();
    this.alignmentDetail = undefined;
    this.sequenceRenderers.clear();
    this.sequenceViewExporter = undefined;
    this.visualizationManager.dispose();
    this.linearTrackManager.dispose();
    this.clearOverviewMapTarget();
    this.viewAndLayersManager?.dispose?.();
    this.sizeObserver?.disconnect();
    this.sizeObserver = undefined;
    this.map.setTarget(undefined);
    // Release what the map still holds: layer sources keep decoded tile images, and the map keeps its
    // listeners and interactions. Without this a closed map stays reachable and so does its memory.
    try {
      const layers = this.map.getLayers().getArray().slice();
      for (const layer of layers) {
        const source = (
          layer as unknown as {
            getSource?: () => { clear?: () => void; dispose?: () => void };
          }
        ).getSource?.();
        source?.clear?.();
        source?.dispose?.();
        (layer as unknown as { dispose?: () => void }).dispose?.();
      }
      this.map.getLayers().clear();
      this.map.getInteractions().clear();
      this.map.dispose();
    } catch (error) {
      console.debug("Map resources were not fully released", error);
    }
  }

  public addOSM() {
    this.map.addLayer(
      new TileLayer({
        source: new OSM(),
      })
    );
  }

  public addContrastSliderCallback(
    callbackfn: (ranges: CurrentSignalRangeResponse) => void
  ): void {
    this.viewAndLayersManager.addContrastSliderCallback(callbackfn);
  }

  public deactivateTranslocation(): void {
    // Deactivate selection:
    this.viewAndLayersManager.currentViewState.activeTool = undefined;
    this.viewAndLayersManager.selectionInteractions.translocationArrowHoverInteraction.setActive(
      false
    );
    this.viewAndLayersManager.selectionInteractions.translocationArrowSelectionInteraction.setActive(
      false
    );
    this.viewAndLayersManager.selectionInteractions.contigSelectionInteraction.setActive(
      true
    );
    this.viewAndLayersManager.selectionInteractions.contigSelectExtent.setActive(
      true
    );
    this.viewAndLayersManager.selectionInteractions.translocationArrowSelectionInteraction.unset(
      "startContigId"
    );
    this.viewAndLayersManager.selectionInteractions.translocationArrowSelectionInteraction.unset(
      "endContigId"
    );
    this.viewAndLayersManager.refreshTranslocationArrows();
  }

  public deactivateScissors(): void {
    // Deactivate selection:
    this.viewAndLayersManager.currentViewState.activeTool = undefined;
    this.viewAndLayersManager.deferredInitializationInteractions.scissorsGuideInteraction?.setActive(
      false
    );
    this.viewAndLayersManager.selectionInteractions.contigSelectionInteraction.setActive(
      true
    );
    this.viewAndLayersManager.selectionInteractions.contigSelectExtent.setActive(
      true
    );
  }

  public reloadVisuals(version?: number): void {
    if (this.disposed) return;
    this.viewAndLayersManager.reloadVisuals(version);
    void this.linearTrackManager.clearCachesAndRender();
    this.scheduleMinimapViewportSync();
  }

  public refreshOverviewMinimap(): void {
    this.scheduleMinimapViewportSync();
  }

  /** Rebind after a coordinate-base change replaces the primary tile sources. */
  public rebuildOverviewMinimap(): void {
    const target = this.minimap?.getTargetElement();
    if (target) this.addOverviewMapTarget(target);
  }

  private createCoarsestMinimapLayer(): TileLayer<VersionedXYZContactMapSource> | null {
    if (this.viewAndLayersManager.resolutionTuples.length === 0) {
      return null;
    }
    const resolution = selectOverviewResolution(
      this.viewAndLayersManager.resolutionTuples.map((descriptor) => {
        const prefix = this.contigDimensionHolder
          .getNativeCoordinates()
          .prefix_sum_px.get(descriptor.bpResolution);
        return {
          bpResolution: descriptor.bpResolution,
          visibleBins: prefix?.at(-1) ?? 0,
        };
      })
    );
    if (resolution === undefined) return null;
    const layer =
      this.viewAndLayersManager.layersHolder.primaryBpResolutionToHiCDataLayer.get(
        resolution
      );
    this.minimapResolutionDescriptor =
      this.viewAndLayersManager.resolutionTuples.find(
        (tuple) => tuple.bpResolution === resolution
      );
    if (!(layer instanceof TileLayer)) {
      return null;
    }
    const source = layer.getSource();
    if (!(source instanceof VersionedXYZContactMapSource)) {
      return null;
    }
    return new TileLayer({
      source,
      preload: 0,
    });
  }

  private estimateMinimapResolution(
    projectionExtent: [number, number, number, number],
    target: HTMLElement
  ): number {
    const width = Math.max(1, target.clientWidth || 1);
    const height = Math.max(1, target.clientHeight || 1);
    const widthResolution = getWidth(projectionExtent) / width;
    const heightResolution = getHeight(projectionExtent) / height;
    const estimatedResolution = Math.max(widthResolution, heightResolution);
    return Number.isFinite(estimatedResolution) && estimatedResolution > 0
      ? estimatedResolution
      : 1;
  }

  private fitMinimapToFullExtent(): void {
    if (!this.minimap) {
      return;
    }
    const view = this.minimap.getView();
    const extent = view.getProjection().getExtent();
    const target = this.minimap.getTargetElement();
    if (!extent || !target) {
      return;
    }
    this.applyMinimapBackground(target);
    const extentTuple = extent as [number, number, number, number];
    view.setCenter(getCenter(extentTuple));
    // OpenLayers measures the content box; clientWidth includes CSS padding.
    // Fitting to clientWidth crops the outer map pixels and hides an edge-aligned stroke.
    const size = this.minimap.getSize();
    if (size && size[0] > 0 && size[1] > 0)
      view.fit(extentTuple, { size, padding: [0, 0, 0, 0] });
  }

  private bindMinimapPointerInteractions(target: HTMLElement): void {
    this.teardownMinimapPointerInteractions();
    target.style.cursor = "grab";
    target.style.touchAction = "none";

    const stopDragging = (pointerId?: number): void => {
      if (
        pointerId != null &&
        this.minimapDragPointerId != null &&
        pointerId !== this.minimapDragPointerId
      ) {
        return;
      }
      if (pointerId != null && target.hasPointerCapture?.(pointerId)) {
        try {
          target.releasePointerCapture(pointerId);
        } catch {
          // Ignore stale pointer capture state during teardown.
        }
      }
      this.minimapDragPointerId = null;
      target.style.cursor = "grab";
    };

    const onPointerDown = (event: PointerEvent): void => {
      if (event.button !== 0 || !this.minimap) {
        return;
      }
      this.minimapDragPointerId = event.pointerId;
      target.style.cursor = "grabbing";
      try {
        target.setPointerCapture?.(event.pointerId);
      } catch {
        // Some browsers may reject capture during rapid target swaps.
      }
      event.preventDefault();
      this.recenterMainViewFromMinimapEvent(event);
    };

    const onPointerMove = (event: PointerEvent): void => {
      if (this.minimapDragPointerId !== event.pointerId) {
        return;
      }
      event.preventDefault();
      this.recenterMainViewFromMinimapEvent(event);
    };

    const onPointerUp = (event: PointerEvent): void => {
      if (this.minimapDragPointerId !== event.pointerId) {
        return;
      }
      event.preventDefault();
      stopDragging(event.pointerId);
    };

    const onPointerCancel = (event: PointerEvent): void => {
      stopDragging(event.pointerId);
    };

    const onWheel = (event: WheelEvent): void => {
      if (!this.minimap) {
        return;
      }
      event.preventDefault();
      this.zoomMainViewFromMinimapEvent(event);
    };

    target.addEventListener("pointerdown", onPointerDown);
    target.addEventListener("pointermove", onPointerMove);
    target.addEventListener("pointerup", onPointerUp);
    target.addEventListener("pointercancel", onPointerCancel);
    target.addEventListener("wheel", onWheel, { passive: false });

    this.minimapPointerCleanup = [
      () => target.removeEventListener("pointerdown", onPointerDown),
      () => target.removeEventListener("pointermove", onPointerMove),
      () => target.removeEventListener("pointerup", onPointerUp),
      () => target.removeEventListener("pointercancel", onPointerCancel),
      () => target.removeEventListener("wheel", onWheel),
      () => stopDragging(),
      () => {
        target.style.removeProperty("cursor");
        target.style.removeProperty("touch-action");
      },
    ];
  }

  private teardownMinimapPointerInteractions(): void {
    if (this.minimapPointerCleanup.length === 0) {
      this.minimapDragPointerId = null;
      return;
    }
    this.minimapPointerCleanup.forEach((cleanup) => cleanup());
    this.minimapPointerCleanup = [];
    this.minimapDragPointerId = null;
  }

  private scheduleMinimapViewportSync(): void {
    if (this.disposed || this.minimapRenderFramePending) {
      return;
    }
    this.minimapRenderFramePending = true;
    window.requestAnimationFrame(() => {
      this.minimapRenderFramePending = false;
      if (!this.disposed) this.syncMinimapViewport();
    });
  }

  private resolveMainCoordinateFromMinimapEvent(
    event: MouseEvent | PointerEvent | WheelEvent
  ): [number, number] | null {
    if (!this.minimap) {
      return null;
    }
    const minimapView = this.minimap.getView();
    const minimapProjection = minimapView.getProjection();
    const minimapBounds = minimapProjection.getExtent();
    if (!minimapBounds) {
      return null;
    }
    const minimapCoordinate = this.minimap.getEventCoordinate(event);
    if (
      !Array.isArray(minimapCoordinate) ||
      minimapCoordinate.length < 2 ||
      !minimapCoordinate.every((value) => Number.isFinite(value))
    ) {
      return null;
    }
    const clampedCoordinate = this.clampCoordinateToBounds(
      minimapCoordinate as [number, number],
      this.getMinimapVisibleBounds(
        minimapBounds as [number, number, number, number]
      )
    );
    const mainProjection = this.map.getView().getProjection();
    const transformedCoordinate = this.minimapResolutionDescriptor
      ? this.viewAndLayersManager.reprojectPoint(
          clampedCoordinate,
          this.minimapResolutionDescriptor,
          this.viewAndLayersManager.currentViewState.resolutionDesciptor
        )
      : (transform(clampedCoordinate, minimapProjection, mainProjection) as [
          number,
          number
        ]);
    if (!transformedCoordinate.every((value) => Number.isFinite(value))) {
      return null;
    }
    return transformedCoordinate;
  }

  private recenterMainViewFromMinimapEvent(
    event: MouseEvent | PointerEvent | WheelEvent
  ): boolean {
    const nextCenter = this.resolveMainCoordinateFromMinimapEvent(event);
    if (!nextCenter) {
      return false;
    }
    this.map.getView().setCenter(nextCenter);
    return true;
  }

  private zoomMainViewFromMinimapEvent(event: WheelEvent): void {
    const mainView = this.map.getView();
    const nextCenter = this.resolveMainCoordinateFromMinimapEvent(event);
    const currentResolution = mainView.getResolution();
    if (!nextCenter || !Number.isFinite(currentResolution ?? NaN)) {
      return;
    }
    const resolutionRatio = event.deltaY > 0 ? 1.25 : 0.8;
    const minResolution = mainView.getMinResolution() ?? currentResolution ?? 1;
    const maxResolution = mainView.getMaxResolution() ?? currentResolution ?? 1;
    const nextResolution = Math.max(
      minResolution,
      Math.min(maxResolution, (currentResolution ?? 1) * resolutionRatio)
    );
    mainView.cancelAnimations();
    mainView.setCenter(nextCenter);
    mainView.setResolution(nextResolution);
  }

  private syncMinimapViewport(): void {
    if (!this.minimap || !this.minimapViewportFeature) {
      return;
    }
    const minimapTarget = this.minimap.getTargetElement();
    if (minimapTarget) {
      this.applyMinimapBackground(minimapTarget);
    }
    const minimapView = this.minimap.getView();
    const minimapProjection = minimapView.getProjection();
    const minimapProjectionExtent = minimapProjection.getExtent();
    if (!minimapProjectionExtent) {
      return;
    }
    const mainMapSize = this.map.getSize();
    if (!mainMapSize) {
      return;
    }
    const mainView = this.map.getView();
    const mainCenter = mainView.getCenter();
    const mainResolution = mainView.getResolution();
    if (
      !mainCenter ||
      mainCenter.length < 2 ||
      !mainCenter.every((value) => Number.isFinite(value)) ||
      mainResolution === undefined ||
      !Number.isFinite(mainResolution)
    ) {
      return;
    }
    const mainExtent = mainView.calculateExtent(mainMapSize);
    const transformedMainExtent = this.minimapResolutionDescriptor
      ? (() => {
          const a = this.viewAndLayersManager.reprojectPoint(
            [mainExtent[0], mainExtent[1]],
            this.viewAndLayersManager.currentViewState.resolutionDesciptor,
            this.minimapResolutionDescriptor!
          );
          const b = this.viewAndLayersManager.reprojectPoint(
            [mainExtent[2], mainExtent[3]],
            this.viewAndLayersManager.currentViewState.resolutionDesciptor,
            this.minimapResolutionDescriptor!
          );
          return [a[0], a[1], b[0], b[1]];
        })()
      : transformExtent(
          mainExtent,
          mainView.getProjection(),
          minimapProjection
        );
    if (!transformedMainExtent.every((value) => Number.isFinite(value))) {
      return;
    }
    // At base scale both corners can project into the same overview bin.
    const marker = [...transformedMainExtent];
    for (const axis of [0, 1]) {
      const low = minimapProjectionExtent[axis],
        high = minimapProjectionExtent[axis + 2];
      const size = Math.min(
        high - low,
        Math.max(
          7 * (minimapView.getResolution() ?? 1),
          marker[axis + 2] - marker[axis]
        )
      );
      const center = (marker[axis] + marker[axis + 2]) / 2;
      marker[axis] = Math.max(low, Math.min(high - size, center - size / 2));
      marker[axis + 2] = marker[axis] + size;
    }
    this.minimapViewportFeature.setGeometry(fromExtent(marker));
    this.minimap.render();
  }

  private applyMinimapBackground(target: HTMLElement): void {
    const color = useStyleStore().mapBackgroundColor.RGB;
    target.style.backgroundColor = color;
    target.style.overflow = "hidden";
  }

  private getMinimapVisibleBounds(
    bounds: [number, number, number, number]
  ): [number, number, number, number] {
    return bounds;
  }

  private clampCoordinateToBounds(
    coordinate: [number, number],
    bounds: [number, number, number, number]
  ): [number, number] {
    return [
      Math.max(bounds[0], Math.min(bounds[2], coordinate[0])),
      Math.max(bounds[1], Math.min(bounds[3], coordinate[1])),
    ];
  }

  private clampExtentToBounds(
    extent: [number, number, number, number],
    bounds: [number, number, number, number]
  ): [number, number, number, number] | null {
    // Intersect, never translate or inflate the viewport: its edges represent
    // actual visible coordinates even when the main map is panned off-map.
    const clipped: [number, number, number, number] = [
      Math.max(extent[0], bounds[0]),
      Math.max(extent[1], bounds[1]),
      Math.min(extent[2], bounds[2]),
      Math.min(extent[3], bounds[3]),
    ];
    return clipped[0] < clipped[2] && clipped[1] < clipped[3] ? clipped : null;
  }
}

export { ContactMapManager /*, type ContactMapManagerOptions*/ };
