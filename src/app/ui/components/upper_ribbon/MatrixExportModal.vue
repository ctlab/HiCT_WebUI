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
  <div class="modal-backdrop fade show"></div>
  <div
    class="modal fade show export-matrix-shell"
    tabindex="-1"
    ref="modalFocusElement"
    role="dialog"
    aria-modal="true"
    aria-labelledby="matrix-export-title"
  >
    <div
      class="modal-dialog modal-dialog-centered modal-dialog-scrollable hict-heavy-dialog matrix-export-dialog"
    >
      <div class="modal-content">
        <div class="modal-header">
          <div>
            <h5 id="matrix-export-title" class="modal-title">
              Export contact map…
            </h5>
            <p class="mb-0 small text-muted">
              Write the map in Cooler format for other tools (cooler, hictk, HiGlass, Juicebox via hictk).
            </p>
          </div>
          <button
            type="button"
            class="btn-close"
            aria-label="Close dialog"
            @click="emit('dismissed')"
          ></button>
        </div>
        <div class="modal-body">
          <div v-if="errorMessage" class="alert alert-danger py-2">
            {{ errorMessage }}
          </div>

          <div class="row g-3 mb-3">
          <div class="col-md-6">
            <label class="form-label" for="export-source-map">Map</label>
            <div class="input-group">
              <input
                id="export-source-map"
                class="form-control"
                type="text"
                readonly
                :value="sourceFilename || 'Select .hict.hdf5 matrix'"
              />
              <button
                class="btn btn-outline-secondary"
                type="button"
                @click="selectorKind = 'source'"
              >
                Browse…
              </button>
            </div>
          </div>

          <fieldset class="col-md-6">
            <legend class="form-label fs-6">Assembly order</legend>
            <div class="btn-group export-segments">
            <div
              v-for="option in assemblyOrderOptions"
              :key="option.value"
            >
                <input
                  v-model="assemblyOrder"
                  :id="'matrix-order-' + option.value"
                  class="btn-check"
                  name="export-assembly-order"
                  type="radio"
                  :value="option.value"
                  :disabled="option.value === 'current' && sourceFilename !== props.initialSourceFilename"
                />
              <label class="btn btn-sm btn-outline-primary" :for="'matrix-order-' + option.value">
                {{ option.label }}
              </label>
            </div>
            </div>
          </fieldset>
          </div>

          <div v-if="assemblyOrder === 'agp'" class="mb-3">
            <label class="form-label" for="export-matrix-agp">Assembly file</label>
            <div class="input-group">
              <input
                id="export-matrix-agp"
                class="form-control"
                type="text"
                readonly
                :value="customAgpFilename"
                placeholder="Select an AGP file"
              />
              <button
                class="btn btn-outline-secondary"
                type="button"
                @click="selectorKind = 'agp'"
              >
                Browse…
              </button>
              <button
                class="btn btn-outline-danger"
                type="button"
                :disabled="!customAgpFilename"
                @click="customAgpFilename = ''"
              >
                Clear
              </button>
            </div>
          </div>

          <fieldset class="mb-3">
            <legend class="form-label fs-6 d-flex align-items-center gap-2">
              How to make the resolutions
              <button type="button" class="btn btn-sm btn-outline-secondary py-0"
                aria-label="Compare export methods" :aria-expanded="showComparison"
                @click="showComparison = !showComparison">?</button>
            </legend>
            <div class="export-methods">
              <label class="export-method" :class="{ selected: exportMethod === 'direct' }">
                <input v-model="exportMethod" type="radio" name="matrix-export-method" value="direct" />
                <span>
                  <strong>All resolutions from this map <span class="export-fastest">Fastest</span></strong>
                  Exactly what you see in HiCT at each zoom level.
                  <ul v-if="exportMethod === 'direct'">
                    <li>{{ resolutions.length }} {{ resolutions.length === 1 ? "resolution" : "resolutions" }}, written in parallel</li>
                    <li>Keeps the map’s balancing weights</li>
                  </ul>
                </span>
              </label>
              <label class="export-method" :class="{ selected: exportMethod === 'hictk' }"
                :title="rebuildUnavailable || undefined">
                <input v-model="exportMethod" type="radio" name="matrix-export-method" value="hictk"
                  :disabled="!!rebuildUnavailable" />
                <span>
                  <strong>Rebuild with hictk</strong>
                  Choose the resolutions; hictk builds them from the finest one and balances them.
                  <ul v-if="exportMethod === 'direct'">
                    <li>Any resolutions that are multiples of {{ formatResolution(baseResolution || finestResolution) }}</li>
                    <li>ICE, SCALE or VC balancing</li>
                  </ul>
                  <small v-if="rebuildUnavailable" class="d-block text-muted mt-1">{{ rebuildUnavailable }}</small>
                </span>
              </label>
            </div>
          </fieldset>

          <div v-if="showComparison" class="table-responsive mb-3">
            <table class="table table-sm table-bordered small mb-0">
              <thead><tr><th></th><th>All resolutions from this map (Direct)</th><th>Rebuild with hictk</th></tr></thead>
              <tbody>
                <tr><th>Resolutions</th><td>Exactly the ones in the .hict.hdf5</td><td>Your choice, multiples of the base</td></tr>
                <tr><th>Pixels at coarse resolutions</th><td>As HiCT shows them</td><td>Summed from the finest resolution</td></tr>
                <tr><th>Balancing weights</th><td>Kept from the map (exact unless bins were removed); optional hictk rebalance</td><td>Computed by hictk (ICE, SCALE, VC or none)</td></tr>
                <tr><th>Speed (orangutan map, 13 resolutions, 24 threads)</th><td>Target ≤ 1.5 min (2.0.543: 5 min 32 s, 1 core)</td><td>Several minutes; hictk builds resolutions one by one</td></tr>
                <tr><th>Needs hictk</th><td>No</td><td>Yes (bundled)</td></tr>
              </tbody>
            </table>
          </div>

          <div v-if="exportMethod === 'hictk'" class="mb-3">
            <label for="matrix-export-base" class="form-label">Base resolution</label>
            <select id="matrix-export-base" v-model.number="baseResolution" class="form-select export-resolution-select">
              <option v-for="level in info?.resolutions" :key="level.resolution" :disabled="level.floatingPoint" :value="level.resolution">
                {{ formatResolution(level.resolution) }}{{ level.resolution === finestResolution ? " (finest in this map)" : "" }}
              </option>
            </select>
          </div>
          <div v-if="exportMethod === 'direct' && !singleCooler" class="mb-3">
            <div class="form-label">Resolutions in the file</div>
            <div class="export-chips">
              <span v-for="resolution in resolutions" :key="resolution" class="export-chip export-chip-static">{{ formatResolution(resolution) }}</span>
            </div>
            <small v-if="resolutions.length" class="text-muted d-block mt-1">
              All {{ resolutions.length }} resolutions of this map are written. To write fewer or different ones, choose “Rebuild with hictk”, or save as <b>.cool</b> for a single resolution.
            </small>
          </div>

          <div v-if="exportMethod === 'hictk' && !singleCooler" class="mb-3">
            <div class="form-label">Resolutions to build</div>
            <div class="btn-group flex-wrap mb-2" aria-label="Resolution presets">
              <button v-for="option in presets" :key="option.value" type="button" class="btn btn-sm"
                :class="preset === option.value ? 'btn-primary' : 'btn-outline-secondary'"
                :aria-pressed="preset === option.value"
                @click="selectPreset(option.value)">{{ option.label }}</button>
            </div>
            <div v-if="preset !== 'automatic'" class="export-chips">
              <button v-for="resolution in resolutionChoices" :key="resolution" type="button" class="export-chip"
                :class="{ selected: selectedTargets.includes(resolution) }"
                :disabled="!validTarget(resolution)" :aria-pressed="selectedTargets.includes(resolution)"
                :title="validTarget(resolution) ? undefined : multipleError(resolution)"
                @click="toggleTarget(resolution)">{{ formatResolution(resolution) }}</button>
              <button type="button" class="export-chip add" @click="selectPreset('custom')"><i class="bi bi-plus" /> Add…</button>
            </div>
            <input v-if="preset === 'custom'" v-model="customResolutions" class="form-control mt-2"
              aria-label="Custom resolutions" placeholder="1kb, 5kb, 1Mb" type="text" />
            <small v-if="preset !== 'automatic'" class="text-muted d-block mt-1">
              {{ selectedTargets.length }} selected. Every resolution must be a multiple of the base. Click a chip to toggle it.
            </small>
          </div>

          <div v-if="exportMethod === 'direct' && removedContigs > 0" class="export-warning mb-3">
            <i class="bi bi-exclamation-triangle" aria-hidden="true" />
            <div>
              <strong v-if="debrisContigs">{{ debrisContigs }} {{ debrisContigs === 1 ? "contig is" : "contigs are" }} in debris.</strong>
              <strong v-else>Some contigs have removed or hidden bins.</strong>
              The map’s balancing weights were computed before they were removed, so the exported weights are approximate.
              <label class="form-check form-switch mt-1">
                <input v-model="rebalanceDirect" type="checkbox" class="form-check-input" role="switch"
                  :disabled="!info?.hictkAvailable || effectiveApproximateRebin" />
                Rebalance every resolution with hictk (ICE) after export
              </label>
            </div>
          </div>

          <div class="row g-3 mb-3">
          <div v-if="exportMethod === 'hictk'" class="col-md-6">
            <label class="form-label" for="export-matrix-balancing">Balancing</label>
            <select id="export-matrix-balancing" v-model="balancing" class="form-select">
              <option value="ice">ICE (recommended)</option>
              <option value="scale">SCALE</option>
              <option value="vc">VC</option>
              <option value="none">None</option>
            </select>
          </div>
          <div :class="exportMethod === 'hictk' ? 'col-md-6' : 'col-12'">
            <label class="form-label" for="export-matrix-filename">Save as</label>
            <div class="input-group">
            <input
              id="export-matrix-filename"
              v-model="outputFilename"
              class="form-control"
              type="text"
              placeholder="matrix.mcool"
              @input="outputFilenameTouched = true"
            />
              <button class="btn btn-outline-secondary" type="button" @click="selectorKind = 'destination'">Choose…</button>
            </div>
            <small class="text-muted">
              .mcool keeps several resolutions; .cool keeps one (you choose which).
            </small>
          </div>
          </div>

          <div v-if="singleCooler" class="mb-3">
            <label class="form-label" for="matrix-export-single">Resolution</label>
            <select id="matrix-export-single" v-model.number="singleResolution" class="form-select export-resolution-select">
              <option v-for="resolution in singleChoices" :key="resolution" :value="resolution">{{ formatResolution(resolution) }}</option>
            </select>
            <small class="text-muted">A .cool file holds one resolution. Direct copies it from the map; with hictk it is rebuilt from the base and balanced.</small>
          </div>

          <div v-if="exportMethod === 'hictk'" class="export-information mb-3">
            <i class="bi bi-info-circle" aria-hidden="true" />
            Coarser resolutions are summed from the finest one in the current assembly order, so they can differ slightly from what HiCT shows at coarse zoom near contig ends. hictk builds and balances them; HiCT runs the balancing of different resolutions at the same time.
          </div>
          <div v-if="info" class="export-summary mb-3">
            <span>
              <i class="bi bi-hdd" /> About {{ formatBytes(estimatedBytes) }} ·
              <template v-if="exportMethod === 'hictk'">temp about {{ formatBytes(estimatedRebuildTemporaryBytes) }} · </template>
              {{ formatBytes(info.freeBytes) }} free
            </span>
            <span><i class="bi bi-cpu" /> Up to {{ parallelism > 0 ? parallelism : info.threads }} threads</span>
            <span><i class="bi bi-memory" /> Up to {{ formatBytes(memoryLimitBytes || info.memoryLimitBytes) }} memory</span>
            <span v-if="estimateSeconds > 0"><i class="bi bi-clock" /> About {{ formatTime(estimateSeconds) }}</span>
          </div>
          <p v-else-if="infoLoading" role="status" class="small text-muted mb-3">
            <span class="spinner-border spinner-border-sm me-2" aria-hidden="true" /> Reading map resolutions…
          </p>

          <p
            v-if="useCurrentAssembly && hasSequenceCuts"
            class="small text-muted mb-3"
          >
            This assembly contains sequence cuts. Enable approximate rebinning
            under Advanced to export its current layout.
          </p>
          <AdvancedSection
            dialog-id="matrix-export"
            hint="compression, threads, memory limit, overwrite, sequence-cut rebinning"
          >
            <div class="row g-2 mb-3">
              <div class="col-md-4">
                <label class="form-label" for="export-matrix-compression">Compression</label>
                <select
                  id="export-matrix-compression"
                  v-model="compressionAlgorithm"
                  class="form-select"
                >
                  <option value="deflate">deflate</option>
                  <option value="zstd" disabled>zstd (unavailable)</option>
                  <option value="lzf" disabled>lzf (unavailable)</option>
                </select>
                <small class="text-muted">
                  Cooler export supports Deflate. Level 0 leaves interaction
                  data uncompressed.
                </small>
              </div>
              <div class="col-md-2">
                <label class="form-label" for="export-matrix-level">Level</label>
                <input
                  id="export-matrix-level"
                  v-model.number="compression"
                  class="form-control"
                  type="number"
                  min="0"
                  max="9"
                />
              </div>
              <div class="col-md-2">
                <label class="form-label" for="export-matrix-threads">Threads</label>
                <input
                  id="export-matrix-threads"
                  v-model.number="parallelism"
                  class="form-control"
                  type="number"
                  min="-1"
                  title="-1: automatic server CPU allocation"
                />
              </div>
              <div class="col-md-4">
                <label class="form-label" for="export-matrix-memory">Memory limit (GiB)</label>
                <input id="export-matrix-memory" v-model.number="memoryGiB" class="form-control" type="number"
                  min="0.25" step="0.25" :placeholder="info ? String(info.memoryLimitBytes / 2 ** 30) : 'Automatic'" />
              </div>
            </div>

            <div class="form-check mb-3">
              <input
                id="export-overwrite"
                v-model="overwrite"
                class="form-check-input"
                type="checkbox"
              />
              <label class="form-check-label" for="export-overwrite">
                Overwrite existing output
              </label>
            </div>
            <div
              v-if="useCurrentAssembly || assemblyOrder === 'agp'"
              class="mb-3"
            >
              <div class="form-check">
                <input
                  id="export-approximate-rebin"
                  v-model="approximateRebin"
                  class="form-check-input"
                  type="checkbox"
                />
                <label class="form-check-label" for="export-approximate-rebin"
                  >Approximate rebinning for sequence cuts</label
                >
              </div>
              <small class="text-muted"
                >Distribute contacts by sequence overlap. Exported counts can be
                fractional estimates; the original HiCT data stays
                unchanged.</small
              >
            </div>

            <div class="job-history-panel mb-3">
              <div
                class="d-flex flex-wrap align-items-center justify-content-between gap-2"
              >
                <div>
                  <strong>Conversion jobs</strong>
                  <small class="text-muted d-block">
                    Reopen this window and use this list to check exports started
                    earlier.
                  </small>
                </div>
                <button
                  class="btn btn-sm btn-outline-secondary"
                  type="button"
                  :disabled="jobsLoading"
                  @click="loadConversionJobs"
                >
                  <span
                    v-if="jobsLoading"
                    class="spinner-border spinner-border-sm me-1"
                  ></span>
                  Refresh jobs
                </button>
              </div>
              <div v-if="recentJobs.length" class="job-history-list mt-2">
                <button
                  v-for="job in recentJobs"
                  :key="job.jobId"
                  class="job-history-item"
                  :class="{ active: job.jobId === jobId }"
                  type="button"
                  @click="jobId = job.jobId"
                >
                  <span class="job-history-main">
                    {{ job.outputFilename || job.sourceFilename }}
                  </span>
                  <span class="job-history-meta">
                    {{ job.direction }} · {{ job.status }} ·
                    {{ Math.round((job.overallProgress ?? 0) * 100) }}%
                  </span>
                </button>
              </div>
            </div>
          </AdvancedSection>

          <ConverterStatusChecker
            v-if="jobId"
            :network-manager="props.networkManager"
            :job-id="jobId"
          />
        </div>
        <div class="modal-footer hict-modal-footer">
          <span v-if="submitError" role="alert" class="text-danger small me-auto">{{
            submitError
          }}</span>
          <button
            class="btn btn-outline-secondary"
            type="button"
            @click="emit('dismissed')"
          >
            Cancel
          </button>
          <button
            class="btn btn-primary"
            type="button"
            :disabled="
              submitting || infoLoading || !info || !sourceFilename || missingAgp || !!submitError
            "
            @click="startExport"
          >
            <span
              v-if="submitting"
              class="spinner-border spinner-border-sm me-2"
            ></span>
            Export
          </button>
        </div>
      </div>
    </div>
  </div>

  <UniversalFileSelector
    v-if="selectorKind"
    :network-manager="props.networkManager"
    :z-index="1070"
    :title="
      selectorKind === 'source'
        ? 'Select source .hict.hdf5'
        : selectorKind === 'agp' ? 'Select custom AGP' : 'Choose an output filename'
    "
    :file-type="selectorKind === 'source' ? '.hict.hdf5' : selectorKind === 'agp' ? '.agp' : '.mcool'"
    :file-name-predicate="
      selectorKind === 'source' ? isHictFilename : selectorKind === 'agp' ? isAgpFilename : isCoolerFilename
    "
    @selected="onFileSelected"
    @dismissed="selectorKind = null"
  />
</template>

<script setup lang="ts">
import AdvancedSection from "@/app/ui/components/common/AdvancedSection.vue";
import { useEscDismissableDialog } from "@/app/ui/escapeDialogRegistry";
import { useModalFocus } from "@/app/ui/modalFocus";
import { computed, onMounted, ref, watch } from "vue";
import type { NetworkManager } from "@/app/core/net/NetworkManager";
import { StartConversionJobRequest } from "@/app/core/net/api/request";
import type { ConversionJobResponse, MatrixExportInfo } from "@/app/core/net/api/response";
import { ContigHideType } from "@/app/core/domain/common";
import { formatLength as formatResolution } from "@/app/core/format/formatSignal";
import { formatEstimateBytes as formatBytes } from "@/app/core/sequence/formatEstimateBytes";
import UniversalFileSelector from "@/app/ui/components/upper_ribbon/UniversalFileSelector.vue";
import ConverterStatusChecker from "@/app/ui/components/upper_ribbon/converter/ConverterStatusChecker.vue";

const emit = defineEmits<{
  (e: "dismissed"): void;
}>();

const props = defineProps<{
  networkManager: NetworkManager;
  initialSourceFilename?: string;
}>();

const sourceFilename = ref(props.initialSourceFilename ?? "");
const customAgpFilename = ref("");
const assemblyOrderOptions = [
  { value: "current", label: "Current" },
  { value: "original", label: "Original" },
  { value: "agp", label: "From AGP file…" },
] as const;
const assemblyOrder = ref<"current" | "original" | "agp">(props.initialSourceFilename ? "current" : "original");
const useCurrentAssembly = computed(() => assemblyOrder.value === "current");
const exportAgpFilename = computed(() =>
  assemblyOrder.value === "agp" ? customAgpFilename.value : ""
);
const missingAgp = computed(
  () => assemblyOrder.value === "agp" && !exportAgpFilename.value
);
const approximateRebin = ref(false);
const hasSequenceCuts = computed(
  () =>
    props.networkManager.mapManager?.contigDimensionHolder.contigDescriptors.some(
      (d) => d.contigSharedBinSlice
    ) ?? false
);
const overwrite = ref(false);
const compressionAlgorithm = ref("deflate");
const compression = ref(6);
const parallelism = ref(-1);
const memoryGiB = ref<number | "">("");
const memoryLimitBytes = computed(() => memoryGiB.value === "" ? undefined : Math.round(memoryGiB.value * 2 ** 30));
const info = ref<MatrixExportInfo | null>(null);
const infoLoading = ref(false);
const infoError = ref("");
const exportMethod = ref<"direct" | "hictk">("direct");
const balancing = ref<"ice" | "scale" | "vc" | "none">("ice");
const rebalanceDirect = ref(false);
const showComparison = ref(false);
const baseResolution = ref(0);
const singleResolution = ref(0);
const outputFilename = ref("");
const outputFilenameTouched = ref(false);
const selectorKind = ref<"source" | "agp" | "destination" | null>(null);
const submitting = ref(false);
const errorMessage = ref("");
const jobId = ref("");
const jobsLoading = ref(false);
const recentJobs = ref<ConversionJobResponse[]>([]);
const resolutions = computed(() => info.value?.resolutions.map((level) => level.resolution) ?? []);
const finestResolution = computed(() => resolutions.value[0] ?? 0);
const singleCooler = computed(() => /\.cool$/i.test(outputFilename.value));
const effectiveApproximateRebin = computed(
  () => approximateRebin.value && (useCurrentAssembly.value || !!exportAgpFilename.value)
);
const rebuildUnavailable = computed(() => {
  if (effectiveApproximateRebin.value || info.value?.resolutions.some((level) => level.floatingPoint)) {
    return "hictk rebuild needs integer counts; use All resolutions from this map";
  }
  if (info.value && !info.value.hictkAvailable) return "hictk is not available in this installation";
  return "";
});
const fixed4dn = [1_000, 2_000, 5_000, 10_000, 25_000, 50_000, 100_000, 250_000, 500_000, 1_000_000, 2_500_000];
const presets = [
  { value: "map", label: "Same as this map" },
  { value: "4dn", label: "4DN standard" },
  { value: "automatic", label: "hictk default" },
  { value: "custom", label: "Custom" },
] as const;
type Preset = typeof presets[number]["value"];
const preset = ref<Preset>("map");
const presetTargets = ref<number[]>([]);
const customResolutions = ref("");
const customTargets = computed(() => parseTargets(customResolutions.value));
const selectedTargets = computed(() => preset.value === "custom" ? customTargets.value.values : presetTargets.value);
const resolutionChoices = computed(() => sortedUnique([
  ...resolutions.value, ...fixed4dn.filter((value) => value >= baseResolution.value),
  ...customTargets.value.values,
]));
const singleChoices = computed(() => exportMethod.value === "direct" ? resolutions.value
  : sortedUnique([baseResolution.value, ...resolutionChoices.value]).filter(validTarget));
const debrisContigs = computed(() => useCurrentAssembly.value
  ? Math.max(0, (info.value?.originalContigCount ?? 0) -
    (props.networkManager.mapManager?.contigDimensionHolder.contigDescriptors.length ?? 0)) : 0);
const removedContigs = computed(() => {
  if (!useCurrentAssembly.value) return 0;
  const descriptors = props.networkManager.mapManager?.contigDimensionHolder.contigDescriptors ?? [];
  const hidden = descriptors.filter((descriptor) => descriptor.contigSharedBinSlice ||
    Array.from(descriptor.presenceAtResolution.values()).includes(ContigHideType.FORCED_HIDDEN)).length;
  const remainingBp = descriptors.reduce((total, descriptor) => total + descriptor.contigLengthBp, 0);
  return Math.max(hidden + debrisContigs.value, remainingBp < (info.value?.originalLengthBp ?? 0) ? 1 : 0);
});

const allPixels = computed(() => info.value?.resolutions.reduce((total, level) => total + level.estimatedPixels, 0) ?? 0);
const pixelsToExport = computed(() => {
  if (exportMethod.value === "direct") {
    return singleCooler.value ? (info.value?.resolutions.find((level) => level.resolution === singleResolution.value)?.estimatedPixels ?? 0)
      : allPixels.value;
  }
  const basePixels = info.value?.resolutions.find((level) => level.resolution === baseResolution.value)?.estimatedPixels ?? 0;
  const targets = singleCooler.value ? [singleResolution.value] : selectedTargets.value;
  return targets.length ? targets.reduce((total, target) =>
    total + basePixels * Math.min(1, Math.sqrt(baseResolution.value / Math.max(1, target))), 0) : allPixels.value;
});
const estimatedBytes = computed(() => Math.max(0, Math.round(
  (info.value?.sourceBytes ?? 0) * (allPixels.value ? pixelsToExport.value / allPixels.value : 1)
)));
const estimatedRebuildTemporaryBytes = computed(() => {
  if (exportMethod.value !== "hictk" || !allPixels.value) return 0;
  const basePixels = info.value?.resolutions.find((level) => level.resolution === baseResolution.value)?.estimatedPixels ?? 0;
  return Math.round((info.value?.sourceBytes ?? 0) * basePixels / allPixels.value);
});
const estimateSeconds = computed(() => {
  const rate = exportMethod.value === "direct" ? info.value?.directPixelsPerSecond : info.value?.rebuildPixelsPerSecond;
  return rate ? Math.max(1, Math.round(pixelsToExport.value / rate)) : 0;
});

const numericError = computed(() => {
  if (
    !Number.isInteger(compression.value) ||
    compression.value < 0 ||
    compression.value > 9
  )
    return "Compression level must be a whole number from 0 to 9.";
  if (
    !Number.isInteger(parallelism.value) ||
    parallelism.value < -1 ||
    parallelism.value > 2147483647
  )
    return "Threads must be a whole number from -1 to 2147483647.";
  if (memoryGiB.value !== "" && (!Number.isSafeInteger(memoryLimitBytes.value ?? NaN) || memoryGiB.value < 0.25)) {
    return "Memory limit must be at least 0.25 GiB.";
  }
  return "";
});
const submitError = computed(() => {
  if (numericError.value) return numericError.value;
  if (infoError.value) return infoError.value;
  if (sourceFilename.value && !isCoolerFilename(outputFilename.value)) return "Enter a .cool or .mcool filename.";
  if (exportMethod.value === "hictk" && !singleCooler.value && preset.value !== "automatic") {
    if (preset.value === "custom" && customTargets.value.error) return customTargets.value.error;
    const invalid = selectedTargets.value.find((resolution) => !validTarget(resolution));
    if (invalid !== undefined) return multipleError(invalid);
    if (!selectedTargets.value.length) return "Choose at least one resolution.";
  }
  const requiredBytes = estimatedBytes.value + estimatedRebuildTemporaryBytes.value;
  if (info.value && requiredBytes > info.value.freeBytes) {
    return `Not enough free space: needs about ${formatBytes(requiredBytes)}, ${formatBytes(info.value.freeBytes)} free`;
  }
  return "";
});

watch(
  [
    effectiveApproximateRebin,
    assemblyOrder,
    exportAgpFilename,
    sourceFilename,
  ],
  () => {
    errorMessage.value = "";
  }
);

watch(
  () => props.initialSourceFilename,
  (filename) => {
    if (!sourceFilename.value && filename) {
      sourceFilename.value = filename;
    }
  }
);

watch(
  [sourceFilename, assemblyOrder],
  () => {
    if (!outputFilenameTouched.value) {
      outputFilename.value = defaultOutputFilename(sourceFilename.value);
    }
  },
  { immediate: true }
);

watch([sourceFilename, outputFilename], ([source, output], _previous, onCleanup) => {
  infoError.value = "";
  if (!source || !isCoolerFilename(output)) {
    info.value = null;
    infoLoading.value = false;
    return;
  }
  infoLoading.value = true;
  let current = true;
  const timer = window.setTimeout(async () => {
    try {
      const metadata = await props.networkManager.requestManager.matrixExportInfo(source, output);
      if (current) info.value = metadata;
    } catch (error) {
      if (current) {
        info.value = null;
        infoError.value = error instanceof Error ? error.message : String(error);
      }
    } finally {
      if (current) infoLoading.value = false;
    }
  }, 200);
  onCleanup(() => {
    current = false;
    window.clearTimeout(timer);
  });
}, { immediate: true });

watch(info, (metadata) => {
  const eligible = metadata?.resolutions.filter((level) => !level.floatingPoint) ?? [];
  if (!eligible.some((level) => level.resolution === baseResolution.value)) {
    baseResolution.value = eligible[0]?.resolution ?? 0;
  }
  if (preset.value !== "custom") selectPreset(preset.value);
});
watch(baseResolution, () => {
  if (preset.value !== "custom") selectPreset(preset.value);
});
watch(singleChoices, (levels) => {
  if (!levels.includes(singleResolution.value)) singleResolution.value = levels[0] ?? 0;
}, { immediate: true });
watch(rebuildUnavailable, (unavailable) => {
  if (unavailable) exportMethod.value = "direct";
});

function isHictFilename(filename: string): boolean {
  return filename.toLowerCase().endsWith(".hict.hdf5");
}

function isAgpFilename(filename: string): boolean {
  return filename.toLowerCase().endsWith(".agp");
}

function isCoolerFilename(filename: string): boolean {
  return /\.m?cool$/i.test(filename);
}

function onFileSelected(filename: string): void {
  if (selectorKind.value === "source") {
    sourceFilename.value = filename;
    if (filename !== props.initialSourceFilename && useCurrentAssembly.value) assemblyOrder.value = "original";
  } else if (selectorKind.value === "agp") {
    customAgpFilename.value = filename;
  } else if (selectorKind.value === "destination") {
    outputFilenameTouched.value = true;
    outputFilename.value = filename;
  }
  selectorKind.value = null;
}

function defaultOutputFilename(filename: string): string {
  if (!filename) return "";
  const suffix = assemblyOrder.value === "current" ? ".current" : "";
  return `${filename.replace(/\.hict\.hdf5$/i, "")}${suffix}.mcool`;
}

function sortedUnique(values: readonly number[]): number[] {
  return Array.from(new Set(values)).sort((left, right) => left - right);
}

function validTarget(value: number): boolean {
  return baseResolution.value > 0 && value >= baseResolution.value && value % baseResolution.value === 0;
}

function multipleError(value: number): string {
  return `${value} is not a multiple of the base resolution ${baseResolution.value}`;
}

function parseTargets(text: string): { values: number[]; error: string } {
  const values: number[] = [];
  for (const token of text.split(",").map((part) => part.trim()).filter(Boolean)) {
    const match = /^(\d+(?:\.\d+)?)\s*(bp|kb|mb)?$/i.exec(token);
    const unit = match?.[2]?.toLowerCase();
    const value = Number(match?.[1]) * (unit === "kb" ? 1_000 : unit === "mb" ? 1_000_000 : 1);
    if (!Number.isSafeInteger(value) || value < 1) return { values: sortedUnique(values), error: `Invalid resolution: ${token}` };
    values.push(value);
  }
  return { values: sortedUnique(values), error: "" };
}

function selectPreset(value: Preset): void {
  if (value === "custom" && preset.value !== "custom") {
    customResolutions.value = selectedTargets.value.join(", ");
  }
  preset.value = value;
  if (value === "map") presetTargets.value = resolutions.value.filter(validTarget);
  if (value === "4dn") presetTargets.value = fixed4dn.filter(validTarget);
  if (value === "automatic") presetTargets.value = [];
}

function toggleTarget(resolution: number): void {
  if (!validTarget(resolution)) return;
  const next = selectedTargets.value.includes(resolution)
    ? selectedTargets.value.filter((value) => value !== resolution)
    : sortedUnique([...selectedTargets.value, resolution]);
  preset.value = "custom";
  customResolutions.value = next.join(", ");
}

function formatTime(seconds: number): string {
  return seconds >= 60 ? `${Math.floor(seconds / 60)} min ${seconds % 60} s` : `${seconds} s`;
}

function loadConversionJobs(): void {
  jobsLoading.value = true;
  props.networkManager.requestManager
    .listConversionJobs()
    .then((jobs) => {
      recentJobs.value = jobs
        .filter(
          (job) =>
            job.direction === "hict-to-mcool" ||
            ["queued", "running"].includes((job.status ?? "").toLowerCase())
        )
        .sort((a, b) => {
          const aRunning = ["queued", "running"].includes(
            (a.status ?? "").toLowerCase()
          )
            ? 1
            : 0;
          const bRunning = ["queued", "running"].includes(
            (b.status ?? "").toLowerCase()
          )
            ? 1
            : 0;
          return bRunning - aRunning;
        });
    })
    .catch((error: unknown) => {
      errorMessage.value =
        error instanceof Error ? error.message : String(error);
    })
    .finally(() => {
      jobsLoading.value = false;
    });
}

async function startExport(): Promise<void> {
  if (submitError.value || missingAgp.value || !info.value || infoLoading.value) return;
  if (!sourceFilename.value) {
    errorMessage.value = "Select a .hict.hdf5 source matrix first.";
    return;
  }
  if (
    useCurrentAssembly.value &&
    hasSequenceCuts.value &&
    !effectiveApproximateRebin.value
  ) {
    errorMessage.value =
      "Enable approximate rebinning under Advanced to export the edited assembly, or choose Original order in the file.";
    return;
  }
  submitting.value = true;
  errorMessage.value = "";
  jobId.value = "";
  try {
    const response =
      await props.networkManager.requestManager.startConversionJob(
        new StartConversionJobRequest({
          filename: sourceFilename.value,
          direction: "hict-to-mcool",
          outputFilename: outputFilename.value,
          useCurrentAssembly: useCurrentAssembly.value,
          assemblyFilename: exportAgpFilename.value || undefined,
          overwrite: overwrite.value,
          compression: compression.value,
          compressionAlgorithm: compressionAlgorithm.value,
          parallelism: parallelism.value,
          exportMode: exportMethod.value,
          approximateRebin: effectiveApproximateRebin.value,
          baseResolution: exportMethod.value === "hictk" ? baseResolution.value
            : singleCooler.value ? singleResolution.value : undefined,
          targetResolutions: exportMethod.value === "hictk"
            ? singleCooler.value ? [singleResolution.value] : selectedTargets.value : undefined,
          balancing: exportMethod.value === "hictk" ? balancing.value : undefined,
          rebalanceDirect: exportMethod.value === "direct" && removedContigs.value > 0 &&
            info.value.hictkAvailable && !effectiveApproximateRebin.value && rebalanceDirect.value,
          balanceExportedCoolers: false,
          memoryLimitBytes: memoryLimitBytes.value,
        })
      );
    jobId.value = response.jobId;
    loadConversionJobs();
  } catch (error: unknown) {
    errorMessage.value = error instanceof Error ? error.message : String(error);
  } finally {
    submitting.value = false;
  }
}

onMounted(() => {
  loadConversionJobs();
});

const modalFocusElement = ref<HTMLElement | null>(null);
useModalFocus(modalFocusElement);
useEscDismissableDialog({
  priority: 1055,
  isOpen: () => true,
  requestClose: () => emit("dismissed"),
});
</script>

<style scoped>
.export-matrix-shell {
  display: block;
  z-index: 1055;
}

.matrix-export-dialog {
  --bs-modal-width: 720px;
}

.export-methods {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
  gap: 10px;
}

.export-method {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 11px 13px;
  border: 1.5px solid #eaecf0;
  border-radius: 10px;
  font-size: .8125rem;
}

.export-method.selected {
  border-color: var(--bs-primary);
  background: #eff6ff;
}

.export-method input {
  flex: none;
  margin-top: 3px;
  accent-color: var(--bs-primary);
}

.export-method strong {
  display: block;
  font-size: .875rem;
  margin-bottom: 2px;
}

.export-method ul {
  margin: 4px 0 0;
  padding-left: 16px;
  color: #475467;
}

.export-fastest {
  display: inline-block;
  margin-left: 4px;
  border-radius: 999px;
  background: #dbeafe;
  color: #1d4ed8;
  font-size: .65rem;
  padding: 1px 7px;
}

.export-segments {
  flex-wrap: wrap;
}

.export-segments label {
  white-space: nowrap;
}

.export-chips, .export-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.export-chip {
  border: 1px solid #d0d5dd;
  border-radius: 999px;
  background: white;
  font-variant-numeric: tabular-nums;
  font-size: .78rem;
  padding: 2px 10px;
}

.export-chip-static {
  background: #f2f4f7;
  color: #344054;
}

.export-chip.selected {
  background: var(--bs-primary);
  border-color: var(--bs-primary);
  color: white;
}

.export-chip:disabled, .export-chip.add {
  border-style: dashed;
}

.export-chip:disabled {
  color: #98a2b3;
}

.export-resolution-select {
  width: min(100%, 240px);
}

.export-warning, .export-information, .export-summary {
  border: 1px solid;
  border-radius: 8px;
  padding: 9px 12px;
  font-size: .8125rem;
}

.export-warning, .export-information {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.export-warning {
  background: #fffaeb;
  border-color: #fedf89;
  color: #7a2e0e;
}

.export-information {
  background: #eff6ff;
  border-color: #b2ccff;
  color: #1d2939;
}

.export-summary {
  border-color: #eaecf0;
  background: #f9fafb;
  color: #475467;
  gap: 6px 14px;
}

.export-summary i {
  margin-right: 4px;
  color: #667085;
}

.modal-backdrop {
  z-index: 1050;
}

.job-history-panel {
  background: #f8f9fa;
  border: 1px solid #dee2e6;
  border-radius: 0.5rem;
  padding: 0.75rem;
}

.job-history-list {
  display: grid;
  gap: 0.35rem;
  max-height: 10rem;
  overflow: auto;
}

.job-history-item {
  background: #fff;
  border: 1px solid #ced4da;
  border-radius: 0.35rem;
  color: #212529;
  display: grid;
  padding: 0.45rem 0.55rem;
  text-align: left;
}

.job-history-item.active {
  border-color: #0d6efd;
  box-shadow: 0 0 0 0.15rem rgba(13, 110, 253, 0.15);
}

.job-history-main {
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.job-history-meta {
  color: #6c757d;
  font-size: 0.82rem;
}
</style>
