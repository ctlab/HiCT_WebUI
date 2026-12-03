<template>
  <div class="modal-backdrop fade show"></div>
  <div ref="modal" class="modal fade show d-block" role="dialog" aria-modal="true"
    aria-labelledby="autosaves-title" tabindex="-1">
    <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
      <div class="modal-content">
        <div class="modal-header">
          <h2 id="autosaves-title" class="modal-title fs-6">Autosaved sessions</h2>
          <button type="button" class="btn-close" aria-label="Close" @click="emit('close')"></button>
        </div>
        <div class="modal-body">
          <div v-if="loading" class="text-muted" role="status">
            <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>Loading autosaves…
          </div>
          <div v-else-if="error" class="text-danger" role="alert">{{ error }}</div>
          <template v-else>
            <table v-if="entries.files.length" class="table table-sm small mb-2">
              <thead><tr><th scope="col">Map</th><th scope="col">Saved</th><th scope="col" class="text-end">Edits</th>
                <th scope="col"><span class="visually-hidden">Actions</span></th></tr></thead>
              <tbody>
                <tr v-for="entry in entries.files" :key="entry.file">
                  <td class="text-break" :title="entry.map">{{ basename(entry.map) }}</td>
                  <td class="text-nowrap">{{ formatAutosaveDate(entry.savedAt) }}</td>
                  <td class="text-end">{{ entry.edits }}</td>
                  <td class="text-end">
                    <button type="button" class="btn btn-link btn-sm p-0" @click="emit('restore', entry)">Restore</button>
                  </td>
                </tr>
              </tbody>
            </table>
            <p v-else class="small text-muted mb-0">No autosaved sessions</p>
          </template>
        </div>
        <div v-if="!loading && !error && entries.files.length" class="modal-footer small">
          <span class="text-muted me-auto">{{ entries.files.length }} {{ entries.files.length === 1 ? 'file' : 'files' }}
            · {{ formatBytes(entries.totalBytes) }} · kept {{ entries.retentionDays }} days</span>
          <button type="button" class="btn btn-link btn-sm text-danger" @click="emit('deleteAll')">Delete all</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import type { SessionAutosaveEntry, SessionAutosaveList } from "@/app/core/net/api/request";
import { autosaveBasename as basename, formatAutosaveDate } from "@/app/ui/autosaveDisplay";
import { useModalFocus } from "@/app/ui/modalFocus";
import { useEscDismissableDialog } from "@/app/ui/escapeDialogRegistry";

defineProps<{ entries: SessionAutosaveList; loading: boolean; error: string }>();
const emit = defineEmits<{
  (event: "restore", entry: SessionAutosaveEntry): void;
  (event: "deleteAll"): void;
  (event: "close"): void;
}>();
const modal = ref<HTMLElement | null>(null);
useModalFocus(modal, () => true);
useEscDismissableDialog({ priority: 1050, isOpen: () => true, requestClose: () => emit("close") });

function formatBytes(size: number): string {
  return size < 1_000 ? `${size} B` : size < 1_000_000 ? `${(size / 1_000).toFixed(1)} KB` : `${(size / 1_000_000).toFixed(1)} MB`;
}
</script>
