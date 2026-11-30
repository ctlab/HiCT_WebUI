import { defineStore } from "pinia";
import { computed, ref } from "vue";
import { useLayersStore } from "./layersStore";

export type MatrixPresentationMode = "single" | "overlay" | "split";
export type MatrixSourceName = "PRIMARY" | "SECONDARY";
export type MatrixHalfName = "upper" | "lower";

export const useMatrixViewStore = defineStore("matrixViewStore", () => {
  const presentationMode = ref<MatrixPresentationMode>("single");
  const horizontalFastaSource = ref<MatrixSourceName>("PRIMARY");
  const verticalFastaSource = ref<MatrixSourceName>("PRIMARY");
  const activeVisualizationSource = ref<MatrixSourceName>("PRIMARY");
  const activeVisualizationTargetId = ref<string | null>(null);
  const layersSwapped = ref(false);
  /** When true, colormap edits go to the active source in both triangles. */
  const halvesLinked = ref(true);
  const activeVisualizationHalf = ref<MatrixHalfName>("upper");
  const stack = useLayersStore();
  const selectedLegacySource = computed<MatrixSourceName>(() => {
    if (!stack.enabled || !stack.selected) return activeVisualizationSource.value;
    return stack.selected.assembly ? "PRIMARY" : "SECONDARY";
  });
  const legacyPresentationMode = computed<MatrixPresentationMode>(() => {
    if (!stack.enabled) return presentationMode.value;
    const visible = stack.layers.filter((layer) => layer.visible);
    if (visible.length < 2) return "single";
    return visible.some((layer) => layer.half !== "FULL") ? "split" : "overlay";
  });

  function updateLegacyPlacement() {
    if (!stack.enabled || !stack.assembly || !stack.firstNonAssembly) return;
    const split = presentationMode.value === "split";
    stack.update(stack.assembly.id, {
      half: split ? (layersSwapped.value ? "LOWER" : "UPPER") : "FULL",
    });
    stack.update(stack.firstNonAssembly.id, {
      half: split ? (layersSwapped.value ? "UPPER" : "LOWER") : "FULL",
      visible: presentationMode.value !== "single",
    });
  }


  function setPresentationMode(mode: MatrixPresentationMode) {
    presentationMode.value = mode;
    updateLegacyPlacement();
  }

  function setSelectionFastaSources(
    horizontal: MatrixSourceName,
    vertical: MatrixSourceName
  ) {
    horizontalFastaSource.value = horizontal;
    verticalFastaSource.value = vertical;
  }

  function setActiveVisualizationSource(source: MatrixSourceName) {
    activeVisualizationSource.value = source;
    const selected = source === "SECONDARY" ? stack.firstNonAssembly : stack.assembly;
    if (selected) stack.select(selected.id);
    activeVisualizationTargetId.value = null;
  }

  function setActiveVisualizationTarget(id: string | null) {
    activeVisualizationTargetId.value = id;
  }

  function setLayersSwapped(value: boolean) {
    layersSwapped.value = value;
    updateLegacyPlacement();
  }

  function setHalvesLinked(value: boolean) {
    halvesLinked.value = value;
  }

  function setActiveVisualizationHalf(half: MatrixHalfName) {
    activeVisualizationHalf.value = half;
  }

  function toggleLayersSwapped() {
    setLayersSwapped(!layersSwapped.value);
  }

  function reset() {
    presentationMode.value = "single";
    horizontalFastaSource.value = "PRIMARY";
    verticalFastaSource.value = "PRIMARY";
    activeVisualizationSource.value = "PRIMARY";
    activeVisualizationTargetId.value = null;
    layersSwapped.value = false;
    halvesLinked.value = true;
    activeVisualizationHalf.value = "upper";
  }

  return {
    presentationMode,
    legacyPresentationMode,
    horizontalFastaSource,
    verticalFastaSource,
    activeVisualizationSource,
    selectedLegacySource,
    activeVisualizationTargetId,
    layersSwapped,
    halvesLinked,
    activeVisualizationHalf,
    setPresentationMode,
    setSelectionFastaSources,
    setActiveVisualizationSource,
    setActiveVisualizationTarget,
    setLayersSwapped,
    setHalvesLinked,
    setActiveVisualizationHalf,
    toggleLayersSwapped,
    reset,
  };
});
