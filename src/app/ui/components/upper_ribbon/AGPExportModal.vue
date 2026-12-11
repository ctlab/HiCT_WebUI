<template>
  <div class="modal-backdrop show"></div>
  <div
    ref="dialog"
    class="modal show d-block"
    role="dialog"
    aria-modal="true"
    aria-labelledby="agp-export-title"
    @click.self="$emit('dismissed')"
  >
    <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
      <div class="modal-content">
        <header class="modal-header">
          <h5 id="agp-export-title" class="modal-title">Export AGP</h5>
          <button type="button" class="btn-close" aria-label="Close" @click="$emit('dismissed')"></button>
        </header>
        <div class="modal-body">
          <p>Component names and coordinates come from the original FASTA. HiCT restores renamed contigs when you import the AGP.</p>
          <details>
            <summary>Advanced</summary>
            <div class="form-check mt-2">
              <input
                id="agp-export-renamed-components"
                v-model="renamed"
                type="checkbox"
                class="form-check-input"
                aria-describedby="agp-export-renamed-help"
              />
              <label class="form-check-label" for="agp-export-renamed-components">
                Use renamed contigs as components (pair with the exported FASTA)
              </label>
              <p id="agp-export-renamed-help" class="form-text mb-0">Export the matching FASTA and use it with this AGP.</p>
            </div>
          </details>
        </div>
        <footer class="modal-footer">
          <button type="button" class="btn btn-outline-secondary" @click="$emit('dismissed')">Close</button>
          <button v-if="renamed" type="button" class="btn btn-outline-primary" :disabled="busy" @click="$emit('fasta')">
            Export matching FASTA…
          </button>
          <button type="button" class="btn btn-primary" :disabled="busy" @click="$emit('agp', renamed)">Export AGP…</button>
        </footer>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useEscDismissableDialog } from "@/app/ui/escapeDialogRegistry";
import { useModalFocus } from "@/app/ui/modalFocus";

defineProps<{ busy: boolean }>();
const emit = defineEmits<{
  (event: "dismissed"): void;
  (event: "fasta"): void;
  (event: "agp", renamed: boolean): void;
}>();

const dialog = ref<HTMLElement | null>(null);
const renamed = ref(false);
useModalFocus(dialog);
useEscDismissableDialog({
  priority: 1093,
  isOpen: () => dialog.value !== null,
  requestClose: () => emit("dismissed"),
});
</script>
