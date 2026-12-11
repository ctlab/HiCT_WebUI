<template>
  <div class="track-signal-title" :class="'track-signal-title--' + orientation" :style="placement">
    <span class="track-signal-name" :title="name">{{ name }}</span>
    <button type="button" class="track-signal-range" :data-track-id="trackId"
      :title="description" :aria-label="`Range for ${name}: ${summary}`"
      @pointerdown.stop @dblclick.stop @click.stop="openRange">{{ visibleSummary }}</button>
    <span v-if="damageWarning" class="track-damage-warning" role="img"
      :aria-label="damageWarning" :title="damageWarning">
      <i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i>
    </span>
  </div>
</template>

<script setup lang="ts">
import { computed, type CSSProperties } from "vue";
import { formatSignal } from "@/app/core/format/formatSignal";
import type { SignalTrackRange, TrackOrientation } from "@/app/core/mapmanagers/LinearTrackManager";

const props = defineProps<{
  trackId: string;
  name: string;
  range: SignalTrackRange;
  orientation: TrackOrientation;
  placement: CSSProperties;
  damageWarning?: string;
}>();
const minimum = computed(() => formatSignal(props.range.min));
const maximum = computed(() => formatSignal(props.range.max));
const rangeDetails = computed(() => [
  props.range.logBase ? `log${props.range.logBase}` : "",
  props.range.fixed ? "fixed" : "auto",
].filter(Boolean));
const summary = computed(() => [`${minimum.value} – ${maximum.value}`, ...rangeDetails.value].join(" · "));
const visibleSummary = computed(() => props.orientation === "vertical"
  ? [...rangeDetails.value, `${maximum.value} – ${minimum.value}`].join(" · ")
  : summary.value);
const description = computed(() => `Displayed range: ${formatSignal(props.range.min)} to ${formatSignal(props.range.max)} (${
  props.range.fixed ? "fixed" : "automatic, visible area"
})`);

function openRange() {
  window.dispatchEvent(new CustomEvent("hict:open-track-manager", { detail: { rangeTrackId: props.trackId } }));
}
</script>

<style scoped>
.track-signal-title {
  position: absolute;
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  font: 600 11px/1.2 "HiCT Sans", sans-serif;
  color: var(--hict-ui-fg, #20252d);
  pointer-events: none;
}
.track-signal-title--horizontal { left: 6px; right: 28px; }
.track-signal-title--vertical {
  top: 25px;
  align-items: stretch;
  flex-direction: column;
  gap: 2px;
}
.track-signal-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.track-signal-range {
  flex-shrink: 0;
  align-self: flex-start;
  max-width: 100%;
  border: 1px solid var(--hict-ui-border, #e4e7ec);
  border-radius: 10px;
  padding: 0 5px;
  background: var(--bs-tertiary-bg, #f2f4f7);
  color: var(--bs-body-color);
  font: 500 10.5px/1.25 "HiCT Sans", sans-serif;
  white-space: nowrap;
  pointer-events: auto;
}
.track-signal-title--vertical .track-signal-range {
  white-space: normal;
  overflow-wrap: anywhere;
  align-self: flex-end;
  text-align: right;
}
.track-signal-range:hover, .track-signal-range:focus-visible {
  border-color: var(--hict-primary, #2563eb);
}
.track-damage-warning {
  flex-shrink: 0;
  color: var(--bs-warning-text-emphasis, #664d03);
  pointer-events: auto;
}
</style>
