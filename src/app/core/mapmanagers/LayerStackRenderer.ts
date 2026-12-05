import TileLayer from "ol/layer/Tile";
import TileGrid from "ol/tilegrid/TileGrid";
import { equals } from "ol/array";
import type { Extent } from "ol/extent";
import type { FrameState } from "ol/Map";
import { getUid } from "ol/util";
import { useLayersStore, type DataLayer } from "@/app/stores/layersStore";
import { VersionedXYZContactMapSource } from "../VersionedXYZSource";
import type { HiCViewAndLayersManager } from "./HiCViewAndLayersManager";
import {
  buildSourceResolutionDescriptorSet,
  projectedOverlaySampleFactor,
  selectNearestResolution,
  selectProjectedPlotResolution,
  type LayerResolutionDescriptor,
  type SourceResolutionDescriptorSet,
} from "./resolutionModel";

class StackTile extends TileLayer<VersionedXYZContactMapSource> {
  private painted?: {
    element: HTMLElement;
    source: VersionedXYZContactMapSource;
    revision: number;
    pixels: number;
    projection: FrameState["viewState"]["projection"];
    view: number[];
    appearance: unknown[];
    tileUse: FrameState["usedTiles"][string];
    tileWant: FrameState["wantedTiles"][string];
  };

  public override render(frame: FrameState | null, target: HTMLElement): HTMLElement | null {
    const source = this.getSource();
    if (!frame || !source) return super.render(frame, target);
    const state = frame.layerStatesArray[frame.layerIndex];
    const { center, rotation, resolution, projection } = frame.viewState;
    const pixelRatio = source.backingPixelRatio(frame.pixelRatio, resolution);
    const oversampled = pixelRatio < frame.pixelRatio;
    const view = [...center, rotation, resolution, frame.pixelRatio, pixelRatio, ...frame.size];
    const appearance = [state.opacity, this.get("blend"), ...(state.extent ?? [])];
    const uid = getUid(source);
    const painted = this.painted;
    // Another layer can receive tiles and schedule a frame while this layer's
    // view and pixels are unchanged. Reuse its canvas and retain its queue input.
    if (painted?.source === source && painted.revision === source.getRevision() &&
        painted.pixels === source.loadedPixelRevision && painted.projection === projection &&
        equals(painted.view, view) && equals(painted.appearance, appearance)) {
      frame.usedTiles[uid] = painted.tileUse;
      frame.wantedTiles[uid] = painted.tileWant;
      return painted.element;
    }
    const paintFrame = oversampled ? { ...frame, pixelRatio } : frame;
    const element = super.render(paintFrame, target);
    frame.animate ||= paintFrame.animate;
    const canvas = element?.firstElementChild;
    if (canvas instanceof HTMLCanvasElement) {
      const interpolation = oversampled ? "pixelated" : "";
      if (canvas.style.imageRendering !== interpolation) canvas.style.imageRendering = interpolation;
    }
    this.painted = element ? {
      element, source, revision: source.getRevision(), pixels: source.loadedPixelRevision, projection, view, appearance,
      tileUse: frame.usedTiles[uid] ?? {}, tileWant: frame.wantedTiles[uid] ?? {},
    } : undefined;
    return element;
  }

  public override unrender(): void {
    this.painted = undefined;
    super.unrender();
  }
}

interface RenderedLayer {
  layer: StackTile;
  key: string;
  tileVersion: number;
  contentVersion: number;
}

interface RetainedTiles {
  layerId: string;
  source: VersionedXYZContactMapSource;
  bytes: number;
}

const RETAINED_TILE_BYTES = 32 * 1024 * 1024;

export class LayerStackRenderer {
  private readonly rendered = new Map<string, RenderedLayer>();
  private readonly resolutionSets = new Map<string, SourceResolutionDescriptorSet>();
  private readonly retained = new Map<string, RetainedTiles>();
  private retainedBytes = 0;

  constructor(private readonly manager: HiCViewAndLayersManager) {}

  private remove(id: string) {
    const entry = this.rendered.get(id);
    if (!entry) return;
    this.manager.mapManager.getMap().removeLayer(entry.layer);
    entry.layer.getSource()?.dispose();
    entry.layer.dispose();
    this.rendered.delete(id);
    this.clearRetained(id);
    this.manager.tileActivity.remove(id);
  }

  private retainedKey(layerId: string, key: string, version: number): string {
    return `${layerId}/${version}/${key}`;
  }

  private takeRetained(key: string): VersionedXYZContactMapSource | undefined {
    const entry = this.retained.get(key);
    if (!entry) return undefined;
    this.retained.delete(key);
    this.retainedBytes -= entry.bytes;
    if (!entry.source.readyCacheSize()) {
      entry.source.dispose();
      return undefined;
    }
    return entry.source;
  }

  private clearRetained(layerId: string): void {
    for (const [key, entry] of this.retained) {
      if (entry.layerId === layerId) this.takeRetained(key)?.dispose();
    }
  }

  private retain(layerId: string, key: string, version: number, source: VersionedXYZContactMapSource): void {
    const bytes = source.readyCacheSize();
    if (!bytes || bytes > RETAINED_TILE_BYTES) {
      source.dispose();
      return;
    }
    this.retained.set(this.retainedKey(layerId, key, version), { layerId, source, bytes });
    this.retainedBytes += bytes;
    for (const oldest of this.retained.keys()) {
      if (this.retainedBytes <= RETAINED_TILE_BYTES) break;
      this.takeRetained(oldest)?.dispose();
    }
  }

  public layerFor(id: string | undefined): StackTile | undefined {
    return id ? this.rendered.get(id)?.layer : undefined;
  }

  public pixelResolutionFor(id: string, bpResolution: number): number | undefined {
    return this.resolutionSets.get(id)?.resolutionToPixelResolution.get(bpResolution);
  }

  public visibleResolutionSets(): SourceResolutionDescriptorSet[] {
    const stack = useLayersStore();
    if (!stack.usesRegisteredRenderer) return [];
    return stack.layers.flatMap(layer => {
      const set = this.resolutionSets.get(layer.id);
      return layer.visible && !layer.error && set ? [set] : [];
    });
  }

  public dispose() {
    for (const id of this.rendered.keys()) this.remove(id);
    this.resolutionSets.clear();
  }

  public trackResolutionSets(layers: DataLayer[], baseBp: number) {
    const sets = this.resolutionSets;
    const current = new Set(layers.map((source) => source.id));
    for (const id of sets.keys()) {
      if (!current.has(id)) sets.delete(id);
    }
    for (const source of layers) {
      const compatibility = source.compatibility;
      if (source.assembly || source.kind === "COMPARISON" || !compatibility) continue;
      sets.set(source.id, buildSourceResolutionDescriptorSet("SECONDARY",
        compatibility.secondaryResolutions,
        compatibility.secondaryBinsByResolution,
        baseBp
      ));
    }
  }

  public sync(primary: LayerResolutionDescriptor, coordinateBaseBp: number, nativePrimary: LayerResolutionDescriptor,
              scope: Extent | undefined, assemblyOnly: boolean, reload = false): void {
    const state = useLayersStore();
    const map = this.manager.mapManager.getMap();
    const current = new Set(state.layers.map((source) => source.id));
    for (const id of this.rendered.keys()) {
      if (!current.has(id)) this.remove(id);
    }
    const resolution = map.getView().getResolution() ?? primary.pixelResolution;
    const primaryExtentSize = this.manager.imageSizes[nativePrimary.imageSizeIndex] * nativePrimary.pixelResolution;
    const baseDisplay = primary.displayGrid === "SEQUENCE_BP";
    for (const [index, layerState] of state.layers.entries()) {
      const existing = this.rendered.get(layerState.id);
      if (existing && (existing.tileVersion !== layerState.version || reload)) this.clearRetained(layerState.id);
      if (!state.usesRegisteredRenderer || !layerState.visible || layerState.error || (assemblyOnly && !layerState.assembly)) {
        if (existing?.layer.getVisible()) {
          existing.layer.setVisible(false);
          existing.layer.getSource()?.pauseLoading();
        }
        continue;
      }
      const set = this.resolutionSets.get(layerState.id);
      const sharedReference = layerState.compatibility?.sharedReference === true;
      const comparison = layerState.kind === "COMPARISON";
      const projected = sharedReference && !baseDisplay && !layerState.assembly;
      const sequence = baseDisplay && !comparison;
      const levels = set && this.manager.getEnabledResolutionTuples(set);
      const isPlot = layerState.kind === "DOTPLOT" || layerState.kind === "MODDOTPLOT";
      const native = !levels?.length ? nativePrimary : projected && isPlot
        ? selectProjectedPlotResolution(levels, resolution, nativePrimary.pixelResolution)
        : selectNearestResolution(levels, resolution);
      const size = sequence
        ? this.manager.mapManager.contigDimensionHolder.getSequenceDisplayLength() / coordinateBaseBp
        : projected || comparison || layerState.assembly
          ? primaryExtentSize : (set?.imageSizes[native.imageSizeIndex] ?? 0) * native.pixelResolution;
      const sampleFactor = projected ? projectedOverlaySampleFactor(nativePrimary, native, resolution) : 1;
      const edge = Math.ceil(this.manager.tileSize * (nativePrimary.bpResolution / native.bpResolution + 1) / sampleFactor) + 2;
      if (!(size > 0) || (projected && edge ** 2 > 32 * 1024 * 1024)) {
        if (existing?.layer.getVisible()) {
          existing.layer.setVisible(false);
          existing.layer.getSource()?.pauseLoading();
        }
        continue;
      }
      const pixelResolution = sequence ? 1 / coordinateBaseBp
        : projected || comparison ? nativePrimary.pixelResolution / sampleFactor : native.pixelResolution;
      const bpResolution = comparison ? nativePrimary.bpResolution : native.bpResolution;
      const tileVersion = layerState.version;
      const contentVersion = layerState.contentVersion ?? tileVersion;
      const key = [bpResolution, pixelResolution, size, this.manager.tileSize, layerState.half,
        projected ? nativePrimary.bpResolution : "", sampleFactor, sequence].join("/");
      let entry = existing;
      if (!entry) {
        const layer = new StackTile({
          visible: false,
          className: `ol-layer hict-data-layer-${layerState.id}`,
        });
        layer.set("layerId", layerState.id);
        let blendedContext: CanvasRenderingContext2D | undefined;
        layer.on("prerender", (event) => {
          const context = event.context;
          if (!(context instanceof CanvasRenderingContext2D)) return;
          const blend = layer.get("blend") as DataLayer["blend"];
          // OpenLayers places grid/opacity combinations on separate canvases.
          // CSS combines those canvases and the canvas setting handles shared drawing.
          const style = context.canvas.parentElement?.style;
          const cssMode = blend === "normal" ? "" : blend;
          if (style && style.mixBlendMode !== cssMode) style.mixBlendMode = cssMode;
          if (blend !== "normal") {
            blendedContext = context;
            context.save();
            context.globalCompositeOperation = blend;
          }
        });
        layer.on("postrender", () => {
          blendedContext?.restore();
          blendedContext = undefined;
        });
        entry = { layer, key: "", tileVersion, contentVersion };
        this.rendered.set(layerState.id, entry);
        map.addLayer(layer);
      }
      const layer = entry.layer;
      if (entry.key !== key) {
        const previous = layer.getSource();
        const retained = this.takeRetained(this.retainedKey(layerState.id, key, tileVersion));
        const tiles = retained ?? new VersionedXYZContactMapSource(this.manager, native.imageSizeIndex,
          bpResolution, layerState.assembly ? "PRIMARY" : "SECONDARY", {
            projection: this.manager.pixelProjection,
            tileGrid: new TileGrid({
              extent: [0, -size, size, 0],
              resolutions: [pixelResolution],
              tileSize: this.manager.tileSize,
            }),
            interpolate: false,
          }, projected ? { bpResolution: nativePrimary.bpResolution, sampleFactor } : undefined,
          sequence, { id: layerState.id, half: layerState.half });
        if (!retained) tiles.reloadWithVersion(tileVersion);
        layer.setSource(tiles);
        if (previous) {
          if (entry.tileVersion === tileVersion && !reload)
            this.retain(layerState.id, entry.key, tileVersion, previous);
          else
            previous.dispose();
        }
        entry.key = key;
        entry.tileVersion = tileVersion;
      } else if (entry.tileVersion !== tileVersion || reload) {
        if (reload && entry.tileVersion === tileVersion) layer.getSource()?.do_reload();
        else layer.getSource()?.reloadWithVersion(tileVersion, !reload && entry.contentVersion === contentVersion);
        entry.tileVersion = tileVersion;
      }
      layer.getSource()?.resumeLoading();
      layer.set("blend", layerState.blend);
      layer.set("bpResolution", bpResolution);
      layer.set("projectionKey", projected ? `${nativePrimary.bpResolution}/${bpResolution}/${sampleFactor}` : undefined);
      layer.set("pixelResolution", pixelResolution);
      layer.setZIndex(this.manager.layersZIndices.HIC_MAP_LAYER_Z_INDEX + state.layers.length - index);
      entry.contentVersion = contentVersion;
      layer.setOpacity(layerState.opacity);
      layer.setExtent(scope);
      layer.setVisible(true);
    }
  }
}
