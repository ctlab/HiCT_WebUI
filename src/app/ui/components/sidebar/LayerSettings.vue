<template>
  <div class="layer-settings">
    <div v-if="!stage" class="hict-layer-settings-head">
      <span class="sw" :style="{ background: layerSwatch(layer) }"></span>
      <span>Settings for</span><b :title="layer.displayName">{{ layer.displayName }}</b>
      <span class="ms-auto">{{ layerKind(layer) }}</span>
    </div>
    <template v-if="stack.usesRegisteredRenderer">
      <div v-if="!stage" class="d-flex justify-content-between align-items-center gap-2">
        <strong>Shown</strong>
        <div class="hict-place" role="group" aria-label="Shown">
          <button v-for="half in layerHalves" :key="half.id" type="button" :aria-pressed="layer.half === half.id"
            :class="{ on: layer.half === half.id }" @click="placement(half.id)">{{ half.short }}</button>
        </div>
      </div>
      <div v-if="custom && !stage" class="custom-pipeline-notice">
        <button type="button" class="btn btn-sm btn-link p-0" @click="stack.openLayerPipeline()">
          Custom pipeline · Edit in Rendering pipeline…
        </button>
        <button type="button" class="btn btn-sm btn-outline-secondary" @click="resetPipeline">Reset to standard</button>
      </div>
      <fieldset class="layer-signal-settings" :disabled="custom" :inert="custom || undefined">
      <template v-if="showRange">
      <div class="fw-semibold">{{ layer.kind === "MODDOTPLOT" ? "Identity range (%)" : "Color range" }}</div>
      <div class="threshold-grid">
        <label>
          Lower
          <span class="threshold-field-row">
            <input :value="thresholdField('lower', lower)" aria-label="Lower signal threshold" type="number" step="any"
              :aria-invalid="!validRange || undefined" class="form-control form-control-sm"
              @focus="focusedThreshold = 'lower'" @input="thresholdInput('lower', $event)"
              @keydown="numberKey" @blur="finishThresholdEdit" />
            <span class="threshold-swatch" :style="{ background: stops[0].color.RGBA }" aria-hidden="true"></span>
          </span>
        </label>
        <label>
          Upper
          <span class="threshold-field-row">
            <input :value="thresholdField('upper', upper)" aria-label="Upper signal threshold" type="number" step="any"
              :aria-invalid="!validRange || undefined" class="form-control form-control-sm"
              @focus="focusedThreshold = 'upper'" @input="thresholdInput('upper', $event)"
              @keydown="numberKey" @blur="finishThresholdEdit" />
            <span class="threshold-swatch" :style="{ background: stops[stops.length - 1].color.RGBA }" aria-hidden="true"></span>
          </span>
        </label>

      </div>
      <p v-if="!validRange" class="invalid-range mb-0" role="alert">
        Enter a finite range with Lower below Upper.
      </p>
      <SignalRangeControl
        :min="viewMin" :max="viewMax" :lower="position(lower)" :upper="position(upper)"
        :lower-text="formatSignal(lower)" :upper-text="formatSignal(upper)"
        :lower-color="stops[0].color.RGBA" :upper-color="stops[stops.length - 1].color.RGBA"
        :gradient="railGradient" :points="controlPoints.map(point => point.position)"
        @lower="setLower" @upper="setUpper" @point="editPoint" @remove="removePoint"
        @adjustment-start="startAdjustment" @adjustment-end="endAdjustment"
        @adjustment-cancel="cancelAdjustment"
      >
        <template #histogram>
          <ViewportSignalHistogram
            :manager="manager" :layer-id="layer.id" source="PRIMARY" :derived="false"
            :file-weights="layer.kind === 'HIC' && appliedWeights === 'file' && !custom"
            :mask-missing-weights="options?.coolerWeightsNaNPolicy === 'REPLACE_NANS_WITH_ZERO'"
            :oe="signalMode === 'OBSERVED_OVER_EXPECTED'" :context="layer.id"
            :min="viewMin" :max="viewMax" :view-from="view.from" :view-to="view.to"
            :view-minimum="axis.minimum" :view-mode="manualView ? 'manual' : 'auto'"
            :lower="position(lower)" :upper="position(upper)" :position="position"
            :transfer="transferPolyline" :control-points="controlPoints"
            :curve-endpoints="{ lower: curve.start, upper: curve.end }"
            @levels="fit" @edit="editPoint" @edit-endpoint="editEndpoint" @remove="removePoint"
            @adjustment-start="startAdjustment" @adjustment-end="endAdjustment"
            @adjustment-cancel="cancelAdjustment"
            @view="setView" @fit-view="fitView" @whole-data="manualView = undefined"
            @zoom-view="zoomView" @pan-view="panView"
            @show-raw-contacts="showRawContacts"
          >
            <div class="slider-spacing">
              <span>Slider scale</span>
              <div class="scale-choice" role="group" aria-label="Slider scale" title="Spacing of the slider and histogram only. The map colours do not change.">
                <button type="button" :aria-pressed="!logScale" @click="setScale(false)">Linear</button>
                <button type="button" :aria-pressed="logScale" @click="setScale(true)">Log</button>
              </div>
            </div>
          </ViewportSignalHistogram>
        </template>
      </SignalRangeControl>
      </template>

      <template v-if="!stage || stage === 'Colours'">
      <label class="layer-field">Colours
        <select class="form-select form-select-sm" aria-label="Colours" :value="palette" @change="choosePalette">
          <option v-for="name in paletteNames" :key="name">{{ name }}</option>
          <option value="Custom">{{ palette === "Custom" ? "Custom" : "Custom…" }}</option>
        </select>
      </label>
      <GradientStopEditor v-if="palette === 'Custom'" :stops="stops" @update="setStops"
        @adjustment-start="interaction.start" @adjustment-end="interaction.end"
        @adjustment-cancel="interaction.cancel" />
      <label class="layer-field">
        Transparent below Lower
        <input v-model="transparentBelow" type="checkbox" class="form-check-input" @change="updatedStops = true; interaction.change()" />
      </label>
      </template>
      <template v-if="layer.kind === 'HIC'">
        <div v-if="!stage || stage === 'Normalization'" class="layer-normalization">
          <label :for="normalizationSelectId">Normalization</label>
          <select :id="normalizationSelectId" v-model="weights" class="form-select form-select-sm" @change="changeWeights"
            :aria-describedby="weights === 'sqrt' && coverageApplied ? coverageHelpId : undefined">
            <option value="none">None</option>
            <option v-if="normalizationSource" value="sqrt">Square-root coverage</option>
            <option value="file">Weights from file</option>
          </select>
        </div>
        <DeferredVisualizationChange v-if="(!stage || stage === 'Normalization') && deferredWeights"
          :computing="preparingWeights" :cancellable="coverageProgress !== undefined"
          @apply="apply('weights')" @revert="revertWeights" @cancel="cancelCoverage" />
        <template v-if="(!stage || stage === 'Normalization') && weights === 'sqrt'">
          <progress v-if="coverageProgress !== undefined" class="w-100" :value="coverageProgress" max="1"
            aria-label="Square-root coverage" />
          <CoverageExplanation v-else-if="coverageApplied" :help-id="coverageHelpId" />
        </template>
        <template v-if="!stage || stage === 'Displayed signal'">
          <div class="layer-field">
            <strong>Displayed signal</strong>
            <div class="scale-choice" role="group" aria-label="Displayed signal"
              title="Values coloured on the map: Linear shows contacts as they are, Log2 shows log₂(1 + value).">
              <button type="button" :aria-pressed="!logSignal" @click="setLogSignal(false)">Linear</button>
              <button type="button" :aria-pressed="logSignal" @click="setLogSignal(true)">Log{{ logBase }}</button>
            </div>
          </div>
          <label class="layer-field">Matrix values
            <select v-model="signalMode" class="form-select form-select-sm" @change="changeSignal">
              <option value="OBSERVED">Observed</option>
              <option value="EXPECTED">Expected</option>
              <option value="OBSERVED_OVER_EXPECTED">Observed / Expected</option>
            </select>
          </label>
        </template>
      </template>
      <label v-if="stage === 'Displayed signal' && layer.kind === 'HIC'" class="layer-field">Log base
        <input  :value="numberField(logBase)" type="number" class="form-control form-control-sm"
          :aria-invalid="!isValidLogBase(logBase) || undefined"
          @input="logBaseInput" @keydown="numberKey" @blur="interaction.end('text')" />
      </label>
      </fieldset>
      <label v-if="sequence && !stage" class="layer-field">
        Region outlines <input v-model="showOutlines" class="form-check-input" type="checkbox" />
      </label>
      <AdvancedSection v-if="!stage" :dialog-id="`map-layer-${layer.kind.toLowerCase()}`"
        :hint="layer.kind === 'HIC' ? 'opacity, blend mode, log base, slider limits' : 'opacity, blend mode, slider limits'">
        <label class="hict-opacity">
          <span>Opacity</span><input type="range" min="0" max="100" class="form-range" :value="percent"
            data-visualization-gesture
            @input="opacity" @pointerdown="opacityInteraction.start('pointer')"
            @pointerup="opacityInteraction.end('pointer')" @pointercancel="opacityInteraction.cancel('pointer')"
            @keydown="opacityKey" aria-label="Opacity" /><span>{{ percent }}%</span>
        </label>
        <label class="layer-field">Blend mode
          <select :value="layer.blend" class="form-select form-select-sm" @change="blend">
            <option value="normal">Normal</option><option value="multiply">Multiply</option>
            <option value="screen">Screen</option><option value="darken">Darken</option><option value="lighten">Lighten</option>
          </select>
        </label>
        <label v-if="layer.kind === 'HIC'" class="layer-field">Log base
          <input  :value="numberField(logBase)" :disabled="custom" type="number" class="form-control form-control-sm"
            :aria-invalid="!isValidLogBase(logBase) || undefined"
            @input="logBaseInput" @keydown="numberKey" @blur="interaction.end('text')" />
        </label>
        <label v-if="layer.kind === 'HIC'" class="layer-field">Scaling across zoom
          <select v-model="scaling" @change="interaction.change()" aria-label="Scaling across zoom" :disabled="custom" class="form-select form-select-sm">
            <option value="none">None</option>
            <option value="linear">Linear scaling</option>
            <option value="quadratic">Quadratic scaling</option>
            <option v-if="scaling === 'both'" value="both" disabled>Linear and quadratic (legacy)</option>
          </select>
        </label>
        <fieldset class="threshold-grid" :disabled="custom">
          <label>Slider minimum<input v-model.number="sliderMin" type="number" step="any" class="form-control form-control-sm" /></label>
          <label>Slider maximum<input v-model.number="sliderMax" type="number" step="any" class="form-control form-control-sm" /></label>
        </fieldset>
      </AdvancedSection>
      <fieldset class="layer-signal-settings" :disabled="custom" :inert="custom || undefined">
      <div v-if="failedChange" class="layer-write-failure" role="status">
        <button type="button" class="btn btn-sm btn-link" @click="retryChange">Changes not applied · Retry</button>
      </div>
      <div v-else-if="!deferredWeights" class="live-actions">
        <span>Changes apply immediately</span>
        <button type="button" class="btn btn-sm btn-link" :disabled="applying" @click="revertLive">Revert</button>
        <button type="button" class="btn btn-sm btn-link" :disabled="applying" @click="resetLive">Reset</button>
      </div>
      <div v-if="!stage || stage === 'Colours'" class="preset-actions">
        <select class="form-select form-select-sm" aria-label="Visualization preset" :disabled="!options || applying" @change="loadPreset">
          <option value="">Choose a preset…</option>
          <option v-for="preset in builtinPresets" :key="`builtin-${preset.option_id}`" :value="`builtin-${preset.option_id}`">{{ preset.name }}</option>
          <option v-for="preset in kindPresets" :key="preset.option_id" :value="preset.option_id">{{ preset.name }}</option>
        </select>
        <button type="button" class="btn btn-sm btn-outline-primary" :aria-expanded="managePresets"
          @click="managePresets = !managePresets">Manage…</button>
      </div>
      <div v-if="managePresets" class="preset-actions">
        <input v-model="presetName" class="form-control form-control-sm" aria-label="Preset name" placeholder="Preset name"
          @keydown.enter.prevent="savePreset" />
        <button type="button" class="btn btn-sm btn-outline-primary" :disabled="!presetName.trim() || !options"
          @click="savePreset">Save</button>
      </div>
      </fieldset>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";
import { ColorTranslator } from "colortranslator";
import type { ContactMapManager } from "@/app/core/mapmanagers/ContactMapManager";
import type { NormalizationSource, NormalizationWeightMode } from "@/app/core/net/api/RequestManager";
import type { LayerHalf } from "@/app/core/net/api/request";
import { formatSignal } from "@/app/core/format/formatSignal";
import { isValidLogBase } from "@/app/core/visualization/signalProfile";
import VisualizationOptions, { type SignalDisplayMode } from "@/app/core/visualization/VisualizationOptions";
import SimpleLinearGradient from "@/app/core/visualization/colormap/SimpleLinearGradient";
import MultiStopGradient, { type GradientStop } from "@/app/core/visualization/colormap/MultiStopGradient";
import {
  colorAtLayerStop, colorsForLayerPreset, layerColorPresets, sameLayerGradientStops, stopsForLayerGradient,
  type LayerColorPreset,
} from "@/app/core/visualization/colormap/layerColorMaps";
import {
  buildCurve, curveParts, logarithmicPosition, MAX_CURVE_POINTS, prepareColorFraction, valueFractionFromLog, type CurveMode,
} from "@/app/core/visualization/colorMidpoint";
import { histogramScale, validHistogramView, type HistogramRange } from "@/app/core/visualization/histogramView";
import { prepareCoverage } from "@/app/core/visualization/coverageNormalization";
import { deserializeVisualizationOptions, loadBuiltinVisualizationPresets, serializeVisualizationOptions,
  type VisualizationPresetRecord } from "@/app/core/visualization/presetCatalog";
import { visualizationInteraction, type VisualizationGesture } from "@/app/core/visualization/visualizationInteraction";
import { applyVisualizationDraft } from "@/app/core/visualization/visualizationDrafts";
import { useDotplotResultsStore } from "@/app/stores/dotplotResultsStore";
import { useLayersStore, type DataLayer, type LayerBlend } from "@/app/stores/layersStore";
import { useSessionStore } from "@/app/stores/sessionStore";
import { useStyleStore } from "@/app/stores/styleStore";
import { reportFailure } from "@/app/ui/reportFailure";
import AdvancedSection from "../common/AdvancedSection.vue";
import DeferredVisualizationChange from "../common/DeferredVisualizationChange.vue";
import CoverageExplanation from "../common/CoverageExplanation.vue";
import GradientStopEditor from "./GradientStopEditor.vue";
import SignalRangeControl from "./SignalRangeControl.vue";
import ViewportSignalHistogram from "./ViewportSignalHistogram.vue";
import { layerHalves, layerKind, layerSwatch } from "./layerLabels";

const props = defineProps<{ layer: DataLayer; manager: ContactMapManager;
  stage?: "Curve" | "Colours" | "Normalization" | "Displayed signal" }>();
const stack = useLayersStore();
const session = useSessionStore();
const dotplots = useDotplotResultsStore();
const outlineKey = computed(() => props.layer.resultSetId ?? props.layer.id);
const showOutlines = computed({
  get: () => dotplots.outlinesFor(outlineKey.value),
  set: (value: boolean) => dotplots.setLayerOutlines(outlineKey.value, value),
});
const sequence = computed(() => props.layer.kind === "DOTPLOT" || props.layer.kind === "MODDOTPLOT");
const defaultPalette = props.layer.kind === "DOTPLOT" ? "Black" :
  props.layer.kind === "MODDOTPLOT" ? "Blue–Yellow–Red" : "Red";
const paletteNames = Object.keys(layerColorPresets) as LayerColorPreset[];
const palette = ref<LayerColorPreset | "Custom">(defaultPalette);
const stops = shallowRef<readonly GradientStop[]>(colorsForLayerPreset(defaultPalette));
const updatedStops = ref(false);
const transparentBelow = ref(sequence.value);
const lower = ref(props.layer.kind === "MODDOTPLOT" ? 80 : 0);
const upper = ref(props.layer.kind === "MODDOTPLOT" ? 100 : 1);
const sliderMin = ref<number | "">("");
const sliderMax = ref<number | "">("");
const logScale = ref(false);
const logBase = ref(2);
const logSignal = ref(false);
const weights = ref<"file" | "none" | "sqrt">("none");
const scaling = ref<"none" | "linear" | "quadratic" | "both">("none");
const normalizationSource = computed<NormalizationSource | undefined>(() => {
  const path = props.layer.path;
  if (!path || props.layer.kind !== "HIC") return;
  if (path === (session.openMapFilename || props.manager.getOptions().filename)
      && (props.layer.assembly || stack.firstNonAssembly?.id === props.layer.id)) return "PRIMARY";
  if (path === session.secondaryMapFilename && stack.firstNonAssembly?.id === props.layer.id) return "SECONDARY";
});
const coverageProgress = ref<number>();
const coverageApplied = ref(false);
const coverageHelpId = computed(() => `layer-coverage-help-${props.layer.id}-${props.stage ?? "sidebar"}`);
const normalizationSelectId = computed(() => `layer-normalization-${props.layer.id}-${props.stage ?? "sidebar"}`);
const presetAppearance = shallowRef<Pick<VisualizationPresetRecord, "backgroundColor" | "trackStyles">>();
const presetDraft = shallowRef<VisualizationOptions>();
const signalMode = ref<SignalDisplayMode>("OBSERVED");
const gamma = ref(1);
const curveData = ref<number[]>();
const curveMode = ref<CurveMode>();
const percent = ref(Math.round(props.layer.opacity * 100));
const opacityInteraction = visualizationInteraction(
  () => percent.value,
  value => { percent.value = value; },
  () => stack.update(props.layer.id, { opacity: percent.value / 100 }),
  pending => props.manager.visualizationManager.trackVisualizationChange(pending),
);
watch(() => props.layer.opacity, value => {
  if (!opacityInteraction.active) percent.value = Math.round(value * 100);
});
const options = computed(() => stack.visualization[props.layer.id]);
const custom = computed(() => props.layer.pipelineMode === "CUSTOM");
const showRange = computed(() => !props.stage || props.stage === "Curve" || props.stage === "Colours");
const applying = ref(false);
const deferredWeights = ref(false);
const preparingWeights = ref(false);
const appliedWeights = ref<typeof weights.value>("none");
const layerBaseline = shallowRef<VisualizationOptions>();
let changeRevision = 0;
const failedChange = shallowRef<() => void>();
const presetName = ref("");
const managePresets = ref(false);
const kindPresets = computed(() => session.savedVisualizationPresets.filter(
  preset => preset.layerKind === props.layer.kind && preset.layerPipeline?.mode !== "CUSTOM"));
const contactPresets = loadBuiltinVisualizationPresets().filter(preset => !preset.action && !preset.renderPipeline);
const builtinPresets = computed(() => props.layer.kind === "HIC" ? contactPresets : []);
const curve = computed(() => curveParts(curveData.value));
const transfer = computed(() => prepareColorFraction(gamma.value, curveData.value, curveMode.value));
const manualView = ref<HistogramRange>();
const nativeRange = ref<HistogramRange>();
const adjustingDomain = shallowRef<HistogramRange>();
const appliedOptions = shallowRef<VisualizationOptions>();
const colorSpan = computed(() => Number.isFinite(upper.value - lower.value) && upper.value > lower.value
  ? upper.value - lower.value : 1);
const validRange = computed(() => Number.isFinite(lower.value) && Number.isFinite(upper.value) && upper.value > lower.value);
const canApply = computed(() => !custom.value && !!options.value && validRange.value
  && (props.layer.kind !== "HIC" || isValidLogBase(logBase.value)));

const interaction = visualizationInteraction(
  () => ({ lower: lower.value, upper: upper.value, logBase: logBase.value,
    curve: curveData.value, mode: curveMode.value, stops: stops.value,
    palette: palette.value, updatedStops: updatedStops.value }),
  state => {
    lower.value = state.lower;
    upper.value = state.upper;
    logBase.value = state.logBase;
    curveData.value = state.curve;
    curveMode.value = state.mode;
    stops.value = state.stops;
    palette.value = state.palette;
    updatedStops.value = state.updatedStops;
  },
  () => apply(),
  pending => props.manager.visualizationManager.trackVisualizationChange(pending),
);

const numberField = (value: number) => Number.isFinite(value) ? value : "";
type Threshold = "lower" | "upper";
const focusedThreshold = ref<Threshold>();
function thresholdField(side: Threshold, value: number) {
  if (!Number.isFinite(value)) return "";
  return focusedThreshold.value === side ? value : Number(value.toPrecision(4));
}
function finishThresholdEdit() {
  interaction.end("text");
  focusedThreshold.value = undefined;
}
function thresholdInput(side: Threshold, event: Event) {
  numberInput(side === "lower" ? lower : upper, event);
}
function logBaseInput(event: Event) { numberInput(logBase, event); }
function numberInput(field: typeof lower, event: Event) {
  const keys = interaction.active === "keyboard";
  if (!keys) interaction.start("text");
  field.value = (event.target as HTMLInputElement).valueAsNumber;
  interaction.change();
  if (keys) interaction.end("keyboard");
}
function numberKey(event: KeyboardEvent) {
  if (event.key === "Enter") {
    interaction.end("text");
    event.preventDefault();
  } else if (event.key === "Escape") {
    interaction.cancel();
    event.stopPropagation();
  } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
    interaction.start("keyboard");
    interaction.end("keyboard");
  }
}

function readOptions(value: VisualizationOptions, fromPreset = false) {
  if (!fromPreset) {
    appliedOptions.value = value;
    layerBaseline.value ??= value;
  }
  const gradient = value.colormap;
  if (gradient instanceof SimpleLinearGradient || gradient instanceof MultiStopGradient) {
    lower.value = gradient.minSignal;
    upper.value = gradient.maxSignal;
    gamma.value = gradient.gamma;
    curveData.value = gradient.curve?.slice();
    curveMode.value = gradient.curveMode;
    stops.value = stopsForLayerGradient(gradient);
    palette.value = gradient instanceof SimpleLinearGradient && gradient.palette === "viridis" ? "Viridis"
      : paletteNames.find(name => sameLayerGradientStops(stops.value, colorsForLayerPreset(name))) ?? "Custom";
    transparentBelow.value = gradient instanceof MultiStopGradient ? gradient.transparentBelowLower : sequence.value;
    updatedStops.value = false;
  }
  const source = normalizationSource.value;
  coverageApplied.value = !!source && value.applyCoolerWeights === true && !fromPreset
    && props.manager.networkManager.requestManager.getNormalizationWeightsMode(source) === "SQRT_COVERAGE";
  const weightMode = value.applyCoolerWeights ? (coverageApplied.value ? "sqrt" : "file") : "none";
  if (!fromPreset) appliedWeights.value = weightMode;
  if (!deferredWeights.value) weights.value = weightMode;
  scaling.value = value.resolutionScaling ? (value.resolutionLinearScaling ? "both" : "quadratic")
    : value.resolutionLinearScaling ? "linear" : "none";
  signalMode.value = value.signalDisplayMode;
  const savedLogBase = Math.abs(value.postLogBase);
  logBase.value = isValidLogBase(savedLogBase) ? savedLogBase : 2;
  logSignal.value = isValidLogBase(value.postLogBase);
  presetAppearance.value = undefined;
  presetDraft.value = fromPreset ? value : undefined;
  if (fromPreset) manualView.value = undefined;
}

watch(options, value => {
  if (value && !presetDraft.value && !interaction.active && !applying.value) readOptions(value);
}, { immediate: true });
onMounted(() => {
  props.manager.getMap().on("rendercomplete", readNativeRange);
  readNativeRange();
  if (stack.usesRegisteredRenderer && !options.value)
    void props.manager.viewAndLayersManager.selectDataLayer(props.layer.id).catch(error => reportFailure("Read layer settings", error));
});

onBeforeUnmount(() => {
  interaction.cancel();
  opacityInteraction.cancel();
  props.manager.getMap().un("rendercomplete", readNativeRange);
});

function readNativeRange() {
  const range = props.manager.viewAndLayersManager.getLayerVisibleSignalRange(props.layer.id);
  if (!range || !(range.max > range.min)) return;
  if (nativeRange.value?.from !== range.min || nativeRange.value?.to !== range.max)
    nativeRange.value = { from: range.min, to: range.max };
}
const domain = computed(() => {
  const lo = Number.isFinite(lower.value) ? lower.value : 0;
  const hi = Number.isFinite(upper.value) && upper.value > lo ? upper.value : lo + 1;
  const from = typeof sliderMin.value === "number" && Number.isFinite(sliderMin.value)
    ? Math.min(sliderMin.value, lo) : Math.min(nativeRange.value?.from ?? lo, lo);
  const to = typeof sliderMax.value === "number" && sliderMax.value > from && Number.isFinite(sliderMax.value)
    ? Math.max(sliderMax.value, hi) : Math.max(nativeRange.value?.to ?? hi, hi);
  return { from, to };
});
const axis = computed(() => histogramScale(adjustingDomain.value ?? domain.value, logScale.value));
const view = computed(() => manualView.value ?? adjustingDomain.value ?? domain.value);
function startAdjustment(kind: VisualizationGesture): void {
  adjustingDomain.value ??= domain.value;
  interaction.start(kind);
}
function endAdjustment(kind: VisualizationGesture): void {
  interaction.end(kind);
  adjustingDomain.value = undefined;
}
function cancelAdjustment(kind: VisualizationGesture): void {
  interaction.cancel(kind);
  adjustingDomain.value = undefined;
}
const position = (value: number) => axis.value.position(value);
const viewMin = computed(() => position(view.value.from));
const viewMax = computed(() => position(view.value.to));
const signalFraction = (value: number) => (value - lower.value) / colorSpan.value;
const sliderCoordinate = (fraction: number) => position(lower.value + fraction * colorSpan.value);
const withinView = (p: number) => (p - viewMin.value) / (viewMax.value - viewMin.value);

const controlPoints = computed(() => curve.value.interior.map(point => {
  const fraction = curveMode.value === "smooth-log" ? valueFractionFromLog(point.x) : point.x;
  const p = sliderCoordinate(fraction);
  return { position: p, x: withinView(p), y: point.y };
}));
const transferPolyline = computed(() => Array.from({ length: 65 }, (_, index) => {
  const fraction = index / 64;
  const p = viewMin.value + fraction * (viewMax.value - viewMin.value);
  return `${1000 * fraction},${64 * (1 - transfer.value(signalFraction(axis.value.value(p))))}`;
}).join(" "));
const railGradient = computed(() => {
  const samples = Array.from({ length: 33 }, (_, index) => {
    const fraction = index / 32;
    const signal = axis.value.value(viewMin.value + fraction * (viewMax.value - viewMin.value));
    const color = transparentBelow.value && signal < lower.value ? "transparent"
      : colorAtLayerStop(stops.value, transfer.value(signalFraction(signal))).RGBA;
    return `${color} ${100 * fraction}%`;
  });
  return `linear-gradient(to right,${samples.join(",")})`;
});

function setScale(log: boolean) {
  logScale.value = log;
  manualView.value = undefined;
}
function setView(next: HistogramRange) {
  if (validHistogramView(next, axis.value.minimum)) manualView.value = next;
}
function fitView() {
  if (upper.value > lower.value) manualView.value = { from: lower.value, to: upper.value };
}
function zoomView(anchor: number, steps: number) {
  const pivot = viewMin.value + anchor * (viewMax.value - viewMin.value);
  const ratio = Math.pow(1.15, steps);
  setView({ from: axis.value.value(pivot + (viewMin.value - pivot) * ratio),
    to: axis.value.value(pivot + (viewMax.value - pivot) * ratio) });
}
function panView(fraction: number) {
  const delta = (viewMax.value - viewMin.value) * fraction;
  setView({ from: axis.value.value(viewMin.value + delta), to: axis.value.value(viewMax.value + delta) });
}

function setLower(p: number) {
  const value = Math.min(axis.value.value(p), upper.value - colorSpan.value * .000001);
  if (value === lower.value) return;
  lower.value = value;
  interaction.change();
}
function setUpper(p: number) {
  const value = Math.max(axis.value.value(p), lower.value + colorSpan.value * .000001);
  if (value === upper.value) return;
  upper.value = value;
  interaction.change();
}
function fit(lo: number, hi: number) {
  readNativeRange();
  if (Number.isFinite(lo) && Number.isFinite(hi) && hi > lo) {
    lower.value = lo;
    upper.value = hi;
    interaction.change();
  }
}

function editEndpoint(side: "lower" | "upper", output: number) {
  const { start, end, interior } = curve.value;
  curveData.value = buildCurve(side === "lower" ? output : start, side === "upper" ? output : end, interior);
  interaction.change();
}
function editPoint(index: number, p: number, output?: number) {
  const { start, end, interior } = curve.value;
  if (index < 0 && interior.length >= MAX_CURVE_POINTS - 2) return;
  const mode = curveData.value === undefined ? (logScale.value ? "smooth-log" : "smooth-value") : curveMode.value;
  let input = signalFraction(axis.value.value(p));
  if (mode === "smooth-log") input = logarithmicPosition(input);
  const points = interior.slice();
  if (index < 0) {
    if (input <= 0 || input >= 1 || points.some(point => Math.abs(point.x - input) < .001)) return;
    points.push({ x: input, y: output ?? .5 });
    points.sort((a, b) => a.x - b.x);
  } else {
    const point = points[index];
    if (!point) return;
    const lo = (points[index - 1]?.x ?? 0) + .001;
    const hi = (points[index + 1]?.x ?? 1) - .001;
    if (lo > hi) return;
    points[index] = { x: Math.max(lo, Math.min(hi, input)), y: output ?? point.y };
  }
  curveData.value = buildCurve(start, end, points);
  curveMode.value = mode;
  interaction.change();
}
function removePoint(index: number) {
  const { start, end, interior } = curve.value;
  curveData.value = buildCurve(start, end, interior.filter((_, i) => i !== index));
  interaction.change();
}
function choosePalette(event: Event) {
  const name = (event.target as HTMLSelectElement).value as LayerColorPreset | "Custom";
  palette.value = name;
  if (name === "Custom") return;
  stops.value = colorsForLayerPreset(name);
  updatedStops.value = true;
  interaction.change();
}
function setStops(value: GradientStop[]) {
  stops.value = value;
  palette.value = "Custom";
  updatedStops.value = true;
  interaction.change();
}

function opacity(event: Event) {
  percent.value = (event.target as HTMLInputElement).valueAsNumber;
  opacityInteraction.change();
}
function opacityKey(event: KeyboardEvent) {
  if (event.key === "Escape") {
    opacityInteraction.cancel();
    event.stopPropagation();
  } else if (/^(Arrow|Page)/.test(event.key) || ["Home", "End"].includes(event.key)) {
    opacityInteraction.start("keyboard");
    opacityInteraction.end("keyboard");
  }
}
function blend(event: Event) { stack.update(props.layer.id, { blend: (event.target as HTMLSelectElement).value as LayerBlend }); }
async function placement(half: LayerHalf) {
  const previous = props.layer.half;
  const id = props.layer.id;
  stack.update(id, { half });
  try {
    await props.manager.networkManager.requestManager.manageSources({ path: "/sources/update", options: { id, half } });
  } catch (error) {
    stack.update(id, { half: previous });
    reportFailure("Change layer placement", error);
  }
}

function setLogSignal(value: boolean) {
  if (logSignal.value === value) return;
  logSignal.value = value;
  interaction.change();
}
async function changeWeights() {
  deferredWeights.value = false;
  const source = normalizationSource.value;
  if (weights.value === "sqrt" && weights.value !== appliedWeights.value && source) {
    const requests = props.manager.networkManager.requestManager;
    const ready = await requests.coverageNormalizationStatus(source).then(
      status => status.state === "READY", () => false);
    if (weights.value !== "sqrt") return;
    deferredWeights.value = !ready;
  }
  if (!deferredWeights.value) apply("weights");
}
function showRawContacts() {
  weights.value = "none";
  deferredWeights.value = false;
  apply("weights");
}
function changeSignal() {
  apply("signal");
}
function revertWeights() {
  weights.value = appliedWeights.value;
  deferredWeights.value = false;
}
function revertLive() {
  const baseline = layerBaseline.value;
  if (!baseline) return;
  readOptions(baseline, true);
  apply();
}
function resetLive() {
  if (!options.value) return;
  palette.value = defaultPalette;
  stops.value = colorsForLayerPreset(defaultPalette);
  updatedStops.value = true;
  curveData.value = undefined;
  curveMode.value = undefined;
  gamma.value = 1;
  transparentBelow.value = sequence.value;
  if (nativeRange.value) {
    lower.value = nativeRange.value.from;
    upper.value = nativeRange.value.to;
  }
  apply();
}
function retryChange() {
  const retry = failedChange.value;
  failedChange.value = undefined;
  retry?.();
}

async function cancelCoverage() {
  const source = normalizationSource.value;
  if (!source) return;
  try {
    await props.manager.networkManager.requestManager.cancelCoverageNormalization(source);
  } catch (error) {
    reportFailure("Cancel square-root coverage", error);
  }
}

function apply(field?: "weights" | "signal") {
  if ((!field && !canApply.value) || (field === "weights" && preparingWeights.value) || custom.value) return;
  const preset = presetDraft.value;
  const previous = preset ?? appliedOptions.value ?? options.value;
  if (!previous) return;
  const existing = previous.colormap;
  const gradient = existing instanceof SimpleLinearGradient && !updatedStops.value
    ? new SimpleLinearGradient(existing.startColorRGBA, existing.endColorRGBA, lower.value, upper.value,
        gamma.value, curveData.value, curveMode.value, existing.palette)
    : new MultiStopGradient(stops.value, lower.value, upper.value, transparentBelow.value, gamma.value,
        curveData.value, curveMode.value);
  const postLogBase = props.layer.kind === "HIC"
    ? (logSignal.value ? logBase.value : -logBase.value) : previous.postLogBase;
  const weightsChoice = weights.value;
  const display = signalMode.value;
  const scale = scaling.value;
  const manager = props.manager;
  const requests = manager.networkManager.requestManager;
  const source = normalizationSource.value;
  const id = props.layer.id;
  const appearance = presetAppearance.value;
  const prepare = field === "weights" && weightsChoice === "sqrt" && source !== undefined
    && deferredWeights.value && requests.getNormalizationWeightsMode(source) !== "SQRT_COVERAGE";

  async function submit() {
    let revision: number | undefined;
    let oldMode: NormalizationWeightMode | undefined;
    if (field === "weights" && deferredWeights.value) preparingWeights.value = true;
    try {
      if (prepare) {
        coverageProgress.value = 0;
        const outcome = await prepareCoverage(requests, status => { coverageProgress.value = status.progress; },
          { source, shouldStop: () => manager.isDisposed });
        coverageProgress.value = undefined;
        if (!outcome.ok) {
          if (!outcome.cancelled) throw new Error(outcome.message);
          revertWeights();
          return;
        }
      }
      revision = ++changeRevision;
      applying.value = true;
      await manager.viewAndLayersManager.writeLayerStyle(id, async () => {
        if (manager.isDisposed || !stack.layers.some(layer => layer.id === id)) return;
        const current = stack.visualization[id] ?? previous;
        if ((field === "weights" || preset) && source && weightsChoice !== "none") {
          const mode = weightsChoice === "sqrt" ? "SQRT_COVERAGE" : "FILE";
          const before = requests.getNormalizationWeightsMode(source);
          if (before !== mode) {
            await requests.selectNormalizationWeights(mode, source);
            oldMode = before;
          }
        }
        const basis = preset ?? current;
        const useWeights = field === "weights" || preset
          ? props.layer.kind === "HIC" && weightsChoice !== "none" : current.applyCoolerWeights;
        const policy = useWeights && basis.coolerWeightsNaNPolicy === "DISABLE_WEIGHTS"
          ? "REPLACE_NANS_WITH_ZERO" : basis.coolerWeightsNaNPolicy;
        const next = new VisualizationOptions(basis.preLogBase, field ? current.postLogBase : postLogBase, useWeights,
          field ? current.resolutionScaling : scale === "quadratic" || scale === "both",
          field ? current.resolutionLinearScaling : scale === "linear" || scale === "both",
          field ? current.colormap : gradient, basis.autoThresholdEnabled, basis.autoThresholdQuantile,
          sequence.value ? "OBSERVED" : field === "signal" || preset ? display : current.signalDisplayMode,
          policy, current.coolerWeightsHaveNaNs, current.coolerWeightsNaNCount, basis.diagonalMask);
        let applied: VisualizationOptions;
        try {
          applied = await manager.viewAndLayersManager.setLayerVisualization(id, next);
        } catch (error) {
          if (oldMode && source && !manager.isDisposed)
            await requests.selectNormalizationWeights(oldMode, source).catch(() => undefined);
          throw error;
        }
        appliedOptions.value = applied;
        if (field === "weights" && weights.value === weightsChoice) deferredWeights.value = false;
        if (revision === changeRevision && !interaction.active) readOptions(applied);
        if (preset) layerBaseline.value = applied;
        failedChange.value = undefined;
        if (appearance && source === "PRIMARY" && !manager.isDisposed) {
          useStyleStore().setMapBackground(new ColorTranslator(appearance.backgroundColor, { legacyCSS: true }));
          if (appearance.trackStyles) manager.getLayersManager().applyTrackStylePreset(appearance.trackStyles);
        }
      });
    } catch (error) {
      if ((revision === undefined || revision === changeRevision) && !manager.isDisposed) {
        interaction.cancel();
        if (field === "weights") revertWeights();
        if (appliedOptions.value) readOptions(appliedOptions.value);
        failedChange.value = () => { void submit(); };
        reportFailure("Apply layer settings", error);
      }
    } finally {
      if (field === "weights") preparingWeights.value = false;
      if (revision === changeRevision) applying.value = false;
    }
  }
  void submit();
}

async function resetPipeline() {
  try { await props.manager.viewAndLayersManager.setLayerPipelineOutput(props.layer.id, { mode: "STANDARD" }); }
  catch (error) { reportFailure("Reset to standard", error); }
}

async function savePreset() {
  await props.manager.visualizationManager.waitForPendingOptionRequests();
  const value = options.value;
  const name = presetName.value.trim();
  if (!value || !name) return;
  const values = session.savedVisualizationPresets;
  const option_id = Math.max(0, ...values.map(preset => preset.option_id)) + 1;
  session.setSavedVisualizationPresets([...values, { option_id, name, layerKind: props.layer.kind,
    options: serializeVisualizationOptions(value), layerPipeline: { mode: "STANDARD" } }]);
  presetName.value = "";
}
function loadPreset(event: Event) {
  const select = event.target as HTMLSelectElement;
  const builtin = builtinPresets.value.find(item => `builtin-${item.option_id}` === select.value);
  if (builtin) {
    const thresholds = builtin.signalThresholds;
    readOptions(thresholds ? applyVisualizationDraft(builtin.options, {
      minSignal: thresholds.lowerSignalBound,
      maxSignal: thresholds.upperSignalBound,
    }) : builtin.options, true);
    presetAppearance.value = builtin;
    apply();
    return;
  }
  const preset = kindPresets.value.find(item => String(item.option_id) === select.value);
  if (!preset?.options) return;
  try { readOptions(deserializeVisualizationOptions(preset.options), true); apply(); }
  catch (error) { reportFailure("Read layer preset", error); }
}
</script>

<style scoped>

.live-actions { display:flex; align-items:center; gap:.25rem; color:var(--hict-surface-muted, #475467); }
.layer-write-failure { color: var(--bs-danger-text-emphasis); }
.invalid-range { color:var(--bs-danger-text-emphasis); }
.layer-settings { display:flex; flex-direction:column; gap:9px; padding:8px 12px; color:#344054; font-size:13px; }
.hict-layer-settings-head { display:flex; align-items:center; gap:8px; white-space:nowrap; font-size:12.5px; color:#475467; background:#f9fafb; border:1px solid #eaecf0; border-radius:8px; padding:7px 9px; }
.hict-layer-settings-head .sw { width:14px; height:14px; flex:0 0 14px; border-radius:3px; border:1px solid #344054; }
.hict-layer-settings-head b { color:#1d2939; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; min-width:0; }
.hict-place { display:inline-flex; border:1px solid #d0d5dd; border-radius:6px; overflow:hidden; }
.hict-place button { padding:3px 9px; font-size:12.5px; color:#475467; border:0; background:white; white-space:nowrap; }
.hict-place button.on { background:var(--hict-primary-soft); color:var(--hict-surface-fg); font-weight:650; }
.hict-opacity { display:flex; align-items:center; gap:8px; font-size:12.5px; color:#475467; }
.hict-opacity .form-range { flex:1; min-width:40px; }
.layer-field { display:flex; align-items:center; justify-content:space-between; gap:12px; }
.layer-field .form-select,.layer-field .form-control { max-width:170px; }
.layer-normalization { display: flex; flex-direction: column; gap: 0.2rem; }
.layer-normalization select { width: 100%; min-width: 0; }
.threshold-grid { display: grid; grid-template-columns: minmax(0,1fr) minmax(0,1fr); gap: 12px; }
.threshold-field-row { display: flex; align-items: center; gap: 0.45rem; }
.threshold-field-row input { min-width: 0; }
.threshold-swatch { width: 14px; height: 14px; flex: 0 0 14px; border-radius: 3px; border: 1px solid #344054; }
.slider-spacing { display: flex; align-items: center; gap: 7px; }
.scale-choice { display: inline-flex; gap: 1px; border: 1px solid #d0d5dd; padding: 2px;
  background: #f2f4f7; border-radius: 6px; }
.scale-choice button { border: 0; border-radius: 4px; padding: 3px 6px; color: #475467; background: transparent; }
.scale-choice button[aria-pressed="true"] { color: var(--hict-primary); background: white; font-weight: 600; }
.layer-signal-settings { display: flex; flex-direction: column; gap: 9px; }
.layer-signal-settings[disabled] { opacity: 0.65; }
.custom-pipeline-notice { display: flex; align-items: start; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.preset-actions { display: flex; gap: 6px; min-width: 0; }
.min-width { min-width:0; }
</style>
