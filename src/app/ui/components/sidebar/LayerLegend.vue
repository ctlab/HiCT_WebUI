<template>
  <div v-if="stack.legendVisible && visible.length" class="hict-legend" aria-label="Layer legend">
    <div v-for="layer in visible" :key="layer.id">
      <span class="tri">{{ layer.half === "UPPER" ? "◥" : layer.half === "LOWER" ? "◣" : "■" }}</span>
      <span class="sw" :style="{ background: layerSwatch(layer), opacity: layer.opacity }"></span>
      <span class="legend-name" :title="layer.displayName">{{ layer.displayName }} · {{ layerKind(layer) }}{{ layer.opacity === 1 ? "" : ` · ${Math.round(layer.opacity * 100)}%` }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useLayersStore } from "@/app/stores/layersStore";
import { layerKind, layerSwatch } from "./layerLabels";

const stack = useLayersStore();
const visible = computed(() => stack.layers.filter(layer => layer.visible && !layer.error));
</script>

<style scoped>
.hict-legend{position:absolute;top:72px;right:14px;z-index:5;background:rgba(255,255,255,.95);border:1px solid #d0d5dd;border-radius:8px;padding:6px 9px;font-size:12px;color:#344054;box-shadow:0 4px 14px rgba(15,23,38,.1);display:flex;flex-direction:column;gap:3px;pointer-events:none;max-width:min(270px,75%)}
.hict-legend div{display:flex;align-items:center;gap:6px;white-space:nowrap}
.hict-legend .tri{font-size:11px;width:12px;color:#475467}
.hict-legend .sw{width:11px;height:11px;flex-shrink:0;border-radius:2px}
.legend-name{max-width:100%;overflow:hidden;text-overflow:ellipsis}
</style>
