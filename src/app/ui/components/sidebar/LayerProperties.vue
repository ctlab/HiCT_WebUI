<template>
  <Teleport to="body">
    <div class="modal-backdrop fade show"></div>
    <div ref="root" class="modal show d-block" role="dialog" aria-modal="true" aria-label="Layer properties" tabindex="-1">
      <div class="modal-dialog modal-dialog-centered modal-lg">
        <form class="modal-content" @submit.prevent="emit('save', draft, assembly)">
          <div class="modal-header">
            <h5 class="modal-title">Layer properties</h5>
            <button type="button" class="btn-close" aria-label="Close dialog" @click="emit('cancel')"></button>
          </div>
          <div class="modal-body layer-properties">
            <label for="layer-display-name">Name</label>
            <input id="layer-display-name" v-model.trim="draft.displayName" class="form-control" required maxlength="256" />
            <label v-if="layer.path">File</label>
            <div v-if="layer.path" class="d-flex gap-2 align-items-center min-width">
              <code class="form-control text-truncate">{{ layer.path }}</code>
              <button type="button" class="btn btn-sm btn-outline-secondary text-nowrap" @click="copyPath">Copy path</button>
            </div>
            <label>Kind</label>
            <div>{{ layerKind(layer) }}{{ layer.kind === 'HIC' ? ' contact map' : '' }}
              {{ layer.compatibility?.sharedReference ? ' · same contigs as the assembly' : '' }}
              <small v-if="layer.error" class="d-block text-danger">{{ layer.error }}</small>
            </div>
            <label>Shown</label>
            <div class="layer-placement btn-group" role="group" aria-label="Shown">
              <button v-for="half in layerHalves" :key="half.id" class="btn btn-sm" type="button"
                :class="draft.half === half.id ? 'btn-primary' : 'btn-outline-secondary'"
                :aria-pressed="draft.half === half.id" @click="draft.half = half.id">{{ half.label }}</button>
            </div>
            <label for="layer-opacity-value">Opacity</label>
            <div class="d-flex gap-2 align-items-center">
              <input :value="percent" type="range" class="form-range" min="0" max="100" aria-label="Opacity slider"
                data-visualization-gesture @pointerdown="opacity.start('pointer')" @pointerup="opacity.end('pointer')"
                @pointercancel="opacity.cancel('pointer')" @input="setOpacity($event, 'pointer')" @keydown="opacityKey" />
              <div class="input-group opacity-field">
                <input id="layer-opacity-value" :value="Number.isFinite(percent) ? percent : ''" type="number"
                  class="form-control" min="0" max="100" data-visualization-gesture
                  @input="setOpacity($event, 'text')" @keydown="opacityKey" @blur="opacity.end('text')" />
                <span class="input-group-text">%</span>
              </div>
            </div>
            <label for="layer-blend-mode">Blend mode</label>
            <select id="layer-blend-mode" v-model="draft.blend" class="form-select blend-mode">
              <option value="normal">Normal</option><option value="multiply">Multiply</option>
              <option value="screen">Screen</option><option value="darken">Darken</option>
              <option value="lighten">Lighten</option>
            </select>
            <div class="layer-hint">Normal, Multiply (darker where both have signal), Screen (lighter), Darken, Lighten.</div>
            <template v-if="layer.kind === 'HIC' && (layer.assembly || layer.compatibility?.sharedReference)">
              <label for="layer-assembly">Assembly layer</label>
              <label class="fw-normal">
                <input id="layer-assembly" v-model="assembly" class="form-check-input me-2" type="checkbox" :disabled="layer.assembly" />
                Use this map for editing <span v-if="!layer.assembly" class="text-muted">(the current one is {{ assemblyName }})</span>
              </label>
            </template>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline-danger me-auto" :disabled="layer.assembly" @click="emit('remove')">
              <i class="bi bi-trash3"></i> Remove layer
            </button>
            <button type="button" class="btn btn-outline-secondary" @click="emit('cancel')">Cancel</button>
            <button type="submit" class="btn btn-primary" :disabled="!draft.displayName">OK</button>
          </div>
        </form>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { onBeforeUnmount, reactive, ref, watch } from "vue";
import { visualizationInteraction } from "@/app/core/visualization/visualizationInteraction";
import type { DataLayer } from "@/app/stores/layersStore";
import { useModalFocus } from "@/app/ui/modalFocus";
import { useEscDismissableDialog } from "@/app/ui/escapeDialogRegistry";
import { reportFailure } from "@/app/ui/reportFailure";
import { layerHalves, layerKind } from "./layerLabels";

const props = defineProps<{ layer: DataLayer; assemblyName?: string }>();
const emit = defineEmits<{
  (e: "preview", layer: DataLayer): void;
  (e: "save", layer: DataLayer, assembly: boolean): void;
  (e: "cancel"): void;
  (e: "remove"): void;
}>();
const root = ref<HTMLElement | null>(null);
useModalFocus(root);
useEscDismissableDialog({ priority: 1000, isOpen: () => true, requestClose: () => emit("cancel") });
const draft = reactive({ ...props.layer });
const assembly = ref(props.layer.assembly);
const percent = ref(Math.round(draft.opacity * 100));
const opacity = visualizationInteraction(
  () => percent.value,
  value => { percent.value = value; },
  () => {
    const value = Number.isFinite(percent.value) ? percent.value : draft.opacity * 100;
    percent.value = Math.max(0, Math.min(100, value));
    draft.opacity = percent.value / 100;
  },
);
function setOpacity(event: Event, kind: "pointer" | "text"): void {
  if (kind === "text" && opacity.active !== "keyboard") opacity.start("text");
  percent.value = (event.target as HTMLInputElement).valueAsNumber;
  opacity.change();
}
function opacityKey(event: KeyboardEvent): void {
  if (event.key === "Escape" && opacity.active) {
    opacity.cancel();
    event.preventDefault();
    event.stopPropagation();
  } else if (event.key === "Enter") {
    opacity.end("text");
    event.preventDefault();
  } else if (event.key.startsWith("Arrow")) {
    opacity.start("keyboard");
    opacity.end("keyboard");
  }
}
onBeforeUnmount(() => opacity.cancel());
watch(draft, () => emit("preview", { ...draft }));
async function copyPath() {
  if (!props.layer.path) return;
  try { await navigator.clipboard.writeText(props.layer.path); }
  catch (error) { reportFailure("Copy path", error); }
}
</script>

<style scoped>
.layer-properties { display:grid; grid-template-columns: 112px minmax(0,1fr); align-items:center; gap:10px 12px; }
.layer-properties > label { font-weight:600; color:#344054; }
.layer-placement { justify-self:start; }
.opacity-field { width:112px; flex-shrink:0; }
.blend-mode { max-width:220px; }
.layer-hint { grid-column:2; color:#667085; font-size:12px; }
.min-width { min-width:0; }
</style>
