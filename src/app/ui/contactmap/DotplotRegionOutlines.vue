<template>
  <svg v-if="outlined.length" class="dotplot-region-outlines" aria-hidden="true">
    <g v-for="item in outlined" :key="`${item.layerId}:${item.index}`" :data-layer="item.layerId" :data-region="item.index">
      <g v-for="(fragment, index) in item.fragments" :key="index" :data-fragment="index"
        :data-bounds="fragment.bounds.join(',')">
        <path v-for="(edge, side) in fragment.edges" :key="side" :d="edge.path" :stroke-dashoffset="edge.phase" />
      </g>
      <text :x="item.labelX" :y="item.labelY">{{ item.label }}</text>
    </g>
  </svg>
</template>

<script setup lang="ts">
import { shallowRef, watch } from "vue";
import { unByKey } from "ol/Observable";
import type { ContactMapManager } from "@/app/core/mapmanagers/ContactMapManager";
import type { DotplotRegion } from "@/app/core/net/api/RequestManager";
import { useLayersStore } from "@/app/stores/layersStore";
import { useDotplotResultsStore } from "@/app/stores/dotplotResultsStore";
import { formatDotplotSizes } from "@/app/core/sequence/dotplotResults";
import { formatLength } from "@/app/core/format/formatSignal";
import { clipSegment } from "@/app/core/mapmanagers/viewportVectorGeometry";
import type { Extent } from "ol/extent";

const props = defineProps<{ mapManager: ContactMapManager }>();
const stack = useLayersStore();
const preference = useDotplotResultsStore();
type LayerRegion = DotplotRegion & { layerId: string };
const regions = shallowRef<LayerRegion[]>([]);
type Fragment = { bounds: Extent; edges: { path: string; phase: number }[] };
type Outline = { index: number; layerId: string; fragments: Fragment[]; labelX: number; labelY: number; label: string };
const outlined = shallowRef<Outline[]>([]);
const api = props.mapManager.networkManager.requestManager;

watch(() => [stack.layers, api.history.applied?.session, api.history.applied?.revision,
  preference.showOutlines, preference.layerOutlines] as const, async ([sources], _, cleanup) => {
  let current = true;
  cleanup(() => { current = false; });
  const visible = sources.filter(layer => layer.visible && !layer.error && layer.opacity > 0 &&
    (layer.kind === "DOTPLOT" || layer.kind === "MODDOTPLOT") && preference.outlinesFor(layer.resultSetId ?? layer.id));
  if (!visible.length) {
    regions.value = [];
    return;
  }
  try {
    const sets = await api.listDotplotResults();
    if (current) regions.value = visible.flatMap(layer => {
      const result = sets.find(entry => entry.id === layer.resultSetId || entry.layerId === layer.id);
      return (result?.regions ?? []).map(region => ({ ...region, layerId: layer.id }));
    });
  } catch {
    if (current) regions.value = [];
  }
}, { immediate: true });

watch(regions, (values, _, cleanup) => {
  if (!values.length) {
    outlined.value = [];
    return;
  }
  const manager = props.mapManager;
  const map = manager.getMap();
  const layers = manager.viewAndLayersManager;
  const labels = values.map(region =>
    `Region ${region.index} · ${formatDotplotSizes(region.levels, formatLength)}`);
  const layerIds = [...new Set(values.map(region => region.layerId))];
  let previousView: unknown[] = [];
  function project(): void {
    const size = map.getSize();
    if (!size) return;
    const view = map.getView();
    const center = view.getCenter();
    if (!center) return;
    const display = layers.currentViewState.resolutionDesciptor;
    const resolutions = layerIds.map(id => layers.getDisplayedLayerResolution(id));
    const key = [size[0], size[1], center[0], center[1], view.getResolution(), view.getRotation(),
      display.bpResolution, display.pixelResolution, api.history.applied?.revision, ...resolutions];
    // A tile completion can redraw the map without moving any outline.
    if (key.every((value, index) => value === previousView[index])) return;
    previousView = key;
    const byLayer = new Map(layerIds.map((id, index) => [id, resolutions[index]]));
    const coordinate = (bp: number) => manager.contigDimensionHolder.getFractionalPxOfBp(bp, display.bpResolution) * display.pixelResolution;
    const viewport: Extent = [0, 0, size[0], size[1]];
    function axis(fragments: DotplotRegion["rowFragments"], vertical: boolean) {
      const index = vertical ? 1 : 0;
      const pixel = (bp: number) => map.getPixelFromCoordinate(vertical ? [0, -coordinate(bp)] : [coordinate(bp), 0])?.[index];
      return fragments.flatMap(({ start, end }) => {
        const a = pixel(start), b = pixel(end);
        return a !== undefined && b !== undefined && Number.isFinite(a) && Number.isFinite(b)
          && b > a && b > 0 && a < viewport[index + 2] ? [[a, b]] : [];
      });
    }
    outlined.value = values.flatMap((region, index) => {
      const resolution = byLayer.get(region.layerId);
      if (resolution === undefined) return [];
      const rows = axis(region.rowFragments, true);
      const columns = axis(region.columnFragments, false);
      const fragments: Fragment[] = [];
      let largest: Extent | undefined, area = 0;
      for (const [top, bottom] of rows) for (const [left, right] of columns) {
        const bounds: Extent = [Math.max(left, 0), Math.max(top, 0), Math.min(right, size[0]), Math.min(bottom, size[1])];
        const visibleArea = (bounds[2] - bounds[0]) * (bounds[3] - bounds[1]);
        if (visibleArea > area) { largest = bounds; area = visibleArea; }
        const corners = [[left, top], [right, top], [right, bottom], [left, bottom], [left, top]];
        let distance = 0;
        const edges = corners.slice(1).flatMap((end, side) => {
          const start = corners[side];
          const edge = clipSegment(start, end, viewport);
          const phase = ((distance + (edge?.skipped ?? 0)) % 8);
          distance += Math.hypot(end[0] - start[0], end[1] - start[1]);
          return edge ? [{ path: `M ${edge.start.join(" ")} L ${edge.end.join(" ")}`, phase }] : [];
        });
        fragments.push({ bounds, edges });
      }
      if (!largest) return [];
      const note = resolution < region.finest ? " · zoom out to see it" : "";
      const label = labels[index] + (region.split ? " · split by an edit" : "") + note;
      return [{ index: region.index, layerId: region.layerId, fragments, label,
        labelX: Math.max(4, Math.min(largest[0] + 5, size[0] - label.length * 7 - 4)),
        labelY: Math.min(size[1] - 4, Math.max(12, largest[1] + 14)) }];
    });
  }
  const listener = map.on("postrender", project);
  project();
  cleanup(() => unByKey(listener));
}, { immediate: true });
</script>

<style scoped>
.dotplot-region-outlines { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 4; overflow: hidden; pointer-events: none; }
path { fill: none; stroke: var(--hict-strand-minus); stroke-width: 1.5; stroke-dasharray: 5 3; }
text { font-family: system-ui, sans-serif; font-size: 11px; fill: var(--hict-surface-fg); stroke: var(--hict-ui-outline); stroke-width: 2.5; paint-order: stroke; }
</style>
