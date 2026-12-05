<!--
 Copyright (c) 2021-2026 Aleksandr Serdiukov, Anton Zamyatin, Aleksandr Sinitsyn, Vitalii Dravgelis, Zakhar Lobanov, Nikita Zheleznov and Computer Technologies Laboratory ITMO University team.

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
 -->

<template>
  <div
    id="horizontal-igv-track-div"
    ref="trackHost"
    class="horizontal-track-canvas-host"
    :style="trackHostStyle"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="stopPointerDrag"
    @pointercancel="stopPointerDrag"
    @wheel.prevent="onWheelForward"
    @dblclick.prevent="onDoubleClickForward"
    @mousemove="onMouseMoveFeature"
    @mouseleave="onMouseLeaveFeature"
    @contextmenu.prevent="onContextMenu"
  >
    <canvas ref="trackCanvas"></canvas>
    <template v-for="(track, index) in axisTracks" :key="'range-' + track.trackId">
      <TrackSignalRange v-if="signalRanges[track.trackId]" :track-id="track.trackId"
        :damage-warning="props.mapManager?.linearTrackManager.getDamageWarning(track.trackId)"
        :name="track.name" :range="signalRanges[track.trackId]" orientation="horizontal"
        :placement="{ top: 'calc(' + laneBounds[index].start * 100 + '% + 3px)' }" />
    </template>
    <div
      v-for="(track, index) in axisTracks"
      :key="'scroll-' + track.trackId"
      class="track-scroll"
      :data-track-id="track.trackId"
      tabindex="0"
      role="region"
      :aria-label="track.name + ' feature rows'"
      :style="{
        top: laneBounds[index].start * 100 + '%',
        height: (laneBounds[index].end - laneBounds[index].start) * 100 + '%',
      }"
      @scroll="
        props.mapManager?.linearTrackManager.scrollTrack(
          'horizontal',
          track.trackId,
          ($event.currentTarget as HTMLElement).scrollTop
        )
      "
    >
      <div
        :style="{
          width: '1px',
          height: (scrollSizes[track.trackId] ?? 0) + 'px',
        }"
      ></div>
    </div>
    <button
      v-for="(track, index) in axisTracks"
      :key="track.trackId"
      type="button"
      class="track-close-button"
      :style="{
        top: `calc(${(laneBounds[index].start + laneBounds[index].end) * 50}% - 10px)`,
      }"
      :title="`Hide ${track.name} horizontally`"
      :aria-label="`Hide ${track.name} horizontally`"
      @pointerdown.stop
      @click.stop="hideTrack(track.trackId)"
    >
      <i class="bi bi-x"></i>
    </button>
    <TrackSearchNotice
      v-for="(track, index) in axisTracks"
      :key="'search-' + track.trackId"
      :map-manager="props.mapManager"
      :notice="props.mapManager?.linearTrackManager.getAnalysisWarning(track.trackId)"
      orientation="horizontal"
      :placement="{ top: `calc(${laneBounds[index].start * 100}% + 18px)` }"
    />
    <TrackLaneDivider
      v-for="(track, index) in axisTracks.slice(0, -1)"
      :key="'divider-' + track.trackId"
      orientation="horizontal"
      :label="`Resize ${track.name} and ${axisTracks[index + 1].name}`"
      :style="{ top: laneBounds[index].end * 100 + '%' }"
      :pair-size="pairSize(index)"
      :share="(laneBounds[index].end - laneBounds[index].start) / pairFraction(index)"
      @resize="resizeLanePair(index, $event)"
    />
    <div ref="statusOverlay" class="track-status-overlay"></div>
    <FloatingTrackTooltip
      :open="featureTooltipVisible"
      :passive="featureTooltipIsSignal"
      :x="featureTooltipPoint.x"
      :y="featureTooltipPoint.y"
      @enter="cancelTooltipHide"
      @leave="scheduleTooltipHide"
      @dismiss="hideFeatureTooltip"
    >
      <div class="feature-title">
        {{ featureTooltipTitle }}
      </div>
      <div class="feature-meta">
        {{ featureTooltipRange }}
      </div>
      <div v-if="featureTooltipSecondary" class="feature-meta">
        {{ featureTooltipSecondary }}
      </div>
      <div v-if="featureTooltipWarning" class="feature-meta">{{ featureTooltipWarning }}</div>
      <div
        v-for="attribute in featureTooltipAttributes"
        :key="attribute.key"
        class="feature-meta"
      >
        <span
          v-if="attribute.swatch"
          class="feature-color-swatch"
          :style="{ backgroundColor: attribute.swatch }"
        ></span>
        {{ attribute.key }}: {{ attribute.value }}
      </div>
    </FloatingTrackTooltip>
    <AxisContextMenu
      v-if="contextMenu"
      :items="contextMenu.items"
      :title="contextMenu.title"
      :x="contextMenu.x"
      :y="contextMenu.y"
      @close="contextMenu = null"
    />
  </div>
</template>

<script setup lang="ts">
import TrackLaneDivider from "./TrackLaneDivider.vue";
import TrackSignalRange from "./TrackSignalRange.vue";
import type { SignalTrackRange } from "@/app/core/mapmanagers/LinearTrackManager";
import TrackSearchNotice from "./TrackSearchNotice.vue";
import FloatingTrackTooltip from "./FloatingTrackTooltip.vue";
import AxisContextMenu from "../common/AxisContextMenu.vue";
import { buildTrackContextMenu } from "./trackContextMenu";
import type { ContextMenuItem } from "@/app/core/mapmanagers/contextMenuActions";
import type { ContactMapManager } from "@/app/core/mapmanagers/ContactMapManager";
import { useStyleStore } from "@/app/stores/styleStore";
import { useUiSettingsStore } from "@/app/stores/uiSettingsStore";
import { storeToRefs } from "pinia";
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";

const props = defineProps<{
  mapManager?: ContactMapManager;
}>();

const trackCanvas = ref<HTMLCanvasElement | null>(null);
const statusOverlay = ref<HTMLDivElement | null>(null);
const trackHost = ref<HTMLDivElement | null>(null);
const axisTracks = ref(
  props.mapManager?.linearTrackManager.getVisibleTracksForAxis("horizontal") ??
    []
);
const layoutRevision = ref(0);
const laneBounds = computed(() => {
  void layoutRevision.value;
  return props.mapManager?.linearTrackManager.getTrackLaneBounds(
    "horizontal",
    axisTracks.value.map((track) => track.trackId)
  ) ?? [];
});
const pairFraction = (index: number) =>
  laneBounds.value[index + 1].end - laneBounds.value[index].start;
const trackDepth = ref(0);
const pairSize = (index: number) => trackDepth.value * pairFraction(index);
function resizeLanePair(index: number, share: number) {
  props.mapManager?.linearTrackManager.resizeTrackLanePair(
    "horizontal", axisTracks.value[index].trackId, axisTracks.value[index + 1].trackId, share
  );
  layoutRevision.value++;
}
let unsubscribeRenderState: (() => void) | undefined;
let unsubscribeTrackList: (() => void) | undefined;
let draggingPointerId: number | null = null;
let dragStartClientX = 0;
let dragCenterX = 0;
const scrollSizes = ref<Record<string, number>>({});
const signalRanges = ref<Record<string, SignalTrackRange>>({});
let scroller: HTMLElement | null = null;
let crossStart = 0;
let scrollStart = 0;
let direction: "cross" | "axis" | null = null;
let pointerMoved = false;

const featureTooltipVisible = ref(false);
const featureTooltipIsSignal = ref(false);
const featureTooltipTitle = ref("");
const featureTooltipRange = ref("");
const featureTooltipSecondary = ref("");
const featureTooltipWarning = ref("");
const featureTooltipAttributes = ref<
  Array<{
    key: string;
    value: string;
    swatch?: string;
  }>
>([]);
const featureTooltipPoint = ref({ x: 0, y: 0 });
let tooltipHideTimer: number | undefined;
function cancelTooltipHide() {
  window.clearTimeout(tooltipHideTimer);
}
function scheduleTooltipHide() {
  cancelTooltipHide();
  tooltipHideTimer = window.setTimeout(hideFeatureTooltip, 150);
}

const styleStore = useStyleStore();
const uiSettingsStore = useUiSettingsStore();
const { mapBackgroundColor } = storeToRefs(styleStore);
const { inheritTrackBackgroundFromMap, trackBackgroundColor } =
  storeToRefs(uiSettingsStore);
const trackHostStyle = computed(() => ({
  background: inheritTrackBackgroundFromMap.value
    ? mapBackgroundColor.value.RGB
    : trackBackgroundColor.value,
}));

const bindCanvas = () => {
  props.mapManager?.linearTrackManager.registerCanvas(
    "horizontal",
    trackCanvas.value
  );
};

const bindSubscriptions = () => {
  unsubscribeRenderState?.();
  unsubscribeTrackList?.();
  signalRanges.value = {};
  axisTracks.value = props.mapManager?.linearTrackManager.getVisibleTracksForAxis("horizontal") ?? [];
  if (statusOverlay.value) {
    statusOverlay.value.textContent = props.mapManager
      ? "No tracks loaded"
      : "";
  }
  if (!props.mapManager) {
    return;
  }
  unsubscribeRenderState =
    props.mapManager.linearTrackManager.subscribeRenderState(
      "horizontal",
      (state) => {
        trackDepth.value = trackHost.value?.clientHeight ?? 0;
        if (state.scrollSizes) scrollSizes.value = state.scrollSizes;
        signalRanges.value = state.signalRanges ?? {};
        if (statusOverlay.value) {
          statusOverlay.value.textContent = state.statusMessage ?? "";
          statusOverlay.value.style.display = state.statusMessage
            ? "block"
            : "none";
        }
      }
    );
  unsubscribeTrackList = props.mapManager.linearTrackManager.subscribeTrackList(
    () => {
      axisTracks.value =
        props.mapManager?.linearTrackManager.getVisibleTracksForAxis(
          "horizontal"
        ) ?? [];
    }
  );
};

const hideTrack = (trackId: string) =>
  props.mapManager?.linearTrackManager.setTrackVisibleOnAxis(
    trackId,
    "horizontal",
    false
  );

const contextMenu = ref<{
  x: number;
  y: number;
  title: string;
  items: ContextMenuItem[];
} | null>(null);

const onContextMenu = (event: MouseEvent): void => {
  hideFeatureTooltip();
  const host = trackHost.value;
  if (!props.mapManager || !host) {
    return;
  }
  const rect = host.getBoundingClientRect();
  contextMenu.value = {
    x: event.clientX,
    y: event.clientY,
    ...buildTrackContextMenu(
      props.mapManager,
      "horizontal",
      event.clientX - rect.left,
      event.clientY - rect.top,
      hideTrack
    ),
  };
};

const hideFeatureTooltip = (): void => {
  cancelTooltipHide();
  featureTooltipVisible.value = false;
};

const onMouseMoveFeature = (event: MouseEvent): void => {
  cancelTooltipHide();
  if (
    !props.mapManager ||
    draggingPointerId !== null ||
    contextMenu.value ||
    (event.target as Element).closest(".track-lane-divider, .track-signal-range, .track-close-button")
  ) {
    hideFeatureTooltip();
    return;
  }
  const host = trackHost.value;
  if (!host) {
    hideFeatureTooltip();
    return;
  }
  const hit = props.mapManager.linearTrackManager.getTrackHoverAt(
    "horizontal",
    event.clientX - host.getBoundingClientRect().left,
    event.clientY - host.getBoundingClientRect().top
  );
  if (!hit) {
    hideFeatureTooltip();
    return;
  }
  featureTooltipPoint.value = { x: event.clientX, y: event.clientY };
  if (hit.kind === "damage") {
    featureTooltipIsSignal.value = true;
    featureTooltipTitle.value = hit.trackName;
    featureTooltipRange.value = hit.message;
    featureTooltipSecondary.value = "";
    featureTooltipWarning.value = "";
    featureTooltipAttributes.value = [];
    featureTooltipVisible.value = true;
    return;
  }
  featureTooltipIsSignal.value = hit.kind === "signal";
  featureTooltipTitle.value =
    hit.kind === "feature"
      ? hit.label ?? hit.featureType ?? hit.trackName
      : hit.trackName;
  featureTooltipRange.value = hit.kind === "signal"
    ? props.mapManager.linearTrackManager.formatSignalHover(hit)
    : formatHoverRange(hit);
  featureTooltipWarning.value = hit.kind === "feature" ? hit.attributes.analysisWarning ?? "" : "";
  const secondaryParts: string[] = [];
  if (hit.kind === "feature") {
    if (hit.featureType) {
      secondaryParts.push(hit.featureType);
    }
    if (hit.strand) {
      secondaryParts.push(`strand ${hit.strand}`);
    }
    secondaryParts.push(hit.trackName);
    featureTooltipAttributes.value = formatFeatureAttributes(hit.attributes).filter((attribute) => attribute.key !== "analysisWarning");
  } else {
    if (hit.count > 1) {
      const baseGrid = props.mapManager.viewAndLayersManager.isSequenceScale;
      secondaryParts.push(
        `${hit.count.toLocaleString()} ${
          baseGrid
            ? hit.samplingBpResolution
              ? "display bases"
              : "items"
            : "bins/items"
        }`
      );
    }
    if (hit.samplingBpResolution)
      secondaryParts.push(
        `Native weights: ${hit.samplingBpResolution} bp bins`
      );
    featureTooltipAttributes.value = [];
  }
  featureTooltipSecondary.value = secondaryParts.join(" | ");
  featureTooltipVisible.value = true;
};

const formatFeatureAttributes = (
  attributes: Record<string, string>
): Array<{ key: string; value: string; swatch?: string }> =>
  Object.entries(attributes)
    .filter(([key, value]) => key.trim().length > 0 && value.trim().length > 0)
    .slice(0, 12)
    .map(([key, value]) => ({
      key,
      value,
      swatch: key.toLowerCase() === "itemrgb" ? bedRgbToCss(value) : undefined,
    }));

const bedRgbToCss = (value: string): string | undefined => {
  const channels = value.split(",").map((part) => Number(part.trim()));
  if (
    channels.length !== 3 ||
    channels.some(
      (channel) => !Number.isInteger(channel) || channel < 0 || channel > 255
    )
  ) {
    return undefined;
  }
  return `rgb(${channels[0]}, ${channels[1]}, ${channels[2]})`;
};

const formatHoverRange = (hit: {
  startBp: number;
  endBp: number;
  startPx: number;
  endPx: number;
}): string => {
  if (props.mapManager?.viewAndLayersManager.isSequenceScale)
    return `Assembly ${(
      hit.startBp + 1
    ).toLocaleString()}-${hit.endBp.toLocaleString()} bp (1-based, inclusive)`;
  const bpRange = `${hit.startBp.toLocaleString()}-${hit.endBp.toLocaleString()} bp`;
  const binRange = `bins ${hit.startPx.toLocaleString()}-${hit.endPx.toLocaleString()}`;
  return `${bpRange} | ${binRange}`;
};

const onMouseLeaveFeature = (): void => {
  scheduleTooltipHide();
};

const onPointerDown = (event: PointerEvent): void => {
  if (!props.mapManager || event.button !== 0) {
    return;
  }
  const view = props.mapManager.getView();
  const center = view.getCenter();
  if (!center) {
    return;
  }
  direction = null;
  scroller = (event.target as Element).closest<HTMLElement>(".track-scroll");
  crossStart = event.clientY;
  scrollStart = scroller?.scrollTop ?? 0;
  draggingPointerId = event.pointerId;
  dragStartClientX = event.clientX;
  dragCenterX = center[0];
  pointerMoved = false;
  hideFeatureTooltip();
  trackHost.value?.setPointerCapture(event.pointerId);
  event.preventDefault();
};

const onPointerMove = (event: PointerEvent): void => {
  if (!props.mapManager || draggingPointerId !== event.pointerId) {
    return;
  }
  const view = props.mapManager.getView();
  const resolution = view.getResolution() ?? 1;
  const center = view.getCenter();
  if (!center) {
    return;
  }
  const dx = event.clientX - dragStartClientX;
  const crossDelta = event.clientY - crossStart;
  if (!direction && Math.max(Math.abs(crossDelta), Math.abs(dx)) > 2)
    direction = Math.abs(crossDelta) > Math.abs(dx) ? "cross" : "axis";
  if (!direction) return;
  pointerMoved = true;
  if (direction === "cross") {
    if (scroller) scroller.scrollTop = scrollStart - crossDelta;
    return;
  }
  view.setCenter([dragCenterX - dx * resolution, center[1]]);
  event.preventDefault();
};

const stopPointerDrag = (event: PointerEvent): void => {
  if (draggingPointerId !== event.pointerId) {
    return;
  }
  if (
    event.type === "pointerup" &&
    !pointerMoved &&
    props.mapManager &&
    trackHost.value
  ) {
    const rect = trackHost.value.getBoundingClientRect();
    const axisOffsetPx = event.clientX - rect.left;
    const crossOffsetPx = event.clientY - rect.top;
    props.mapManager.linearTrackManager.toggleFeatureSelectionAt(
      "horizontal",
      axisOffsetPx,
      crossOffsetPx
    );
  }
  draggingPointerId = null;
  pointerMoved = false;
  trackHost.value?.releasePointerCapture(event.pointerId);
};

const onWheelForward = (event: WheelEvent): void => {
  hideFeatureTooltip();
  const rows = (event.target as Element).closest<HTMLElement>(".track-scroll");
  if (uiSettingsStore.scrollTracksWithWheel && !event.ctrlKey && !event.metaKey) {
    if (rows) {
      const delta = event.deltaY;
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? rows.clientHeight : 1;
      rows.scrollTop += delta * unit;
    }
    return;
  }
  if (!props.mapManager || !trackHost.value) {
    return;
  }
  const viewport = props.mapManager.getMap().getViewport();
  const viewportRect = viewport.getBoundingClientRect();
  const hostRect = trackHost.value.getBoundingClientRect();
  const ratioX =
    hostRect.width > 0 ? (event.clientX - hostRect.left) / hostRect.width : 0.5;
  const clientX = viewportRect.left + viewportRect.width * ratioX;
  const clientY = viewportRect.top + viewportRect.height * 0.5;
  const forwarded = new WheelEvent("wheel", {
    deltaX: event.deltaX,
    deltaY: event.deltaY,
    deltaZ: event.deltaZ,
    deltaMode: event.deltaMode,
    clientX,
    clientY,
    bubbles: true,
    cancelable: true,
    ctrlKey: event.ctrlKey,
    altKey: event.altKey,
    shiftKey: event.shiftKey,
    metaKey: event.metaKey,
  });
  viewport.dispatchEvent(forwarded);
};

const onDoubleClickForward = (event: MouseEvent): void => {
  hideFeatureTooltip();
  if (!props.mapManager || !trackHost.value) {
    return;
  }
  const viewport = props.mapManager.getMap().getViewport();
  const viewportRect = viewport.getBoundingClientRect();
  const hostRect = trackHost.value.getBoundingClientRect();
  const ratioX =
    hostRect.width > 0 ? (event.clientX - hostRect.left) / hostRect.width : 0.5;
  const clientX = viewportRect.left + viewportRect.width * ratioX;
  const clientY = viewportRect.top + viewportRect.height * 0.5;
  const forwarded = new MouseEvent("dblclick", {
    clientX,
    clientY,
    button: 0,
    bubbles: true,
    cancelable: true,
    ctrlKey: event.ctrlKey,
    altKey: event.altKey,
    shiftKey: event.shiftKey,
    metaKey: event.metaKey,
  });
  viewport.dispatchEvent(forwarded);
};

onMounted(() => {
  bindCanvas();
  bindSubscriptions();
});

watch(
  () => props.mapManager,
  () => {
    hideFeatureTooltip();
    bindCanvas();
    bindSubscriptions();
  }
);

onBeforeUnmount(() => {
  props.mapManager?.linearTrackManager.registerCanvas("horizontal", null);
  unsubscribeRenderState?.();
  unsubscribeTrackList?.();
  hideFeatureTooltip();
});
</script>

<style scoped>
#horizontal-igv-track-div {
  position: relative;
  width: 100%;
  height: 100%;
  /* Draw the frame without shrinking/scaling the track's coordinate surface. */
  outline: 1px solid black;
  outline-offset: -1px;
  overflow: hidden;
  touch-action: none;
  cursor: grab;
}

#horizontal-igv-track-div:active {
  cursor: grabbing;
}

#horizontal-igv-track-div canvas {
  width: 100%;
  height: 100%;
  display: block;
}

.track-scroll {
  position: absolute;
  left: 0;
  right: 0;
  overflow-y: auto;
  overflow-x: hidden;
  scrollbar-width: thin;
  scrollbar-color: #98a2b3 #eaecf0;
}
.track-scroll::-webkit-scrollbar { width: 5px; }
.track-scroll::-webkit-scrollbar-thumb { background: #98a2b3; border-radius: 3px; }
.track-scroll::-webkit-scrollbar-track { background: #eaecf0; }
.track-scroll:focus-visible {
  outline: 2px solid #196ca6;
  outline-offset: -2px;
}
.track-chip-list {
  display: none;
}
.track-close-button {
  position: absolute;
  right: 3px;
  z-index: 12;
  width: 20px;
  height: 20px;
  padding: 0;
  border: 1px solid #adb5bd;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.9);
  color: #495057;
  line-height: 18px;
}
.track-close-button:hover {
  color: #b02a37;
  border-color: #b02a37;
}

.track-status-overlay {
  position: absolute;
  right: 8px;
  bottom: 8px;
  display: none;
  padding: 4px 8px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.86);
  color: rgba(55, 65, 81, 0.92);
  font-size: 11px;
  line-height: 1.2;
  pointer-events: none;
}

.feature-title {
  font-weight: 700;
  margin-bottom: 2px;
}

.feature-meta {
  opacity: 0.95;
}

.feature-color-swatch {
  display: inline-block;
  width: 0.75em;
  height: 0.75em;
  margin-right: 0.35em;
  border: 1px solid rgba(255, 255, 255, 0.65);
  vertical-align: -0.05em;
}
</style>
