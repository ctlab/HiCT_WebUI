<template>
  <Teleport to="body">
    <div class="modal-backdrop fade show"></div>
    <div ref="dialog" class="modal show d-block" role="dialog" aria-modal="true" aria-label="Compare two maps" tabindex="-1">
      <div class="modal-dialog modal-dialog-centered">
        <form class="modal-content" @submit.prevent="add">
          <div class="modal-header">
            <h5 class="modal-title">Compare two maps</h5>
            <button type="button" class="btn-close" aria-label="Close dialog" :disabled="busy" @click="emit('close')"></button>
          </div>
          <div class="modal-body comparison-fields">
            <label for="compare-map-a">Map A</label>
            <select id="compare-map-a" v-model="a" class="form-select" :disabled="busy">
              <option v-for="layer in maps" :key="layer.id" :value="layer.id">{{ layer.displayName }}</option>
            </select>
            <label for="compare-map-b">Map B</label>
            <select id="compare-map-b" v-model="b" class="form-select" :disabled="busy">
              <option v-for="layer in maps" :key="layer.id" :value="layer.id">{{ layer.displayName }}</option>
            </select>
            <span>Show</span>
            <div class="btn-group" role="group" aria-label="Show">
              <button type="button" class="btn btn-sm" :class="mode === 'LOG_RATIO' ? 'btn-primary' : 'btn-outline-secondary'"
                :aria-pressed="mode === 'LOG_RATIO'" :disabled="busy" @click="mode = 'LOG_RATIO'">log2(A / B)</button>
              <button type="button" class="btn btn-sm" :class="mode === 'DIFFERENCE' ? 'btn-primary' : 'btn-outline-secondary'"
                :aria-pressed="mode === 'DIFFERENCE'" :disabled="busy" @click="mode = 'DIFFERENCE'">A − B</button>
            </div>
            <span>Colours</span>
            <div>
              <div class="comparison-gradient"></div>
              <div class="comparison-labels"><span>B higher</span><span>equal</span><span>A higher</span></div>
            </div>
            <p v-if="error" class="alert alert-danger mb-0 comparison-error" role="alert">{{ error }}</p>
          </div>
          <div class="modal-footer">
            <p class="comparison-note">Each map uses its own normalization before comparing.</p>
            <button type="button" class="btn btn-outline-secondary" :disabled="busy" @click="emit('close')">Cancel</button>
            <button type="submit" class="btn btn-primary" :disabled="busy || !a || !b">Add comparison layer</button>
          </div>
        </form>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import type { RequestManager } from "@/app/core/net/api/RequestManager";
import type { LayerComparisonMode } from "@/app/core/net/api/request";
import { extractErrorMessage } from "@/app/core/net/api/errorMessage";
import { useLayersStore } from "@/app/stores/layersStore";
import { useEscDismissableDialog } from "@/app/ui/escapeDialogRegistry";
import { useModalFocus } from "@/app/ui/modalFocus";

const props = defineProps<{ api: RequestManager }>();
const emit = defineEmits<{ (e: "close"): void; (e: "added", id: string): void }>();
const stack = useLayersStore();
const maps = computed(() => stack.layers.filter(layer => layer.kind === "HIC" && !layer.error));
const a = ref(stack.assembly?.id ?? maps.value[0]?.id ?? "");
const b = ref(maps.value.find(layer => layer.id !== a.value)?.id ?? a.value);
const mode = ref<LayerComparisonMode>("LOG_RATIO");
const busy = ref(false);
const error = ref("");
const dialog = ref<HTMLElement | null>(null);
useModalFocus(dialog);
useEscDismissableDialog({ priority: 1000, isOpen: () => true, canClose: () => !busy.value, requestClose: () => emit("close") });

async function add() {
  if (busy.value || !a.value || !b.value) return;
  busy.value = true;
  error.value = "";
  try {
    const { source } = await props.api.manageSources({ path: "/sources/attach_comparison", options: { a: a.value, b: b.value, mode: mode.value } });
    if (source) emit("added", source.id);
  } catch (failure) { error.value = extractErrorMessage(failure); }
  finally { busy.value = false; }
}
</script>

<style scoped>
.comparison-fields { display:grid; grid-template-columns:90px minmax(0,1fr); align-items:center; gap:12px; }
.comparison-fields > label,.comparison-fields > span { color:#344054; font-weight:600; }
.comparison-fields .btn-group { justify-self:start; }
.comparison-gradient { height:14px; border-radius:4px; background:linear-gradient(90deg,#2166ac,#f7f7f7,#b2182b); }
.comparison-labels { display:flex; justify-content:space-between; color:#667085; font-size:12px; }
.comparison-note { margin-right:auto; margin-bottom:0; color:#667085; font-size:12px; }
.comparison-error { grid-column:1 / -1; }
</style>
