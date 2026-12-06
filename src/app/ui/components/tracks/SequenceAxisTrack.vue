<template>
  <canvas
    v-show="visible"
    ref="canvas"
    class="sequence-axis"
    :class="[axis, { dragging, selecting: selectOnDrag }]"
    :style="
      axis === 'horizontal'
        ? { height: `${stripSize}px` }
        : { width: `${stripSize}px` }
    "
    role="img"
    tabindex="0"
    aria-label="FASTA track (forward strand, optionally reverse complement below). Ctrl/Command-drag to select and measure bases; plain drag pans. Scroll or double-click to zoom. Shift-arrow selects bases; arrow keys pan; plus and minus zoom."
    @pointerdown="startPan"
    @pointermove="pan"
    @pointerup="endPan"
    @pointercancel="cancelGesture"
    @wheel.prevent="forwardNavigation"
    @dblclick.prevent="forwardNavigation"
    @keydown="navigateByKey"
    @mousemove="showBaseMetadata"
    @mouseleave="scheduleTooltipHide"
    @contextmenu.prevent="onContextMenu"
  />
  <div
    v-if="visible && measurementBounds"
    class="sequence-measurement-highlight"
    :style="measurementBounds"
    aria-hidden="true"
    data-html2canvas-ignore="true"
  ></div>
  <SequenceMeasurementCard
    v-if="measurement && mapManager"
    :key="`${measurement.startBp}:${measurement.endBp}:${measurement.reverse}`"
    :selection="measurement"
    :map-manager="mapManager"
    :supported="repeatSupported"
    :search-disabled-reason="searchDisabledReason"
    @clear="clearMeasurement"
    @find-matches="findMatches"
  />
  <SequenceSearchModal
    v-if="searchSequence && mapManager"
    :map-manager="mapManager"
    :initial-query="searchSequence"
    @dismissed="searchSequence = undefined"
  />
  <AxisContextMenu
    v-if="contextMenu"
    :items="contextMenu.items"
    :title="contextMenu.title"
    :x="contextMenu.x"
    :y="contextMenu.y"
    @close="contextMenu = null"
  />
  <FloatingTrackTooltip
    :open="!!hoverText"
    :x="hoverPoint.x"
    :y="hoverPoint.y"
    @enter="cancelTooltipHide"
    @leave="scheduleTooltipHide"
    @dismiss="clearBaseMetadata"
  >
    <strong>FASTA · {{ axis === "horizontal" ? "Columns" : "Rows" }}</strong>
    <div class="base-metadata">{{ hoverText }}</div>
  </FloatingTrackTooltip>
</template>
<script setup lang="ts">
import { sequenceLetterLayout } from "@/app/core/visualization/sequenceLetterMetrics";

import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, ref, watch } from "vue";
import {
  complementBase,
  sequenceStripSize,
  strandRows,
} from "@/app/core/visualization/sequenceStrands";
import { coordinateLowerBound } from "@/app/core/visualization/sequenceBoundaries";
import { unByKey } from "ol/Observable";
import type { EventsKey } from "ol/events";
import type { ContactMapManager } from "@/app/core/mapmanagers/ContactMapManager";
import { useNotificationCenterStore } from "@/app/stores/notificationCenterStore";
import { extractErrorMessage } from "@/app/core/net/api/errorMessage";
import axios from "axios";
import FloatingTrackTooltip from "./FloatingTrackTooltip.vue";
import AxisContextMenu from "../common/AxisContextMenu.vue";
import {
  copyText,
  formatLocus,
  type ContextMenuItem,
} from "@/app/core/mapmanagers/contextMenuActions";
import { useUiSettingsStore } from "@/app/stores/uiSettingsStore";
import { SequenceAnalysisRequest } from "@/app/core/net/api/SequenceAnalysisRequest";
import {
  measureBases,
  reverseComplement,
  type SequenceMeasurement,
} from "@/app/core/sequence/sequenceMeasurement";
import SequenceMeasurementCard from "./SequenceMeasurementCard.vue";
import { useEscDismissableDialog } from "@/app/ui/escapeDialogRegistry";
const SequenceSearchModal = defineAsyncComponent(
  () => import("../upper_ribbon/SequenceSearchModal.vue")
);
const props = defineProps<{
  mapManager?: ContactMapManager;
  axis: "horizontal" | "vertical";
}>();
const settings = useUiSettingsStore();
const stripSize = computed(() =>
  sequenceStripSize(settings.sequenceShowReverseStrand)
);
const hoverText = ref("");
const hoverPoint = ref({ x: 0, y: 0 });
const dragging = ref(false);
let drag: { pointer: number; client: number; center: number } | undefined;
let selectionDrag:
  | {
      pointer: number;
      anchor: number;
      reverse: boolean;
      bases: typeof renderedBases;
    }
  | undefined;
const selectOnDrag = ref(false),
  repeatSupported = ref(false);
const previewMeasurement = ref<SequenceMeasurement>();
const measurement = computed(() => {
  const selected =
    props.mapManager?.viewAndLayersManager.currentViewState.sequenceMeasurement;
  return selected?.axis === props.axis ? selected : undefined;
});
const searchSequence = ref<string>();
const searchDisabledReason = computed(() =>
  (measurement.value?.sequence.length ?? 0) < 7
    ? "Select at least 7 bases to find all matches."
    : undefined
);
function findMatches() {
  if (measurement.value && !searchDisabledReason.value)
    searchSequence.value = measurement.value.sequence;
}
const measurementBounds = ref<Record<string, string>>();
function clearMeasurement() {
  props.mapManager?.viewAndLayersManager.setSequenceMeasurement();
  previewMeasurement.value = undefined;
  updateMeasurementBounds();
}
function updateMeasurementBounds() {
  const selected = previewMeasurement.value ?? measurement.value,
    manager = props.mapManager;
  measurementBounds.value = undefined;
  if (!selected || !manager) return;
  const row = strandRows(settings.sequenceShowReverseStrand).find(
    (r) => r.strand === (selected.reverse ? "reverse" : "forward")
  );
  if (!row) return;
  const horizontal = props.axis === "horizontal",
    d = manager.viewAndLayersManager.currentViewState.resolutionDesciptor;
  const points = [selected.startBp, selected.endBp].map((bp) => {
    const p =
      manager.contigDimensionHolder.getFractionalPxOfBp(bp, d.bpResolution) *
      d.pixelResolution;
    return manager
      .getMap()
      .getPixelFromCoordinate(horizontal ? [p, 0] : [0, -p])[
      horizontal ? 0 : 1
    ];
  });
  const length = manager.getMap().getSize()?.[horizontal ? 0 : 1] ?? 0;
  const start = Math.max(0, points[0]),
    end = Math.min(length, points[1]);
  if (!(end > start)) return;
  measurementBounds.value = {
    left: `${horizontal ? start : row.start}px`,
    top: `${horizontal ? row.start : start}px`,
    width: `${horizontal ? end - start : row.end - row.start}px`,
    height: `${horizontal ? row.end - row.start : end - start}px`,
  };
}
watch(
  [measurement, () => settings.sequenceShowReverseStrand],
  updateMeasurementBounds
);
function cancelGesture() {
  const pointer = selectionDrag?.pointer ?? drag?.pointer;
  if (pointer !== undefined && canvas.value?.hasPointerCapture(pointer))
    canvas.value.releasePointerCapture(pointer);
  selectionDrag = undefined;
  drag = undefined;
  dragging.value = false;
  previewMeasurement.value = undefined;
  updateMeasurementBounds();
}
useEscDismissableDialog({
  priority: 1000,
  isOpen: () => !!selectionDrag,
  requestClose: cancelGesture,
});
let tooltipHideTimer: number | undefined;
let defaultGap: number | undefined;
let disposed = false;
function cancelTooltipHide() {
  window.clearTimeout(tooltipHideTimer);
}
function scheduleTooltipHide() {
  cancelTooltipHide();
  tooltipHideTimer = window.setTimeout(clearBaseMetadata, 150);
}
function startPan(event: PointerEvent) {
  const manager = props.mapManager;
  if (!manager || manager.isExporting || event.button !== 0) return;
  if (
    selectOnDrag.value ||
    ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey)
  ) {
    const located = locateBase(event);
    if (!located?.base) return;
    manager.viewAndLayersManager.setSequenceMeasurement();
    selectionDrag = {
      pointer: event.pointerId,
      anchor: located.base.bp,
      reverse: located.onReverse,
      bases: renderedBases.slice(),
    };
    previewMeasurement.value = measureBases(
      selectionDrag.bases,
      located.base.bp,
      located.base.bp,
      props.axis,
      located.onReverse
    );
    dragging.value = true;
    clearBaseMetadata();
    canvas.value?.setPointerCapture(event.pointerId);
    canvas.value?.focus({ preventScroll: true });
    updateMeasurementBounds();
    event.preventDefault();
    return;
  }
  const center = manager.getView().getCenter();
  if (!center) return;
  const horizontal = props.axis === "horizontal";
  drag = {
    pointer: event.pointerId,
    client: horizontal ? event.clientX : event.clientY,
    center: center[horizontal ? 0 : 1],
  };
  dragging.value = true;
  clearBaseMetadata();
  canvas.value?.setPointerCapture(event.pointerId);
  canvas.value?.focus({ preventScroll: true });
  event.preventDefault();
}
function pan(event: PointerEvent) {
  const manager = props.mapManager;
  if (
    selectionDrag?.pointer === event.pointerId &&
    manager &&
    !manager.isExporting
  ) {
    const base = locateBase(event, true)?.base;
    if (base)
      previewMeasurement.value = measureBases(
        selectionDrag.bases,
        selectionDrag.anchor,
        base.bp,
        props.axis,
        selectionDrag.reverse
      );
    updateMeasurementBounds();
    event.preventDefault();
    return;
  }
  if (!manager || manager.isExporting || drag?.pointer !== event.pointerId)
    return;
  const view = manager.getView(),
    center = view.getCenter()?.slice();
  if (!center) return;
  const horizontal = props.axis === "horizontal";
  const delta = (horizontal ? event.clientX : event.clientY) - drag.client;
  center[horizontal ? 0 : 1] =
    drag.center + delta * (view.getResolution() ?? 1) * (horizontal ? -1 : 1);
  view.setCenter(center);
  event.preventDefault();
}
function endPan(event: PointerEvent) {
  if (selectionDrag?.pointer === event.pointerId) {
    if (props.mapManager && !props.mapManager.isExporting)
      props.mapManager.viewAndLayersManager.setSequenceMeasurement(
        previewMeasurement.value
      );
    cancelGesture();
    return;
  }
  if (event.pointerId !== drag?.pointer) return;
  if (canvas.value?.hasPointerCapture(event.pointerId))
    canvas.value.releasePointerCapture(event.pointerId);
  drag = undefined;
  dragging.value = false;
}
function forwardNavigation(event: WheelEvent | MouseEvent) {
  const manager = props.mapManager,
    target = canvas.value;
  if (!manager || manager.isExporting || !target) return;
  cancelGesture();
  clearBaseMetadata();
  const viewport = manager.getMap().getViewport(),
    mapRect = viewport.getBoundingClientRect(),
    rect = target.getBoundingClientRect();
  const horizontal = props.axis === "horizontal";
  const ratio = horizontal
    ? (event.clientX - rect.left) / rect.width
    : (event.clientY - rect.top) / rect.height;
  const init = {
    clientX: mapRect.left + mapRect.width * (horizontal ? ratio : 0.5),
    clientY: mapRect.top + mapRect.height * (horizontal ? 0.5 : ratio),
    bubbles: true,
    cancelable: true,
    ctrlKey: event.ctrlKey,
    shiftKey: event.shiftKey,
    altKey: event.altKey,
    metaKey: event.metaKey,
  };
  viewport.dispatchEvent(
    event instanceof WheelEvent
      ? new WheelEvent("wheel", {
          ...init,
          deltaX: event.deltaX,
          deltaY: event.deltaY,
          deltaZ: event.deltaZ,
          deltaMode: event.deltaMode,
        })
      : new MouseEvent("dblclick", init)
  );
}
function navigateByKey(event: KeyboardEvent) {
  const manager = props.mapManager,
    target = canvas.value;
  if (!manager || manager.isExporting || !target) return;
  const horizontal = props.axis === "horizontal",
    axis = horizontal ? 0 : 1;
  const direction =
    event.key === (horizontal ? "ArrowLeft" : "ArrowUp")
      ? -1
      : event.key === (horizontal ? "ArrowRight" : "ArrowDown")
      ? 1
      : 0;
  if (direction) {
    if (event.shiftKey && renderedBases.length) {
      const selected = measurement.value;
      const anchor = selected
        ? direction > 0
          ? selected.startBp
          : selected.endBp - 1
        : renderedBases[0].bp;
      const focus = selected
        ? direction > 0
          ? selected.endBp
          : selected.startBp - 1
        : anchor;
      const next = measureBases(
        renderedBases,
        anchor,
        focus,
        props.axis,
        selected?.reverse ?? false
      );
      if (next) manager.viewAndLayersManager.setSequenceMeasurement(next);
      event.preventDefault();
      return;
    }
    const view = manager.getView(),
      center = view.getCenter()?.slice();
    if (!center) return;
    center[axis] +=
      direction *
      (horizontal ? 1 : -1) *
      (view.getResolution() ?? 1) *
      (event.shiftKey ? 128 : 32);
    view.setCenter(center);
    event.preventDefault();
  } else if (["+", "=", "-"].includes(event.key)) {
    const rect = target.getBoundingClientRect();
    forwardNavigation(
      new WheelEvent("wheel", {
        clientX: rect.left + rect.width / 2,
        clientY: rect.top + rect.height / 2,
        deltaY: event.key === "-" ? 100 : -100,
      })
    );
    event.preventDefault();
  }
}
async function refreshGapSetting() {
  const manager = props.mapManager;
  if (!manager) return;
  try {
    const { data } = await manager.networkManager.requestManager.sendRequest(
      new SequenceAnalysisRequest("/sequence/settings", {})
    );
    if (disposed || manager !== props.mapManager || manager.isDisposed) return;
    defaultGap = Number.isFinite(data.gapLengthBp)
      ? data.gapLengthBp
      : undefined;
    repeatSupported.value = data.repeatPeriod === true;
    schedule();
  } catch {
    /* The actual FASTA request reports connection failures; do not duplicate notifications. */
  }
}
watch(() => settings.sequenceGapLengthBp, refreshGapSetting);
watch(
  () => settings.sequenceShowReverseStrand,
  () => schedule()
);

const emit = defineEmits<{ (event: "presence", value: boolean): void }>();
const canvas = ref<HTMLCanvasElement>();
const visible = ref(false);
const notifications = useNotificationCenterStore();
let lastFailure = "";
let listeners: EventsKey[] = [],
  unsubscribers: (() => void)[] = [],
  timer: number | undefined,
  generation = 0;
type Region = Awaited<
  ReturnType<
    ContactMapManager["networkManager"]["requestManager"]["querySequenceRegion"]
  >
>;
let cached:
  | { key: string; start: number; end: number; response: Region[] }
  | undefined;
let renderedBoundaries: { screen: number; label: string }[] = [];
let renderedBases: {
  screen: number;
  label: string;
  reverseLabel: string;
  bp: number;
  base: string;
}[] = [];
let renderedRows = strandRows(false);
function clearBaseMetadata() {
  cancelTooltipHide();
  hoverText.value = "";
}
function locateBase(event: MouseEvent, clamp = false) {
  const target = canvas.value;
  if (!target) return undefined;
  const box = target.getBoundingClientRect();
  const position =
    props.axis === "horizontal"
      ? event.clientX - box.left
      : event.clientY - box.top;
  const cross =
    props.axis === "horizontal"
      ? event.clientY - box.top
      : event.clientX - box.left;
  const reverseRow = renderedRows.find((row) => row.strand === "reverse");
  const onReverse = !!reverseRow && cross >= reverseRow.start;
  let closest: typeof renderedBases[number] | undefined;
  for (const base of renderedBases)
    if (
      !closest ||
      Math.abs(base.screen - position) < Math.abs(closest.screen - position)
    )
      closest = base;
  const boundary = renderedBoundaries.find(
    (b) => Math.abs(b.screen - position) <= 4
  );
  const base =
    closest &&
    (clamp ||
      Math.abs(closest.screen - position) <=
        Math.max(
          10,
          Math.abs(
            (renderedBases[1]?.screen ?? closest.screen) -
              renderedBases[0].screen
          ) / 2
        ))
      ? closest
      : undefined;
  return { boundary, base, onReverse };
}
function showBaseMetadata(event: MouseEvent) {
  if (!canvas.value || dragging.value || contextMenu.value) return;
  cancelTooltipHide();
  const located = locateBase(event);
  if (!located) return;
  const { boundary, base, onReverse } = located;
  hoverPoint.value = { x: event.clientX, y: event.clientY };
  if (boundary) hoverText.value = boundary.label;
  else if (base)
    hoverText.value =
      (onReverse ? base.reverseLabel : base.label) +
      "\nCtrl/⌘-drag to select bases and measure a repeat period.";
  else clearBaseMetadata();
}
const contextMenu = ref<{
  x: number;
  y: number;
  title: string;
  items: ContextMenuItem[];
} | null>(null);
function onContextMenu(event: MouseEvent) {
  clearBaseMetadata();
  const manager = props.mapManager;
  if (!manager || !canvas.value) return;
  const base = locateBase(event)?.base;
  const sequence = renderedBases.map((entry) => entry.base).join("");
  const showing = settings.sequenceShowReverseStrand;
  const selected = measurement.value;
  const selectionItems: ContextMenuItem[] = selected ? [
    {
      label: "Copy selected sequence",
      run: () => void copyText(selected.sequence, "Selected sequence"),
    },
    {
      label: "Copy reverse complement",
      run: () => void copyText(reverseComplement(selected.sequence), "Reverse complement"),
    },
    {
      label: "Find all matches…",
      disabled: !!searchDisabledReason.value,
      title: searchDisabledReason.value,
      run: findMatches,
    },
  ] : [];
  contextMenu.value = {
    x: event.clientX,
    y: event.clientY,
    title: `FASTA · ${props.axis === "horizontal" ? "Columns" : "Rows"}`,
    items: [
      ...selectionItems,
      {
        label: selectOnDrag.value ? "Drag to pan" : "Drag to select bases",
        run: () => {
          selectOnDrag.value = !selectOnDrag.value;
        },
      },
      {
        label: "Copy position",
        disabled: !base,
        run: () => {
          if (!base) return;
          const locus = manager
            .getContigDimensionHolder()
            .getContigLocusByBp(base.bp);
          void copyText(
            formatLocus(locus.contigName, locus.inContigBp + 1),
            "Position"
          );
        },
      },
      {
        label: "Copy visible sequence",
        disabled: sequence.length === 0,
        run: () => void copyText(sequence, "Visible sequence"),
      },
      {
        label: showing ? "Hide reverse strand" : "Show reverse strand",
        run: () => {
          settings.sequenceShowReverseStrand = !showing;
        },
      },
    ],
  };
}
// The one sequence request in flight, with the range it covers. Later renders whose viewport is
// still inside that range wait for it instead of aborting it and starting over.
let inFlight:
  | {
      key: string;
      start: number;
      end: number;
      controller: AbortController;
      promise: Promise<Region[]>;
    }
  | undefined;
let sequenceEpoch = 0;
function abortInFlight() {
  inFlight?.controller.abort();
  inFlight = undefined;
}
/**
 * The assembly or the linked FASTA changed. Whatever was fetched or drawn describes the old
 * state, so drop it, cancel the stale read and repaint at the same viewport.
 */
function onSequenceInvalidated() {
  if (disposed) return;
  ++sequenceEpoch;
  ++generation;
  window.clearTimeout(timer);
  cancelGesture();
  clearMeasurement();
  contextMenu.value = null;
  cached = undefined;
  abortInFlight();
  renderedBases = [];
  renderedBoundaries = [];
  clearSequencePaint();
  lastFailure = "";
  schedule();
}
function clearSequencePaint() {
  const target = canvas.value;
  if (!target) return;
  delete target.dataset.bases;
  delete target.dataset.firstBp;
  delete target.dataset.sequenceRevision;
  const context = target.getContext("2d");
  if (!context) return;
  context.save();
  context.resetTransform();
  context.clearRect(0, 0, target.width, target.height);
  context.restore();
}
let frame: number | undefined;
function cancelScheduledFrame() {
  if (frame !== undefined) window.cancelAnimationFrame(frame);
  frame = undefined;
}
let unregisterExportRenderer: (() => void) | undefined;
const colors: Record<string, string> = {
  A: "#16823b",
  C: "#1769c2",
  G: "#996600",
  T: "#c52a30",
};
function setVisible(value: boolean) {
  if (visible.value === value) return;
  visible.value = value;
  emit("presence", value);
}
// Letters appear once a base is wide enough for its widest glyph and stay until it is clearly
// too narrow, so a zoom that hovers at the limit does not make the strip flicker.
let lettersShown = false;
/** Many events (center, resolution, moveend) fire per frame: coalesce them into one render pass. */
function schedule() {
  if (disposed || frame !== undefined || props.mapManager?.isExporting) return;
  if (selectionDrag) cancelGesture();
  updateMeasurementBounds();
  frame = window.requestAnimationFrame(() => {
    frame = undefined;
    renderScheduled();
  });
}
function renderScheduled() {
  if (disposed || props.mapManager?.isExporting) return;
  ++generation;
  renderedBases = [];
  clearBaseMetadata();
  window.clearTimeout(timer);
  void render(generation, false);
  timer = window.setTimeout(() => void render(generation), 80);
}
/** The map repaints constantly; only a resized strip needs a new render. */
function onRenderComplete() {
  const target = canvas.value;
  if (!target || !visible.value) return;
  const ratio = window.devicePixelRatio || 1;
  if (target.width !== Math.round(target.clientWidth * ratio) ||
      target.height !== Math.round(target.clientHeight * ratio)) schedule();
}
let resizeObserver: ResizeObserver | undefined;
watch(canvas, target => {
  resizeObserver?.disconnect();
  if (target && typeof ResizeObserver !== "undefined") {
    resizeObserver = new ResizeObserver(onRenderComplete);
    resizeObserver.observe(target);
  }
});
/** Pin a reading-direction arrow to the leading edge of each strand row. */
function drawStrandMarkers(
  context: CanvasRenderingContext2D,
  rows: ReturnType<typeof strandRows>,
  horizontal: boolean,
  length: number
) {
  context.save();
  context.font = "bold 13px 'HiCT Sans', sans-serif";
  for (const row of rows) {
    const glyph =
      row.strand === "forward"
        ? horizontal
          ? "→"
          : "↓"
        : horizontal
        ? "←"
        : "↑";
    const x = horizontal ? 1 : row.start + 1;
    const y = horizontal ? row.start + 1 : 1;
    const w = horizontal ? 18 : row.end - row.start - 2;
    const h = horizontal ? row.end - row.start - 2 : 18;
    context.fillStyle =
      row.strand === "forward"
        ? "rgba(226,232,240,0.95)"
        : "rgba(30,41,59,0.9)";
    context.fillRect(x, y, w, h);
    context.fillStyle = row.strand === "forward" ? "#0f172a" : "#f8fafc";
    context.fillText(glyph, x + w / 2, y + h / 2);
  }
  if (horizontal) {
    context.strokeStyle = "#e2e8f0";
    context.beginPath();
    context.moveTo(0, rows[0].end);
    context.lineTo(length, rows[0].end);
    context.stroke();
  } else {
    context.strokeStyle = "#e2e8f0";
    context.beginPath();
    context.moveTo(rows[0].end, 0);
    context.lineTo(rows[0].end, length);
    context.stroke();
  }
  context.restore();
}
async function render(id: number, allowFetch = true) {
  const manager = props.mapManager,
    target = canvas.value;
  if (!manager || manager.isDisposed || !target) return;
  const map = manager.getMap(),
    view = manager.getView();
  const descriptor =
    manager.viewAndLayersManager.currentViewState.resolutionDesciptor;
  const scale = descriptor.pixelResolution,
    resolution = descriptor.bpResolution;
  const screenResolution = view.getResolution();
  const layout = sequenceLetterLayout(screenResolution ? scale / (screenResolution * resolution) : 0, lettersShown);
  if (
    !manager.networkManager.requestManager.hasLinkedFasta ||
    !layout.show
  ) {
    lettersShown = false;
    setVisible(false);
    return;
  }
  lettersShown = true;
  const horizontal = props.axis === "horizontal",
    extent = view.calculateExtent(map.getSize());
  const bounds =
    manager.viewAndLayersManager.getActiveMapPixelBounds(resolution);
  const first = Math.max(
    horizontal ? bounds.colStartPx : bounds.rowStartPx,
    (horizontal ? extent[0] : -extent[3]) / scale
  );
  const last = Math.min(
    horizontal ? bounds.colEndPx : bounds.rowEndPx,
    (horizontal ? extent[2] : -extent[1]) / scale
  );
  const holder = manager.getContigDimensionHolder();
  const start = Math.floor(holder.getFractionalBpOfPx(first, resolution));
  const end = Math.ceil(holder.getFractionalBpOfPx(last, resolution, "end"));
  const compact = descriptor.displayGrid === "SEQUENCE_BP";
  const queryStart = compact ? Math.floor(first) : start;
  const queryEnd = compact ? Math.ceil(last) : end;
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    end <= start ||
    queryEnd - queryStart > 4096
  ) {
    setVisible(false);
    return;
  }
  const api = manager.networkManager.requestManager;
  const epoch = sequenceEpoch;
  const revision = api.sequenceRevision;
  const key = JSON.stringify([
    api.history.applied,
    revision,
    manager.getOptions().filename,
    compact,
  ]);
  try {
    let response =
      cached?.key === key && cached.start <= queryStart && cached.end >= queryEnd
        ? cached.response
        : undefined;
    const horizontal = props.axis === "horizontal";
    const thickness = stripSize.value;
    setVisible(true);
    if (!response && !allowFetch) {
      renderedBases = [];
      renderedBoundaries = [];
      return;
    }
    if (response === undefined) {
      let flight = inFlight;
      if (
        !(
          flight &&
          flight.key === key &&
          flight.start <= queryStart &&
          flight.end >= queryEnd
        )
      ) {
        flight?.controller.abort();
        const controller = new AbortController();
        const extra = Math.min(512, Math.max(32, queryEnd - queryStart));
        const fetchStart = Math.max(0, queryStart - extra);
        const fetchEnd = Math.min(
          compact ? holder.getSequenceDisplayLength() : holder.prefix_sum_bp.at(-1) ?? 0,
          queryEnd + extra
        );
        const ranges = compact ? holder.sequenceAssemblyRanges(fetchStart, fetchEnd)
          : [{ start: fetchStart, end: fetchEnd }];
        const promise = Promise.all(ranges.map(range =>
          api.querySequenceRegion(range.start, range.end, controller.signal)));
        const started = {
          key,
          start: fetchStart,
          end: fetchEnd,
          controller,
          promise,
        };
        flight = started;
        inFlight = started;
        const clear = () => {
          if (inFlight === started) inFlight = undefined;
        };
        promise.then(clear, clear);
      }
      const fetched = flight;
      response = await fetched.promise;
      if (epoch !== sequenceEpoch || manager.isDisposed) return;
      if (!response.length || response.some(region => !region.linked)) {
        if (id === generation) setVisible(false);
        return;
      }
      // Cache even when a newer render superseded this one: that render reuses the same request.
      cached = { key, start: fetched.start, end: fetched.end, response };
      if (id !== generation) return;
    }
    // The displayed strip can be narrower than the OpenLayers viewport
    // when the browser reserves space for a scrollbar.
    await nextTick();
    if (id !== generation || manager.isDisposed) return;
    const width = target.clientWidth;
    const height = target.clientHeight;
    if (width <= 0 || height <= 0) return;
    const length = horizontal ? width : height;
    const ratio = window.devicePixelRatio || 1;
    lastFailure = "";
    renderedBases = [];
    renderedBoundaries = [];
    target.dataset.startBp = String(start);
    target.dataset.endBp = String(end);
    target.dataset.letterFont = layout.font;
    target.dataset.letterFontPx = String(layout.fontPx);
    target.dataset.letterThreshold = String(layout.threshold);
    const backingWidth = Math.max(1, Math.round(width * ratio));
    const backingHeight = Math.max(1, Math.round(height * ratio));
    if (target.width !== backingWidth) target.width = backingWidth;
    if (target.height !== backingHeight) target.height = backingHeight;
    const context = target.getContext("2d")!;
    context.setTransform(backingWidth / width, 0, 0, backingHeight / height, 0, 0);
    context.fillStyle = "white";
    context.fillRect(0, 0, width, height);
    const rows = strandRows(settings.sequenceShowReverseStrand);
    renderedRows = rows;
    context.font = layout.font;
    context.textAlign = "center";
    context.textBaseline = "middle";
    for (const region of response) {
      const sequence = region.sequence ?? "";
      const responseStart = region.startBp ?? start;
      for (
        let i = Math.max(0, start - responseStart);
        i < Math.min(sequence.length, end - responseStart);
        i++
      ) {
        const pixel =
          holder.getFractionalPxOfBp(responseStart + i + 0.5, resolution) * scale;
        const screen = map.getPixelFromCoordinate(
          horizontal ? [pixel, 0] : [0, -pixel]
        )[horizontal ? 0 : 1];
        const base = sequence[i].toUpperCase();
        const position = responseStart + i;
        const segment = region.segments?.find(
          (s) => s.start <= position && s.end > position
        );
        let label = `${base} · Current assembly: ${(
          position + 1
        ).toLocaleString()} bp`;
        if (
          segment &&
          !segment.gap &&
          segment.sourceStart !== null &&
          segment.sourceEnd !== null
        ) {
          const original = segment.reversed
            ? segment.sourceEnd - (position - segment.start)
            : segment.sourceStart + (position - segment.start) + 1;
          label += `\nOriginal FASTA: ${
            segment.source
          }:${original.toLocaleString()} (${
            segment.reversed ? "−" : "+"
          } strand)`;
          label += `\nContig: ${segment.contig}\nScaffold: ${
            segment.scaffold ?? "unplaced"
          }`;
        }
        const complement = complementBase(base);
        const reverseLabel = label.replace(
          `${base} · Current assembly:`,
          `${complement} · Reverse strand (−), complement of ${base} · Current assembly:`
        );
        renderedBases.push({
          screen,
          label: `${label}\nForward strand (+)`,
          reverseLabel,
          bp: position,
          base,
        });
        for (const row of rows) {
          const letter = row.strand === "forward" ? base : complement;
          context.fillStyle = colors[letter] ?? "#666666";
          context.fillText(
            letter,
            horizontal ? screen : row.center,
            horizontal ? row.center : screen
          );
        }
      }
    }
    const tracks = manager.viewAndLayersManager.track2DHolder;
    const drawBoundary = (
      bp: number,
      track: typeof tracks.contigBordersTrack
    ) => {
      if (bp < start || bp > end || track.getStyleType() === 3) return;
      const pixel = holder.getFractionalPxOfBp(bp, resolution) * scale;
      const screen = map.getPixelFromCoordinate(
        horizontal ? [pixel, 0] : [0, -pixel]
      )[horizontal ? 0 : 1];
      const line = () => {
        context.beginPath();
        context.moveTo(horizontal ? screen : 0, horizontal ? 0 : screen);
        context.lineTo(
          horizontal ? screen : thickness,
          horizontal ? thickness : screen
        );
        context.stroke();
      };
      if (track.options.borderOutline) {
        context.strokeStyle = "rgba(0,0,0,0.9)";
        context.lineWidth = track.options.width + 3;
        line();
      }
      const color = track.options.borderColor;
      context.strokeStyle = Array.isArray(color)
        ? `rgba(${color[0]},${color[1]},${color[2]},${color[3] ?? 1})`
        : color;
      context.lineWidth = track.options.width;
      line();
    };
    const drawnBoundaries = new Set<number>();
    for (
      let i = coordinateLowerBound(holder.prefix_sum_bp, start, (bp) => bp);
      i < holder.prefix_sum_bp.length && holder.prefix_sum_bp[i] <= end;
      i++
    ) {
      if (compact && (i === 0 || holder.isHiddenContig(i - 1))
          && (i === holder.contig_count || holder.isHiddenContig(i))) continue;
      const bp = holder.prefix_sum_bp[i];
      const px = holder.getFractionalPxOfBp(bp, resolution);
      if (!drawnBoundaries.has(px)) drawBoundary(bp, tracks.contigBordersTrack);
      drawnBoundaries.add(px);
    }
    const scaffolds = manager.scaffoldHolder.scaffoldBordersSorted;
    for (
      let i = Math.max(
        0,
        coordinateLowerBound(scaffolds, start, ([b]) => b.startBP) - 1
      );
      i < scaffolds.length && scaffolds[i][0].startBP <= end;
      i++
    ) {
      const [borders, scaffoldId] = scaffolds[i];
      if (compact && !holder.hasVisibleSequence(borders.startBP, borders.endBP)) continue;
      const name =
        manager.scaffoldHolder.scaffoldTable.get(scaffoldId)?.scaffoldName ??
        "Scaffold";
      for (const bp of [borders.startBP, borders.endBP]) {
        if (
          bp < start ||
          bp > end ||
          bp === 0 ||
          bp === holder.prefix_sum_bp[holder.prefix_sum_bp.length - 1]
        )
          continue;
        const pixel = holder.getFractionalPxOfBp(bp, resolution) * scale;
        const screen = map.getPixelFromCoordinate(
          horizontal ? [pixel, 0] : [0, -pixel]
        )[horizontal ? 0 : 1];
        renderedBoundaries.push({
          screen,
          label: `${name} · scaffold boundary\nCurrent assembly: ${bp.toLocaleString()} bp\nConfigured separator: ${
            defaultGap === undefined
              ? "not loaded"
              : defaultGap.toLocaleString() + " Ns"
          } in concatenated sequence.\nNot expanded on the gap-free map. Imported AGP gaps are preserved in sequence exports.`,
        });
      }
      drawBoundary(borders.startBP, tracks.scaffoldBordersTrack);
      drawBoundary(borders.endBP, tracks.scaffoldBordersTrack);
    }
    if (rows.length > 1) drawStrandMarkers(context, rows, horizontal, length);
    // Exposes what is drawn, for assistive tools and the acceptance checks.
    target.dataset.bases = renderedBases.map((entry) => entry.base).join("");
    target.dataset.firstBp = renderedBases.length
      ? String(renderedBases[0].bp)
      : "";
    target.dataset.sequenceRevision = String(revision);
    updateMeasurementBounds();
  } catch (error) {
    if (id === generation) {
      setVisible(false);
      if (!axios.isCancel(error)) {
        const message = `FASTA track could not be displayed: ${extractErrorMessage(
          error
        )}`;
        if (message !== lastFailure) notifications.add("warning", message);
        lastFailure = message;
      }
    }
  }
}
watch(
  () => props.mapManager,
  (manager) => {
    cancelGesture();
    dragging.value = false;
    clearBaseMetadata();
    clearSequencePaint();
    defaultGap = undefined;
    repeatSupported.value = false;
    unregisterExportRenderer?.();
    unregisterExportRenderer = undefined;
    ++sequenceEpoch;
    ++generation;
    window.clearTimeout(timer);
    cancelScheduledFrame();
    abortInFlight();
    listeners.forEach(unByKey);
    listeners = [];
    unsubscribers.forEach((off) => off());
    unsubscribers = [];
    cached = undefined;
    lastFailure = "";
    setVisible(false);
    if (manager) {
      unregisterExportRenderer = manager.registerSequenceRenderer(async () => {
        ++generation;
        window.clearTimeout(timer);
        cancelScheduledFrame();
        abortInFlight();
        await render(generation);
      });
      listeners = [
        manager.getMap().on("rendercomplete", onRenderComplete),
        manager.getMap().on("moveend", schedule),
        manager.getView().on("change:resolution", schedule),
        manager.getView().on("change:center", schedule),
      ];
      unsubscribers = [
        manager.networkManager.requestManager.onSequenceChange(
          onSequenceInvalidated
        ),
        manager.getContigDimensionHolder().onChange(onSequenceInvalidated),
      ];
      schedule();
      void refreshGapSetting();
    }
  },
  { immediate: true }
);
onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  contextMenu.value = null;
  disposed = true;
  cancelGesture();
  clearBaseMetadata();
  unregisterExportRenderer?.();
  ++generation;
  abortInFlight();
  window.clearTimeout(timer);
  cancelScheduledFrame();
  listeners.forEach(unByKey);
  unsubscribers.forEach((off) => off());
  unsubscribers = [];
});
</script>
<style scoped>
.sequence-axis {
  position: absolute;
  z-index: 2;
  pointer-events: auto;
  cursor: grab;
  touch-action: none;
  background: #fff;
  border-bottom: 1px solid #cbd5e1;
}
.horizontal {
  left: 0;
  top: 0;
  width: 100%;
  height: 32px;
}
.vertical {
  top: 0;
  left: 0;
  width: 32px;
  height: 100%;
}
.sequence-axis.dragging {
  cursor: grabbing;
}
.sequence-axis.selecting {
  cursor: crosshair;
}
.sequence-axis:focus-visible {
  outline: 2px solid #2563eb;
  outline-offset: -2px;
}
.base-metadata {
  white-space: pre-line;
  margin-top: 4px;
}
.sequence-measurement-highlight {
  position: absolute;
  z-index: 3;
  pointer-events: none;
  background: rgba(37, 99, 235, 0.16);
  outline: 2px solid #2563eb;
  outline-offset: -2px;
}
</style>
