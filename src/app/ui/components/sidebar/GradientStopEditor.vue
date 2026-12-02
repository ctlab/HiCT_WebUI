<template>
  <div data-visualization-gesture class="stop-editor" role="group" aria-label="Gradient stops">
    <div ref="rail" class="stop-rail" :style="{ background: gradient }">
      <button v-for="(stop, index) in stops" :key="index" type="button"
        role="slider" :aria-label="'Stop ' + (index + 1) + ' position'"
        :aria-valuemin="0" :aria-valuemax="100" :aria-valuenow="Math.round(stop.position * 100)"
        :style="{ left: stop.position * 100 + '%', background: stop.color.RGBA }"
        @pointerdown="start($event, index)" @pointermove="move" @pointerup="end"
        @pointercancel="cancel" @lostpointercapture="cancel" @keydown.esc.stop.prevent="cancelActive"
        @keydown.left.prevent="moveByKey(index, -.01)"
        @keydown.right.prevent="moveByKey(index, .01)"
        @contextmenu.prevent="remove(index)" @keydown.delete.prevent="remove(index)">
      </button>
    </div>
    <div class="stop-swatches">
      <span v-for="(stop, index) in stops" :key="index" class="stop-swatch"
        role="group" :aria-label="'Stop ' + (index + 1) + ' colour'"
        @contextmenu.prevent="remove(index)">
        <ColorPickerRectangle position="left" :get-default-color="() => stop.color"
          @on-color-changed="changeColor(index, $event)" />
      </span>
      <button type="button" class="btn btn-sm btn-outline-secondary" aria-label="Add stop"
        :disabled="stops.length >= 5" @click="add">
        <i class="bi bi-plus" aria-hidden="true"></i>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { VisualizationGesture } from "@/app/core/visualization/visualizationInteraction";
import { computed, ref } from "vue";
import type { ColorTranslator } from "colortranslator";
import { colorAtLayerStop } from "@/app/core/visualization/colormap/layerColorMaps";
import type { GradientStop } from "@/app/core/visualization/colormap/MultiStopGradient";
import ColorPickerRectangle from "./ColorPickerRectangle.vue";

const props = defineProps<{ stops: readonly GradientStop[] }>();
const emit = defineEmits<{
  update: [stops: GradientStop[]];
  "adjustment-start": [kind: VisualizationGesture];
  "adjustment-end": [kind: VisualizationGesture];
  "adjustment-cancel": [kind: VisualizationGesture];
}>();
const rail = ref<HTMLElement>();
const gradient = computed(() => `linear-gradient(to right, ${props.stops.map(
  ({ position, color }) => `${color.RGBA} ${position * 100}%`
).join(", ")})`);
let drag: { index: number; pointer: number } | undefined;

function moveStop(index: number, position: number) {
  const lower = index === 0 ? 0 : props.stops[index - 1].position + .001;
  const upper = index === props.stops.length - 1 ? 1 : props.stops[index + 1].position - .001;
  if (lower > upper) return;
  const clamped = Math.max(lower, Math.min(upper, position));
  if (clamped === props.stops[index].position) return;
  emit("update", props.stops.map((stop, i) => i === index ? { ...stop, position: clamped } : stop));
}

function start(event: PointerEvent, index: number) {
  if (event.button !== 0) return;
  drag = { index, pointer: event.pointerId };
  emit("adjustment-start", "pointer");
  const handle = event.currentTarget as HTMLElement;
  handle.focus({ preventScroll: true });
  handle.setPointerCapture(event.pointerId);
}
function move(event: PointerEvent) {
  if (drag?.pointer !== event.pointerId) return;
  const bounds = rail.value?.getBoundingClientRect();
  if (bounds?.width) moveStop(drag.index, (event.clientX - bounds.left) / bounds.width);
}
function end(event: PointerEvent) {
  if (drag?.pointer !== event.pointerId) return;
  drag = undefined;
  emit("adjustment-end", "pointer");
}
function cancel(event: PointerEvent) {
  if (drag?.pointer === event.pointerId) cancelActive();
}
function cancelActive() {
  const kind = drag ? "pointer" : "keyboard";
  drag = undefined;
  emit("adjustment-cancel", kind);
}
function moveByKey(index: number, delta: number) {
  emit("adjustment-start", "keyboard");
  moveStop(index, props.stops[index].position + delta);
  emit("adjustment-end", "keyboard");
}
function changeColor(index: number, color: ColorTranslator) {
  emit("update", props.stops.map((stop, i) => i === index ? { ...stop, color } : stop));
}
function remove(index: number) {
  if (props.stops.length > 2) emit("update", props.stops.filter((_, i) => i !== index));
}
function add() {
  if (props.stops.length >= 5) return;
  const bounds = [0, ...props.stops.map(stop => stop.position), 1];
  let largest = 0, position = 0.5;
  for (let i = 1; i < bounds.length; i++) {
    const gap = bounds[i] - bounds[i - 1];
    if (gap > largest) {
      largest = gap;
      position = bounds[i - 1] + gap / 2;
    }
  }
  const color = colorAtLayerStop(props.stops, position);
  emit("update", [...props.stops, { position, color }].sort((a, b) => a.position - b.position));
}
</script>

<style scoped>
.stop-editor { display: grid; gap: 10px; padding: 4px 8px; }
.stop-rail { position: relative; height: 9px; border: 1px solid #d0d5dd; border-radius: 5px; }
.stop-rail button { position: absolute; top: 50%; height: 15px; width: 12px; padding: 0;
  border: 1px solid #667085; border-radius: 3px; transform: translate(-50%, -50%); cursor: ew-resize; touch-action: none; }
.stop-swatches { display: flex; align-items: center; gap: 8px; }
.stop-swatch { display: inline-flex; }
</style>
