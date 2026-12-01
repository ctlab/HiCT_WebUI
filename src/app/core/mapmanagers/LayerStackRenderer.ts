import TileLayer from "ol/layer/Tile";
import TileGrid from "ol/tilegrid/TileGrid";
import type { Extent } from "ol/extent";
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

type StackTile = TileLayer<VersionedXYZContactMapSource>;

interface RenderedLayer {
  layer: StackTile;
  key: string;
  tileVersion: number;
}

export class LayerStackRenderer {
  private readonly rendered = new Map<string, RenderedLayer>();
  private readonly resolutionSets = new Map<string, SourceResolutionDescriptorSet>();

  constructor(private readonly manager: HiCViewAndLayersManager) {}

  private remove(id: string) {
    const entry = this.rendered.get(id);
    if (!entry) return;
    this.manager.mapManager.getMap().removeLayer(entry.layer);
    entry.layer.getSource()?.dispose();
    entry.layer.dispose();
    this.rendered.delete(id);
    this.manager.tileActivity.remove(id);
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
        ? (this.manager.mapManager.contigDimensionHolder.prefix_sum_bp.at(-1) ?? 0) / coordinateBaseBp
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
      const key = [bpResolution, pixelResolution, size, this.manager.tileSize, layerState.half,
        projected ? nativePrimary.bpResolution : "", sampleFactor, sequence].join("/");
      let entry = existing;
      if (!entry) {
        const layer = new TileLayer<VersionedXYZContactMapSource>({
          visible: false,
          className: `ol-layer hict-data-layer-${layerState.id}`,
        });
        layer.set("layerId", layerState.id);
        layer.on("prerender", (event) => {
          const context = event.context;
          if (!(context instanceof CanvasRenderingContext2D)) return;
          const blend = layer.get("blend") as DataLayer["blend"];
          context.save();
          // OpenLayers places grid/opacity combinations on separate canvases.
          // CSS combines those canvases and the canvas setting handles shared drawing.
          context.globalCompositeOperation = blend === "normal" ? "source-over" : blend;
          if (context.canvas.parentElement) context.canvas.parentElement.style.mixBlendMode = blend;
        });
        layer.on("postrender", (event) => {
          if (event.context instanceof CanvasRenderingContext2D) event.context.restore();
        });
        entry = { layer, key: "", tileVersion };
        this.rendered.set(layerState.id, entry);
        map.addLayer(layer);
      }
      const layer = entry.layer;
      if (entry.key !== key) {
        const tiles = new VersionedXYZContactMapSource(this.manager, native.imageSizeIndex,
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
        tiles.reloadWithVersion(tileVersion);
        layer.getSource()?.dispose();
        layer.setSource(tiles);
        entry.key = key;
        entry.tileVersion = tileVersion;
      } else if (entry.tileVersion !== tileVersion || reload) {
        layer.getSource()?.do_reload();
        entry.tileVersion = tileVersion;
      }
      layer.getSource()?.resumeLoading();
      layer.set("blend", layerState.blend);
      layer.set("bpResolution", bpResolution);
      layer.set("projectionKey", projected ? `${nativePrimary.bpResolution}/${bpResolution}/${sampleFactor}` : undefined);
      layer.set("pixelResolution", pixelResolution);
      layer.setZIndex(this.manager.layersZIndices.HIC_MAP_LAYER_Z_INDEX + state.layers.length - index);
      layer.setOpacity(layerState.opacity);
      layer.setExtent(scope);
      layer.setVisible(true);
    }
  }
}
