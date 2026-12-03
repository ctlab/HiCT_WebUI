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
  <div class="map-shell">
    <AssemblyContextMenu
      v-if="props.mapManager"
      :key="managerKey"
      :map-manager="props.mapManager"
    />
    <div
      v-if="
        props.mapManager?.viewAndLayersManager.overlayStatus.loading.value ||
        props.mapManager?.viewAndLayersManager.overlayStatus.zoomRequired.value
      "
      class="overlay-loading"
      role="status"
    >
      {{
        props.mapManager?.viewAndLayersManager.overlayStatus.zoomRequired.value
          ? cacheError || "The fine overlay needs an overview at this zoom."
          : "Loading overlay…"
      }}
      <button
        v-if="
          cacheJobId &&
          props.mapManager?.viewAndLayersManager.overlayStatus.zoomRequired
            .value
        "
        type="button"
        class="btn btn-sm btn-link"
        @click="jobsUi.open('sequence/' + cacheJobId)"
      >
        View overview job
      </button>
    </div>
    <div v-if="translocationActive" class="tl-hint" role="status">
      <b>Translocation mode.</b> Click a triangle to move the selection there. Esc leaves.
      <template v-if="translocationTarget">
        <br />Target:
        <template v-if="translocationTarget.left">after <b>{{ translocationTarget.left }}</b></template>
        <template v-if="translocationTarget.left && translocationTarget.right">, </template>
        <template v-if="translocationTarget.right">before <b>{{ translocationTarget.right }}</b></template>
      </template>
    </div>
    <div
      id="hic-contact-map"
      :style="mapContainerStyle"
      ref="mapTarget"
      :tabindex="props.mapManager ? 0 : -1"
      role="region"
      aria-label="Contact map"
      @keydown.self="zoomFromKeyboard"
    >
      <div id="hict-map-cards" class="map-card-stack">
        <aside
          v-if="props.mapManager?.alignmentDetail?.state.visible.value"
          class="alignment-legend"
          aria-label="Automatic FASTA alignment legend"
        >
          <strong>Automatic FASTA alignment</strong>
          <p>
            Local alignments between visible FASTA regions · updates with
            navigation.
          </p>
          <label class="alignment-length"
            >Minimum alignment length (bp)
            <input
              type="number"
              min="1"
              max="8192"
              step="1"
              :value="uiSettingsStore.alignmentMinimumLength"
              @change="changeMinimumLength"
            />
          </label>
          <ul>
            <li v-for="marker in alignmentMarkers" :key="marker.id">
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path
                  :d="marker.path"
                  :fill="marker.filled ? marker.color : 'none'"
                  stroke="white"
                  stroke-width="4"
                  stroke-linejoin="round"
                />
                <path
                  :d="marker.path"
                  :fill="marker.filled ? marker.color : 'none'"
                  :stroke="marker.color"
                  stroke-width="2"
                  stroke-linejoin="round"
                />
              </svg>
              {{ marker.label }}
            </li>
          </ul>
          <p
            v-if="props.mapManager.alignmentDetail.state.message.value"
            role="status"
            class="alignment-status"
          >
            {{ props.mapManager.alignmentDetail.state.message.value }}
          </p>
        </aside>
      </div>
      <DotplotRegionOutlines v-if="props.mapManager" :key="managerKey" :map-manager="props.mapManager" />
    </div>
    <div v-if="hiddenWarning && warningPosition" class="hidden-selection-warning" :style="warningPosition">
      <span role="img" tabindex="0" :aria-label="hiddenWarning" class="hidden-selection-icon">
        <i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i>
      </span>
      <span class="hidden-selection-tip" aria-hidden="true">{{ hiddenWarning }}</span>
    </div>
    <div
      class="zoom-slider-overlay"
      v-if="props.mapManager && customZoomSliderEnabled"
    >
      <ZoomSlider :map-manager="props.mapManager" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ActiveTool } from "@/app/core/mapmanagers/HiCViewAndLayersManager";
import "ol/ol.css";
import { useSessionStore } from "@/app/stores/sessionStore";
import { useBackgroundJobsUiStore } from "@/app/stores/backgroundJobsUiStore";
import { SequenceAnalysisRequest } from "@/app/core/net/api/SequenceAnalysisRequest";
import { extractErrorMessage } from "@/app/core/net/api/errorMessage";
import { alignmentMarkers } from "@/app/core/visualization/alignmentMarkers";
import { hiddenSelectionWarning } from "@/app/core/mapmanagers/hiddenSelection";
import { unByKey } from "ol/Observable";
import AssemblyContextMenu from "./AssemblyContextMenu.vue";
import DotplotRegionOutlines from "./DotplotRegionOutlines.vue";
import { useStyleStore } from "@/app/stores/styleStore";
import { ref, computed, Ref, toRaw, watch } from "vue";
import { storeToRefs } from "pinia";
import { usehtmlElementReferencesStore } from "@/app/stores/htmlElementReferencesStore";
import ZoomSlider from "@/app/ui/components/toolbar/upper_blocks/ZoomSlider.vue";
import type { ContactMapManager } from "@/app/core/mapmanagers/ContactMapManager";
import { useUiSettingsStore } from "@/app/stores/uiSettingsStore";

function changeMinimumLength(event: Event) {
  const input = event.target as HTMLInputElement;
  if (input.validity.valid && Number.isInteger(input.valueAsNumber))
    uiSettingsStore.alignmentMinimumLength = input.valueAsNumber;
  input.value = String(uiSettingsStore.alignmentMinimumLength);
}
const stylesStore = useStyleStore();

const htmlElementReferencesStore = usehtmlElementReferencesStore();

const { mapTarget, miniMapTarget } = storeToRefs(htmlElementReferencesStore);

const hicContactMap: Ref<HTMLElement | null> = ref(null);

watch(
  () => hicContactMap.value,
  () => (mapTarget.value = hicContactMap.value)
);

const mapContainerStyle = computed(() => ({
  width: "100%",
  height: "100%",
  backgroundColor: stylesStore.mapBackgroundColor.RGB,
}));

const props = defineProps<{
  mapManager?: ContactMapManager;
}>();

const warningBounds = computed(() => props.mapManager?.viewAndLayersManager.getRegionBounds());
const hiddenWarning = computed(() => {
  const manager = props.mapManager;
  return manager && warningBounds.value
    ? hiddenSelectionWarning(manager.contigDimensionHolder, warningBounds.value,
      manager.viewAndLayersManager.currentViewState.resolutionDesciptor.bpResolution).lines.join("\n")
    : "";
});
const warningPosition = ref<{ left: string; top: string }>();
watch(() => [props.mapManager, hiddenWarning.value, warningBounds.value] as const,
  ([manager, warning, bounds], _, cleanup) => {
    warningPosition.value = undefined;
    if (!manager || !warning || !bounds) return;
    const map = manager.getMap();
    function position() {
      if (!manager || !bounds) return;
      const display = manager.viewAndLayersManager.currentViewState.resolutionDesciptor;
      const coordinate = (bp: number) => manager.contigDimensionHolder.getFractionalPxOfBp(bp, display.bpResolution) * display.pixelResolution;
      const pixel = map.getPixelFromCoordinate([coordinate(bounds.columnEnd), -coordinate(bounds.rowStart)]);
      const size = map.getSize();
      if (!size || !pixel?.every(Number.isFinite)) return;
      const left = `${Math.max(12, Math.min(size[0] - 12, pixel[0]))}px`;
      const top = `${Math.max(12, Math.min(size[1] - 12, pixel[1]))}px`;
      if (left !== warningPosition.value?.left || top !== warningPosition.value?.top)
        warningPosition.value = { left, top };
    }
    const listener = map.on("postrender", position);
    position();
    cleanup(() => unByKey(listener));
  }, { immediate: true });

function zoomFromKeyboard(event: KeyboardEvent): void {
  if (!props.mapManager || event.altKey || event.ctrlKey || event.metaKey) return;
  const direction = event.key === "+" || event.key === "=" ? 1
    : event.key === "-" || event.key === "−" ? -1 : 0;
  if (!direction) return;
  event.preventDefault();
  props.mapManager.stepZoom(direction);
}

const jobsUi = useBackgroundJobsUiStore();
const session = useSessionStore();
const cacheJobId = ref("");
const cacheError = ref("");
watch(
  () =>
    [
      props.mapManager,
      session.secondaryMapFilename,
      props.mapManager?.viewAndLayersManager.overlayStatus.zoomRequired.value,
    ] as const,
  async ([manager, source, needed], _, cleanup) => {
    let active = true;
    cleanup(() => {
      active = false;
    });
    cacheJobId.value = "";
    cacheError.value = "";
    if (!manager || !source || !needed) return;
    try {
      const job = await manager.networkManager.requestManager.sendRequest(
        new SequenceAnalysisRequest("/sequence/overview/jobs", {
          sourceFilename: source,
        })
      );
      if (active) cacheJobId.value = job.data.jobId;
    } catch (error) {
      if (active) cacheError.value = extractErrorMessage(error);
    }
  },
  { immediate: true }
);
const uiSettingsStore = useUiSettingsStore();
const translocationActive = computed(() =>
  props.mapManager?.viewAndLayersManager.currentViewState.activeTool === ActiveTool.TRANSLOCATION
);
const translocationTarget = computed(() =>
  props.mapManager?.viewAndLayersManager.currentViewState.translocationTarget
);
const { customZoomSliderEnabled } = storeToRefs(uiSettingsStore);

// The context menu binds to its map's viewport once, when it is created. Replacing the manager
// directly (open another map, restore a session) must therefore re-create it.
const managerIds = new WeakMap<object, number>();
let nextManagerId = 1;
const managerKey = computed(() => {
  const manager = props.mapManager ? toRaw(props.mapManager) : undefined;
  if (!manager) return 0;
  let id = managerIds.get(manager);
  if (id === undefined) {
    id = nextManagerId++;
    managerIds.set(manager, id);
  }
  return id;
});
</script>

<style scoped>
.hidden-selection-warning { position: absolute; z-index: 6; transform: translate(-50%, -50%); }
.hidden-selection-icon { background: var(--bs-warning-bg-subtle); color: var(--bs-warning-text-emphasis); padding: 2px 5px; border-radius: 4px; }
.hidden-selection-tip { display: none; position: absolute; right: 0; top: 100%; width: max-content; max-width: 260px; padding: .35rem .55rem; border-radius: 4px; color: var(--bs-body-color); background: var(--bs-body-bg); border: 1px solid var(--bs-border-color); white-space: pre-line; }
.hidden-selection-icon:hover + .hidden-selection-tip, .hidden-selection-icon:focus + .hidden-selection-tip { display: block; }
.tl-hint {
  position: absolute;
  left: 48px;
  bottom: .5em;
  max-width: min(430px, calc(100% - 56px));
  z-index: 2;
  background: rgba(16, 24, 40, .78);
  color: #fff;
  border-radius: 6px;
  padding: 5px 10px;
  font-size: 12.5px;
  line-height: 1.35;
  pointer-events: none;
}

.tl-hint b {
  color: #d1e9ff;
}

#hic-contact-map:focus-visible {
  outline: 2px solid var(--bs-primary);
  outline-offset: -2px;
}
.map-card-stack {
  position: absolute;
  z-index: 10;
  inset: 0.75rem;
  container-type: size;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: min(0.5rem, 8cqh);
  pointer-events: none;
}
.alignment-legend {
  width: 20rem;
  max-width: 100%;
  min-height: 0;
  margin-top: auto;
  overflow: auto;
  padding: clamp(2px, 4cqh, 0.65rem) 0.8rem;
  border: 1px solid #ffffff80;
  border-radius: 0.5rem;
  background: rgba(15, 23, 42, 0.86);
  color: white;
  font-size: 0.75rem;
  box-shadow: 0 2px 8px #0003;
  pointer-events: none;
}
.alignment-legend p {
  margin: 0.25rem 0 0;
}
.alignment-legend ul {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.2rem 0.6rem;
  margin: 0.5rem 0 0;
  padding: 0;
  list-style: none;
}
.alignment-legend li {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}
.alignment-legend svg {
  width: 16px;
  height: 16px;
  flex: 0 0 16px;
}
.alignment-status {
  border-top: 1px solid #ffffff50;
  padding-top: 0.35rem;
}

.alignment-length {
  display: flex;
  gap: 0.5rem;
  align-items: center;
  pointer-events: auto;
}
.alignment-length input {
  width: 5em;
}
.overlay-loading button {
  pointer-events: auto;
}
.overlay-loading {
  position: absolute;
  z-index: 2;
  top: 0.5rem;
  right: 0.5rem;
  padding: 0.2rem 0.5rem;
  border-radius: 0.25rem;
  color: var(--bs-body-color);
  background: var(--bs-body-bg);
  pointer-events: none;
}

.map-shell {
  position: relative;
  width: 100%;
  height: 100%;
}

.zoom-slider-overlay {
  position: absolute;
  inset: 0;
  z-index: 20;
  pointer-events: none;
}
</style>
