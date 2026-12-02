<template>
  <Teleport to="body">
    <div class="modal-backdrop fade show"></div>
    <div ref="dialog" class="modal fade show d-block" tabindex="-1" role="dialog"
      aria-label="Rendering pipeline" aria-modal="true">
      <div class="modal-dialog modal-xl modal-dialog-scrollable">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title">Rendering pipeline</h5>
            <button type="button" class="btn-close" aria-label="Close rendering editor" @click="emit('dismissed')"></button>
          </div>
          <div class="modal-body pipelines">
            <section class="outputs" aria-label="Layer outputs">
              <h6>Layer output</h6>
              <button v-for="layer in stack.layers" :key="layer.id" type="button" class="pipeline-node"
                :aria-pressed="layer.id === selected?.id" :aria-label="'Layer output for ' + layer.displayName"
                @click="select(layer)">
                <span class="swatch" :style="{ background: layerSwatch(layer) }"></span>
                <b class="text-truncate">{{ layer.displayName }}</b>
                <small>{{ layer.pipelineMode === "CUSTOM" ? "Custom" : "Standard" }}</small>
              </button>
            </section>
            <section v-if="selected" class="active-output" :aria-label="'Pipeline for ' + selected.displayName">
              <div v-if="!editingCustom && !custom" class="standard-chain">
                <button type="button" class="pipeline-node" :aria-pressed="node === 'Source'" @click="node = 'Source'">
                  Source
                </button>
                <template v-for="stage in stages" :key="stage">
                  <i class="bi bi-arrow-right" aria-hidden="true"></i>
                  <button type="button" class="pipeline-node" :aria-pressed="node === stage" @click="node = stage">{{ stage }}</button>
                </template>
                <i class="bi bi-arrow-right" aria-hidden="true"></i>
                <span class="pipeline-node output-node">Layer output</span>
              </div>
              <template v-if="!editingCustom && !custom">
                <div v-if="node === 'Source'" class="px-2 py-3">
                  <span class="swatch" :style="{ background: layerSwatch(selected) }"></span>
                  <span>{{ selected.displayName }}</span>
                </div>
                <LayerSettings v-else :key="selected.id" :layer="selected" :manager="manager" :stage="node" />
                <button type="button" class="btn btn-sm btn-outline-secondary align-self-start mt-2"
                  @click="editCustom">Edit custom chain…</button>
              </template>
              <template v-else>
                <label class="form-label mb-0">Custom expression
                  <textarea v-model="expressionText" class="form-control font-monospace" rows="9" spellcheck="false"></textarea>
                </label>
                <DeferredVisualizationChange v-if="expressionDirty || working" :computing="working"
                  @apply="applyCustom" @revert="revertCustom" />
                <div v-else class="text-muted small">Changes apply immediately</div>
                <div class="d-flex flex-wrap align-items-center gap-2">
                  <button v-if="custom" type="button" class="btn btn-sm btn-outline-secondary" :disabled="working" @click="reset">
                    Reset to standard
                  </button>
                  <button v-else type="button" class="btn btn-sm btn-outline-secondary" @click="editingCustom = false">Cancel</button>
                  <span v-if="editingError" role="alert" class="text-danger small">{{ editingError }}</span>
                </div>
                <div v-if="selected" class="d-flex flex-wrap gap-2">
                  <select class="form-select form-select-sm custom-presets" aria-label="Layer pipeline preset" @change="loadPreset">
                    <option value="">Choose a preset…</option>
                    <option v-for="preset in presets" :key="preset.option_id" :value="preset.option_id">{{ preset.name }}</option>
                  </select>
                  <input v-if="custom" v-model="presetName" class="form-control form-control-sm preset-name"
                    aria-label="Preset name" placeholder="Preset name" />
                  <button v-if="custom" type="button" class="btn btn-sm btn-outline-primary"
                    :disabled="!presetName.trim() || working" @click="savePreset">Save</button>
                </div>
              </template>
            </section>
            <section class="layer-stack" aria-label="Layer stack">
              <h6>Layer stack</h6>
              <button v-for="layer in stack.layers" :key="layer.id" type="button"
                class="stack-row" :aria-pressed="layer.id === selected?.id" @click="select(layer)">
                <span class="swatch" :style="{ background: layerSwatch(layer) }"></span>
                <b class="text-truncate">{{ layer.displayName }}</b>
                <small>{{ Math.round(layer.opacity * 100) }}% · {{ layer.blend }} · {{ layerPlacement(layer.half) }}</small>
              </button>
            </section>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline-secondary" @click="emit('dismissed')">Close</button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, watch } from "vue";
import type { ContactMapManager } from "@/app/core/mapmanagers/ContactMapManager";
import type { LayerPipelineOutput } from "@/app/core/net/api/request";
import { useLayersStore, type DataLayer } from "@/app/stores/layersStore";
import { useSessionStore } from "@/app/stores/sessionStore";
import { useEscDismissableDialog } from "@/app/ui/escapeDialogRegistry";
import { useModalFocus } from "@/app/ui/modalFocus";
import { reportFailure } from "@/app/ui/reportFailure";
import { layerSwatch, layerPlacement } from "../sidebar/layerLabels";
import DeferredVisualizationChange from "../common/DeferredVisualizationChange.vue";
import LayerSettings from "../sidebar/LayerSettings.vue";

const props = defineProps<{ manager: ContactMapManager }>();
const emit = defineEmits<{ (event: "dismissed"): void }>();
type Stage = "Curve" | "Colours" | "Normalization" | "Displayed signal";
const stack = useLayersStore();
const session = useSessionStore();
const dialog = ref<HTMLElement | null>(null);
useModalFocus(dialog);
useEscDismissableDialog({ priority: 1065, isOpen: () => true, requestClose: () => emit("dismissed") });
const selected = computed(() => stack.selected ?? stack.layers[0]);
const stages = computed<Stage[]>(() => selected.value?.kind === "HIC"
  ? ["Normalization", "Displayed signal", "Curve", "Colours"] : ["Curve", "Colours"]);
const outputs = shallowRef<Record<string, LayerPipelineOutput>>({});
const node = ref<Stage | "Source">("Colours");
const editingCustom = ref(false);
const working = ref(false);
const editingError = ref("");
const expressionText = ref("");
const expressionBaseline = ref("");
const expressionDirty = computed(() => expressionText.value !== expressionBaseline.value);
const presetName = ref("");
const activeOutput = computed(() => selected.value && outputs.value[selected.value.id]);
const custom = computed(() => activeOutput.value?.mode === "CUSTOM" || selected.value?.pipelineMode === "CUSTOM");
const presets = computed(() => session.savedVisualizationPresets.filter(preset =>
  preset.layerKind === selected.value?.kind && preset.layerPipeline?.mode === "CUSTOM"));

function setConfig(config: Record<string, unknown>) {
  outputs.value = (config.layerOutputs ?? {}) as Record<string, LayerPipelineOutput>;
}
async function select(layer: DataLayer) {
  try { await props.manager.viewAndLayersManager.selectDataLayer(layer.id); }
  catch (error) { reportFailure("Read layer settings", error); }
}
watch(() => selected.value?.id, () => {
  node.value = "Colours";
  editingCustom.value = false;
  editingError.value = "";
  presetName.value = "";
});
watch(activeOutput, output => {
  if (output?.mode === "CUSTOM") {
    expressionBaseline.value = JSON.stringify(output.expression, null, 2);
    expressionText.value = expressionBaseline.value;
  }
}, { immediate: true });
onMounted(() => {
  void props.manager.networkManager.requestManager.getRenderPipelineConfig(true).then(setConfig)
    .catch(error => reportFailure("Read layer pipeline", error));
});

function editCustom() {
  editingCustom.value = true;
  editingError.value = "";
  expressionBaseline.value = activeOutput.value?.mode === "CUSTOM"
    ? JSON.stringify(activeOutput.value.expression, null, 2) : "";
  expressionText.value = expressionBaseline.value || JSON.stringify({ type: "source", source: "PRIMARY" }, null, 2);
}
async function setOutput(output: LayerPipelineOutput) {
  const id = selected.value?.id;
  if (!id || working.value) return;
  working.value = true;
  editingError.value = "";
  try {
    const config = await props.manager.viewAndLayersManager.setLayerPipelineOutput(id, output);
    setConfig(config);
    if (selected.value?.id === id) editingCustom.value = false;
  } catch (error) {
    reportFailure("Apply layer pipeline", error);
  } finally { working.value = false; }
}
function reset() {
  void setOutput({ mode: "STANDARD" });
}
function revertCustom() {
  if (custom.value) expressionText.value = expressionBaseline.value;
  else editingCustom.value = false;
  editingError.value = "";
}
function applyCustom() {
  let parsed: unknown;
  try {
    parsed = JSON.parse(expressionText.value);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
  } catch {
    editingError.value = "Enter a rendering expression as a JSON object.";
    return;
  }
  void setOutput({ mode: "CUSTOM", expression: parsed as Record<string, unknown> });
}
function savePreset() {
  const kind = selected.value?.kind;
  const output = activeOutput.value;
  const name = presetName.value.trim();
  if (!kind || output?.mode !== "CUSTOM" || !name) return;
  const items = session.savedVisualizationPresets;
  const option_id = Math.max(0, ...items.map(item => item.option_id)) + 1;
  session.setSavedVisualizationPresets([...items, { option_id, name, layerKind: kind, layerPipeline: output }]);
  presetName.value = "";
}
function loadPreset(event: Event) {
  const id = (event.target as HTMLSelectElement).value;
  const output = presets.value.find(preset => String(preset.option_id) === id)?.layerPipeline;
  if (output?.mode === "CUSTOM") {
    expressionBaseline.value = JSON.stringify(output.expression, null, 2);
    expressionText.value = expressionBaseline.value;
  }
}
</script>

<style scoped>
.pipelines { display: grid; grid-template-columns: 215px minmax(0, 1fr) 215px; gap: 14px; }
.outputs, .layer-stack, .active-output { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.active-output { border-inline: 1px solid #eaecf0; padding-inline: 12px; }
.pipeline-node, .stack-row {
  display: flex; align-items: center; gap: 6px; min-width: 0; padding: 7px 9px;
  border: 1px solid #d0d5dd; border-radius: 6px; background: white; color: #344054; text-align: left;
}
.pipeline-node small, .stack-row small { font-size: 12px; color: #667085; }
.pipeline-node[aria-pressed="true"], .stack-row[aria-pressed="true"] {
  border-color: var(--hict-primary); background: var(--hict-primary-soft); color: var(--hict-primary);
}
.standard-chain { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; font-size: 12px; }
.stack-row { display: grid; grid-template-columns: 14px minmax(0, 1fr); }
.stack-row small { grid-column: 2; }
.swatch { width: 12px; height: 12px; flex: 0 0 12px; display: inline-block; border-radius: 3px; margin-right: 3px; }
.custom-presets, .preset-name { width: min(100%, 15rem); }
@media (max-width: 900px) {
  .pipelines { grid-template-columns: minmax(0, 1fr); }
  .active-output { border-inline: 0; padding-inline: 0; }
}
</style>
