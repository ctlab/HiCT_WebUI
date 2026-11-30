<template>
  <div class="layer-settings">
    <div class="hict-layer-settings-head">
      <span class="sw" :style="{ background: layerSwatch(layer) }"></span>
      <span>Settings for</span><b :title="layer.displayName">{{ layer.displayName }}</b>
      <span class="ms-auto">{{ layerKind(layer) }}</span>
    </div>
    <div v-if="stack.usesRegisteredRenderer" class="d-flex justify-content-between align-items-center gap-2">
      <strong>Shown</strong>
      <div class="hict-place" role="group" aria-label="Shown">
        <button v-for="half in layerHalves" :key="half.id" type="button" :aria-pressed="layer.half === half.id"
          :class="{ on: layer.half === half.id }" @click="placement(half.id)">{{ half.short }}</button>
      </div>
    </div>
    <label v-if="stack.usesRegisteredRenderer && !sequence" class="hict-opacity">
      <span>Opacity</span>
      <input type="range" min="0" max="100" class="form-range" :value="percent" @input="opacity" aria-label="Opacity" />
      <span>{{ percent }}%</span>
    </label>
    <template v-if="!layer.assembly && stack.usesRegisteredRenderer">
      <div class="fw-semibold">{{ layer.kind === 'MODDOTPLOT' ? "Identity range (%)" : "Color range" }}</div>
      <div class="d-flex gap-2">
        <label class="min-width">Lower<input type="number" step="any" class="form-control" v-model.number="lower" @change="apply" /></label>
        <label class="min-width">Upper<input type="number" step="any" class="form-control" v-model.number="upper" @change="apply" /></label>
      </div>
      <div class="layer-gradient" :style="{ background: gradient }"></div>
      <div v-if="!sequence && layer.kind === 'HIC'" class="d-flex align-items-center justify-content-between">
        <small>This layer · visible area</small>
        <button class="btn btn-sm btn-link" @click="fit">Fit levels</button>
      </div>
      <template v-if="sequence">
        <label class="layer-field">Palette
          <select v-model="palette" class="form-select form-select-sm" @change="apply">
            <option v-if="layer.kind === 'MODDOTPLOT'">Viridis</option>
            <option>Red</option><option>Blue</option>
          </select>
        </label>
        <label class="layer-field">Region outlines <input v-model="showOutlines" class="form-check-input" type="checkbox" /></label>
      </template>
      <template v-else-if="layer.kind === 'HIC'">
        <label class="layer-field">Normalization
          <select class="form-select form-select-sm" v-model="weights" @change="apply">
            <option value="none">None</option><option value="file">Weights from file</option>
          </select>
        </label>
        <label class="layer-field">Displayed signal
          <select class="form-select form-select-sm" v-model="signalMode" @change="apply">
            <option value="OBSERVED">Observed</option>
            <option value="EXPECTED">Expected</option>
            <option value="OBSERVED_OVER_EXPECTED">Observed / Expected</option>
          </select>
        </label>
      </template>
      <AdvancedSection :dialog-id="`map-layer-${layer.kind.toLowerCase()}`"
        :hint="sequence ? 'opacity, blend mode' : 'blend mode, slider scale, log base'">
        <label v-if="sequence" class="hict-opacity">
          <span>Opacity</span><input type="range" min="0" max="100" class="form-range" :value="percent"
            @input="opacity" aria-label="Opacity" /><span>{{ percent }}%</span>
        </label>
        <label class="layer-field">Blend mode
          <select :value="layer.blend" class="form-select form-select-sm" @change="blend">
            <option value="normal">Normal</option><option value="multiply">Multiply</option>
            <option value="screen">Screen</option><option value="darken">Darken</option><option value="lighten">Lighten</option>
          </select>
        </label>
        <label v-if="layer.kind === 'HIC'" class="layer-field">Log base
          <input v-model.number="logBase" min="0" type="number" class="form-control form-control-sm" @change="apply" />
        </label>
      </AdvancedSection>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ColorTranslator } from "colortranslator";
import { computed, ref, watch } from "vue";
import type { ContactMapManager } from "@/app/core/mapmanagers/ContactMapManager";
import type { LayerHalf } from "@/app/core/net/api/request";
import VisualizationOptions, { type SignalDisplayMode } from "@/app/core/visualization/VisualizationOptions";
import SimpleLinearGradient from "@/app/core/visualization/colormap/SimpleLinearGradient";
import { useDotplotResultsStore } from "@/app/stores/dotplotResultsStore";
import { useLayersStore, type DataLayer, type LayerBlend } from "@/app/stores/layersStore";
import { reportFailure } from "@/app/ui/reportFailure";
import AdvancedSection from "../common/AdvancedSection.vue";
import { layerHalves, layerKind, layerSwatch } from "./layerLabels";

const props = defineProps<{ layer: DataLayer; manager: ContactMapManager }>();
const stack = useLayersStore();
const dotplots = useDotplotResultsStore();
const outlineKey = computed(() => props.layer.resultSetId ?? props.layer.id);
const showOutlines = computed({
  get: () => dotplots.outlinesFor(outlineKey.value),
  set: (value: boolean) => dotplots.setLayerOutlines(outlineKey.value, value),
});
const lower = ref(0), upper = ref(1), logBase = ref(0);
const weights = ref<"file" | "none">("none");
const signalMode = ref<SignalDisplayMode>("OBSERVED");
const palette = ref("Red");
const sequence = computed(() => props.layer.kind === "DOTPLOT" || props.layer.kind === "MODDOTPLOT");
const percent = computed(() => Math.round(props.layer.opacity * 100));
const options = computed(() => stack.visualization[props.layer.id]);
const paletteColors: Record<string, [string, string]> = {
  Viridis: ["#44015400", "#fde725"], Red: ["#ffffff00", "#a70327"], Blue: ["#ffffff00", "#2563eb"],
};
const gradient = computed(() => palette.value === "Viridis"
  ? "linear-gradient(90deg,#440154,#3b528b,#21918c,#5ec962,#fde725)"
  : `linear-gradient(90deg,${paletteColors[palette.value].join(",")})`);

watch(options, (value) => {
  if (!value) return;
  if (value.colormap instanceof SimpleLinearGradient) {
    lower.value = value.colormap.minSignal;
    upper.value = value.colormap.maxSignal;
    palette.value = value.colormap.palette === "viridis" ? "Viridis"
      : value.colormap.endColorRGBA.HEX.toLowerCase() === "#2563eb" ? "Blue" : "Red";
  }
  weights.value = value.applyCoolerWeights ? "file" : "none";
  signalMode.value = value.signalDisplayMode;
  logBase.value = value.preLogBase;
}, { immediate: true });

function opacity(event: Event) { stack.update(props.layer.id, { opacity: Number((event.target as HTMLInputElement).value) / 100 }); }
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
async function apply() {
  if (!Number.isFinite(lower.value) || !Number.isFinite(upper.value) || upper.value <= lower.value) return;
  if (logBase.value === 1 || logBase.value < 0) return;
  const previous = options.value;
  const [start, end] = paletteColors[palette.value];
  const curve = previous?.colormap instanceof SimpleLinearGradient ? previous.colormap : undefined;
  const gradient = new SimpleLinearGradient(new ColorTranslator(start), new ColorTranslator(end), lower.value, upper.value,
    curve?.gamma, curve?.curve, curve?.curveMode, palette.value === "Viridis" ? "viridis" : undefined);
  try {
    await props.manager.viewAndLayersManager.setLayerVisualization(props.layer.id,
      new VisualizationOptions(sequence.value ? 0 : logBase.value, previous?.postLogBase ?? 0,
        !sequence.value && weights.value === "file", previous?.resolutionScaling, previous?.resolutionLinearScaling,
        gradient, previous?.autoThresholdEnabled, previous?.autoThresholdQuantile, sequence.value ? "OBSERVED" : signalMode.value,
        previous?.coolerWeightsNaNPolicy, previous?.coolerWeightsHaveNaNs, previous?.coolerWeightsNaNCount, previous?.diagonalMask));
  } catch (error) { reportFailure("Apply layer settings", error); }
}
function fit() {
  const range = props.manager.viewAndLayersManager.getLayerVisibleSignalRange(props.layer.id);
  if (!range || range.max <= range.min) return;
  lower.value = range.min;
  upper.value = range.max;
  void apply();
}
</script>

<style scoped>
.layer-settings { display:flex; flex-direction:column; gap:9px; padding:8px 12px; color:#344054; font-size:13px; }
.hict-layer-settings-head { display:flex; align-items:center; gap:8px; font-size:12.5px; color:#475467; background:#f9fafb; border:1px solid #eaecf0; border-radius:8px; padding:7px 9px; }
.hict-layer-settings-head .sw { width:14px; height:14px; flex:0 0 14px; border-radius:3px; border:1px solid #344054; }
.hict-layer-settings-head b { color:#1d2939; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; min-width:0; }
.hict-place { display:inline-flex; border:1px solid #d0d5dd; border-radius:6px; overflow:hidden; }
.hict-place button { padding:3px 9px; font-size:12.5px; color:#475467; border:0; background:white; white-space:nowrap; }
.hict-place button.on { background:var(--hict-primary-soft); color:var(--hict-primary); font-weight:650; }
.hict-opacity { display:flex; align-items:center; gap:8px; font-size:12.5px; color:#475467; }
.hict-opacity .form-range { flex:1; min-width:40px; }
.layer-field { display:flex; align-items:center; justify-content:space-between; gap:12px; }
.layer-field .form-select,.layer-field .form-control { max-width:170px; }
.layer-gradient { height:12px; border:1px solid #d0d5dd; border-radius:4px; }
.min-width { min-width:0; }
</style>
