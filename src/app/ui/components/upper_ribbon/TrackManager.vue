<!--
 Copyright (c) 2021-2026 Aleksandr Serdiukov, Anton Zamyatin, Aleksandr Sinitsyn, Vitalii Dravgelis and Computer Technologies Laboratory ITMO University team.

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
  <div ref="rootElement" class="track-manager-root">
    <div class="modal-backdrop fade show"></div>
    <div class="modal show" style="display: block" tabindex="-1" role="dialog"
      aria-modal="true" aria-labelledby="track-manager-title">
      <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable"
        :class="{ 'tm-empty-dialog': rows.length === 0 }">
        <div class="modal-content tm">
          <header class="tm-head">
            <div>
              <h2 id="track-manager-title">1D tracks</h2>
              <p class="tm-sub" aria-live="polite">{{ trackCount }}</p>
            </div>
            <button type="button" class="tm-icon ms-auto" aria-label="Close manager" @click="emit('dismissed')">
              <i class="bi bi-x-lg" aria-hidden="true"></i>
            </button>
          </header>

          <div v-if="!mapManager" class="p-3">Open a HiCT file first.</div>
          <div v-else class="modal-body tm-body">
            <section v-if="rows.length === 0" class="tm-empty">
              <i class="bi bi-bar-chart-steps" aria-hidden="true"></i>
              <h3>No tracks yet</h3>
              <p>Add BED, VCF, GFF/GTF, BigWig or BAM files.</p>
              <button type="button" class="tm-button tm-primary" autofocus @click="trackFileSelectorOpen = true">
                <i class="bi bi-plus-lg" aria-hidden="true"></i>Add tracks…
              </button>
              <button type="button" class="tm-button ms-1" @click="openWeightsDialog">
                <i class="bi bi-sliders" aria-hidden="true"></i>Add weights…
              </button>
            </section>
            <template v-else>
              <div class="tm-bar">
                <button type="button" class="tm-button tm-primary" autofocus @click="trackFileSelectorOpen = true">
                  <i class="bi bi-plus-lg" aria-hidden="true"></i>Add tracks…
                </button>
                <button type="button" class="tm-button" @click="openWeightsDialog">
                  <i class="bi bi-sliders" aria-hidden="true"></i>Add weights…
                </button>
                <label v-if="rows.length >= 6" class="tm-filter">
                  <i class="bi bi-search" aria-hidden="true"></i>
                  <input v-model="filter" type="search" placeholder="Filter tracks" aria-label="Filter tracks">
                </label>
              </div>
              <div class="tm-list">
                <div class="tm-colhead" aria-hidden="true">
                  <span></span><span></span><span>Track</span><span class="tm-type-column">Type</span>
                  <span class="tm-count-column">Features</span><span>Show on</span><span></span><span></span><span></span>
                </div>
                <div v-for="row in visibleRows" :key="row.id" class="track-row"
                  :class="{ 'tm-selected': row.id === expanded, 'tm-failed': row.pending?.error, 'tm-dragging': dragTarget === row.id }"
                  :data-track-id="row.track?.trackId" :data-track-row="row.id" tabindex="0"
                  role="group" :aria-label="`Track ${row.name}`" @keydown.self="onRowKey($event, row.id)">
                  <template v-if="row.track">
                    <button type="button" class="tm-icon tm-grip"
                      :aria-label="`Reorder ${row.name}`" title="Drag to reorder or use Up and Down"
                      @pointerdown="onDragStart($event, row.id)" @pointermove="onDragMove"
                      @pointerup="onDragEnd" @pointercancel="cancelDrag"
                      @keydown.up.prevent="moveBy(row.id, -1)" @keydown.down.prevent="moveBy(row.id, 1)">
                      <i class="bi bi-grip-vertical" aria-hidden="true"></i>
                    </button>
                    <input type="color" class="tm-swatch" :value="normalizeColor(row.track.color)"
                      :aria-label="`Colour for ${row.name}`"
                      @change="onChangeColor(row.id, ($event.target as HTMLInputElement).value)">
                    <div class="tm-name">
                      <input v-if="renaming === row.id" ref="renameInput" v-model="draftName" type="text"
                        :aria-label="`Track name for ${row.name}`"
                        @keydown.enter.stop.prevent="commitRename(row.id)"
                        @keydown.esc.stop.prevent="cancelRename" @blur="cancelRename">
                      <b v-else :title="row.name" @dblclick="beginRename(row.id)">{{ row.name }}</b>
                      <span :title="row.source">{{ row.source }}</span>
                      <small class="tm-folded">{{ row.type }} · {{ row.count }}</small>
                    </div>
                    <span class="tm-type-column"><span class="tm-type" :data-type="row.type">{{ row.type }}</span></span>
                    <span class="tm-count-column tm-num">{{ row.count }}</span>
                    <div class="tm-axes" role="group" :aria-label="`Show ${row.name} on`">
                      <button v-for="(label, axis) in axes" :key="axis" type="button"
                        :aria-pressed="axisVisible(row.id, axis)" :aria-label="`${label} for ${row.name}`"
                        @click="toggleAxis(row.id, axis)">{{ label }}</button>
                    </div>
                    <button type="button" class="tm-icon" :aria-pressed="row.track.visible" :title="row.track.visible ? 'Hide' : 'Show'"
                      :aria-label="`${row.track.visible ? 'Hide' : 'Show'} ${row.name}`"
                      @click="onToggleVisible(row.id, !row.track.visible)">
                      <i :class="row.track.visible ? 'bi bi-eye' : 'bi bi-eye-slash'" aria-hidden="true"></i>
                    </button>
                    <button type="button" class="tm-icon" title="Track settings" :aria-expanded="expanded === row.id"
                      :aria-label="`Settings for ${row.name}`" @click="expanded = expanded === row.id ? '' : row.id">
                      <i :class="expanded === row.id ? 'bi bi-gear-fill' : 'bi bi-gear'" aria-hidden="true"></i>
                    </button>
                    <button type="button" class="tm-icon" title="Remove track" :aria-label="`Remove ${row.name}`"
                      @click="onRemove(row.id)"><i class="bi bi-x-lg" aria-hidden="true"></i></button>

                    <div v-if="expanded === row.id" class="tm-style">
                      <div>
                        <label>Display</label>
                        <div class="tm-segments" role="group" :aria-label="`Display for ${row.name}`">
                          <button type="button" :aria-pressed="!signalDisplay(row.track)"
                            :disabled="row.track.renderStyle !== 'FEATURE'" :aria-label="`Features for ${row.name}`"
                            @click="manager?.setSignalDisplay(row.id, false)">Features</button>
                          <button type="button" :aria-pressed="signalDisplay(row.track)" :aria-label="`Signal for ${row.name}`"
                            @click="manager?.setSignalDisplay(row.id, true)">Signal</button>
                        </div>
                      </div>
                      <label>Aggregation
                        <select class="tm-input" :aria-label="`Aggregation for ${row.name}`"
                          :value="normalizeBigWigAggregation(row.track.aggregationMode)" :disabled="row.track.type !== 'BIGWIG'"
                          @change="onChangeBigWigAggregation(row.id, ($event.target as HTMLSelectElement).value)">
                          <option value="MAX">Maximum</option>
                          <option value="MEAN">Mean (covered span)</option>
                          <option value="MEAN_WITH_ZERO_GAPS">Mean (gaps as zero)</option>
                        </select>
                      </label>
                      <div>
                        <label>Range</label>
                        <select class="tm-input" :data-track-range="row.id" :aria-label="`Range for ${row.name}`"
                          :value="row.track.rangeAuto ? 'auto' : 'manual'"
                          @change="onChangeRangeAuto(row.id, ($event.target as HTMLSelectElement).value === 'auto')">
                          <option value="auto">Auto</option><option value="manual">Min–max</option>
                        </select>
                        <div v-if="!row.track.rangeAuto" class="tm-bounds">
                          <CommittedTrackInput class="tm-input" type="number" step="any" title="Signal range minimum"
                            :aria-label="`Minimum for ${row.name}`" :model-value="row.track.rangeMin"
                            :commit="value => onChangeRangeBound(row.id, 'rangeMin', Number(value))" />
                          <CommittedTrackInput class="tm-input" type="number" step="any" title="Signal range maximum"
                            :aria-label="`Maximum for ${row.name}`" :model-value="row.track.rangeMax"
                            :commit="value => onChangeRangeBound(row.id, 'rangeMax', Number(value))" />
                        </div>
                      </div>
                      <div>
                        <label>Scale</label>
                        <div class="tm-segments" role="group" :aria-label="`Scale for ${row.name}`">
                          <button type="button" :aria-pressed="!row.track.logScale" :aria-label="`Linear for ${row.name}`"
                            @click="onChangeLogScale(row.id, false)">Linear</button>
                          <button type="button" :aria-pressed="row.track.logScale" :aria-label="`Log for ${row.name}`"
                            @click="onChangeLogScale(row.id, true)">Log</button>
                        </div>
                        <CommittedTrackInput v-if="row.track.logScale" class="tm-input mt-1" type="number"
                          step="any" title="Log base for log(1+x)" :aria-label="`Log base for ${row.name}`"
                          :model-value="getTrackLogBase(row.id)" :commit="value => onChangeLogBase(row.id, value)" />
                      </div>
                      <label>Colour
                        <span class="tm-input tm-colour">
                          <input type="color" class="tm-swatch" :value="normalizeColor(row.track.color)"
                            :aria-label="`Track style colour for ${row.name}`"
                            @change="onChangeColor(row.id, ($event.target as HTMLInputElement).value)">
                          {{ normalizeColor(row.track.color).toUpperCase() }}
                          <i class="bi bi-chevron-down ms-auto" aria-hidden="true"></i>
                        </span>
                      </label>
                      <div>
                        <label>Height</label>
                        <div class="tm-segments" role="group" :aria-label="`Height for ${row.name}`">
                          <button v-for="height in heights" :key="height.label" type="button"
                            :aria-pressed="manager?.getTrackHeightPreset(row.id) === height.scale"
                            :aria-label="`${height.label} height for ${row.name}`"
                            @click="manager?.setTrackHeightPreset(row.id, height.scale)">{{ height.label }}</button>
                        </div>
                      </div>
                      <label v-if="row.track.type === 'BAM'">Depth
                        <select class="tm-input" :aria-label="`Rendering for ${row.name}`"
                          :value="normalizeBamMode(row.track.renderMode)"
                          @change="onChangeBamMode(row.id, ($event.target as HTMLSelectElement).value)">
                          <option value="COVERAGE">Aligned-base depth</option>
                          <option value="READ_DENSITY">Read centers</option>
                        </select>
                      </label>
                      <div v-else class="tm-style-hint">
                        BAM tracks also show <strong>Depth</strong>: Aligned-base depth · Read centers.
                        Log scale shows its base (log₂, ln, log₁₀).
                      </div>
                    </div>

                    <TrackSearchNotice manager-row :map-manager="mapManager"
                      :notice="manager?.getAnalysisWarning(row.id)" />
                    <div v-if="manager?.getDamageWarning(row.id)" class="tm-notice" role="status">
                      <i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i>
                      {{ manager.getDamageWarning(row.id) }}
                    </div>
                    <div v-if="row.track.importWarnings.length" class="tm-notice">
                      <i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i>
                      Track imported with warnings
                      <button class="tm-link ms-auto" type="button" :aria-label="`Import details for ${row.name}`"
                        @click="showDetails(row.name, row.track.importWarnings)">Details</button>
                    </div>
                  </template>
                  <template v-else-if="row.pending">
                    <span></span>
                    <i v-if="row.pending.error" class="bi bi-exclamation-octagon-fill tm-error-icon" aria-hidden="true"></i>
                    <span v-else class="spinner-border spinner-border-sm text-primary" aria-hidden="true"></span>
                    <div class="tm-name">
                      <b>{{ row.name }}</b>
                      <span v-if="row.pending.error" class="tm-error" role="status">
                        Couldn’t add: {{ row.pending.error }}
                        <button type="button" class="tm-link" :aria-label="`Error details for ${row.name}`"
                          @click="showDetails(row.name, [row.pending.error])">Details</button>
                      </span>
                      <span v-else role="status">Opening</span>
                    </div>
                    <span class="tm-type-column"><span class="tm-type">{{ row.type }}</span></span>
                    <span class="tm-count-column tm-num">—</span><span></span>
                    <div v-if="row.pending.error" class="tm-actions">
                      <button type="button" class="tm-mini tm-outline" :aria-label="`Retry ${row.name}`"
                        @click="addFiles([row.pending.file])">Retry</button>
                      <button type="button" class="tm-mini" :aria-label="`Remove ${row.name}`"
                        @click="manager?.trackImports.delete(row.id)">Remove</button>
                    </div>
                    <div v-else class="tm-actions">
                      <button type="button" class="tm-mini" :aria-label="`Cancel ${row.name}`"
                        @click="row.pending.abort.abort()">Cancel</button>
                    </div>
                  </template>
                </div>
                <p v-if="!visibleRows.length" class="tm-no-matches">No matching tracks</p>
              </div>
            </template>

            <div v-if="rows.length" class="tm-adv">
              <AdvancedSection
                dialog-id="tracks"
                hint="Track panel background · Prepare tracks for browsing"
                @open-change="onPreparationToggle"
              >
                <h6 class="mb-0">Track appearance</h6>
                <div class="alert alert-light border py-2">
                  <div
                    class="d-flex align-items-center justify-content-between gap-2"
                  >
                    <strong class="small">Track panel background</strong>
                    <div class="d-flex align-items-center gap-2">
                      <div class="form-check form-switch m-0">
                        <input
                          id="track-bg-inherit"
                          v-model="inheritTrackBackgroundFromMap"
                          class="form-check-input"
                          type="checkbox"
                        />
                        <label
                          class="form-check-label small"
                          for="track-bg-inherit"
                        >
                          Inherit from Hi-C map
                        </label>
                      </div>
                      <input
                        aria-label="Track panel background color"
                        type="color"
                        class="form-control form-control-color"
                        :value="trackBackgroundHex"
                        :disabled="inheritTrackBackgroundFromMap"
                        @change="
                          onTrackBackgroundColorChanged(
                            ($event.target as HTMLInputElement).value
                          )
                        "
                      />
                    </div>
                  </div>
                </div>
                <h6 class="mb-0">Preparation</h6>
                <p
                  v-if="
                    tracks.some((track) => track.type === 'COOLER_WEIGHTS')
                  "
                  class="small text-muted mt-2"
                >
                  Map weights are read directly and need no preparation.
                </p>
                <p class="small text-muted mt-2">
                  Prepare tracks in advance for browsing. Progress is also
                  available in Jobs.
                </p>
                <div class="alert alert-secondary py-2">
                  <div
                    class="d-flex align-items-center justify-content-between gap-2 mb-2"
                  >
                    <strong>Prepare tracks for browsing</strong>
                    <button
                      class="btn btn-sm btn-outline-primary"
                      :disabled="
                        !tracks.some(
                          (track) => track.type !== 'COOLER_WEIGHTS'
                        )
                      "
                      @click="onStartPrecomputeAll"
                    >
                      Precompute all
                    </button>
                  </div>
                  <div
                    v-if="
                      precomputeStatus && precomputeStatus.tracks.length > 0
                    "
                    class="precompute-list"
                  >
                    <div
                      v-for="item in precomputeStatus.tracks"
                      :key="item.trackId"
                      class="precompute-item"
                    >
                      <div
                        class="d-flex justify-content-between align-items-center"
                      >
                        <small>{{ item.trackName }}</small>
                        <small class="text-muted">
                          {{ item.status }}
                          {{ Math.round(item.progress * 100) }}%
                        </small>
                      </div>
                      <div class="progress" style="height: 6px">
                        <div
                          class="progress-bar"
                          role="progressbar"
                          :style="{
                            width: `${Math.max(
                              0,
                              Math.min(100, Math.round(item.progress * 100))
                            )}%`,
                          }"
                        ></div>
                      </div>
                      <small v-if="item.currentTask" class="text-muted">{{
                        item.currentTask
                      }}</small>
                      <small v-if="item.error" class="text-danger">{{
                        item.error
                      }}</small>
                    </div>
                  </div>
                  <small v-else class="text-muted"
                    >No background jobs yet.</small
                  >
                </div>
              </AdvancedSection>
            </div>
          </div>

          <footer v-if="rows.length || removal" class="tm-foot">
            <div v-if="removal" class="tm-undo" role="status">
              <i class="bi bi-trash3" aria-hidden="true"></i>
              Removed “{{ removal.track.name }}”
              <button type="button" class="tm-link" @click="onUndoRemove">Undo</button>
            </div>
            <button type="button" class="tm-button ms-auto" @click="emit('dismissed')">Close</button>
          </footer>
        </div>
      </div>
    </div>

    <TrackFilePicker v-if="trackFileSelectorOpen && mapManager"
      :requests="mapManager.networkManager.requestManager" :added-paths="addedPaths"
      @selected="addFiles" @dismissed="trackFileSelectorOpen = false" />

    <template v-if="weightsOpen || details">
      <div class="modal-backdrop show tm-secondary-backdrop"></div>
      <div ref="secondaryDialog" class="modal show tm-secondary" style="display: block" tabindex="-1" role="dialog"
        aria-modal="true" aria-labelledby="track-secondary-title">
        <div class="modal-dialog modal-dialog-centered">
          <div v-if="weightsOpen" class="modal-content tm-small">
            <header><h2 id="track-secondary-title">Add normalization weights</h2>
              <p>Shown as a track along the axes. Use it to see which bins the map's balancing hides or boosts.</p>
            </header>
            <div class="tm-weight-options" role="radiogroup" aria-label="Normalization weights source">
              <label v-for="option in weightOptions" :key="option.id" class="tm-weight-option"
                :class="{ chosen: weightChoice === option.id, unavailable: option.disabled }">
                <input v-model="weightChoice" type="radio" name="track-weights" :value="option.id"
                  :disabled="option.disabled || isAddingTrack">
                <b>{{ option.label }}</b>
                <span>{{ option.description }}</span>
              </label>
            </div>
            <footer>
              <button type="button" class="tm-button" @click="weightsOpen = false">Cancel</button>
              <button type="button" class="tm-button tm-primary" :disabled="!selectedWeight || selectedWeight.disabled || weightsAlreadyAdded || isAddingTrack"
                @click="onAddWeights">{{ weightsAlreadyAdded ? "Already added" : isAddingTrack ? "Adding weights…" : "Add weights" }}</button>
            </footer>
          </div>
          <div v-else-if="details" class="modal-content tm-small">
            <header><h2 id="track-secondary-title">{{ details.title }}</h2></header>
            <ul class="tm-details"><li v-for="(message, index) in details.messages" :key="index">{{ message }}</li></ul>
            <footer><button type="button" class="tm-button" @click="details = undefined">Close</button></footer>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import TrackSearchNotice from "../tracks/TrackSearchNotice.vue";
import AdvancedSection from "@/app/ui/components/common/AdvancedSection.vue";
import CommittedTrackInput from "@/app/ui/components/tracks/CommittedTrackInput.vue";
import { formatLength } from "@/app/core/format/formatSignal";
import { reportFailure } from "@/app/ui/reportFailure";
import { useModalFocus } from "@/app/ui/modalFocus";
import type { ContactMapManager } from "@/app/core/mapmanagers/ContactMapManager";
import type { NormalizationWeightMode, SecondarySourceStatusResponse } from "@/app/core/net/api/RequestManager";
import type {
  TrackSummaryResponse,
  TracksPrecomputeStatusResponse,
} from "@/app/core/net/api/response";
import { useUiSettingsStore } from "@/app/stores/uiSettingsStore";
import TrackFilePicker from "../tracks/TrackFilePicker.vue";
import { trackDisplayName, trackFileSize, trackFileType } from "../tracks/trackFiles";
import type { TrackImport, TrackImportFile } from "@/app/core/mapmanagers/LinearTrackManager";
import { useEscDismissableDialog } from "@/app/ui/escapeDialogRegistry";
import { storeToRefs } from "pinia";
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { toast } from "vue-sonner";

const rootElement = ref<HTMLElement | null>(null);
useModalFocus(rootElement);

const props = defineProps<{
  mapManager?: ContactMapManager;
  rangeTrackId?: string;
}>();

const emit = defineEmits<{
  (e: "dismissed"): void;
}>();

const manager = computed(() => props.mapManager?.linearTrackManager);
const requests = computed(() => props.mapManager?.networkManager.requestManager);
const trackFileSelectorOpen = ref(false);
const weightsOpen = ref(false);
const weightChoice = ref("");
const isAddingTrack = ref(false);
const secondaryDialog = ref<HTMLElement | null>(null);
const details = ref<{ title: string; messages: readonly string[] }>();
const expanded = ref(props.rangeTrackId ?? "");
watch(() => props.rangeTrackId, (trackId) => {
  if (trackId) expanded.value = trackId;
});

const renaming = ref("");
const draftName = ref("");
const renameInput = ref<HTMLInputElement[]>([]);
watch([rootElement, expanded], async ([root, trackId]) => {
  if (!root || !trackId || trackId !== props.rangeTrackId) return;
  await nextTick();
  const control = Array.from(root.querySelectorAll<HTMLSelectElement>("[data-track-range]"))
    .find(candidate => candidate.dataset.trackRange === trackId);
  control?.focus();
}, { flush: "post" });
const filter = ref("");
const dragTarget = ref("");
let drag: { id: string; pointerId: number; start: number } | undefined;
const axes = { vertical: "Rows", horizontal: "Columns" } as const;
const heights = [{ label: "S", scale: .65 }, { label: "M", scale: 1 }, { label: "L", scale: 1.65 }];
const tracks = ref<TrackSummaryResponse[]>([]);
const removal = computed(() => manager.value?.lastRemoval.value);
const formatCount = new Intl.NumberFormat("en-US");

type ManagerRow = {
  id: string;
  name: string;
  type: string;
  source: string;
  count: string;
  track?: TrackSummaryResponse;
  pending?: TrackImport;
};

const weightSourcePrefix = "__internal__/cooler_weights";
function trackSourceLabel(track: TrackSummaryResponse): string {
  if (track.type === "COOLER_WEIGHTS") {
    const [, , , mode] = track.sourceFile.split("/");
    return "Normalization weights · " + (mode === "FILE" ? "from the map file"
      : mode === "SQRT_COVERAGE" ? "computed coverage" : "from the map's active weights");
  }
  const size = trackFileSize(track.fileSizeBytes ?? -1);
  return size ? `${track.sourceFile} · ${size}` : track.sourceFile;
}

const rows = computed<ManagerRow[]>(() => [
  ...tracks.value.map(track => ({
    id: track.trackId,
    name: track.name,
    type: track.type === "COOLER_WEIGHTS" ? "Weights"
      : /(?:^|[/\\])sequence-analysis(?:[/\\])/.test(track.sourceFile) ? "Search"
      : trackFileType(track.sourceFile) || track.type,
    source: trackSourceLabel(track),
    count: formatFeatureCount(track.featureCount),
    track,
  })),
  ...Array.from(manager.value?.trackImports.values() ?? [], pending => ({
    id: pending.file.path,
    name: pending.file.name,
    type: trackFileType(pending.file.name),
    source: pending.file.path,
    count: "—",
    pending,
  })),
]);
const visibleRows = computed(() => {
  const query = rows.value.length >= 6 ? filter.value.trim().toLowerCase() : "";
  return rows.value.filter(row => !query || [row.name, row.type, row.source].some(value =>
    value.toLowerCase().includes(query)));
});
const trackCount = computed(() => {
  const loading = rows.value.filter(row => row.pending && !row.pending.error).length;
  const failed = rows.value.filter(row => row.pending?.error).length;
  const count = tracks.value.length + loading;
  return [count === 0 ? "No tracks" : `${formatCount.format(count)} ${count === 1 ? "track" : "tracks"}`,
    loading ? `${loading} loading` : "", failed ? `${failed} failed` : ""].filter(Boolean).join(" · ");
});
const addedPaths = computed(() => [
  ...tracks.value.map(track => track.sourceFile.replaceAll("\\", "/")),
  ...rows.value.filter(row => row.pending && !row.pending.error).map(row => row.id),
]);

function addFiles(files: readonly TrackImportFile[]): void {
  trackFileSelectorOpen.value = false;
  for (const file of files) {
    if (!tracks.value.some(track => track.sourceFile.replaceAll("\\", "/") === file.path)) {
      manager.value?.queueTrackImport(file, trackDisplayName(file.name));
    }
  }
}

function signalDisplay(track: TrackSummaryResponse): boolean {
  // Read the reactive track list after a local display setting changes.
  return manager.value?.isSignalDisplay(track) ?? track.renderStyle !== "FEATURE";
}

function rowElement(id: string): HTMLElement | undefined {
  return Array.from(rootElement.value?.querySelectorAll<HTMLElement>("[data-track-row]") ?? [])
    .find(element => element.dataset.trackRow === id);
}

function onRowKey(event: KeyboardEvent, id: string): void {
  if (event.key === "F2" && tracks.value.some(track => track.trackId === id)) {
    event.preventDefault();
    void beginRename(id);
  }
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    const index = visibleRows.value.findIndex(row => row.id === id);
    const next = visibleRows.value[index + (event.key === "ArrowDown" ? 1 : -1)];
    if (next) rowElement(next.id)?.focus();
  }
}

async function beginRename(id: string): Promise<void> {
  draftName.value = tracks.value.find(track => track.trackId === id)?.name ?? "";
  renaming.value = id;
  await nextTick();
  renameInput.value[0]?.focus();
  renameInput.value[0]?.select();
}

function cancelRename(): void {
  renaming.value = "";
}

async function commitRename(id: string): Promise<void> {
  const value = draftName.value.trim();
  cancelRename();
  if (value) await onRename(id, value);
  rowElement(id)?.focus();
}

function onDragStart(event: PointerEvent, id: string): void {
  if (event.button !== 0) return;
  drag = { id, pointerId: event.pointerId, start: event.clientY };
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
}

function onDragMove(event: PointerEvent): void {
  if (!drag || drag.pointerId !== event.pointerId || Math.abs(event.clientY - drag.start) < 4) return;
  const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-track-id]");
  dragTarget.value = target?.dataset.trackId === drag.id ? "" : target?.dataset.trackId ?? "";
}

function cancelDrag(): void {
  drag = undefined;
  dragTarget.value = "";
}

function onDragEnd(event: PointerEvent): void {
  if (!drag || event.pointerId !== drag.pointerId) return;
  const { id } = drag;
  const index = tracks.value.findIndex(track => track.trackId === dragTarget.value);
  cancelDrag();
  if (index >= 0) void onMoveTrack(id, index);
}

function moveBy(id: string, direction: number): void {
  const current = tracks.value.findIndex(track => track.trackId === id);
  if (current + direction >= 0 && current + direction < tracks.value.length) {
    void onMoveTrack(id, current + direction);
  }
}

function showDetails(title: string, messages: readonly string[]): void {
  details.value = { title, messages };
}

async function onUndoRemove(): Promise<void> {
  try {
    await manager.value?.undoRemoveTrack();
  } catch (error) {
    reportFailure("Restore track", error);
  }
}

const precomputeStatus = ref<TracksPrecomputeStatusResponse | null>(null);
const secondaryStatus = ref<SecondarySourceStatusResponse>({
  attached: false,
  filename: "",
  assemblySource: "PRIMARY",
  requiresConfirmation: false,
  warnings: [],
});
let precomputePollHandle: number | null = null;
let disposed = false;
let unsubscribeTracks: (() => void) | undefined;
const uiSettingsStore = useUiSettingsStore();
const { inheritTrackBackgroundFromMap, trackBackgroundColor } =
  storeToRefs(uiSettingsStore);

useEscDismissableDialog({
  priority: 1060,
  isOpen: () => true,
  requestClose: () => {
    if (renaming.value) cancelRename();
    else emit("dismissed");
  },
});
useEscDismissableDialog({
  priority: 1075,
  isOpen: () => weightsOpen.value || Boolean(details.value),
  requestClose: () => {
    weightsOpen.value = false;
    details.value = undefined;
  },
});
useModalFocus(secondaryDialog, () => weightsOpen.value || Boolean(details.value));

const normalizeColor = (value: string): string => {
  if (/^#[0-9a-fA-F]{6}$/.test(value)) {
    return value;
  }
  return "#4e79a7";
};

const formatFeatureCount = (featureCount: number): string =>
  Number.isFinite(featureCount) && featureCount >= 0 ? formatCount.format(featureCount) : "—";

const normalizeBamMode = (value: string): "COVERAGE" | "READ_DENSITY" => {
  return value === "READ_DENSITY" ? "READ_DENSITY" : "COVERAGE";
};

const normalizeBigWigAggregation = (
  value: string
): "MAX" | "MEAN" | "MEAN_WITH_ZERO_GAPS" => {
  if (value === "MEAN") {
    return "MEAN";
  }
  if (value === "SUM" || value === "MEAN_WITH_ZERO_GAPS") {
    return "MEAN_WITH_ZERO_GAPS";
  }
  return "MAX";
};

const rgbaLikeToHex = (value: string): string => {
  const normalized = value.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(normalized)) {
    return normalized;
  }
  const rgbMatch = normalized.match(
    /rgba?\s*\(\s*(\d+)\s*[, ]\s*(\d+)\s*[, ]\s*(\d+)/
  );
  if (!rgbMatch) {
    return "#f4f7fb";
  }
  const channel = (idx: number): string =>
    Math.max(0, Math.min(255, Number(rgbMatch[idx])))
      .toString(16)
      .padStart(2, "0");
  return `#${channel(1)}${channel(2)}${channel(3)}`;
};

const onTrackBackgroundColorChanged = (value: string): void => {
  if (!/^#[0-9a-fA-F]{6}$/.test(value)) {
    return;
  }
  trackBackgroundColor.value = value;
};

const trackBackgroundHex = computed(() =>
  rgbaLikeToHex(trackBackgroundColor.value)
);
const refreshTracks = async () => {
  if (!props.mapManager) {
    tracks.value = [];
    return;
  }
  try {
    tracks.value = await props.mapManager.linearTrackManager.refreshTrackList();
  } catch (err) {
    reportFailure("List tracks", err);
  }
};

const refreshPrecomputeStatus = async () => {
  if (!props.mapManager) {
    precomputeStatus.value = null;
    return;
  }
  try {
    precomputeStatus.value =
      await props.mapManager.linearTrackManager.getPrecomputeStatus();
  } catch (err) {
    console.debug("Failed to fetch precompute status", err);
  }
};

const refreshSecondaryStatus = async () => {
  if (!props.mapManager) {
    secondaryStatus.value = {
      attached: false,
      filename: "",
      assemblySource: "PRIMARY",
      requiresConfirmation: false,
      warnings: [],
    };
    return;
  }
  try {
    secondaryStatus.value =
      await props.mapManager.networkManager.requestManager.getSecondarySourceStatus();
    props.mapManager.viewAndLayersManager.setSecondaryResolutionModel(
      secondaryStatus.value.attached
        ? secondaryStatus.value.compatibility
        : undefined
    );
  } catch (err) {
    console.debug("Failed to fetch secondary source status", err);
  }
};

type WeightOption = {
  id: string;
  source: "PRIMARY" | "SECONDARY";
  mode?: NormalizationWeightMode;
  label: string;
  description: string;
  disabled: boolean;
};
const weightOptions = computed<WeightOption[]>(() =>
  (["PRIMARY", "SECONDARY"] as const).flatMap((source): WeightOption[] => {
    const label = source === "PRIMARY" ? "Primary map" : "Secondary map";
    if (source === "SECONDARY" && !secondaryStatus.value.attached) {
      return [{ id: "unattached", source, label, description: "Attach a secondary map first", disabled: true }];
    }
    const caps = requests.value?.sourceCapabilities[source];
    const fileUnavailable = caps?.importedWeights.state === "UNAVAILABLE";
    const coverageUnavailable = caps?.contactNormalization.state === "UNAVAILABLE";
    const resolutions = caps?.importedWeightResolutions ?? [];
    const range = resolutions.length ? ", " + (resolutions.length === 1
      ? formatLength(resolutions[0])
      : `${formatLength(Math.min(...resolutions))}–${formatLength(Math.max(...resolutions))}`) : "";
    return [{
      id: `${source}/FILE`, label: `${label} · weights stored in the file`, source, mode: "FILE",
      description: fileUnavailable ? caps.importedWeights.reason || "No weights stored in this map" : "Cooler “weight” column" + range,
      disabled: fileUnavailable,
    }, {
      id: `${source}/SQRT_COVERAGE`, label: `${label} · computed coverage`, source, mode: "SQRT_COVERAGE",
      description: coverageUnavailable ? caps.contactNormalization.reason || "This map has no contact data"
        : "Row sums of the raw contacts at each resolution",
      disabled: coverageUnavailable,
    }];
  })
);
const selectedWeight = computed(() => weightOptions.value.find(option => option.id === weightChoice.value));
const weightsAlreadyAdded = computed(() => {
  const option = selectedWeight.value;
  if (!option || option.disabled) return false;
  const source = `${weightSourcePrefix}/${option.source}`;
  const mode = requests.value?.getNormalizationWeightsMode(option.source);
  return tracks.value.some(track => track.sourceFile === `${source}/${option.mode}`
    || option.mode === mode && (track.sourceFile === source
      || option.source === "PRIMARY" && track.sourceFile === weightSourcePrefix));
});

function openWeightsDialog(): void {
  weightChoice.value = weightOptions.value.find(option => !option.disabled)?.id ?? "";
  weightsOpen.value = true;
  void refreshSecondaryStatus();
}

async function onAddWeights(): Promise<void> {
  const option = selectedWeight.value;
  const activeManager = manager.value;
  const api = requests.value;
  if (!option?.mode || option.disabled || weightsAlreadyAdded.value || isAddingTrack.value || !activeManager || !api) return;
  isAddingTrack.value = true;
  const { source, mode } = option;
  try {
    if (mode === "SQRT_COVERAGE") {
      let preparation = await api.coverageNormalizationStatus(source);
      if (!preparation.prepared && preparation.state !== "RUNNING") {
        preparation = await api.prepareCoverageNormalization(source);
      }
      while (!preparation.prepared && preparation.state === "RUNNING" && !disposed) {
        await new Promise(resolve => window.setTimeout(resolve, 600));
        preparation = await api.coverageNormalizationStatus(source);
      }
      if (disposed) return;
      if (!preparation.prepared) throw new Error(preparation.error || preparation.message || "Couldn’t prepare coverage.");
    }
    const label = mode === "FILE" ? "Map weights" : "Coverage weights";
    await activeManager.openCoolerWeightsTrack(`${label} (${source === "PRIMARY" ? "primary map" : "secondary map"})`, source, mode);
    weightsOpen.value = false;
    await refreshPrecomputeStatus();
  } catch (error) {
    reportFailure("Add map weights", error);
  } finally {
    isAddingTrack.value = false;
  }
}

const onToggleVisible = async (trackId: string, visible: boolean) => {
  if (!props.mapManager) {
    return;
  }
  try {
    await props.mapManager.linearTrackManager.updateTrack(trackId, { visible });
    await refreshTracks();
  } catch (err) {
    reportFailure("Change track visibility", err);
  }
};

const axisVisible = (trackId: string, orientation: "horizontal" | "vertical") =>
  props.mapManager?.linearTrackManager.isTrackVisibleOnAxis(
    trackId,
    orientation
  ) ?? true;

const toggleAxis = (
  trackId: string,
  orientation: "horizontal" | "vertical"
) => {
  if (!props.mapManager) return;
  props.mapManager.linearTrackManager.setTrackVisibleOnAxis(
    trackId,
    orientation,
    !props.mapManager.linearTrackManager.isTrackVisibleOnAxis(
      trackId,
      orientation
    )
  );
};

const onChangeColor = async (trackId: string, color: string) => {
  if (!props.mapManager) {
    return;
  }
  try {
    await props.mapManager.linearTrackManager.updateTrack(trackId, { color });
    await refreshTracks();
  } catch (err) {
    reportFailure("Change track color", err);
  }
};

const onRename = async (trackId: string, name: string) => {
  if (!props.mapManager) {
    return;
  }
  try {
    await props.mapManager.linearTrackManager.updateTrack(trackId, { name });
    await refreshTracks();
  } catch (err) {
    reportFailure("Rename track", err);
  }
};

const onRemove = async (trackId: string) => {
  if (!props.mapManager) {
    return;
  }
  try {
    await props.mapManager.linearTrackManager.removeTrack(trackId, true);
    await refreshTracks();
  } catch (err) {
    reportFailure("Remove track", err);
  }
};

const onMoveTrack = async (trackId: string, targetIndex: number) => {
  if (!props.mapManager) {
    return;
  }
  try {
    await props.mapManager.linearTrackManager.reorderTrack(
      trackId,
      targetIndex
    );
    await refreshTracks();
  } catch (err) {
    reportFailure("Move track", err);
  }
};

const onChangeBamMode = async (trackId: string, renderMode: string) => {
  if (!props.mapManager) {
    return;
  }
  try {
    await props.mapManager.linearTrackManager.updateTrack(trackId, {
      renderMode: normalizeBamMode(renderMode),
    });
    await refreshTracks();
  } catch (err) {
    reportFailure("Change track rendering", err);
  }
};

const onChangeBigWigAggregation = async (
  trackId: string,
  aggregationMode: string
) => {
  if (!props.mapManager) {
    return;
  }
  try {
    const mode = normalizeBigWigAggregation(aggregationMode);
    await props.mapManager.linearTrackManager.updateTrack(trackId, {
      // The existing API and saved tracks use SUM for this zero-filled mean.
      aggregationMode: mode === "MEAN_WITH_ZERO_GAPS" ? "SUM" : mode,
    });
    await refreshTracks();
  } catch (err) {
    reportFailure("Change track aggregation", err);
  }
};

const onChangeLogScale = async (trackId: string, logScale: boolean) => {
  if (!props.mapManager) {
    return;
  }
  try {
    await props.mapManager.linearTrackManager.updateTrack(trackId, {
      logScale,
    });
    await refreshTracks();
  } catch (err) {
    reportFailure("Change track scale", err);
  }
};

const onChangeRangeAuto = async (trackId: string, rangeAuto: boolean) => {
  if (!props.mapManager) {
    return;
  }
  try {
    await props.mapManager.linearTrackManager.updateTrack(trackId, {
      rangeAuto,
    });
    await refreshTracks();
  } catch (err) {
    reportFailure("Set track range", err);
  }
};

const onChangeRangeBound = async (
  trackId: string,
  field: "rangeMin" | "rangeMax",
  value: number
) => {
  if (!props.mapManager || !Number.isFinite(value)) {
    return;
  }
  const current = tracks.value.find((t) => t.trackId === trackId);
  if (
    current &&
    (field === "rangeMin"
      ? value >= current.rangeMax
      : value <= current.rangeMin)
  ) {
    toast.message(
      field === "rangeMin"
        ? `The minimum must be below the maximum (${current.rangeMax}). Raise the maximum first.`
        : `The maximum must be above the minimum (${current.rangeMin}). Lower the minimum first.`
    );
    // Show the range that is still in use rather than the rejected number.
    tracks.value = tracks.value.slice();
    await refreshTracks();
    return;
  }
  try {
    const options =
      field === "rangeMin"
        ? { rangeAuto: false, rangeMin: value }
        : { rangeAuto: false, rangeMax: value };
    await props.mapManager.linearTrackManager.updateTrack(trackId, options);
    await refreshTracks();
  } catch (err) {
    reportFailure("Set track range", err);
    // Restore the displayed range after a failed update.
    console.debug("Track range was not changed", err);
    await refreshTracks();
  }
};

const getTrackLogBase = (trackId: string): number => {
  return props.mapManager?.linearTrackManager.getTrackLogBase(trackId) ?? 10;
};

const onChangeLogBase = async (
  trackId: string,
  value: string
): Promise<void> => {
  const manager = props.mapManager?.linearTrackManager;
  if (!manager) return;
  const result = manager.setTrackLogBase(trackId, Number(value));
  if (!result.ok) toast.message(result.message);
};

const onStartPrecomputeAll = async () => {
  if (!props.mapManager) {
    return;
  }
  try {
    precomputeStatus.value =
      await props.mapManager.linearTrackManager.startPrecompute(
        undefined,
        true
      );
  } catch (err) {
    reportFailure("Precompute tracks", err);
  }
};

const stopPrecomputePolling = (): void => {
  if (precomputePollHandle !== null) window.clearInterval(precomputePollHandle);
  precomputePollHandle = null;
};
const onPreparationToggle = (open: boolean): void => {
  stopPrecomputePolling();
  if (disposed || !open) return;
  void refreshPrecomputeStatus();
  precomputePollHandle = window.setInterval(() => {
    void refreshPrecomputeStatus();
  }, 1200);
};

onMounted(async () => {
  unsubscribeTracks = props.mapManager?.linearTrackManager.subscribeTrackList(
    (snapshot) => {
      tracks.value = [...snapshot];
    }
  );
  await Promise.all([
    refreshTracks(),
    refreshPrecomputeStatus(),
    refreshSecondaryStatus(),
  ]);
});

onBeforeUnmount(() => {
  disposed = true;
  unsubscribeTracks?.();
  stopPrecomputePolling();
});
</script>

<style scoped>
.track-manager-root {
  /* 33b measures its text tokens on a 14px root. */
  --track-caption: .65625rem;
  --track-secondary-text: .7109375rem;
  --track-body-text: .765625rem;
  --track-heading: .9296875rem;
}
.modal-dialog {
  width: 900px;
  max-width: 100%;
  margin-inline: auto;
}
.tm-empty-dialog { width: min(560px, 100%); }
.tm {
  --tm-cols: 14px 22px minmax(0, 1fr) 78px 92px 118px 26px 26px 26px;
  --tm-border: var(--hict-ui-border, #d0d5dd);
  --tm-rule: var(--hict-subtle-border, #eaecf0);
  --tm-muted: var(--hict-ui-muted, #667085);
  --tm-secondary: var(--hict-ui-secondary, #475467);
  --tm-alt: var(--hict-ui-subtle, #f9fafb);
  --tm-bg: var(--hict-surface-bg, #fff);
  color: var(--hict-surface-fg, #1d2939);
  font-size: var(--track-body-text);
  line-height: 1.5;
  background: var(--tm-bg);
  border: 1px solid var(--tm-border);
  border-radius: 12px;
  box-shadow: var(--hict-surface-shadow);
}
.tm-head { display: flex; align-items: flex-start; gap: 12px; padding: 16px 20px 12px; border-bottom: 1px solid var(--tm-rule); }
.tm-head h2, .tm-small h2 { font-size: var(--track-heading); font-weight: 650; margin: 0; }
.tm-sub { font-size: var(--track-secondary-text); color: var(--tm-muted); margin: 2px 0 0; }
.tm-body { padding: 0 0 12px; }
.tm-empty-dialog .tm-body { padding-bottom: 16px; }
.tm-bar { display: flex; gap: 8px; align-items: center; padding: 12px 20px; flex-wrap: wrap; }
.tm-button {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  min-height: 36px; padding: 0 14px; border: 1px solid var(--hict-ui-border, #d0d5dd);
  border-radius: 8px; color: inherit; background: var(--hict-surface-bg, white);
  font-size: var(--track-body-text); font-weight: 600; white-space: nowrap;
}
.tm-primary { background: var(--hict-primary, #155eef); border-color: transparent; color: white; }
.tm-button:disabled, .tm-input:disabled { opacity: .5; }
.tm-filter {
  margin-left: auto; display: flex; align-items: center; gap: 6px; width: 220px;
  height: 36px; padding: 0 10px; border: 1px solid var(--tm-border); border-radius: 8px;
  color: var(--tm-muted);
}
.tm-filter input { width: 100%; min-width: 0; padding: 0; border: 0; background: transparent; color: inherit; }
.tm-list { margin: 0 20px; border: 1px solid var(--tm-rule); border-radius: 10px; overflow: hidden; }
.tm-colhead, .track-row { display: grid; grid-template-columns: var(--tm-cols); gap: 10px; align-items: center; }
.tm-colhead {
  padding: 7px 12px; background: var(--tm-alt); border-bottom: 1px solid var(--tm-rule);
  font-size: 11.5px; font-weight: 650; color: var(--tm-muted); text-transform: uppercase; letter-spacing: .04em;
}
.track-row { min-height: 52px; padding: 6px 12px; border-bottom: 1px solid var(--tm-rule); }
.track-row:last-child { border-bottom: 0; }
.track-row:focus-visible { outline: 2px solid var(--hict-primary); outline-offset: -2px; }
.tm-selected { background: var(--hict-primary-soft, #eff4ff); }
.tm-dragging { box-shadow: inset 0 2px var(--hict-primary); }
.tm-name { min-width: 0; line-height: 1.25; }
.tm-name b, .tm-name > span { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tm-name b { font-weight: 600; }
.tm-name span, .tm-folded { color: var(--tm-muted); font-size: var(--track-caption); }
.tm-name input {
  width: 100%; height: 28px; border: 1px solid var(--hict-primary);
  box-shadow: var(--hict-focus-ring); border-radius: 6px; padding: 0 8px; font-weight: 600;
  background: var(--tm-bg); color: inherit;
}
.tm-folded { display: none; }
.tm-num { font-size: var(--track-secondary-text); color: var(--tm-secondary); font-variant-numeric: tabular-nums; }
.tm-icon {
  padding: 0; border: 0; background: none; color: var(--tm-secondary);
  width: 26px; height: 26px; border-radius: 6px; display: grid; place-items: center; font-size: 15px;
}
.tm-icon[aria-pressed="false"] { opacity: .65; }
.tm-icon[aria-expanded="true"], .tm-icon:hover { background: var(--tm-alt); color: var(--hict-primary); }
.tm-grip { width: 14px; cursor: grab; touch-action: none; color: var(--tm-muted); }
.tm-grip:active { cursor: grabbing; }
.tm-swatch {
  appearance: none; cursor: pointer; width: 18px; height: 18px; border: 1px solid var(--tm-border);
  border-radius: 5px; padding: 0; background: transparent;
}
.tm-swatch::-webkit-color-swatch-wrapper { padding: 0; }
.tm-swatch::-webkit-color-swatch { border: 0; border-radius: 4px; }
.tm-swatch::-moz-color-swatch { border: 0; border-radius: 4px; }
.tm-type {
  display: inline-block; font-size: 11px; font-weight: 700; padding: 2px 7px;
  border-radius: 999px; background: var(--hict-ui-chip-bg, #f2f4f7); color: inherit; letter-spacing: .02em;
}
.tm-type[data-type="Weights"] { background: var(--hict-weights-soft, #f4f3ff); color: var(--hict-weights-fg, #5925dc); }
.tm-type[data-type="Search"] { background: var(--hict-search-soft, #fef6ee); color: var(--hict-search-fg, #b93815); }
.tm-axes, .tm-segments { display: inline-flex; width: fit-content; max-width: 100%; border: 1px solid var(--tm-border); border-radius: 6px; overflow: hidden; }
.tm-axes button, .tm-segments button {
  border: 0; padding: 3px 8px; font-size: 12px; color: var(--tm-secondary); background: transparent;
}
.tm-segments button { padding: 4px 9px; font-size: 12.5px; }
.tm-axes button + button, .tm-segments button + button { border-left: 1px solid var(--tm-border); }
.tm-axes button[aria-pressed="true"], .tm-segments button[aria-pressed="true"] {
  color: var(--hict-primary); background: var(--hict-primary-soft); font-weight: 650;
}
.tm-segments button:disabled { opacity: .55; }
.tm-axes button:focus-visible, .tm-segments button:focus-visible { outline-offset: -2px; }
.tm-style {
  grid-column: 3 / -1; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px 14px; padding: 10px 12px; margin: 4px 0 6px;
  background: var(--tm-bg); border: 1px solid var(--tm-rule); border-radius: 8px;
}
.tm-style label { display: block; font-size: var(--track-caption); color: var(--tm-secondary); font-weight: 600; }
.tm-style label:not(:has(.tm-input)) { margin-bottom: 3px; }
.tm-style label > .tm-input { margin-top: 3px; }
.tm-style-hint { grid-column: 3 / 5; align-self: end; font-size: 12px; color: var(--tm-muted); }
.tm-input {
  width: 100%; min-width: 0; height: 30px; border: 1px solid var(--tm-border); border-radius: 6px;
  padding: 0 8px; font-size: 13px; font-weight: 400; background: var(--tm-bg); color: inherit;
}
.tm-bounds { display: flex; gap: 6px; margin-top: 4px; }
.tm-colour { display: flex; align-items: center; gap: 4px; }
.tm-colour .tm-swatch { width: 14px; height: 14px; }
.tm-notice, :deep(.track-search-notice.manager-row) {
  grid-column: 3 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: 8px;
  margin-top: 2px; padding: 4px 8px; border: 1px solid var(--hict-warning-border, #fedf89);
  border-radius: 6px; font-size: var(--track-caption);
  color: var(--hict-warning, #93370d); background: var(--hict-warning-soft, #fffaeb);
}
.tm-notice button, :deep(.track-search-notice.manager-row button) { margin-left: auto; font-weight: 600; text-decoration: none; }
.tm-link { border: 0; padding: 0; background: none; color: var(--hict-primary); font-weight: 650; }
.tm-failed { background: var(--hict-danger-soft, #fef3f2); }
.tm-name .tm-error, .tm-error-icon { color: var(--hict-danger, #b42318); white-space: normal; }
.tm-error .tm-link { color: inherit; }
.spinner-border { width: 16px; height: 16px; border-width: 2px; }
.tm-actions { grid-column: -4 / -1; display: flex; gap: 6px; justify-content: flex-end; }
.tm-mini {
  min-height: 28px; padding: 0 8px; border: 1px solid var(--tm-border); border-radius: 6px;
  background: var(--tm-bg); color: inherit; font-size: 12.5px; font-weight: 600;
}
.tm-outline { color: var(--hict-primary); border-color: var(--hict-primary); }
.tm-no-matches { color: var(--tm-muted); padding: 10px 12px; margin: 0; }
.tm-adv { margin: 12px 20px 0; }
.tm-foot {
  display: flex; align-items: center; gap: 10px; padding: 12px 20px; border-top: 1px solid var(--tm-rule);
  color: inherit; background: var(--tm-bg);
}
.tm-undo {
  display: flex; align-items: center; gap: 8px; padding: 5px 10px; border-radius: 8px;
  font-size: var(--track-secondary-text); background: var(--tm-alt); border: 1px solid var(--tm-rule);
}
.tm-empty {
  margin: 16px 20px 0; border: 2px dashed var(--tm-border); border-radius: 12px;
  padding: 34px 20px; text-align: center; color: var(--tm-secondary);
}
.tm-empty > i { font-size: 30px; color: var(--tm-muted); }
.tm-empty h3 { font-size: 15px; font-weight: 650; color: var(--hict-surface-fg, #1d2939); margin: 8px 0 4px; }
.tm-empty p { font-size: 13px; margin: 0 0 14px; }
.tm-secondary-backdrop { z-index: 1067; }
.tm-secondary { z-index: 1068; }
.tm-secondary .modal-dialog { width: min(520px, calc(100% - 16px)); }
.tm-small {
  border-radius: 12px; color: var(--hict-surface-fg, #1d2939);
  font-size: var(--track-body-text); line-height: 1.5;
}
.tm-small header { padding: 16px 20px 6px; }
.tm-small p { margin: 4px 0 0; color: var(--hict-ui-muted, #667085); font-size: var(--track-secondary-text); }
.tm-weight-options { padding: 10px 20px; display: grid; gap: 10px; }
.tm-weight-option {
  display: grid; grid-template-columns: 18px 1fr; gap: 4px 10px;
  padding: 10px 12px; border: 1px solid var(--hict-subtle-border, #eaecf0); border-radius: 10px;
  font-size: var(--track-body-text);
}
.tm-weight-option.chosen { border-color: var(--hict-primary, #84adff); background: var(--hict-primary-soft, #eff4ff); }
.tm-weight-option input {
  appearance: none; grid-row: 1 / 3; width: 16px; height: 16px; margin-top: 2px;
  border: 1.5px solid var(--hict-ui-muted, #98a2b3); background: white; border-radius: 50%;
}
.tm-weight-option input:checked { border: 5px solid var(--hict-primary); }
.tm-weight-option b { font-weight: 600; }
.tm-weight-option span { grid-column: 2; font-size: var(--track-caption); color: var(--hict-ui-muted, #667085); }
.tm-weight-option.unavailable { opacity: .55; }
.tm-small footer { padding: 12px 20px 16px; display: flex; justify-content: flex-end; gap: 8px; }
.tm-details { padding: 10px 32px; max-height: 55vh; overflow: auto; }
.precompute-list { display: flex; flex-direction: column; gap: .35rem; }
.precompute-item { border: 1px solid var(--tm-rule); border-radius: 4px; padding: .35rem .5rem; }
@media (max-width: 939px) {
  .modal-dialog:not(.tm-empty-dialog) { width: 100%; }
}
@media (max-width: 719px) {
  .tm { --tm-cols: 14px 18px minmax(0, 1fr) 103px 26px 26px 26px; }
  .tm-type-column, .tm-count-column { display: none; }
  .tm-folded { display: block; }
  .tm-style { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .tm-style-hint { grid-column: 1 / -1; }
}
@media (max-width: 479px) {
  .tm { --tm-cols: 14px 18px minmax(0, 1fr) 26px 26px 26px; }
  .track-row, .tm-colhead { gap: 6px; }
  .tm-axes { grid-column: 3; grid-row: 2; }
  .tm-style, .tm-notice, :deep(.track-search-notice.manager-row) { grid-column: 1 / -1; }
  .tm-list { margin-inline: 10px; }
  .tm-filter { margin-left: 0; }
  .tm-colhead > span:nth-child(6) { display: none; }
}
</style>
