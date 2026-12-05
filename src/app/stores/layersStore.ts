import { defineStore } from "pinia";
import { computed, ref, shallowRef, watch } from "vue";
import type { SourceLayerResponse } from "@/app/core/net/api/RequestManager";
import type { LayerHalf } from "@/app/core/net/api/request";
import type VisualizationOptions from "@/app/core/visualization/VisualizationOptions";

export type LayerBlend = "normal" | "multiply" | "screen" | "darken" | "lighten";

export interface DataLayer extends SourceLayerResponse {
  serverHalf?: LayerHalf;
  visible: boolean;
  opacity: number;
  blend: LayerBlend;
}

export interface LayerLayout {
  selectedId: string | null;
  layers: Array<Pick<DataLayer, "id" | "visible" | "half" | "serverHalf" | "opacity" | "blend">>;
}

interface LegacyLayerLayout {
  presentationMode?: "single" | "overlay" | "split";
  activeVisualizationSource?: "PRIMARY" | "SECONDARY";
  layersSwapped?: boolean;
}

const blendModes: readonly LayerBlend[] = ["normal", "multiply", "screen", "darken", "lighten"];

export const useLayersStore = defineStore("layersStore", () => {
  const layers = shallowRef<DataLayer[]>([]);
  const selectedId = ref<string | null>(null);
  const enabled = ref(false);
  const legacyPipelineActive = ref(false);
  const pipelineRequest = ref(0);
  // Saved triangle graphs retain their shared colour controls on simple layouts.
  const usesRegisteredRenderer = computed(() => enabled.value
    && !(legacyPipelineActive.value && layers.value.length <= 2
      && layers.value.every(layer => layer.pipelineMode !== "CUSTOM")));
  const legendPreference = ref<boolean | null>(null);
  try {
    const saved = localStorage.getItem("hict.ui.layers.legend");
    if (saved === "true" || saved === "false") legendPreference.value = saved === "true";
  } catch {}
  const legendVisible = computed({
    get: () => legendPreference.value ?? layers.value.filter(layer => layer.visible && !layer.error).length > 1,
    set: value => { legendPreference.value = value; },
  });
  watch(legendPreference, value => {
    if (value === null) return;
    try { localStorage.setItem("hict.ui.layers.legend", String(value)); } catch {}
  });
  const visualization = shallowRef<Record<string, VisualizationOptions>>({});
  const selected = computed(() => layers.value.find((layer) => layer.id === selectedId.value));
  const assembly = computed(() => layers.value.find((layer) => layer.assembly));
  const firstNonAssemblyId = ref<string | null>(null);
  const firstNonAssembly = computed(() => layers.value.find((layer) => layer.id === firstNonAssemblyId.value));

  function reset() {
    layers.value = [];
    enabled.value = false;
    legacyPipelineActive.value = false;
    selectedId.value = null;
    firstNonAssemblyId.value = null;
    visualization.value = {};
  }

  function openLayerPipeline() {
    pipelineRequest.value += 1;
  }

  function select(id: string | null) {
    if (id === null || layers.value.some((layer) => layer.id === id)) selectedId.value = id;
  }

  function setSources(sources: SourceLayerResponse[], pendingHalf?: ReadonlyMap<string, unknown>) {
    firstNonAssemblyId.value = sources.find((layer) => !layer.assembly)?.id ?? null;
    const prior = new Map(layers.value.map((layer) => [layer.id, layer]));
    const current = new Map(sources.map((source) => [source.id, source]));
    const newLayers = sources.filter((source) => !prior.has(source.id)).reverse();
    const order = [...newLayers.map((source) => source.id),
      ...layers.value.map((layer) => layer.id).filter((id) => current.has(id))];
    layers.value = order.map((id) => {
      const source = current.get(id)!;
      const previous = prior.get(id);
      return {
        ...source,
        error: source.error ?? (!source.assembly && source.compatibility?.sharedReference === false
          ? "Different contigs than the assembly" : undefined),
        visible: previous?.visible ?? true,
        half: previous && (pendingHalf?.has(id) || previous.serverHalf === source.half) ? previous.half : source.half,
        serverHalf: source.half,
        opacity: previous?.opacity ?? 1,
        blend: previous?.blend ?? "normal",
      };
    });
    visualization.value = Object.fromEntries(
      Object.entries(visualization.value).filter(([id]) => current.has(id))
    );
    if (selectedId.value === null || !current.has(selectedId.value)) {
      selectedId.value = assembly.value?.id ?? layers.value[0]?.id ?? null;
    }
    if (layers.value.length > 2) enabled.value = true;
  }

  function update(id: string, changes: Partial<Pick<DataLayer, "visible" | "half" | "opacity" | "blend">>) {
    layers.value = layers.value.map((layer) => layer.id === id ? {
      ...layer,
      visible: changes.visible ?? layer.visible,
      half: changes.half ?? layer.half,
      opacity: Number.isFinite(changes.opacity) ? Math.min(1, Math.max(0, changes.opacity!)) : layer.opacity,
      blend: changes.blend && blendModes.includes(changes.blend) ? changes.blend : layer.blend,
    } : layer);
  }

  function setStyleRevisions(sources: SourceLayerResponse[]) {
    const updates = new Map(sources.map(source => [source.id, source]));
    layers.value = layers.value.map(layer => {
      const source = updates.get(layer.id);
      return source ? {
        ...layer,
        version: source.version,
        contentVersion: source.contentVersion,
        visualizationVersion: source.visualizationVersion,
        pipelineMode: source.pipelineMode,
        displayName: source.displayName,
        half: layer.serverHalf === source.half ? layer.half : source.half,
        serverHalf: source.half,
      } : layer;
    });
  }

  function setGenerationMetadata(sources: SourceLayerResponse[]) {
    const byId = new Map(sources.map(source => [source.id, source]));
    let changed = false;
    const updated = layers.value.map(layer => {
      const source = byId.get(layer.id);
      if (!source || source.path !== layer.path ||
          JSON.stringify(source.generation) === JSON.stringify(layer.generation)) return layer;
      changed = true;
      return { ...layer, generation: source.generation };
    });
    if (changed) layers.value = updated;
  }

  function reorder(ids: string[]) {
    const byId = new Map(layers.value.map((layer) => [layer.id, layer]));
    const ordered: DataLayer[] = [];
    for (const id of ids) {
      const layer = byId.get(id);
      if (!layer) continue;
      ordered.push(layer);
      byId.delete(id);
    }
    layers.value = [...ordered, ...byId.values()];
  }

  function setVisualization(id: string, options: VisualizationOptions) {
    if (layers.value.some((layer) => layer.id === id)) {
      visualization.value = { ...visualization.value, [id]: options };
    }
  }

  function capture(): LayerLayout | undefined {
    if (!enabled.value) return undefined;
    return {
      selectedId: selectedId.value,
      layers: layers.value.map(({ id, visible, half, serverHalf, opacity, blend }) => ({
        id, visible, half, serverHalf, opacity, blend,
      })),
    };
  }

  function restore(layout?: LayerLayout, legacy?: LegacyLayerLayout) {
    if (layout) {
      const byId = new Map(layout.layers.map((layer) => [layer.id, layer]));
      reorder(layout.layers.map((layer) => layer.id));
      layers.value = layers.value.map((layer) => {
        const state = byId.get(layer.id);
        if (!state) return layer;
        return {
          ...layer,
          visible: state.visible,
          half: state.serverHalf !== undefined && layer.serverHalf !== state.serverHalf ? layer.half : state.half,
          opacity: Math.min(1, Math.max(0, state.opacity)),
          blend: blendModes.includes(state.blend) ? state.blend : "normal",
        };
      });
      select(layout.selectedId);
      enabled.value = true;
      return;
    }
    const primary = assembly.value;
    const secondary = firstNonAssembly.value;
    if (!primary || !secondary || !legacy) return;
    const split = legacy.presentationMode === "split";
    update(primary.id, { half: split ? (legacy.layersSwapped ? "LOWER" : "UPPER") : "FULL" });
    update(secondary.id, {
      half: split ? (legacy.layersSwapped ? "UPPER" : "LOWER") : "FULL",
      visible: legacy.presentationMode !== "single",
    });
    select(legacy.activeVisualizationSource === "SECONDARY" ? secondary.id : primary.id);
  }

  return { pipelineRequest, openLayerPipeline,
    layers, selectedId, selected, assembly, firstNonAssembly, enabled, legacyPipelineActive, usesRegisteredRenderer,
    visualization, legendVisible,
    reset, select, setSources, setStyleRevisions, setGenerationMetadata, update, reorder, setVisualization, capture, restore,
  };
});
