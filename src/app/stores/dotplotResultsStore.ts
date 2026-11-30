import { defineStore } from "pinia";
import { ref, watch } from "vue";

const outlinesKey = "hict.ui.dotplot.outlines";

export const useDotplotResultsStore = defineStore("dotplotResults", () => {
  const dialogOpen = ref(false);
  const showOutlines = ref(localStorage.getItem(outlinesKey) !== "false");
  watch(showOutlines, (value) => localStorage.setItem(outlinesKey, String(value)));
  const layerOutlines = ref<Record<string, boolean>>({});
  function outlinesFor(key: string): boolean { return layerOutlines.value[key] ?? showOutlines.value; }
  function setLayerOutlines(key: string, value: boolean): void {
    layerOutlines.value = { ...layerOutlines.value, [key]: value };
  }
  return { dialogOpen, showOutlines, layerOutlines, outlinesFor, setLayerOutlines };
});
