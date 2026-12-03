<template>
  <div class="track-picker-root">
    <div class="modal-backdrop show"></div>
    <div ref="dialog" class="modal show" role="dialog" aria-modal="true" aria-labelledby="track-picker-title"
      tabindex="-1">
      <div class="modal-dialog modal-dialog-centered">
        <section class="modal-content">
          <header class="picker-head">
            <h2 id="track-picker-title">Add tracks</h2>
            <nav class="picker-crumbs" aria-label="Data folders">
              <i class="bi bi-hdd" aria-hidden="true"></i>
              <button type="button" @click="loadDirectory('')">Data</button>
              <template v-for="(part, index) in crumbs" :key="part.path">
                <i class="bi bi-chevron-right" aria-hidden="true"></i>
                <strong v-if="index === crumbs.length - 1">{{ part.name }}</strong>
                <button v-else type="button" @click="loadDirectory(part.path)">{{ part.name }}</button>
              </template>
            </nav>
            <div class="picker-tools">
              <label class="picker-filter">
                <i class="bi bi-search" aria-hidden="true"></i>
                <input v-model="filter" type="search" placeholder="Filter by name" aria-label="Filter by name">
              </label>
              <select v-model="supportedOnly" class="form-select" aria-label="File types"
                title="BED, VCF, GFF/GTF, BigWig, BAM">
                <option :value="true">Track files only</option>
                <option :value="false">All files</option>
              </select>
            </div>
          </header>
          <div v-if="error" class="picker-status text-danger" role="alert">{{ error }}</div>
          <div v-else-if="loading" class="picker-status" role="status">
            <span class="spinner-border spinner-border-sm" aria-hidden="true"></span>
            Loading files…
          </div>
          <FileSelectionTable class="track-picker-table" :entries="visible" :selected-path="null"
            :selected-paths="selectedPaths" multi-select show-type keyboard-confirm :show-path="false"
            scroll-height="48vh" :aria-busy="loading" :empty-message="loading ? '' : 'No files found'"
            @update:selected-paths="selectedPaths = $event"
            @activate="activate" @confirm="submit" />
          <footer class="picker-foot">
            <div class="picker-total">
              <strong>{{ selectedPaths.length }} {{ selectedPaths.length === 1 ? "file" : "files" }} selected</strong>
              <span v-if="selectedPaths.length"> · {{ trackFileSize(selectedSize) }}</span>
            </div>
            <span class="picker-keys">Shift-click: range · Ctrl/⌘-click: toggle · Space: tick · Enter: add</span>
            <div class="picker-actions">
              <button type="button" class="picker-button" @click="emit('dismissed')">Cancel</button>
              <button type="button" class="picker-button picker-primary" :disabled="selectedPaths.length === 0" @click="submit">
                Add selected ({{ selectedPaths.length }})
              </button>
            </div>
          </footer>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import type { TrackImportFile } from "@/app/core/mapmanagers/LinearTrackManager";
import type { RequestManager } from "@/app/core/net/api/RequestManager";
import type { FileEntryResponse } from "@/app/core/net/api/response";
import { extractErrorMessage } from "@/app/core/net/api/errorMessage";
import FileSelectionTable from "@/app/ui/components/common/FileSelectionTable.vue";
import type { FileSelectionTableEntry } from "@/app/ui/components/common/FileSelectionTableTypes";
import { useEscDismissableDialog } from "@/app/ui/escapeDialogRegistry";
import { useModalFocus } from "@/app/ui/modalFocus";
import { trackFileSize, trackFileType } from "./trackFiles";

const props = defineProps<{ requests: RequestManager; addedPaths: string[] }>();
const emit = defineEmits<{
  (e: "selected", files: TrackImportFile[]): void;
  (e: "dismissed"): void;
}>();
const dialog = ref<HTMLElement | null>(null);
const directory = ref("");
const entries = ref<FileEntryResponse[]>([]);
const selectedPaths = ref<string[]>([]);
const known = new Map<string, FileSelectionTableEntry>();
const filter = ref("");
const supportedOnly = ref(true);
const loading = ref(true);
const error = ref("");
let request = 0;

useModalFocus(dialog);
useEscDismissableDialog({ priority: 1090, isOpen: () => true, requestClose: () => emit("dismissed") });

const crumbs = computed(() => directory.value.split("/").filter(Boolean).map((name, index, parts) =>
  ({ name, path: parts.slice(0, index + 1).join("/") })));
const parent = computed(() => crumbs.value.at(-2)?.path ?? "");
const added = computed(() => new Set(props.addedPaths));
const selectable = computed(() => {
  return entries.value.map((file): FileSelectionTableEntry => {
    if (file.type === "directory") return { ...file, typeLabel: "Folder", iconClass: "bi bi-folder2" };
    const typeLabel = trackFileType(file.name);
    const disabledTag = added.value.has(file.path) ? "Added" :
      file.trackRejection ?? (!typeLabel ? "Unsupported track format" : undefined);
    return { ...file, typeLabel, disabledTag, disabledReason: disabledTag };
  });
});
const visible = computed(() => {
  const match = filter.value.trim().toLowerCase();
  const rows = selectable.value.filter(file => file.name?.toLowerCase().includes(match) &&
    (!supportedOnly.value || file.type === "directory" || file.typeLabel));
  if (directory.value) rows.unshift({
    name: "..", path: parent.value, type: "directory", typeLabel: "Folder", iconClass: "bi bi-arrow-90deg-up",
  });
  return rows;
});
const selectedSize = computed(() => selectedPaths.value.reduce((sum, path) =>
  sum + Math.max(0, known.get(path)?.sizeBytes ?? 0), 0));

async function loadDirectory(path: string) {
  const token = ++request;
  loading.value = true;
  error.value = "";
  try {
    const files = await props.requests.listDirectory(path, true);
    if (request !== token) return;
    directory.value = path;
    filter.value = "";
    entries.value = files.map(file => ({ ...file, path: file.path.replaceAll("\\", "/") }));
    for (const file of selectable.value) known.set(file.path, file);
  } catch (failure) {
    if (request === token) error.value = extractErrorMessage(failure, "Couldn’t load this folder.");
  } finally {
    if (request === token) loading.value = false;
  }
}

function activate(path: string) {
  if (directory.value && path === parent.value || visible.value.find(file => file.path === path)?.type === "directory") {
    void loadDirectory(path);
    return;
  }
  const file = known.get(path);
  if (file && !file.disabledReason && !added.value.has(path)) emit("selected", [asImportFile(file)]);
}

function asImportFile(file: FileSelectionTableEntry): TrackImportFile {
  return { path: file.path, name: file.name ?? file.path.split("/").at(-1) ?? file.path, sizeBytes: file.sizeBytes };
}

function submit() {
  const files = selectedPaths.value.filter(path => !added.value.has(path))
    .map(path => known.get(path)).filter((file): file is FileSelectionTableEntry => !!file && !file.disabledReason);
  if (files.length) emit("selected", files.map(asImportFile));
}

onMounted(() => void loadDirectory(""));
onBeforeUnmount(() => { request++; });
</script>

<style scoped>
.track-picker-root .modal-backdrop { z-index: 1083; }
.track-picker-root .modal { display: block; z-index: 1084; }
.modal-dialog { width: min(760px, calc(100vw - 20px)); max-width: none; margin-inline: auto; }
.modal-content {
  border-radius: 12px; overflow: hidden; box-shadow: var(--hict-surface-shadow); line-height: 1.5;
}
.picker-head { padding: 16px 20px 10px; border-bottom: 1px solid var(--hict-surface-border); }
.picker-head h2 { font-size: var(--track-heading); font-weight: 650; margin: 0 0 8px; }
.picker-crumbs { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; font-size: 13px; }
.picker-crumbs button { border: 0; background: none; color: var(--hict-primary); padding: 0; }
.picker-tools { display: flex; gap: 8px; margin-top: 10px; }
.picker-filter { flex: 1; display: flex; align-items: center; gap: 6px; height: 34px; font-size: 13px;
  border: 1px solid var(--hict-ui-border); border-radius: 8px; padding: 0 10px; }
.picker-filter input { width: 100%; min-width: 0; border: 0; background: transparent; color: inherit; }
.picker-tools select { width: min(300px, 46%); height: 34px; padding-block: 0; font-size: 13px; }
.track-picker-table { border: 0; border-radius: 0; }
.track-picker-table :deep(table) { width: 100%; table-layout: fixed; }
.track-picker-table :deep(.numeric-cell) { text-align: left; font-variant-numeric: tabular-nums; }
.track-picker-table :deep(td.numeric-cell), .track-picker-table :deep(td.file-type-column) {
  color: var(--hict-ui-muted, #667085); font-size: 12.5px;
}
.track-picker-table :deep(.p-datatable-sort-icon), .track-picker-table :deep(.p-sortable-column-icon) { display: none; }
.track-picker-table :deep(.selection-cell) { text-align: left; }
.track-picker-table :deep(.file-row-checkbox) { width: 16px; height: 16px; margin: 0; }
.track-picker-table :deep(.file-name-cell) { min-width: 0; max-width: 100%; }
.track-picker-table :deep(.p-datatable-thead > tr > th) { padding: 7px 12px; text-transform: uppercase;
  letter-spacing: .04em; font-size: 11.5px; }
.track-picker-table :deep(.p-datatable-tbody > tr > td) { padding: 8px 12px; font-size: 13.5px; }
.track-picker-table :deep(.p-datatable-tbody > tr.file-selection-row-selected > td) { background: var(--hict-primary-soft); }
.picker-foot { padding: 12px 20px; display: flex; flex-wrap: wrap; align-items: center; gap: 8px;
  border-top: 1px solid var(--hict-surface-border); }
.picker-total { font-size: 13px; }
.picker-keys { font-size: 11.5px; color: var(--hict-ui-muted); }
.picker-actions { margin-left: auto; display: flex; gap: 8px; }
.picker-button {
  height: 36px; padding: 0 14px; border-radius: 8px; font-size: var(--track-body-text);
  font-weight: 600; border: 1px solid var(--hict-ui-border, #d0d5dd);
  background: var(--hict-surface-bg, white); color: var(--hict-surface-fg, #344054); white-space: nowrap;
}
.picker-primary { background: var(--hict-primary); border-color: var(--hict-primary); color: white; }
.picker-primary:disabled { opacity: .5; }
.picker-status { padding: 8px 20px; }
</style>
