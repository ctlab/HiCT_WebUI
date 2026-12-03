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
  <div class="d-flex align-items-center" v-if="errorMessage">
    Error: {{ errorMessage }}
  </div>
  <div class="w-100">
    <div class="threshold-compact-card">
      <div class="threshold-card-title">
        Color range{{ percentageSignalScale ? " (%)" : "" }}
      </div>
      <div class="threshold-input-grid">
        <label class="threshold-field">
          <span>Lower</span>
          <div class="threshold-field-row">
            <input
              class="form-control form-control-sm threshold-number-input"
              inputmode="decimal"
              :aria-label="'Lower signal threshold'"
              lang="en"
              :value="
                focusedThreshold === 'lower'
                  ? thresholdDraft
                  : formatSignal(lowerBound)
              "
              @focus="startThresholdEdit($event, 'lower', lowerBound)"
              @blur="finishThresholdEdit"
              @input="editThreshold($event, 'lower')"
              @keydown="thresholdKey"
            />
            <ColorPickerRectangle
              :position="'left'"
              :getDefaultColor="fromColorFn"
              @onColorChanged="(nc: ColorTranslator) => (fromColor = nc)"
            />
          </div>
        </label>
        <label class="threshold-field">
          <span>Upper</span>
          <div class="threshold-field-row">
            <input
              class="form-control form-control-sm threshold-number-input"
              inputmode="decimal"
              aria-label="Upper signal threshold"
              lang="en"
              :value="
                focusedThreshold === 'upper'
                  ? thresholdDraft
                  : formatSignal(upperBound)
              "
              @focus="startThresholdEdit($event, 'upper', upperBound)"
              @blur="finishThresholdEdit"
              @input="editThreshold($event, 'upper')"
              @keydown="thresholdKey"
            />
            <ColorPickerRectangle
              :position="'left'"
              :getDefaultColor="toColorFn"
              @onColorChanged="(nc: ColorTranslator) => (toColor = nc)"
            />
          </div>
        </label>
      </div>

      <label v-if="observedExpectedPalette" class="oe-palette-preset">
        O/E palette
        <select
          class="form-select form-select-sm"
          :value="oePalettePresetId(fromColor.HEXA, toColor.HEXA)"
          @change="chooseOePalette(($event.target as HTMLSelectElement).value)"
        >
          <option
            v-for="preset in OE_PALETTE_PRESETS"
            :key="preset.id"
            :value="preset.id"
          >
            {{ preset.label }}
          </option>
          <option value="custom" disabled>Custom colors</option>
        </select>
      </label>
      <SignalRangeControl
        :min="sliderPositionMin"
        :max="sliderPositionMax"
        :lower="lowerSliderValue"
        :upper="upperSliderValue"
        :lower-text="formatSignal(lowerBound)"
        :upper-text="formatSignal(upperBound)"
        :lower-color="fromColor.RGBA"
        :upper-color="toColor.RGBA"
        :neutral="observedExpectedPalette ? toSliderPosition(1) : undefined"
        :midpoint="curveData ? undefined : midpointPosition"
        :points="curveData ? controlPoints.map((p) => p.position) : undefined"
        @remove="removePoint"
        @point="editPoint"
        :midpoint-text="formatSignal(midpointSignal) + ' signal; half color'"
        :gradient="colorRailGradient"
        @adjustment-start="startAdjustment"
        @adjustment-end="endAdjustment"
        @adjustment-cancel="cancelAdjustment"
        @lower="onLowerRangeInput"
        @upper="onUpperRangeInput"
        @midpoint="onMidpointInput"
      >
        <template #histogram>
          <ViewportSignalHistogram
            :manager="mapManager"
            :source="selectedLegacySource"
            :file-weights="usingFileWeights"
            :mask-missing-weights="coolerWeightsNaNPolicy === 'REPLACE_NANS_WITH_ZERO'"
            :expression="activeRangeExpression"
            :derived="
              selectedLegacySource === 'PRIMARY' &&
              visualizationOptionsStore.signalDisplayMode !== 'OBSERVED'
            "
            :oe="observedExpectedPalette"
            :context="histogramContext"
            :diagonal-mask="diagonalMask"
            :min="sliderPositionMin"
            :max="sliderPositionMax"
            :view-from="viewFrom"
            :view-to="viewTo"
            :view-mode="viewMode"
            :view-minimum="viewScale.minimum"
            :lower="lowerSliderValue"
            :upper="upperSliderValue"
            :position="toHistogramPosition"
            :transfer="transferPolyline"
            :control-points="controlPoints"
            :curve-endpoints="
              midpointPosition === undefined ? undefined : endpointWeights
            "
            @adjustment-start="startAdjustment"
            @adjustment-end="endAdjustment"
            @adjustment-cancel="cancelAdjustment"
            @edit="editPoint"
            @edit-endpoint="editEndpoint"
            @remove="removePoint"
            @levels="fitViewportLevels"
            @view="setViewRange"
            @fit-view="fitHistogramView"
            @whole-data="storeHistogramView(undefined)"
            @zoom-view="zoomHistogramView"
            @pan-view="panHistogramView"
            @show-raw-contacts="showRawContacts"
          >
            <div class="slider-spacing">
              <span id="slider-scale-label" class="scale-caption">
                Slider scale
              </span>
              <div
                class="scale-choice"
                role="group"
                aria-labelledby="slider-scale-label"
                title="Spacing of the slider and histogram only. The map colours do not change."
              >
                <button
                  type="button"
                  :aria-pressed="!sliderLogScale"
                  @click="setSliderLogScale(false)"
                >
                  Linear
                </button>
                <button
                  type="button"
                  :aria-pressed="sliderLogScale"
                  @click="setSliderLogScale(true)"
                >
                  Log
                </button>
              </div>
            </div>
          </ViewportSignalHistogram>
        </template>
      </SignalRangeControl>
      <p
        v-if="rangeValidationError"
        class="small text-danger mb-0"
        role="alert"
      >
        {{ rangeValidationError }}
      </p>
      <p v-if="observedExpectedPalette" class="range-help mb-0">
        O/E: lower color is depleted, white is 1, upper color is enriched.
        Limits must satisfy 0 &lt; lower &lt; 1 &lt; upper.
      </p>
      <NormalizationSelector
        :map-manager="props.mapManager"
        @commit="submitDraft"
      >
        <template #normalization-note>
          <p
            v-if="applyCoolerWeights && coolerWeightsHaveNaNs"
            class="small text-muted mb-0"
          >
            <span role="status">{{
              weightsNeedAttention
                ? "Excluded bins use replacement weights."
                : `${coolerWeightsNaNCount.toLocaleString()} bins without weights are hidden.`
            }}</span>
            <button
              type="button"
              class="range-text-button ms-1"
              @click="openExcludedBinsChoice"
            >
              Change
            </button>
          </p>
        </template>
        <template #advanced-top>
          <div class="diagonal-mask">
            <label class="diagonal-toggle">
              <input
                type="checkbox"
                :checked="pendingDiagonalMask?.enabled ?? diagonalMask.enabled"
                :disabled="!mapManager || !!pendingDiagonalMask"
                aria-describedby="diagonal-mask-help"
                @change="toggleDiagonalMask(($event.target as HTMLInputElement).checked)"
              />
              Ignore values near the diagonal
            </label>
            <label class="diagonal-distance">
              Distance ±
              <input
                :value="diagonalDistance"
                :disabled="!diagonalMask.enabled || !!pendingDiagonalMask"
                :aria-invalid="!!diagonalError || undefined"
                :aria-describedby="diagonalError ? 'diagonal-mask-error' : 'diagonal-mask-help'"
                aria-label="Diagonal mask distance"
                type="text"
                @input="diagonalDistance = ($event.target as HTMLInputElement).value"
                @change="commitDiagonalDistance()"
              />
              bp
            </label>
            <p v-if="diagonalError" id="diagonal-mask-error" class="small text-danger mb-0" role="alert">
              {{ diagonalError }}
            </p>
            <p id="diagonal-mask-help" class="range-help mb-0">
              Hides contacts within this distance of the main diagonal and
              leaves them out of the histogram, Fit levels and the automatic range.
            </p>
          </div>
          <div class="range-details">
            <button
              v-if="!primaryDerivedSignal"
              type="button"
              class="range-text-button"
              title="Use the exact minimum and maximum of the loaded tiles, including rare extreme pixels"
              @click="useLoadedRange"
            >
              Use full loaded range
            </button>
            <div class="range-option" v-if="!percentageSignalScale">
              <span>Exact limits</span>
              <button
                :disabled="rangeScanning"
                type="button"
                class="range-text-button"
                title="Reads all tiles to update the data range used by Auto"
                @click="pendingExactRange = true"
              >
                Scan whole map
              </button>
            </div>
            <DeferredVisualizationChange v-if="pendingExactRange || rangeScanning" :computing="rangeScanning"
              cancellable @apply="startExactRange" @revert="pendingExactRange = false" @cancel="cancelExactRange" />
            <p
              class="range-help mb-0"
              role="status"
              data-testid="exact-range-status"
            >
              {{
                percentageSignalScale ? "Percentage scale: 0–100" : rangeStatus
              }}
            </p>
            <button
              v-if="
                midpointPosition !== undefined &&
                (colorGamma !== 1 || curveData)
              "
              type="button"
              class="range-text-button"
              @click="setColorGamma(1)"
              title="Restore a linear color transition without changing thresholds"
            >
              Reset curve
            </button>
          </div>
        </template>
        <template #excluded-bins>
          <div v-if="coolerWeightsHaveNaNs" class="range-option">
            <label for="cooler-weights-nan-policy">Bins without weights</label>
            <select
              id="cooler-weights-nan-policy"
              ref="excludedBinsSelect"
              :value="pendingWeightPolicy ?? coolerWeightsNaNPolicy"
              class="form-select form-select-sm excluded-bins-choice"
              @change="chooseWeightPolicy"
            >
              <option value="DISABLE_WEIGHTS">
                Show raw contacts (no balancing)
              </option>
              <option value="REPLACE_NANS_WITH_ONE">
                Treat missing weight as 1
              </option>
              <option value="REPLACE_NANS_WITH_ZERO">
                Hide bins without balancing weight (recommended)
              </option>
            </select>
          </div>
          <DeferredVisualizationChange v-if="pendingWeightPolicy" :computing="computingWeightPolicy"
            @apply="applyWeightPolicy" @revert="pendingWeightPolicy = undefined" />
        </template>
        <template #advanced-help>
          <p v-if="midpointPosition !== undefined" class="range-help mb-0">
            Double-click the histogram to add a curve point. Drag to move it or
            right-click to remove it. Drag the square endpoints to change the
            color at and beyond the limits.
          </p>
        </template>
      </NormalizationSelector>

      <div class="legacy-live-actions">
        <button v-if="failedDraft" type="button" class="btn btn-sm btn-link" @click="submitDraft(failedDraft)">
          Changes not applied · Retry
        </button>
        <template v-else-if="!pendingExactRange && !rangeScanning && !pendingWeightPolicy">
          <span>Changes apply immediately</span>
          <button v-if="baselineGradient" type="button" class="btn btn-sm btn-link" @click="revertGradient">Revert</button>
          <button type="button" class="btn btn-sm btn-link" aria-label="Reset colors" @click="setColorGamma(1)">Reset</button>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { VisualizationDraft } from "@/app/core/visualization/visualizationDrafts";
import { visualizationInteraction, type VisualizationGesture } from "@/app/core/visualization/visualizationInteraction";
import { formatSignal } from "@/app/core/format/formatSignal";
import { identityColors } from "@/app/core/sequence/modDotPlot";
import {
  computed,
  nextTick,
  Ref,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  watch,
} from "vue";
import { ContactMapManager } from "@/app/core/mapmanagers/ContactMapManager";
import DeferredVisualizationChange from "../common/DeferredVisualizationChange.vue";
import SignalRangeControl from "./SignalRangeControl.vue";
import ViewportSignalHistogram from "./ViewportSignalHistogram.vue";
import {
  OE_PALETTE_PRESETS,
  oePalettePresetId,
} from "@/app/core/visualization/oePalette";
import NormalizationSelector from "../upper_ribbon/NormalizationSelector.vue";
import ColorPickerRectangle from "./ColorPickerRectangle.vue";
import { reportFailure } from "@/app/ui/reportFailure";
import { useVisualizationOptionsStore } from "@/app/stores/visualizationOptionsStore";
import { storeToRefs } from "pinia";
import SimpleLinearGradient from "@/app/core/visualization/colormap/SimpleLinearGradient";
import {
  buildCurve,
  midpointFraction,
  gammaFromMidpoint,
  prepareColorFraction,
  curveParts,
  logarithmicPosition,
  valueFractionFromLog,
  type CurveMode,
  MAX_CURVE_POINTS,
} from "@/app/core/visualization/colorMidpoint";
import { ColorTranslator } from "colortranslator";
import { histogramScale, validHistogramView, type HistogramRange } from "@/app/core/visualization/histogramView";
import { parseDistanceBp, type DiagonalMask } from "@/app/core/visualization/diagonalMask";
import type { CurrentSignalRangeResponse } from "@/app/core/net/api/response";
import { useMatrixViewStore } from "@/app/stores/matrixViewStore";
import { robustUpperLimit } from "@/app/core/visualization/tileSignalRange";
import {
  scanExactSignalRange,
  type ExactRange,
} from "@/app/core/visualization/exactSignalRange";
const visualizationOptionsStore = useVisualizationOptionsStore();
const {
  preLogBase,
  applyCoolerWeights,
  postLogBase,
  colormap: appliedColormap,
  coolerWeightsNaNPolicy,
  coolerWeightsHaveNaNs,
  coolerWeightsNaNCount,
  diagonalMask,
} = storeToRefs(visualizationOptionsStore);
const colormap = shallowRef(appliedColormap.value);
const baselineGradient = shallowRef<SimpleLinearGradient>();
const failedDraft = shallowRef<VisualizationDraft>();
const pendingExactRange = ref(false);
const pendingWeightPolicy = ref<typeof coolerWeightsNaNPolicy.value>();
const computingWeightPolicy = ref(false);
let pendingDraft: VisualizationDraft = {};
let draftRevision = 0;
const diagonalDistance = ref("");
const diagonalError = ref("");
const pendingDiagonalMask = ref<DiagonalMask>();
watch(diagonalMask, ({ distanceBp }) => {
  diagonalDistance.value = distanceBp.toLocaleString("en-US");
  diagonalError.value = "";
}, { immediate: true });

async function updateDiagonalMask(mask: DiagonalMask) {
  const manager = props.mapManager?.visualizationManager;
  if (!manager || pendingDiagonalMask.value) return;
  pendingDiagonalMask.value = mask;
  diagonalError.value = "";
  try {
    await manager.applyDiagonalMask(mask);
  } catch (error) {
    diagonalError.value = error instanceof Error ? error.message : "Could not update the diagonal mask.";
  } finally {
    pendingDiagonalMask.value = undefined;
  }
}
function toggleDiagonalMask(enabled: boolean) {
  void updateDiagonalMask({ enabled, distanceBp: diagonalMask.value.distanceBp });
}
function commitDiagonalDistance() {
  const bp = parseDistanceBp(diagonalDistance.value);
  if (bp === undefined) {
    diagonalError.value = "Enter a distance between 1 bp and 1 Gb.";
    return;
  }
  diagonalDistance.value = bp.toLocaleString("en-US");
  void updateDiagonalMask({ enabled: true, distanceBp: bp });
}
const matrixViewStore = useMatrixViewStore();
const {
  legacyPresentationMode,
  selectedLegacySource,
  activeVisualizationTargetId,
} = storeToRefs(matrixViewStore);

const errorMessage: Ref<string | undefined> = ref(undefined);

const props = defineProps<{
  mapManager?: ContactMapManager;
}>();

const activePaletteMode = ref("LINEAR");
const primaryDerivedSignal = computed(
  () =>
    selectedLegacySource.value === "PRIMARY" &&
    visualizationOptionsStore.signalDisplayMode !== "OBSERVED"
);
const observedExpectedPalette = computed(
  () =>
    (selectedLegacySource.value === "PRIMARY" &&
      visualizationOptionsStore.signalDisplayMode ===
        "OBSERVED_OVER_EXPECTED") ||
    activePaletteMode.value === "OBSERVED_OVER_EXPECTED"
);
function chooseOePalette(id: string): void {
  const preset = OE_PALETTE_PRESETS.find((p) => p.id === id);
  if (!preset) return;
  interaction.start("text");
  fromColor.value = new ColorTranslator(preset.startColor, { legacyCSS: true });
  toColor.value = new ColorTranslator(preset.endColor, { legacyCSS: true });
  interaction.end("text");
}
const signalMin: Ref<number> = ref(0);
const signalMax: Ref<number> = ref(1);
const fromColor: Ref<ColorTranslator> = ref(
  new ColorTranslator("rgba(0,255,0,0.0)", { legacyCSS: true })
) as Ref<ColorTranslator>;
const toColor = ref(
  new ColorTranslator("rgba(0,96,0,1.0)", { legacyCSS: true })
) as Ref<ColorTranslator>;
const focusedThreshold = ref<string | null>(null);
const thresholdDraft = ref("");
function startThresholdEdit(
  event: FocusEvent,
  field: string,
  value: number
): void {
  const input = event.currentTarget as HTMLInputElement;
  thresholdDraft.value = Number.isFinite(value) ? String(value) : "";
  focusedThreshold.value = field;
  void nextTick(() => {
    if (document.activeElement === input) input.select();
  });
}
function editThreshold(event: Event, field: "lower" | "upper"): void {
  interaction.start("text");
  thresholdDraft.value = (event.target as HTMLInputElement).value;
  const value = thresholdDraft.value.trim();
  (field === "lower" ? lowerBound : upperBound).value = value ? Number(value) : NaN;
}
function finishThresholdEdit(): void {
  interaction.end("text");
  focusedThreshold.value = null;
}
function thresholdKey(event: KeyboardEvent): void {
  if (event.key === "Enter") {
    interaction.end("text");
    event.preventDefault();
  } else if (event.key === "Escape") {
    cancelAdjustment();
    event.stopPropagation();
  }
}
const lowerBound: Ref<number> = ref(signalMin.value);
const upperBound: Ref<number> = ref(signalMax.value);
const rangeValidationError = computed(() => {
  if (!Number.isFinite(lowerBound.value) || !Number.isFinite(upperBound.value))
    return "Enter finite lower and upper thresholds.";
  if (!(upperBound.value > lowerBound.value))
    return "Lower must be below Upper. The last applied range is unchanged.";
  if (
    observedExpectedPalette.value &&
    !(lowerBound.value > 0 && lowerBound.value < 1 && upperBound.value > 1)
  )
    return "O/E limits must satisfy 0 < lower < 1 < upper.";
  return "";
});
const interaction = visualizationInteraction(
  () => ({ gradient: colormap.value, draft: pendingDraft, text: thresholdDraft.value }),
  state => {
    pendingDraft = state.draft;
    thresholdDraft.value = state.text;
    colormap.value = state.gradient;
  },
  () => {
    if (rangeValidationError.value) return;
    const patch = pendingDraft;
    pendingDraft = {};
    if (Object.keys(patch).length) submitDraft(patch);
  },
  pending => props.mapManager?.visualizationManager.trackVisualizationChange(pending),
);

watch(appliedColormap, gradient => {
  if (!interaction.active) colormap.value = gradient;
}, { immediate: true });

function submitDraft(patch: VisualizationDraft): void {
  const manager = props.mapManager;
  if (!manager || manager.isDisposed) return;
  const revision = ++draftRevision;
  failedDraft.value = undefined;
  void manager.visualizationManager.commitVisualizationDraft(patch).then(options => {
    if (revision === draftRevision && !interaction.active) colormap.value = options.colormap;
  }).catch(error => {
    if (revision !== draftRevision || manager.isDisposed) return;
    cancelAdjustment();
    colormap.value = appliedColormap.value;
    failedDraft.value = patch;
    reportFailure("Apply visualization settings", error);
  });
}

function revertGradient(): void {
  const gradient = baselineGradient.value;
  if (!gradient) return;
  colormap.value = gradient;
  submitDraft({
    minSignal: gradient.minSignal, maxSignal: gradient.maxSignal,
    startColor: gradient.startColorRGBA.HEXA, endColor: gradient.endColorRGBA.HEXA,
    gamma: gradient.gamma, curve: gradient.curve ?? null, curveMode: gradient.curveMode ?? null,
  });
}

function stageDraft(patch: VisualizationDraft): void {
  pendingDraft = { ...pendingDraft, ...patch };
  interaction.change();
}

type ManualHistogramView = HistogramRange & { domain: HistogramRange };
const autoDataRange = shallowRef<HistogramRange>({ from: 0, to: 1 });
const manualView = shallowRef<ManualHistogramView>();
const adjustingView = shallowRef<ManualHistogramView>();
const histogramViewsByMap = new WeakMap<ContactMapManager, Map<string, ManualHistogramView>>();
const useFullLoadedBounds = ref(false);
let viewMap: ContactMapManager | undefined;
const excludedBinsSelect = ref<HTMLSelectElement>();
const sliderLogScale: Ref<boolean> = ref(false);
const syncingFromColormap: Ref<boolean> = ref(false);
const liveApplyReady: Ref<boolean> = ref(false);
const percentageSignalScale: Ref<boolean> = ref(false);
let registeredRangeMapManager: ContactMapManager | undefined;
let optionsHydrationGeneration = 0;
let optionsHydration: Promise<void> = Promise.resolve();
let rangeController: AbortController | undefined;
let exactRangeResolution: number | undefined;
let rangeTimer: number | undefined;
let rangeGeneration = 0;
let rangeProbe = 0;
const rangeStatus = ref("Waiting for visible tile limits");
const rangeScanning = ref(false);
const activeRangeExpression = shallowRef<Record<string, unknown>>();
const histogramContext = computed(() =>
  JSON.stringify([
    activeRangeExpression.value,
    selectedLegacySource.value,
    activeVisualizationTargetId.value,
    visualizationOptionsStore.signalDisplayMode,
    preLogBase.value,
    postLogBase.value,
    applyCoolerWeights.value,
    visualizationOptionsStore.resolutionScaling,
    visualizationOptionsStore.resolutionLinearScaling,
    coolerWeightsNaNPolicy.value,
  ])
);
const usingFileWeights = computed(() => applyCoolerWeights.value &&
  coolerWeightsNaNPolicy.value !== "DISABLE_WEIGHTS" &&
  props.mapManager?.networkManager.requestManager.sourceCapabilities[selectedLegacySource.value]?.contactNormalization.state !== "UNAVAILABLE" &&
  props.mapManager?.networkManager.requestManager.getNormalizationWeightsMode(selectedLegacySource.value) !== "SQRT_COVERAGE");

async function showRawContacts(): Promise<void> {
  const manager = props.mapManager?.visualizationManager;
  if (!manager) return;
  try {
    await manager.applyCoolerWeightsPolicy("DISABLE_WEIGHTS", false);
  } catch (error) {
    reportFailure("Show raw contacts", error);
  }
}
function fitViewportLevels(lower: number, upper: number): void {
  interaction.start("text");
  lowerBound.value = lower;
  upperBound.value = upper;
  interaction.end("text");
}
let rangeDomainContext = "";
let rangeMap: ContactMapManager | undefined;
const onViewportRangeChanged = () => refreshProcessedRange();
const rangeCache = new Map<string, ExactRange>();
const completedRanges = new Map<string, ExactRange>();
let completedRangesMap: ContactMapManager | undefined;

function exactRangeContext(
  manager: ContactMapManager,
  bpResolution: number
): string {
  if (completedRangesMap !== manager) {
    completedRangesMap = manager;
    completedRanges.clear();
    rangeCache.clear();
  }
  const request = manager.networkManager.requestManager;
  return JSON.stringify([
    bpResolution,
    histogramContext.value,
    request.getNormalizationWeightsMode("PRIMARY"),
    request.getNormalizationWeightsMode("SECONDARY"),
    request.history.summary?.session,
    request.history.summary?.revision,
  ]);
}

function showExactLimits(range: ExactRange, bpResolution: number): void {
  exactRangeResolution = bpResolution;
  signalMin.value = range.min;
  signalMax.value = range.max > range.min ? range.max : range.min + 1;
  autoDataRange.value = { from: signalMin.value, to: signalMax.value };
  const displayMode = visualizationOptionsStore.signalDisplayMode;
  const mode = displayMode === "OBSERVED_OVER_EXPECTED" ? "O/E" : "Expected";
  const suffix = primaryDerivedSignal.value ? ` (whole-map ${mode})` : "";
  rangeStatus.value = `Exact limits${suffix}: ${formatSignal(
    range.min
  )} – ${formatSignal(range.max)} (${range.count} finite cells)`;
}
const fromColorFn: Ref<() => ColorTranslator> = ref(
  () => fromColor.value
) as Ref<() => ColorTranslator>;
const toColorFn: Ref<() => ColorTranslator> = ref(() => toColor.value) as Ref<
  () => ColorTranslator
>;

const weightsNeedAttention = computed(
  () =>
    applyCoolerWeights.value &&
    coolerWeightsHaveNaNs.value &&
    coolerWeightsNaNPolicy.value !== "REPLACE_NANS_WITH_ZERO"
);
function openExcludedBinsChoice() {
  const select = excludedBinsSelect.value;
  const advanced = select?.closest("details");
  if (!select || !advanced) return;
  advanced.open = true;
  select.focus();
}

const autoView = computed<HistogramRange>(() => {
  const from = Math.min(autoDataRange.value.from, finiteOr(lowerBound.value, 0), finiteOr(upperBound.value, 1));
  const to = Math.max(autoDataRange.value.to, finiteOr(lowerBound.value, 0), finiteOr(upperBound.value, 1));
  return { from, to: to > from ? to : from + 1 };
});
const viewMode = computed(() => manualView.value ? "manual" : "auto");
const visibleView = computed(() => adjustingView.value ?? manualView.value ?? autoView.value);
const viewFrom = computed(() => visibleView.value.from);
const viewTo = computed(() => visibleView.value.to);
const axisDomain = computed(() => adjustingView.value?.domain ?? manualView.value?.domain ?? autoView.value);
const viewScale = computed(() => histogramScale(axisDomain.value, sliderLogScale.value));
const sliderPositionMin = computed(() => viewScale.value.position(viewFrom.value));
const sliderPositionMax = computed(() => viewScale.value.position(viewTo.value));
const lowerSliderValue = computed(() => toHistogramPosition(lowerBound.value));
const upperSliderValue = computed(() => toHistogramPosition(upperBound.value));
const colorGamma = computed(() =>
  colormap.value instanceof SimpleLinearGradient ? colormap.value.gamma : 1
);
const midpointSignal = computed(
  () =>
    lowerBound.value +
    (upperBound.value - lowerBound.value) * midpointFraction(colorGamma.value)
);
const midpointPosition = computed(() =>
  !observedExpectedPalette.value && upperBound.value > lowerBound.value
    ? toHistogramPosition(midpointSignal.value)
    : undefined
);
const curveData = computed(() =>
  colormap.value instanceof SimpleLinearGradient
    ? colormap.value.curve
    : undefined
);
const curve = computed(() => curveParts(curveData.value));
const curveMode = computed(() => colormap.value instanceof SimpleLinearGradient
  ? colormap.value.curveMode : undefined);
const transfer = computed(() => prepareColorFraction(colorGamma.value, curveData.value, curveMode.value));
const colorSpan = computed(() => upperBound.value - lowerBound.value);
const sliderCurveMode = (): CurveMode => sliderLogScale.value ? "smooth-log" : "smooth-value";
const endpointWeights = computed(() => ({
  lower: curve.value.start,
  upper: curve.value.end,
}));
const controlPoints = computed(() => {
  if (midpointPosition.value === undefined) return [];
  const data = curveData.value
    ? curve.value.interior
    : [{ x: midpointFraction(colorGamma.value), y: 0.5 }];
  return data.map((p) => {
    const fraction = curveMode.value === "smooth-log" ? valueFractionFromLog(p.x) : p.x;
    const position = toHistogramPosition(lowerBound.value + fraction * colorSpan.value);
    return {
      fraction: p.x,
      position,
      x:
        (position - sliderPositionMin.value) /
        (sliderPositionMax.value - sliderPositionMin.value),
      y: p.y,
    };
  });
});
const transferPolyline = computed(() => {
  if (midpointPosition.value === undefined) return undefined;
  const samples = Array.from({ length: 129 }, (_, i) => i / 128)
    .concat(controlPoints.value.map((p) => p.x))
    .concat(
      [lowerSliderValue.value, upperSliderValue.value].map(
        (limit) =>
          (limit - sliderPositionMin.value) /
          (sliderPositionMax.value - sliderPositionMin.value)
      )
    )
    .filter((x) => x >= 0 && x <= 1)
    .sort((a, b) => a - b);
  return samples
    .map((x) => {
      const v = fromSliderPosition(
        sliderPositionMin.value +
          x * (sliderPositionMax.value - sliderPositionMin.value)
      );
      const y = transfer.value((v - lowerBound.value) / colorSpan.value);
      return 1000 * x + "," + 64 * (1 - y);
    })
    .join(" ");
});
function editEndpoint(side: "lower" | "upper", output: number) {
  const { start, end, interior } = curve.value;
  const next = buildCurve(
    side === "lower" ? output : start,
    side === "upper" ? output : end,
    interior
  );
  if (
    midpointPosition.value === undefined ||
    endpointWeights.value[side] === output ||
    (next?.length ?? 0) > MAX_CURVE_POINTS * 2
  )
    return;
  updateCurve(next);
}
function editPoint(index: number, position: number, output?: number) {
  if (midpointPosition.value === undefined) return;
  const { start, end } = curve.value;
  const mode = curveData.value === undefined ? sliderCurveMode() : curveMode.value;
  const data = index < 0 && curveData.value === undefined
    ? [] : controlPoints.value.map((p) => ({ x: p.fraction, y: p.y }));
  let x = (fromSliderPosition(position) - lowerBound.value) / colorSpan.value;
  if (mode === "smooth-log") x = logarithmicPosition(x);
  if (index < 0) {
    if (
      data.length + Number(start !== 0) + Number(end !== 1) >=
        MAX_CURVE_POINTS ||
      !(x > 0 && x < 1) ||
      data.some((p) => Math.abs(p.x - x) < 1e-6)
    )
      return;
    data.push({ x, y: output ?? 0.5 });
    data.sort((a, b) => a.x - b.x);
  } else {
    if (!data[index]) return;
    x = Math.max(
      (data[index - 1]?.x ?? 0) + 1e-7,
      Math.min((data[index + 1]?.x ?? 1) - 1e-7, x)
    );
    data[index] = { x, y: output ?? data[index].y };
  }
  updateCurve(buildCurve(start, end, data));
}
function removePoint(index: number) {
  if (midpointPosition.value === undefined) return;
  const { start, end } = curve.value;
  const interior = controlPoints.value
    .filter((_, i) => i !== index)
    .map((p) => ({ x: p.fraction, y: p.y }));
  updateCurve(buildCurve(start, end, interior));
}
function updateCurve(next?: number[]): void {
  const mode = next ? curveData.value === undefined ? sliderCurveMode() : curveMode.value : undefined;
  setColorGamma(1, next, mode);
}
function setColorGamma(gamma: number, curve?: number[], mode?: CurveMode): void {
  const current = colormap.value;
  if (!(current instanceof SimpleLinearGradient)) return;
  colormap.value = new SimpleLinearGradient(
    current.startColorRGBA,
    current.endColorRGBA,
    current.minSignal,
    current.maxSignal,
    gamma,
    curve,
    mode
  );
  stageDraft({
    gamma,
    curve: curve ?? null,
    curveMode: mode ?? null,
  });
}
function onMidpointInput(position: number): void {
  if (midpointPosition.value === undefined) return;
  setColorGamma(
    gammaFromMidpoint(
      (fromSliderPosition(position) - lowerBound.value) /
        (upperBound.value - lowerBound.value)
    )
  );
}
const colorRailGradient = computed(() => {
  if (observedExpectedPalette.value || !(upperBound.value > lowerBound.value))
    return undefined;
  const start = fromColor.value,
    end = toColor.value;
  const left = Math.max(lowerSliderValue.value, sliderPositionMin.value);
  const right = Math.min(upperSliderValue.value, sliderPositionMax.value);
  if (!(right > left)) return undefined;
  const stops = Array.from({ length: 33 }, (_, index) => {
    const offset = index / 32;
    const value = fromSliderPosition(left + offset * (right - left));
    const mix = transfer.value((value - lowerBound.value) / colorSpan.value);
    if (activePaletteMode.value === "MODDOTPLOT_IDENTITY") {
      const index = mix * (identityColors.length - 1);
      const left = Math.min(identityColors.length - 2, Math.floor(index));
      const channels = [1, 3, 5].map((i) => {
        const low = parseInt(identityColors[left].slice(i, i + 2), 16);
        const high = parseInt(identityColors[left + 1].slice(i, i + 2), 16);
        return Math.round(low + (high - low) * (index - left));
      });
      return `rgb(${channels.join(",")}) ${offset * 100}%`;
    }
    const channels = [start.R, start.G, start.B, start.A].map(
      (value, index) =>
        value + ([end.R, end.G, end.B, end.A][index] - value) * mix
    );
    return `rgba(${channels.join(",")}) ${offset * 100}%`;
  });
  return `linear-gradient(90deg, ${stops.join(",")})`;
});
// Capture both ends before either threshold changes. Otherwise an outlying selected
// threshold can drag the computed domain along with it on every pointer move.
function startAdjustment(kind: VisualizationGesture): void {
  const alreadyAdjusting = interaction.active === kind;
  interaction.start(kind);
  if (alreadyAdjusting) return;
  adjustingView.value = { from: viewFrom.value, to: viewTo.value, domain: axisDomain.value };
}
function endAdjustment(kind: VisualizationGesture): void {
  interaction.end(kind);
  adjustingView.value = undefined;
}
function cancelAdjustment(kind?: VisualizationGesture): void {
  interaction.cancel(kind);
  adjustingView.value = undefined;
}
function storeHistogramView(view: ManualHistogramView | undefined): void {
  adjustingView.value = undefined;
  manualView.value = view;
  const manager = props.mapManager;
  if (!manager) return;
  let contexts = histogramViewsByMap.get(manager);
  if (!contexts) {
    contexts = new Map();
    histogramViewsByMap.set(manager, contexts);
  }
  if (view) {
    contexts.delete(rangeDomainContext);
    contexts.set(rangeDomainContext, view);
    const oldest = contexts.keys().next().value;
    if (contexts.size > 64 && oldest !== undefined) contexts.delete(oldest);
  } else contexts.delete(rangeDomainContext);
}
function setViewRange(range: HistogramRange): void {
  if (validHistogramView(range, viewScale.value.minimum)) {
    storeHistogramView({ ...range, domain: axisDomain.value });
  }
}
function setViewPositions(from: number, to: number): void {
  const scale = viewScale.value;
  const minimum = sliderLogScale.value ? scale.position(scale.minimum) : -Infinity;
  const shift = Math.max(0, minimum - from);
  setViewRange({ from: Math.max(scale.minimum, scale.value(from + shift)), to: scale.value(to + shift) });
}
function zoomHistogramView(anchor: number, steps: number): void {
  const from = sliderPositionMin.value, to = sliderPositionMax.value;
  const position = from + (to - from) * anchor;
  const scale = Math.pow(1.25, Math.max(-8, Math.min(8, steps)));
  setViewPositions(position + (from - position) * scale, position + (to - position) * scale);
}
function panHistogramView(fraction: number): void {
  const from = sliderPositionMin.value, to = sliderPositionMax.value;
  const delta = (to - from) * fraction;
  setViewPositions(from - delta, to - delta);
}
function fitHistogramView(): void {
  if (rangeValidationError.value) return;
  const from = toSliderPosition(lowerBound.value), to = toSliderPosition(upperBound.value);
  const pad = (to - from) * 0.05;
  if (!(pad > 0)) return;
  const scale = viewScale.value;
  setViewRange({ from: Math.max(scale.minimum, scale.value(from - pad)), to: scale.value(to + pad) });
}
function setSliderLogScale(enabled: boolean): void {
  sliderLogScale.value = enabled;
  const view = manualView.value;
  if (enabled && view && view.from < viewScale.value.minimum) {
    const clamped = { ...view, from: viewScale.value.minimum };
    storeHistogramView(validHistogramView(clamped, viewScale.value.minimum) ? clamped : undefined);
  }
}
function useLoadedRange() {
  exactRangeResolution = undefined;
  useFullLoadedBounds.value = true;
  autoDataRange.value = { from: signalMin.value, to: signalMax.value };
  fetchProcessedRange();
}

watch(
  () => {
    if (colormap.value instanceof SimpleLinearGradient) {
      const cmap = colormap.value as SimpleLinearGradient;
      return [cmap.startColorRGBA, cmap.endColorRGBA];
    }
  },
  () => {
    if (colormap.value instanceof SimpleLinearGradient) {
      const cmap = colormap.value as SimpleLinearGradient;
      if (
        fromColor.value?.RGBA === cmap.startColorRGBA?.RGBA &&
        toColor.value?.RGBA === cmap.endColorRGBA?.RGBA
      )
        return;
      syncingFromColormap.value = true;
      if (fromColor.value?.RGBA !== cmap.startColorRGBA?.RGBA) {
        fromColor.value = cmap.startColorRGBA;
      }
      if (toColor.value?.RGBA !== cmap.endColorRGBA?.RGBA) {
        toColor.value = cmap.endColorRGBA;
      }
      fromColorFn.value = () => fromColor.value;
      toColorFn.value = () => toColor.value;
      // console.log("Now: ", fromColor.value, toColor.value);
      queueMicrotask(() => {
        syncingFromColormap.value = false;
      });
    }
  },
  { flush: "sync" }
);

watch(
  () => colormap.value,
  () => {
    if (colormap.value instanceof SimpleLinearGradient) {
      const cmap = colormap.value as SimpleLinearGradient;
      if (
        lowerBound.value === cmap.minSignal &&
        upperBound.value === cmap.maxSignal
      )
        return;
      syncingFromColormap.value = true;
      if (lowerBound.value !== cmap.minSignal) {
        lowerBound.value = cmap.minSignal;
        if (focusedThreshold.value === "lower")
          thresholdDraft.value = String(cmap.minSignal);
      }
      if (upperBound.value !== cmap.maxSignal) {
        upperBound.value = cmap.maxSignal;
        if (focusedThreshold.value === "upper")
          thresholdDraft.value = String(cmap.maxSignal);
      }
      queueMicrotask(() => {
        syncingFromColormap.value = false;
      });
    }
  },
  { deep: false, flush: "sync" }
);

watch(
  () => [fromColor.value, toColor.value, lowerBound.value, upperBound.value],
  () => {
    if (syncingFromColormap.value) {
      return;
    }
    fromColorFn.value = () => fromColor.value;
    toColorFn.value = () => toColor.value;
    const nextMin = lowerBound.value;
    const nextMax = upperBound.value;
    const existing = colormap.value;
    const fromRGBA = fromColor.value?.RGBA ?? "";
    const toRGBA = toColor.value?.RGBA ?? "";
    if (
      !(existing instanceof SimpleLinearGradient) ||
      existing.minSignal !== nextMin ||
      existing.maxSignal !== nextMax ||
      existing.startColorRGBA?.RGBA !== fromRGBA ||
      existing.endColorRGBA?.RGBA !== toRGBA
    ) {
      colormap.value = new SimpleLinearGradient(
        fromColor.value,
        toColor.value,
        nextMin,
        nextMax,
        existing instanceof SimpleLinearGradient ? existing.gamma : 1,
        existing instanceof SimpleLinearGradient ? existing.curve : undefined,
        existing instanceof SimpleLinearGradient ? existing.curveMode : undefined
      );
    }
    // console.log("UpperBound", upperBound.value);
  }
);

watch(
  () => [
    fromColor.value?.RGBA,
    toColor.value?.RGBA,
    lowerBound.value,
    upperBound.value,
  ],
  (next, previous) => {
    if (syncingFromColormap.value) return;
    const patch: VisualizationDraft = {};
    if (next[0] !== previous[0]) patch.startColor = fromColor.value.HEXA;
    if (next[1] !== previous[1]) patch.endColor = toColor.value.HEXA;
    if (next[2] !== previous[2]) patch.minSignal = lowerBound.value;
    if (next[3] !== previous[3]) patch.maxSignal = upperBound.value;
    stageDraft(patch);
  },
  { flush: "sync" }
);

watch(
  () => props.mapManager,
  () => {
    if (props.mapManager && !props.mapManager.isDisposed) {
      registerSignalRangeCallback(props.mapManager);
      hydrateOptionsForActiveSource();
    }
  }
);

watch(
  () =>
    [
      selectedLegacySource.value,
      legacyPresentationMode.value,
      activeVisualizationTargetId.value,
    ] as const,
  () => {
    if (!props.mapManager || props.mapManager.isDisposed) return;
    hydrateOptionsForActiveSource();
  }
);

function rememberPresetBaseline(event: Event): void {
  const { manager, context, colormap: gradient } = (event as CustomEvent).detail;
  if (manager === props.mapManager && context.source === selectedLegacySource.value
    && gradient instanceof SimpleLinearGradient) baselineGradient.value = gradient;
}

onMounted(() => {
  window.addEventListener("hict:visualization-preset-applied", rememberPresetBaseline);
  window.addEventListener("hict:render-pipeline-changed", onPipelineChanged);
  window.addEventListener("hict:normalization-changed", onNormalizationChanged);
  if (props.mapManager && !props.mapManager.isDisposed) {
    registerSignalRangeCallback(props.mapManager);
  }
  if (!props.mapManager || props.mapManager.isDisposed) return;
  hydrateOptionsForActiveSource();
});

onBeforeUnmount(() => {
  cancelAdjustment();
  window.removeEventListener("hict:visualization-preset-applied", rememberPresetBaseline);
  window.removeEventListener("hict:render-pipeline-changed", onPipelineChanged);
  window.removeEventListener("hict:normalization-changed", onNormalizationChanged);
  rangeMap?.getMap().un("moveend", onViewportRangeChanged);
  rangeMap?.getMap().un("rendercomplete", onViewportRangeChanged);
  ++rangeGeneration;
  ++rangeProbe;
  ++optionsHydrationGeneration;
  window.clearTimeout(rangeTimer);
  rangeController?.abort();
});

function activeSourceForOptions(): "PRIMARY" | "SECONDARY" | undefined {
  return selectedLegacySource.value;
}

function onPipelineChanged(): void {
  hydrateOptionsForActiveSource();
}

function onNormalizationChanged(event: Event): void {
  const { manager, source } = (event as CustomEvent).detail;
  if (manager === props.mapManager && source === selectedLegacySource.value)
    hydrateOptionsForActiveSource();
}

function hydrateOptionsForActiveSource(): void {
  optionsHydration = loadOptionsForActiveSource();
}

async function loadOptionsForActiveSource(): Promise<void> {
  const manager = props.mapManager;
  if (!manager || manager.isDisposed) return;
  ++rangeProbe;
  ++rangeGeneration;
  rangeController?.abort();
  rangeScanning.value = false;
  exactRangeResolution = undefined;
  rangeStatus.value = "Waiting for visible tile limits";
  activeRangeExpression.value = undefined;
  const generation = ++optionsHydrationGeneration;
  percentageSignalScale.value = false;
  try {
    await manager.visualizationManager.loadVisualizationOptionsForSource(
      activeSourceForOptions(),
      activeVisualizationTargetId.value
    );
    if (generation !== optionsHydrationGeneration || manager.isDisposed) return;
    const targets =
      await manager.visualizationManager.getVisualizationPipelineTargets();
    if (generation !== optionsHydrationGeneration || manager.isDisposed) return;
    const sourceTargets = targets.filter(
      (target) => target.source === selectedLegacySource.value
    );
    const activeTarget =
      sourceTargets.find(
        (target) => target.id === activeVisualizationTargetId.value
      ) ?? sourceTargets[0];
    activePaletteMode.value = primaryDerivedSignal.value
      ? "LINEAR"
      : activeTarget?.mode ?? "LINEAR";
    percentageSignalScale.value =
      !primaryDerivedSignal.value && activeTarget?.displayUnit === "PERCENT";
    const rangeExpression =
      await manager.visualizationManager.getSourceSignalExpression(
        selectedLegacySource.value,
        activeVisualizationTargetId.value
      );
    if (generation !== optionsHydrationGeneration || manager.isDisposed) return;
    activeRangeExpression.value = rangeExpression;
    const domainContext = JSON.stringify([
      selectedLegacySource.value,
      activeVisualizationTargetId.value,
      selectedLegacySource.value === "PRIMARY"
        ? visualizationOptionsStore.signalDisplayMode
        : "OBSERVED",
      activeTarget?.mode ?? "LINEAR",
    ]);
    if (manager !== viewMap || domainContext !== rangeDomainContext) {
      viewMap = manager;
      rangeDomainContext = domainContext;
      baselineGradient.value = appliedColormap.value instanceof SimpleLinearGradient ? appliedColormap.value : undefined;
      adjustingView.value = undefined;
      manualView.value = histogramViewsByMap.get(manager)?.get(domainContext);
      useFullLoadedBounds.value = false;
      autoDataRange.value = { from: finiteOr(lowerBound.value, 0), to: finiteOr(upperBound.value, 1) };
    }
    updateFromStore();
    exactRangeResolution = undefined;
    void refreshProcessedRange();
  } catch {
    // Keep the current draft when a source/graph refresh is temporarily unavailable.
  }
}

function registerSignalRangeCallback(mapManager: ContactMapManager): void {
  if (registeredRangeMapManager === mapManager) {
    return;
  }
  registeredRangeMapManager = mapManager;
  rangeMap?.getMap().un("moveend", onViewportRangeChanged);
  rangeMap?.getMap().un("rendercomplete", onViewportRangeChanged);
  rangeMap = mapManager;
  mapManager.getMap().on("moveend", onViewportRangeChanged);
  mapManager.getMap().on("rendercomplete", onViewportRangeChanged);
  mapManager.addContrastSliderCallback(updateSignalRange);
}

function updateSignalRange(ranges: CurrentSignalRangeResponse): void {
  if (percentageSignalScale.value) {
    signalMin.value = 0;
    signalMax.value = 100;
    autoDataRange.value = { from: 0, to: 100 };
    return;
  }
  void refreshProcessedRange();
  // Tile ranges describe the traditional renderer, not arbitrary graph inputs.
  if (props.mapManager) return;
  const nextMin = finiteOr(ranges.globalMinSignal, signalMin.value);
  const nextMax = finiteOr(ranges.globalMaxSignal, signalMax.value);
  if (nextMax > nextMin) {
    signalMin.value = nextMin;
    signalMax.value = nextMax;
    autoDataRange.value = { from: nextMin, to: nextMax };
  }
}

function refreshProcessedRange(): void {
  window.clearTimeout(rangeTimer);
  rangeTimer = window.setTimeout(() => void fetchProcessedRange(), 250);
}

function fetchProcessedRange(): void {
  const manager = props.mapManager;
  if (rangeScanning.value || !manager || manager.isDisposed) return;
  const resolution =
    manager.viewAndLayersManager.currentViewState.resolutionDesciptor
      .bpResolution;
  const completedRange = !useFullLoadedBounds.value && completedRanges.get(
    exactRangeContext(manager, resolution)
  );
  if (completedRange) {
    showExactLimits(completedRange, resolution);
    return;
  }
  if (exactRangeResolution !== undefined) {
    exactRangeResolution = undefined;
  }
  if (primaryDerivedSignal.value) return;
  if (
    !manager ||
    manager.isDisposed ||
    percentageSignalScale.value ||
    !activeRangeExpression.value
  )
    return;
  const range = manager.viewAndLayersManager.loadedViewportSignalRange(
    selectedLegacySource.value,
    activeRangeExpression.value
  );
  if (
    !range ||
    !range.processed.count ||
    range.processed.min == null ||
    range.processed.max == null
  ) {
    rangeStatus.value =
      "No visible finite tile limits yet; previous bounds retained";
    return;
  }
  signalMin.value = range.processed.min;
  signalMax.value = range.processed.max;
  // Hi-C signal is heavy-tailed: a few diagonal pixels can exceed typical
  // thresholds by orders of magnitude and would pin both handles to the left.
  const robustMax = robustUpperLimit(range.processed) ?? range.processed.max;
  autoDataRange.value = {
    from: signalMin.value,
    to: !useFullLoadedBounds.value && robustMax > signalMin.value ? robustMax : signalMax.value,
  };
  rangeStatus.value = `Loaded viewport tiles (${range.tiles}): ${formatSignal(
    range.processed.min
  )} – ${formatSignal(range.processed.max)}${
    !useFullLoadedBounds.value && robustMax < range.processed.max
      ? `; slider limited to ${formatSignal(robustMax)} (4 × 99.5th percentile)`
      : ""
  }; raw ${formatSignal(range.raw.min ?? 0)} – ${formatSignal(
    range.raw.max ?? 0
  )}`;
}

function cancelExactRange(): void {
  ++rangeProbe;
  ++rangeGeneration;
  rangeController?.abort();
  rangeScanning.value = false;
  exactRangeResolution = undefined;
  rangeStatus.value = "Scan cancelled; previous bounds retained";
}

watch(histogramContext, () => {
  exactRangeResolution = undefined;
  if (rangeScanning.value) cancelExactRange();
});

async function fetchExactRange(): Promise<void> {
  const manager = props.mapManager;
  if (!manager || manager.isDisposed) return;
  const optionsGeneration = optionsHydrationGeneration;
  // The selected source is visible before its signal context finishes loading.
  await optionsHydration;
  if (
    manager !== props.mapManager ||
    manager.isDisposed ||
    optionsGeneration !== optionsHydrationGeneration ||
    percentageSignalScale.value ||
    rangeScanning.value
  )
    return;
  useFullLoadedBounds.value = false;
  const probe = ++rangeProbe,
    generation = ++rangeGeneration;
  rangeController?.abort();
  const controller = new AbortController();
  rangeController = controller;
  rangeScanning.value = true;
  rangeStatus.value = primaryDerivedSignal.value
    ? "Preparing whole-map expected profile and exact limits…"
    : "Preparing exact limits…";
  try {
    await manager.visualizationManager.waitForPendingOptionRequests();
    if (controller.signal.aborted || probe !== rangeProbe || manager.isDisposed)
      return;
    const bpResolution =
      manager.viewAndLayersManager.currentViewState.resolutionDesciptor
        .bpResolution;
    const derived = primaryDerivedSignal.value;
    const signalMode = derived ? "TRADITIONAL_NORMALIZED" : "PIPELINE_SIGNAL";
    const expression = derived
      ? undefined
      : await manager.visualizationManager.getSourceSignalExpression(
          selectedLegacySource.value,
          activeVisualizationTargetId.value
        );
    const displayMode = visualizationOptionsStore.signalDisplayMode;
    const contextKey = exactRangeContext(manager, bpResolution);
    const api = manager.networkManager.requestManager;
    const snapshot = await api.querySignalStatistics({
      bpResolution,
      signalMode,
      metadataOnly: true,
      signal: controller.signal,
    });
    if (controller.signal.aborted || probe !== rangeProbe || manager.isDisposed)
      return;
    const key = JSON.stringify([
      selectedLegacySource.value,
      activeVisualizationTargetId.value,
      bpResolution,
      signalMode,
      expression,
      displayMode,
      snapshot.revision,
      snapshot.size,
    ]);
    const range =
      rangeCache.get(key) ??
      (await scanExactSignalRange(
        snapshot,
        (startRowPx, startColPx) => {
          if (
            manager.isDisposed ||
            manager.viewAndLayersManager.currentViewState.resolutionDesciptor
              .bpResolution !== bpResolution
          )
            controller.abort();
          return api.querySignalStatistics({
            bpResolution,
            signalMode,
            ...(expression ? { expression } : {}),
            revision: snapshot.revision,
            startRowPx,
            startColPx,
            signal: controller.signal,
          });
        },
        controller.signal,
        (completed, total) => {
          if (generation === rangeGeneration && !controller.signal.aborted)
            rangeStatus.value = `Exact limits: ${(
              (100 * completed) /
              total
            ).toFixed(1)}% (${completed}/${total} blocks)`;
        }
      ));
    if (controller.signal.aborted || generation !== rangeGeneration) return;
    rangeCache.set(key, range);
    const oldestKey = rangeCache.keys().next().value;
    if (rangeCache.size > 8 && oldestKey !== undefined)
      rangeCache.delete(oldestKey);
    completedRanges.set(contextKey, range);
    const oldestContext = completedRanges.keys().next().value;
    if (completedRanges.size > 8 && oldestContext !== undefined) {
      completedRanges.delete(oldestContext);
    }
    showExactLimits(range, bpResolution);
  } catch (error) {
    if (generation !== rangeGeneration || manager.isDisposed) return;
    exactRangeResolution = undefined;
    rangeStatus.value = controller.signal.aborted
      ? "Scan cancelled; previous bounds retained"
      : "Exact limits unavailable; previous bounds retained";
    if ((error as { response?: { status?: number } })?.response?.status === 409)
      rangeStatus.value = "Map changed; scan again for exact limits";
  } finally {
    if (generation === rangeGeneration) rangeScanning.value = false;
  }
}

function updateFromStore() {
  // props.mapManager?.visualizationManager.fetchVisualizationOptions();
  const cmap = colormap.value;
  if (cmap) {
    switch (true) {
      case cmap instanceof SimpleLinearGradient: {
        syncingFromColormap.value = true;
        const grad = cmap as SimpleLinearGradient;
        if (fromColor.value?.RGBA !== grad.startColorRGBA?.RGBA) {
          fromColor.value = grad.startColorRGBA;
        }
        if (toColor.value?.RGBA !== grad.endColorRGBA?.RGBA) {
          toColor.value = grad.endColorRGBA;
        }
        if (percentageSignalScale.value) {
          signalMin.value = 0;
          signalMax.value = 100;
          autoDataRange.value = { from: 0, to: 100 };
        }
        queueMicrotask(() => {
          syncingFromColormap.value = false;
        });
        break;
      }
      default:
        throw Error("Unknown colormap type");
    }
  }
}

function startExactRange(): void {
  pendingExactRange.value = false;
  void fetchExactRange();
}

function chooseWeightPolicy(event: Event): void {
  const value = (event.target as HTMLSelectElement).value as typeof coolerWeightsNaNPolicy.value;
  pendingWeightPolicy.value = value === coolerWeightsNaNPolicy.value ? undefined : value;
}

async function applyWeightPolicy(): Promise<void> {
  const policy = pendingWeightPolicy.value;
  const manager = props.mapManager?.visualizationManager;
  if (!policy || !manager || computingWeightPolicy.value) return;
  computingWeightPolicy.value = true;
  try {
    await manager.applyCoolerWeightsPolicy(policy, policy !== "DISABLE_WEIGHTS");
    if (pendingWeightPolicy.value === policy) pendingWeightPolicy.value = undefined;
  } catch (error) {
    reportFailure("Apply Cooler weight policy", error);
  } finally {
    computingWeightPolicy.value = false;
  }
}

function onLowerRangeInput(value: number): void {
  if (!Number.isFinite(value)) {
    return;
  }
  const actual = fromSliderPosition(value);
  const minGap = Math.max(
    Math.abs(upperBound.value) * Number.EPSILON,
    Math.abs(viewFrom.value) * Number.EPSILON,
    Math.abs(viewTo.value) * Number.EPSILON
  );
  lowerBound.value = observedExpectedPalette.value
    ? Math.max(
        Number.EPSILON,
        Math.min(actual, 1 - Math.max(Number.EPSILON, minGap))
      )
    : Math.min(actual, upperBound.value - minGap);
}

function onUpperRangeInput(value: number): void {
  if (!Number.isFinite(value)) {
    return;
  }
  const actual = fromSliderPosition(value);
  const minGap = Math.max(
    Math.abs(lowerBound.value) * Number.EPSILON,
    Math.abs(viewFrom.value) * Number.EPSILON,
    Math.abs(viewTo.value) * Number.EPSILON
  );
  upperBound.value = observedExpectedPalette.value
    ? Math.max(actual, 1 + Math.max(Number.EPSILON, minGap))
    : Math.max(actual, lowerBound.value + minGap);
}

function toHistogramPosition(value: number): number {
  if (value < viewFrom.value) return sliderPositionMin.value - 1;
  if (value > viewTo.value) return sliderPositionMax.value + 1;
  return toSliderPosition(value);
}

function toSliderPosition(value: number): number {
  return viewScale.value.position(finiteOr(value, viewFrom.value));
}

function fromSliderPosition(value: number): number {
  if (value <= sliderPositionMin.value) return viewFrom.value;
  if (value >= sliderPositionMax.value) return viewTo.value;
  return viewScale.value.value(value);
}

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}
</script>

<style scoped>
.legacy-live-actions { display: flex; align-items: center; gap: .25rem; color: var(--hict-surface-muted, #475467); }

.oe-palette-preset {
  display: grid;
  gap: 4px;
  font-size: 0.8rem;
  min-width: 0;
}
.threshold-compact-card {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  min-width: 0;
  gap: 10px;
  padding: 14px 12px;
  background: var(--hict-surface-bg, #fff);
  color: var(--hict-surface-fg, #334155);
  position: relative;
  z-index: 30;
}
@media (max-height: 799px) {
  .threshold-compact-card {
    gap: 8px;
    padding-block: 10px;
  }
}
.threshold-card-title {
  font-size: 0.8rem;
  font-weight: 650;
  letter-spacing: 0.01em;
}
.threshold-input-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 12px;
}
.threshold-field {
  display: grid;
  gap: 5px;
  margin: 0;
  font-size: 0.8rem;
  font-weight: 500;
  color: #64748b;
}
.threshold-field-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 24px;
  gap: 6px;
  align-items: center;
}
.threshold-number-input {
  width: 100%;
  min-width: 0;
  padding: 7px 8px;
  font-size: 0.85rem;
  font-variant-numeric: tabular-nums;
  border: 1px solid #cbd5e1;
  border-radius: 7px;
  background: var(--hict-surface-bg, #fff);
  color: var(--hict-surface-fg, #1e293b);
  appearance: textfield;
}
.threshold-number-input {
  min-height: 32px;
  padding-block: 4px;
  border-radius: 6px;
}
.threshold-number-input::-webkit-inner-spin-button {
  appearance: none;
}
.threshold-number-input:focus {
  outline: 2px solid #2563eb;
  outline-offset: 1px;
  box-shadow: none;
}
.range-option {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 8px;
  font-size: 0.8rem;
}
.diagonal-mask {
  display: grid;
  gap: 6px;
  padding-block: 6px;
  font-size: 0.8rem;
}
.diagonal-toggle,
.diagonal-distance {
  display: flex;
  align-items: center;
  gap: 6px;
}
.diagonal-distance input {
  width: min(8rem, 42%);
  padding: 3px 6px;
  border: 1px solid var(--hict-surface-border, #cbd5e1);
  border-radius: 4px;
}
.slider-spacing {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 6px;
}
.scale-caption {
  font-size: 0.75rem;
  font-weight: 600;
  color: #475569;
}
.scale-choice {
  display: inline-flex;
  padding: 0;
  border-radius: 7px;
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
}
.scale-choice button {
  padding: 2px 8px;
  background: transparent;
  border: 0;
  border-radius: 4px;
  color: #475569;
  font-size: 0.75rem;
}
.scale-choice button[aria-pressed="true"] {
  background: white;
  color: #1d4ed8;
  box-shadow: 0 1px 3px #0f172a20;
  font-weight: 600;
}
.range-text-button {
  background: none;
  border: 0;
  padding: 3px 0;
  font-size: 0.8rem;
  color: #1d4ed8;
  text-align: left;
}
.range-text-button:hover {
  text-decoration: underline;
}
.range-details {
  display: grid;
  gap: 0.35rem;
}
.excluded-bins-choice {
  width: 11rem;
  max-width: 100%;
  appearance: auto;
  padding-inline-end: 0.5rem;
}
.range-help {
  font-size: 0.78rem;
  color: #64748b;
  margin: 8px 0 4px;
  line-height: 1.5;
}
.threshold-toolbar:empty {
  display: none;
}
.gradient-apply-button {
  position: sticky;
  bottom: 6px;
  z-index: 2;
  width: 100%;
  min-height: var(--hict-visualization-apply-height, 34px);
  border-radius: 7px;
  font-size: 0.8rem;
  font-weight: 600;
}
:deep(.picker_wrapper) {
  z-index: 2147483000 !important;
  max-width: min(18rem, calc(100vw - 1.5rem));
  max-height: min(24rem, calc(100vh - 1.5rem));
  overflow: auto;
}

:deep(.picker_wrapper button) {
  pointer-events: auto;
}
</style>
