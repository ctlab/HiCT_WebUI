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
  <AGPImportChoiceModal />
  <AGPCheckModal />
  <ConfirmActionDialog
    v-if="confirmation"
    v-bind="confirmation"
    :dont-ask-again="
      confirmation.rememberKey ? rememberConfirmation : undefined
    "
    @update:dont-ask-again="rememberConfirmation = $event"
    @cancel="settleConfirmation('cancel')"
    @secondary="settleConfirmation('secondary')"
    @confirm="settleConfirmation('confirm', rememberConfirmation)"
  >
    {{ confirmation.body }}
    <ul v-if="confirmation.details?.length">
      <li v-for="item in confirmation.details" :key="item">{{ item }}</li>
    </ul>
  </ConfirmActionDialog>
  <UniversalFileSelector
    v-if="missingSessionFile"
    :network-manager="networkManager"
    :title="missingSessionFile.title"
    :file-type="missingSessionFile.kind"
    :file-name-predicate="missingSessionFile.accept"
    @selected="finishSessionFile"
    @dismissed="finishSessionFile(null)"
  />
  <div
    v-show="mapManager?.viewAndLayersManager.currentViewState.activeTool !== ActiveTool.TRANSLOCATION"
    :class="{ 'modal-notifications': hasActiveModal() }"
  >
    <Toaster position="bottom-center" close-button close-button-position="top-right" />
  </div>
  <!-- <button @click="() => toast.message('My first toast')">Render a toast</button> -->
  <div class="main-ui-component" :class="{ 'recovery-workspace': recoveryScreen }">
    <div v-if="openProgressVisible">
      <div class="modal-backdrop fade show open-progress-backdrop"></div>
      <div
        class="modal fade show open-progress-modal"
        style="display: block"
        tabindex="-1"
        role="dialog"
        aria-labelledby="open-progress-title"
      >
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content">
            <div class="modal-header">
              <h5 id="open-progress-title" class="modal-title">Opening file</h5>
              <button
                type="button"
                class="btn-close"
                aria-label="Close"
                @click="closeOpenProgress"
              ></button>
            </div>
            <div class="modal-body">
              <div class="mb-2">{{ openProgressStage }}</div>
              <div class="progress">
                <div
                  class="progress-bar"
                  role="progressbar"
                  aria-label="Opening map"
                  :style="{ width: `${openProgressPct}%` }"
                  :aria-valuenow="openProgressPct"
                  aria-valuemin="0"
                  aria-valuemax="100"
                >
                  {{ openProgressPct }}%
                </div>
              </div>
            </div>
            <div class="modal-footer">
              <button
                type="button"
                class="btn btn-secondary"
                @click="closeOpenProgress"
              >
                Hide
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
    <UnsavedEditsDialog
      v-if="unsavedPrompt"
      :action="unsavedPrompt.action"
      :busy="unsavedPrompt.busy"
      :assembly-changes="
        networkManager.requestManager.hasUnsavedAssemblyEdits()
      "
      :close-window="unsavedPrompt.closeWindow"
      :autosave-seconds="autosaveStatus?.enabled ? autosaveStatus.intervalSeconds : undefined"
      v-model:skip-next="unsavedPrompt.skipNext"
      :error="unsavedPrompt.error"
      @save="onUnsavedPromptSave"
      @discard="finishUnsavedPrompt(true)"
      @cancel="finishUnsavedPrompt(false)"
    />
    <div v-if="sessionSaveError">
      <div class="modal-backdrop fade show"></div>
      <div
        ref="sessionSaveErrorDialog"
        class="modal fade show"
        style="display: block"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="session-save-error-title"
        aria-describedby="session-save-error-message"
      >
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content">
            <div class="modal-header">
              <h5 id="session-save-error-title" class="modal-title">
                Session could not be saved
              </h5>
            </div>
            <div id="session-save-error-message" class="modal-body">
              {{ sessionSaveError }}
            </div>
            <div class="modal-footer">
              <button
                type="button"
                class="btn btn-outline-secondary"
                @click="copyText(sessionSaveDiagnostics, 'Diagnostics')"
              >
                Copy diagnostics
              </button>
              <button
                type="button"
                class="btn btn-primary"
                @click="sessionSaveError = ''"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
    <div v-if="coolerWeightsNaNPromptVisible">
      <div class="modal-backdrop fade show cooler-weights-nan-backdrop"></div>
      <div
        class="modal fade show cooler-weights-nan-modal"
        style="display: block"
        tabindex="-1"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cooler-weights-nan-title"
      >
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content">
            <div class="modal-header">
              <h5 id="cooler-weights-nan-title" class="modal-title">
                Excluded bins in the weights from the file
              </h5>
              <button
                type="button"
                class="btn-close"
                aria-label="Close"
                @click="coolerWeightsNaNPromptVisible = false"
              ></button>
            </div>
            <div class="modal-body">
              <p>
                The file's balancing excludes
                {{ visualizationOptionsStore.coolerWeightsNaNCount }}
                bin{{
                  visualizationOptionsStore.coolerWeightsNaNCount === 1
                    ? ""
                    : "s"
                }}. NaN weights normally mark bins excluded from Cooler
                balancing (for example, low-coverage bins); they do not by
                themselves mean balancing failed.
              </p>
              <p class="mb-0">
                Weight 0 masks these bins. Weight 1 retains their unbalanced
                signal, which can dominate balanced bins whose weights are much
                smaller. Masking changes the display, not the stored contact
                counts.
              </p>
            </div>
            <div class="modal-footer cooler-weights-nan-actions">
              <button
                type="button"
                class="btn btn-primary"
                @click="chooseCoolerWeightsNaNPolicy('DISABLE_WEIGHTS', false)"
              >
                Show raw contacts (no balancing)
              </button>
              <button
                type="button"
                class="btn btn-outline-secondary"
                @click="
                  chooseCoolerWeightsNaNPolicy('REPLACE_NANS_WITH_ONE', true)
                "
              >
                Treat missing weight as 1
              </button>
              <button
                type="button"
                class="btn btn-success"
                @click="
                  chooseCoolerWeightsNaNPolicy('REPLACE_NANS_WITH_ZERO', true)
                "
              >
                Mask excluded bins (weight 0)
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
    <UpperFrame
      ref="upperFrame"
      :networkManager="networkManager"
      :mapManager="mapManager"
      :mapOpening="mapOpening"
      :autosave-status-line="autosaveStatusLine"
      :show-ribbon="!recoveryScreen"
      @autosaves="openAutosaves"
      @jobResult="openJobResult"
      @selected="onFileSelected"
      @closed="onClosed"
      @attached="onAttached"
      @saveSession="onSaveSession"
      @openSession="onOpenSession"
      @agpLoaded="onAgpLoaded"
      @fastaLinked="onFastaLinked"
      @wizardRequested="wizardOpen = true"
      @fastaOnlyRequested="fastaOnlyOpen = true"
      @examplesRequested="examplesOpen = true"
    ></UpperFrame>
    <div v-if="desktopRecovery" class="desktop-recovery" role="status">
      <span
        >The HiCT web page is unavailable. Reconnect when the server is
        ready.</span
      >
      <button
        type="button"
        class="btn btn-sm btn-outline-primary"
        :disabled="desktopReconnectBusy"
        @click="reconnectDesktop"
      >
        {{ desktopReconnectBusy ? "Reconnecting…" : "Reconnect" }}
      </button>
    </div>
    <RemoteBlastResultsModal
      v-if="remoteBlastResults.jobId"
      :key="remoteBlastResults.jobId"
      :requests="networkManager.requestManager"
      :job-id="remoteBlastResults.jobId"
      @dismissed="remoteBlastResults.dismiss()"
    />
    <ExamplesDialog
      v-if="examplesOpen"
      :requests="networkManager.requestManager"
      @dismissed="examplesOpen = false"
      @open="openExampleInWizard"
      @jobsRequested="showExampleJob"
    />
    <FastaOnlyDialog
      v-if="fastaOnlyOpen"
      :requests="networkManager.requestManager"
      @dismissed="fastaOnlyOpen = false"
      @ready="openFastaOnly"
    />
    <div
      v-if="workspaceConnectionNotice"
      class="alert alert-warning workspace-conflict workspace-connection"
      role="alert"
    >
      <span>{{ workspaceConnectionNotice }}</span>
      <button type="button" class="btn btn-sm btn-outline-dark" @click="onAttached()">
        Reload workspace
      </button>
    </div>
    <div
      v-else-if="workspaceConflict"
      class="alert alert-warning workspace-conflict"
      role="alert"
    >
      Workspace settings changed in another window. Attach again to restore the
      latest saved view.
    </div>
    <WorkspaceComponent
      :mapManager="mapManager"
      :filename="filename"
    ></WorkspaceComponent>
    <div
      v-if="sessionBusy"
      class="session-busy"
      role="status"
      aria-live="polite"
    >
      <span class="spinner-border spinner-border-sm" aria-hidden="true"></span>
      {{ sessionBusy }}
    </div>
    <AutosavedSessionsDialog v-if="autosavesOpen" :entries="autosaves" :loading="autosavesLoading"
      :error="autosavesError" @close="autosavesOpen = false" @restore="restoreAutosave" @delete-all="deleteAutosaves()" />
    <section
      v-if="!mapManager && !openProgressVisible && !wizardOpen && checkingStartupSession"
      class="empty-workspace-prompt"
      aria-busy="true"
      role="status"
    >
      <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
      <span v-if="continuingSession">Continuing {{ sessionBasename(continuingSession) }}…</span>
    </section>
    <section
      v-else-if="!mapManager && !openProgressVisible && !wizardOpen"
      class="empty-workspace-prompt"
      :class="{ 'empty-workspace-prompt--recovery': recoveryScreen }"
      aria-labelledby="empty-workspace-title"
    >
      <div v-if="recoverableAutosave" class="recovery-card text-start">
        <h2 id="empty-workspace-title">
          <i class="bi bi-life-preserver me-2" aria-hidden="true"></i>Restore your unsaved work?
        </h2>
        <p>HiCT stopped before your last changes were saved. An automatic copy was kept.</p>
        <p class="recovery-meta small">
          <i class="bi bi-file-earmark-text me-1" aria-hidden="true"></i>
          <strong>{{ sessionBasename(recoverableAutosave.map) }}</strong> · autosaved {{ formatAutosaveDate(recoverableAutosave.savedAt) }}
          · {{ recoverableAutosave.edits }} {{ recoverableAutosave.edits === 1 ? 'edit' : 'edits' }}
          <template v-if="recoverableAutosave.lastSavedAt"> since your last save ({{ formatAutosaveTime(recoverableAutosave.lastSavedAt) }})</template>
          · <template v-if="recoverableAutosave.fasta">FASTA, </template>
          {{ recoverableAutosave.tracks }} {{ recoverableAutosave.tracks === 1 ? 'track' : 'tracks' }}
          and {{ recoverableAutosave.layers }} {{ recoverableAutosave.layers === 1 ? 'layer' : 'layers' }}
        </p>
        <div class="recovery-actions">
          <button type="button" class="btn btn-primary btn-sm" @click="restoreAutosave(recoverableAutosave)">
            <i class="bi bi-arrow-counterclockwise me-1" aria-hidden="true"></i>Restore
          </button>
          <button type="button" class="btn btn-outline-secondary btn-sm" @click="openAutosaves">Older autosaves…</button>
          <button type="button" class="btn btn-link btn-sm" @click="showAutosaveFolder(recoverableAutosave)">Show in folder</button>
          <button type="button" class="btn btn-link btn-sm text-danger ms-auto" @click="deleteAutosaves(recoverableAutosave.map)">Discard</button>
        </div>
      </div>
      <template v-else>
        <h2 id="empty-workspace-title">No contact map open</h2>
        <p>
          Open a <code>.hict.hdf5</code>, <code>.mcool</code> or
          <code>.hic</code> map, try an example, or continue a saved session.
        </p>
      </template>
      <div v-if="availableSessionFilename" class="empty-workspace-actions">
        <button type="button" class="btn btn-primary" :title="availableSessionFilename" @click="onAttached()">
          Continue with {{ sessionBasename(availableSessionFilename) }}
        </button>
      </div>
      <p v-if="automaticAttachError" class="text-danger" role="alert">{{ automaticAttachError }}</p>
      <div class="empty-workspace-actions" :class="{ 'recovery-open-actions': recoverableAutosave }">
        <button
          type="button"
          class="btn"
          :class="availableSessionFilename || recoverableAutosave ? 'btn-outline-secondary' : 'btn-primary'"
          @click="upperFrame?.openFile()"
        >
          <i class="bi bi-folder2-open me-1" aria-hidden="true"></i>Open map…
        </button>
        <button
          type="button"
          class="btn btn-outline-secondary"
          @click="examplesOpen = true"
        >
          <i class="bi bi-stars me-1" aria-hidden="true"></i>Examples…
        </button>
        <button
          type="button"
          class="btn btn-outline-secondary"
          @click="upperFrame?.openSession()"
        >
          <i class="bi bi-clock-history me-1" aria-hidden="true"></i>Open
          session…
        </button>
      </div>
      <div v-if="!recoverableAutosave" class="empty-workspace-links">
        <span>Also:</span>
        <button
          type="button"
          class="btn btn-link btn-sm p-0"
          @click="wizardOpen = true"
        >
          Open with options…
        </button>
        <span aria-hidden="true">·</span>
        <button
          type="button"
          class="btn btn-link btn-sm p-0"
          @click="fastaOnlyOpen = true"
        >
          Open FASTA only…
        </button>
        <span v-if="!availableSessionFilename" aria-hidden="true">·</span>
        <button
          v-if="!availableSessionFilename"
          type="button"
          class="btn btn-link btn-sm p-0"
          @click="onAttached()"
          title="Show the map that is already open in another window or tab"
        >
          Join running session
        </button>
      </div>
    </section>
    <NotificationCenterModal></NotificationCenterModal>
    <FileWizardModal
      v-if="wizardOpen"
      :network-manager="networkManager"
      :map-manager="mapManager"
      :open-primary-dataset="openPrimaryDatasetFromWizard"
      :prefill="wizardPrefill"
      @primary-fasta-linked="onFastaLinked"
      @agp-loaded="onAgpLoaded"
      @dismissed="
        wizardOpen = false;
        wizardPrefill = undefined;
      "
    />
    <div
      class="toast-container position-absolute top-0 end-0 p-3"
      id="toasts-container"
    ></div>
  </div>
</template>

<script setup lang="ts">
import { resolveApiBase } from "@/app/core/net/apiBase";
import ConfirmActionDialog from "./components/common/ConfirmActionDialog.vue";
import UniversalFileSelector from "./components/upper_ribbon/UniversalFileSelector.vue";
import {
  askForConfirmation,
  confirmation,
  settleConfirmation,
} from "./confirmAction";
import type { JobOpenRequest } from "@/app/stores/backgroundJobsUiStore";
import { applyDotplotResult } from "@/app/core/sequence/dotplotResults";
import { copyText } from "@/app/core/mapmanagers/contextMenuActions";
import { failureDetails, reportFailure } from "@/app/ui/reportFailure";
import { rememberedExcludedBinsPolicy } from "@/app/core/visualization/excludedBinsMemory";
import {
  MAX_SESSION_BYTES,
  createSessionEnvelope,
  parseSessionDocument,
  type SessionClientState,
} from "@/app/core/mapmanagers/SessionDocument";
import type {
  AttachedSession,
  FastaOnlyStatus,
  ExampleEntry,
  NormalizationSource,
  NormalizationWeightMode,
} from "@/app/core/net/api/RequestManager";
import { pipelineTransferIssues } from "@/app/core/visualization/transferVisualization";
import { prepareCoverage } from "@/app/core/visualization/coverageNormalization";
import { prepareFileSave } from "@/app/core/export/FileSave";
import { notifyFileSave } from "@/app/ui/fileSaveNotice";
import BenchmarkFeature from "ol/Feature";
import {
  captureWorkspace,
  restoreWorkspace,
  type WorkspaceState,
} from "@/app/core/mapmanagers/WorkspaceState";
import {
  restoreFigureSnapshots,
  type FigureSnapshot,
} from "@/app/core/export/FigureSnapshotDocument";
import { ensureMapFonts } from "@/app/core/rendering/MapFonts";
import UpperFrame from "@/app/ui/components/upper_ribbon/UpperFrame.vue";
import AutosavedSessionsDialog from "@/app/ui/components/common/AutosavedSessionsDialog.vue";
import { formatAutosaveDate, formatAutosaveTime } from "@/app/ui/autosaveDisplay";
import { useNotificationCenterStore } from "@/app/stores/notificationCenterStore";
import { ActiveTool } from "@/app/core/mapmanagers/HiCViewAndLayersManager";
import { useModalFocus } from "@/app/ui/modalFocus";
import UnsavedEditsDialog from "@/app/ui/components/common/UnsavedEditsDialog.vue";
import FastaOnlyDialog from "@/app/ui/components/common/FastaOnlyDialog.vue";
import ExamplesDialog from "@/app/ui/components/common/ExamplesDialog.vue";
import { useBackgroundJobsUiStore } from "@/app/stores/backgroundJobsUiStore";
import {
  ContactMapManager,
  // type ContactMapManagerOptions,
} from "@/app/core/mapmanagers/ContactMapManager";
import { renderedVectorGeometry } from "@/app/core/mapmanagers/viewportVectorGeometry";
import {
  computed,
  defineAsyncComponent,
  h,
  onMounted,
  onUnmounted,
  ref,
  shallowRef,
  watch,
  type Ref,
  type CSSProperties,
} from "vue";
import { NetworkManager } from "@/app/core/net/NetworkManager";
import defaultOptions from "@/app/core/visualization/colormap/default_options.json";
import { useVisualizationOptionsStore } from "@/app/stores/visualizationOptionsStore";
import { useStyleStore } from "@/app/stores/styleStore";
import { useUiSettingsStore } from "@/app/stores/uiSettingsStore";
import SimpleLinearGradient from "@/app/core/visualization/colormap/SimpleLinearGradient";
import VisualizationOptions, {
  type CoolerWeightsNaNPolicy,
} from "@/app/core/visualization/VisualizationOptions";
import { ColorTranslator } from "colortranslator";
import { StartConversionJobRequest } from "@/app/core/net/api/request";
import { LoadAGPRequest } from "@/app/core/net/api/request";
import { LinkFASTARequest } from "@/app/core/net/api/request";
import AGPImportChoiceModal from "@/app/ui/components/upper_ribbon/AGPImportChoiceModal.vue";
import AGPCheckModal from "@/app/ui/components/upper_ribbon/AGPCheckModal.vue";
import NotificationCenterModal from "@/app/ui/components/notifications/NotificationCenterModal.vue";
import type { WizardPrefill } from "@/app/ui/components/upper_ribbon/wizardPrefill";

import WorkspaceComponent from "@/app/ui/components/workspace/WorkspaceComponent.vue";
import { Toaster, toast } from "vue-sonner";
import { hasActiveModal } from "@/app/ui/modalFocus";
import { storeToRefs } from "pinia";
import { usehtmlElementReferencesStore } from "../stores/htmlElementReferencesStore";
import {
  useSessionStore,
  type SessionSavedLocation,
  type SessionVisualizationPreset,
} from "@/app/stores/sessionStore";
import { useMatrixViewStore } from "@/app/stores/matrixViewStore";
import { useRemoteBlastResultsStore } from "@/app/stores/remoteBlastResultsStore";
import { GetVisualizationOptionsRequest, type SessionAutosaveEntry, type SessionAutosaveList,
  type SessionAutosaveStatus } from "@/app/core/net/api/request";
import { validatedDiagonalMask } from "@/app/core/visualization/diagonalMask";
import {
  dismissTopmostEscDialog,
  hasAnyOpenEscDialog,
  useEscDismissableDialog,
} from "@/app/ui/escapeDialogRegistry";

const FileWizardModal = defineAsyncComponent(
  () => import("@/app/ui/components/upper_ribbon/FileWizardModal.vue")
);
const RemoteBlastResultsModal = defineAsyncComponent(
  () => import("@/app/ui/components/upper_ribbon/RemoteBlastResultsModal.vue")
);

// Reactively use these refs only inside component
// Pass them to Map Manager on creation as values, not Refs as objects
// Get notifications about state change using event handlers in MainComponent
// Change values in managers using their callbacks and watches in MainComponent

const filename: Ref<string | undefined> = ref("");
const fastaFilename: Ref<string | undefined> = ref("");
const tileSize: Ref<number> = ref(256);
const contigBorderColor: Ref<string> = ref("ffccee");
const mapManager: Ref<ContactMapManager | undefined> = ref(undefined);
watch(mapManager, () => {
  useBackgroundJobsUiStore().autoOpenJobId = null;
  toast.dismiss("excluded-bins-current-map");
  coolerWeightsNaNPromptVisible.value = false;
});
const desktopRecovery = ref(false);
const desktopReconnectBusy = ref(false);
async function reconnectDesktop(): Promise<void> {
  if (desktopReconnectBusy.value) return;
  desktopReconnectBusy.value = true;
  try {
    await (window as any).hictDesktop.reconnect();
  } catch (error) {
    reportFailure("Reconnect to HiCT", error);
  } finally {
    desktopReconnectBusy.value = false;
  }
}
const networkManager: NetworkManager = new NetworkManager(
  resolveApiBase(window.location, import.meta.env),
  undefined
);
const autosaves = ref<SessionAutosaveList>({ files: [], totalBytes: 0, retentionDays: 14, directory: "" });
const autosavesLoading = ref(false);
const autosavesOpen = ref(false);
const autosavesError = ref("");
const autosaveStatus = ref<SessionAutosaveStatus>();
const recoveredUnsavedEdits = ref(0);
const notifications = useNotificationCenterStore();
let seenAutosaveWarning = "";
let autosavePollTime = 0;
let autosaveHost = networkManager.host;
const recoverableAutosave = computed(() => availableSessionFilename.value ? undefined : autosaves.value.files[0]);
const recoveryScreen = computed(() => !mapManager.value && !!recoverableAutosave.value
  && !checkingStartupSession.value && !openProgressVisible.value && !wizardOpen.value);
const autosaveStatusLine = computed(() => {
  const status = autosaveStatus.value;
  if (!status?.lastAutosaveAt || !mapManager.value) return "";
  return `Autosaved ${formatAutosaveTime(status.lastAutosaveAt)} · ${status.editsSinceSave} ${status.editsSinceSave === 1 ? "edit" : "edits"} not in a saved session`;
});
async function refreshAutosaveStatus(): Promise<void> {
  const host = networkManager.host;
  try {
    const status = await networkManager.requestManager.autosaveStatus();
    if (host !== networkManager.host) return;
    autosaveStatus.value = status;
    const warningKey = `${host}:${status.warningId}:${status.warning}`;
    if (status.warning && seenAutosaveWarning !== warningKey) {
      notifications.add("warning", status.warning);
      seenAutosaveWarning = warningKey;
    }
  } catch {
    if (host === networkManager.host) autosaveStatus.value = undefined;
  }
}
async function refreshAutosaves(showError = false): Promise<void> {
  const host = networkManager.host;
  autosavesLoading.value = true;
  autosavesError.value = "";
  try {
    const list = await networkManager.requestManager.listAutosaves();
    if (host === networkManager.host) autosaves.value = list;
  } catch (error) {
    if (host === networkManager.host) {
      autosaves.value = { files: [], retentionDays: 14, totalBytes: 0, directory: "" };
      if (showError) autosavesError.value = failureDetails("Autosaved sessions", error).message;
    }
  } finally {
    if (host === networkManager.host) autosavesLoading.value = false;
  }
}
function openAutosaves(): void {
  autosavesOpen.value = true;
  void refreshAutosaves(true);
}
async function restoreAutosave(entry: SessionAutosaveEntry): Promise<void> {
  try {
    const contents = await networkManager.requestManager.readAutosave(entry.file);
    autosavesOpen.value = false;
    await onOpenSession(new File([JSON.stringify(contents)], entry.file, { type: "application/json" }), entry);
  } catch (error) {
    reportFailure("Restore", error);
    await refreshAutosaves(autosavesOpen.value);
  }
}
async function showAutosaveFolder(entry: SessionAutosaveEntry): Promise<void> {
  try {
    await networkManager.requestManager.showAutosaveInFolder(entry.file);
  } catch (error) {
    reportFailure("Show in folder", error);
  }
}
async function deleteAutosaves(map?: string): Promise<void> {
  const reopenList = autosavesOpen.value;
  autosavesOpen.value = false;
  const decision = await askForConfirmation({
    title: map ? "Discard autosaved work?" : "Delete all autosaved sessions?",
    body: map ? `Delete all autosaves for ${sessionBasename(map)}?` : "",
    tone: "danger", icon: "bi-exclamation-triangle", confirmLabel: map ? "Discard" : "Delete all",
  });
  autosavesOpen.value = reopenList;
  if (decision !== "confirm") return;
  try {
    await networkManager.requestManager.deleteAutosaves(map ? { map } : { all: true });
    await Promise.all([refreshAutosaves(autosavesOpen.value), refreshAutosaveStatus()]);
  } catch (error) {
    reportFailure("Delete autosaves", error);
  }
}

const availableSessionFilename = ref("");
const autoAttachEnabled = new URLSearchParams(window.location.search).get("attach") !== "0";
const checkingStartupSession = ref(autoAttachEnabled);
const continuingSession = ref("");
const automaticAttachError = ref("");
let checkedStartupSession = false;
const sessionBasename = (path: string) => path.split(/[\\/]/).pop() || path;

watch(mapManager, async (manager, _previous, onCleanup) => {
  availableSessionFilename.value = "";
  if (manager) return;
  const autoAttach = !checkedStartupSession && autoAttachEnabled;
  checkedStartupSession = true;
  let current = true;
  onCleanup(() => { current = false; });
  try {
    const status = await networkManager.requestManager.getSessionAvailability();
    if (!current) return;
    availableSessionFilename.value = status.filename ?? "";
    if (autoAttach && status.filename && !openProgressVisible.value && !sessionOpenInFlight && !wizardOpen.value) {
      continuingSession.value = status.filename;
      if (!(await onAttached(networkManager.host, true))) availableSessionFilename.value = status.filename;
    }
  } catch {
    // A server without an available map will show the normal open screen.
  } finally {
    if (current && !mapManager.value && !availableSessionFilename.value) await refreshAutosaves();
    if (autoAttach) {
      checkingStartupSession.value = false;
      continuingSession.value = "";
    }
  }
}, { immediate: true });
// Opt-in automation access. Opening, editing and rendering use native handlers.
if ((window as any).__HICT_BENCHMARK_ENABLED__) {
  (window as any).__hictBenchmark = {
    open: (name: string, host: string, fasta?: string) => {
      networkManager.onHostChanged(host);
      return openFileWithOptions(name, fasta);
    },
    manager: () => mapManager.value,
    vectorGeometry: () => {
      const manager = mapManager.value;
      if (!manager) return [];
      return [manager.getMap(), manager.minimap].flatMap(map => map ? renderedVectorGeometry(map) : []);
    },
    feature: (properties: Record<string, unknown>) =>
      new BenchmarkFeature(properties),
  };
}
const visualizationOptionsStore = useVisualizationOptionsStore();
const stylesStore = useStyleStore();
const uiSettingsStore = useUiSettingsStore();
const { mapBackgroundColor } = storeToRefs(stylesStore);
const rememberConfirmation = ref(false);
watch(confirmation, () => {
  rememberConfirmation.value = false;
});
const sessionStore = useSessionStore();
const remoteBlastResults = useRemoteBlastResultsStore();
watch(fastaFilename, (v) => sessionStore.setLinkedFastaFilename(v ?? ""), {
  immediate: true,
});
function fileBasename(path: string): string {
  return path.split(/[\\/]/).filter(Boolean).pop() ?? path;
}
// The tab title and the navbar chips follow whichever map is open.
watch(
  () => mapManager.value,
  (manager) => {
    const name = manager?.getOptions().filename ?? "";
    sessionStore.setOpenMapFilename(name);
    document.title = name ? `${fileBasename(name)} \u2013 HiCT` : "HiCT";
    if (!manager) {
      sessionStore.setSecondaryMapFilename("");
      return;
    }
    // A newly opened primary map may or may not keep a secondary source.
    void manager.networkManager.requestManager
      .getSecondarySourceStatus()
      .catch(() => undefined);
  },
  { immediate: true }
);
const matrixViewStore = useMatrixViewStore();

const htmlElementReferencesStore = usehtmlElementReferencesStore();
const { miniMapTarget } = storeToRefs(htmlElementReferencesStore);
const lastAgpFilename: Ref<string> = ref("");
let openProgressTimer: number | undefined;
const mapOpening = ref(false);
const openProgressVisible = ref(false);
const openProgressStage = ref("starting");
const openProgressPct = ref(0);
let openProgressInFlight = false;
const upperFrame = ref<InstanceType<typeof UpperFrame> | null>(null);
const wizardOpen = ref(false);
const fastaOnlyOpen = ref(false);
const examplesOpen = ref(false);
const wizardPrefill = ref<WizardPrefill | undefined>(undefined);
const coolerWeightsNaNPromptVisible = ref(false);
let workspaceTimer: number | undefined;
let workspaceSaveInFlight = false;
let workspaceRestoring = false;
const workspaceConflict = ref(false);
const workspaceConnectionNotice = computed(() => {
  const status = mapManager.value?.viewAndLayersManager.workspaceConnection.status;
  if (status === "offline")
    return "Connection to HiCT was lost. Reload the workspace to see current colours.";
  if (status === "replaced")
    return "The open workspace changed in another window. Reload to see the current map and colours.";
  return "";
});
let lastWorkspaceSnapshot = "";
let lastSessionClientState = "";
let pendingClientFingerprint = "";
let pendingClientSince = 0;
let sessionClientStateInFlight = false;

function captureSessionClientSettings(manager: ContactMapManager,
  sourceNormalizationWeights: SessionClientState["sourceNormalizationWeights"]): SessionClientState {
  return {
    sourceNormalizationWeights,
    workspace: JSON.parse(JSON.stringify(captureWorkspace(manager))) as Record<string, unknown>,
    savedLocations: JSON.parse(JSON.stringify(sessionStore.savedLocations)),
    savedVisualizationPresets: JSON.parse(JSON.stringify(sessionStore.savedVisualizationPresets)),
  };
}

async function persistSessionClientState(): Promise<void> {
  const manager = mapManager.value;
  const requests = networkManager.requestManager;
  const version = requests.history.applied;
  if (!manager || !version || sessionClientStateInFlight || workspaceRestoring ||
      workspaceConnectionNotice.value || manager.isExporting) return;
  const view = manager.getView();
  if (view.getAnimating() || view.getInteracting()) return;
  const sources: NormalizationSource[] = sessionStore.secondaryMapFilename ? ["PRIMARY", "SECONDARY"] : ["PRIMARY"];
  const settings = captureSessionClientSettings(manager, Object.fromEntries(sources.map(source =>
    [source, requests.getNormalizationWeightsMode(source)])));
  const dirty = manager.figureSnapshots.dirty;
  const fingerprint = JSON.stringify([version.session, version.revision, manager.figureSnapshots.revision, settings, dirty]);
  if (fingerprint === lastSessionClientState) return;
  if (fingerprint !== pendingClientFingerprint) {
    pendingClientFingerprint = fingerprint;
    pendingClientSince = performance.now();
    return;
  }
  if (performance.now() - pendingClientSince < 2000) return;
  sessionClientStateInFlight = true;
  try {
    await requests.storeSessionClientState(version, { ...settings, figureSnapshots: manager.figureSnapshots.documents() }, dirty);
    if (manager === mapManager.value) lastSessionClientState = fingerprint;
  } catch (error) {
    const status = (error as { response?: { status?: number } })?.response?.status;
    if (status === 404) lastSessionClientState = fingerprint;
    else if (status !== 409) console.warn("Could not share the current session with the Launcher", error);
  } finally {
    sessionClientStateInFlight = false;
  }
}

function workspaceAutosaveFingerprint(state: WorkspaceState): string {
  // Opening another layer's controls is local to this window. Save the
  // selected layer alongside real view changes or an explicit session save.
  // Shown is saved by the source update. A peer applying it should not
  // race another window's workspace autosave. Preserve local-only placement.
  const layerLayout = state.layerLayout && {
    layers: state.layerLayout.layers.map(({ id, visible, half, serverHalf, opacity, blend }) => ({
      id, visible, opacity, blend, half: half === serverHalf ? undefined : half,
    })),
  };
  return JSON.stringify({ ...state, layerLayout });
}

async function persistWorkspace(): Promise<void> {
  const manager = mapManager.value;
  if (
    !manager ||
    manager.isExporting ||
    manager.viewAndLayersManager.hasPendingLayerHalfChanges ||
    workspaceRestoring ||
    workspaceConnectionNotice.value ||
    workspaceConflict.value ||
    openProgressVisible.value ||
    workspaceSaveInFlight
  )
    return;
  // Serializing the workspace costs time; the next tick after motion stops saves it.
  const view = manager.getView();
  if (view.getAnimating() || view.getInteracting()) return;
  const state = captureWorkspace(manager);
  const snapshot = workspaceAutosaveFingerprint(state);
  if (snapshot === lastWorkspaceSnapshot) return;
  workspaceSaveInFlight = true;
  try {
    await networkManager.requestManager.saveWorkspaceState(
      manager.getOptions().filename,
      state
    );
    if (manager === mapManager.value) lastWorkspaceSnapshot = snapshot;
  } catch (error) {
    if (
      manager === mapManager.value &&
      (error as { response?: { status?: number } })?.response?.status === 409
    ) {
      workspaceConflict.value = true;
    } else console.warn("Could not persist workspace for Attach", error);
  } finally {
    workspaceSaveInFlight = false;
  }
}

useEscDismissableDialog({
  priority: 1050,
  isOpen: () => openProgressVisible.value,
  requestClose: closeOpenProgress,
});

useEscDismissableDialog({
  priority: 1060,
  isOpen: () => coolerWeightsNaNPromptVisible.value,
  requestClose: () => {
    coolerWeightsNaNPromptVisible.value = false;
  },
});

function startOpenProgress() {
  if (openProgressTimer !== undefined) {
    return;
  }
  openProgressStage.value = "starting";
  openProgressPct.value = 0;
  mapOpening.value = true;
  openProgressVisible.value = true;
  openProgressTimer = window.setInterval(() => {
    if (openProgressInFlight) return;
    openProgressInFlight = true;
    networkManager.requestManager
      .getOpenProgress()
      .then((p) => {
        openProgressStage.value = p.stage ?? "working";
        openProgressPct.value = Math.max(
          0,
          Math.min(100, Math.round((p.progress ?? 0) * 100))
        );
      })
      .catch(() => undefined)
      .finally(() => {
        openProgressInFlight = false;
      });
  }, 500);
}

function stopOpenProgress() {
  if (openProgressTimer !== undefined) {
    window.clearInterval(openProgressTimer);
    openProgressTimer = undefined;
  }
  openProgressInFlight = false;
  mapOpening.value = false;
  openProgressVisible.value = false;
}

function closeOpenProgress() {
  openProgressVisible.value = false;
}

function handleGlobalEscape(event: KeyboardEvent): void {
  if (event.key !== "Escape" || event.repeat) {
    return;
  }
  if (event.target instanceof Element && event.target.closest("[data-visualization-gesture]")) return;
  if (dismissTopmostEscDialog()) {
    event.preventDefault();
    event.stopPropagation();
    return;
  }
  if (!hasAnyOpenEscDialog()) {
    const target = event.target;
    if (target instanceof Element) {
      const disclosure = target.closest("[data-escape-disclosure]");
      if (
        disclosure
          ?.querySelector(':scope > button[aria-expanded="true"]')
          ?.getClientRects().length
      ) {
        return;
      }
    }
    if (
      target instanceof Element &&
      target.closest(
        'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], .dropdown-menu.show, .dropdown-toggle[aria-expanded="true"]'
      )
    ) {
      return;
    }
    const manager = mapManager.value;
    // An armed tool is cancelled first, so a later double-click cannot split or move anything.
    const tool = manager?.viewAndLayersManager.currentViewState.activeTool;
    if (tool === ActiveTool.SCISSORS) manager?.deactivateScissors();
    else if (tool === ActiveTool.TRANSLOCATION) {
      manager?.deactivateTranslocation();
    }
    manager?.eventManager.resetSelection();
    event.preventDefault();
    event.stopPropagation();
  }
}

function safeColorTranslator(
  value: unknown,
  fallback: string
): ColorTranslator {
  if (typeof value !== "string" || value.length > 128) {
    return new ColorTranslator(fallback, { legacyCSS: true });
  }
  try {
    return new ColorTranslator(value, { legacyCSS: true });
  } catch {
    return new ColorTranslator(fallback, { legacyCSS: true });
  }
}

/**
 * Bins that the file's balancing excluded have NaN weights. Weights from the file are masked there
 * without asking. A one-line note says how many bins are masked and offers Change. The choice is
 * remembered per file, and Attach never asks.
 */
const maskedMapNotifications = new WeakMap<ContactMapManager, string>();

async function settleExcludedBins(carriedAppearance?: {
  applyCoolerWeights?: boolean;
}): Promise<void> {
  const manager = mapManager.value;
  if (!manager) {
    return;
  }
  if (manager.getOptions().response.usableCoolerWeights === false) return;
  // Opening the next file keeps the current appearance, including its weight choice.
  if (carriedAppearance) {
    return;
  }
  // Coverage normalization is not the file's weights.
  const normalization = await manager.networkManager.requestManager
    .coverageNormalizationStatus()
    .catch(() => null);
  if (normalization?.mode === "SQRT_COVERAGE") {
    return;
  }
  const options = await manager.networkManager.requestManager
    .getVisualizationOptions(new GetVisualizationOptionsRequest({}))
    .catch(() => null);
  if (!options?.coolerWeightsHaveNaNs || manager !== mapManager.value) {
    return;
  }
  const file = filename.value ?? "";
  const remembered = rememberedExcludedBinsPolicy(file);
  if (remembered) {
    if (
      remembered !== options.coolerWeightsNaNPolicy ||
      options.applyCoolerWeights !== (remembered !== "DISABLE_WEIGHTS")
    ) {
      await applyExcludedBinsPolicy(
        remembered,
        remembered !== "DISABLE_WEIGHTS"
      );
    }
    return;
  }
  // Weights are not applied, so there is nothing to mask.
  if (!options.applyCoolerWeights) {
    return;
  }
  await applyExcludedBinsPolicy("REPLACE_NANS_WITH_ZERO", true);
  if (manager !== mapManager.value) return;
  if (maskedMapNotifications.get(manager) === file) return;
  maskedMapNotifications.set(manager, file);
  const count = options.coolerWeightsNaNCount;
  toast.message(
    `${count.toLocaleString()} excluded bin${count === 1 ? "" : "s"} masked.`,
    {
      id: "excluded-bins-current-map",
      duration: 15000,
      style: {
        visibility:
          "var(--hict-guidance-visibility, visible)" as CSSProperties["visibility"],
      },
      action: {
        label: "Change",
        onClick: () => {
          if (manager === mapManager.value)
            coolerWeightsNaNPromptVisible.value = true;
        },
      },
    }
  );
}

async function applyExcludedBinsPolicy(
  policy: CoolerWeightsNaNPolicy,
  keepWeights: boolean
): Promise<void> {
  const manager = mapManager.value;
  if (!manager) {
    return;
  }
  try {
    await manager.visualizationManager.applyCoolerWeightsPolicy(
      policy,
      keepWeights
    );
    if (manager !== mapManager.value) return;
    await manager.stabilizeInitialViewport({ fit: false });
  } catch (error) {
    if (manager !== mapManager.value) return;
    const message =
      (error as { response?: { data?: { error?: string } }; message?: string })
        ?.response?.data?.error ??
      (error as { message?: string })?.message ??
      "Failed to apply the excluded-bins choice";
    toast.error(message);
  }
}

async function chooseCoolerWeightsNaNPolicy(
  policy: CoolerWeightsNaNPolicy,
  keepWeights: boolean
): Promise<void> {
  coolerWeightsNaNPromptVisible.value = false;
  await applyExcludedBinsPolicy(policy, keepWeights);
}

function syncUiChromePalette(): void {
  const root = document.documentElement;
  root.style.setProperty("--hict-ui-bg", "rgba(243, 246, 250, 0.98)");
  root.style.setProperty("--hict-ui-fg", "rgba(24, 30, 38, 0.95)");
  root.style.setProperty("--hict-ui-outline", "rgba(255, 255, 255, 0.92)");
  root.style.setProperty("--hict-ui-muted", "rgba(75, 82, 92, 0.86)");
  root.style.setProperty("--hict-ui-border", "rgba(15, 23, 38, 0.22)");
  root.style.setProperty("--hict-surface-bg", "rgba(255, 255, 255, 0.98)");
  root.style.setProperty(
    "--hict-surface-bg-muted",
    "rgba(248, 250, 252, 0.98)"
  );
  root.style.setProperty("--hict-surface-fg", "rgba(18, 25, 35, 0.96)");
  root.style.setProperty("--hict-surface-muted", "rgba(73, 84, 99, 0.88)");
  root.style.setProperty("--hict-surface-border", "rgba(15, 23, 38, 0.18)");
  root.style.setProperty(
    "--hict-surface-shadow",
    "0 20px 55px rgba(15, 23, 38, 0.18)"
  );
  root.style.setProperty("--hict-surface-close-filter", "none");
}

function resetState() {
  lastWorkspaceSnapshot = "";
  recoveredUnsavedEdits.value = 0;
  workspaceConflict.value = false;
  mapManager.value?.dispose();
  networkManager.mapManager = undefined;
  filename.value = "";
  fastaFilename.value = "";
  sessionStore.setLastAgpFilename("");
  mapManager.value = undefined;
  matrixViewStore.reset();
}

async function onClosed() {
  if (hasUnsavedSessionChanges()) {
    if (!(await confirmDiscardUnsavedEdits("close this map"))) return;
  } else if (autosaveStatus.value?.lastAutosaveAt) {
    const decision = await askForConfirmation({
      title: "Discard autosaved work?", body: `Delete all autosaves for ${sessionBasename(filename.value ?? "")}?`,
      tone: "danger", icon: "bi-exclamation-triangle", confirmLabel: "Discard",
    });
    if (decision !== "confirm") return;
  }
  const manager = mapManager.value;
  const closing = networkManager.requestManager.closeFile(
    manager?.visualizationManager.waitForPendingOptionRequests(), true
  );
  resetState();
  void closing.then(() => refreshAutosaves()).catch((error) => reportFailure("Close map", error));
}

/**
 * Replaces the displayed map with the server's current session. Used by Attach and by
 * session restore. `fresh` is for a session that is new to this window (restore): it
 * clears per-file state and loads the restored rendering options into the sidebar.
 */
async function adoptSession(
  attached: AttachedSession,
  options: { fresh: boolean; workspaceState?: WorkspaceState }
): Promise<ContactMapManager> {
  recoveredUnsavedEdits.value = 0;
  const previousSnapshots = !options.fresh
    ? mapManager.value?.figureSnapshots
    : undefined;
  const workspaceState = options.workspaceState ?? attached.workspaceState;
  mapManager.value?.dispose();
  filename.value = attached.filename;
  fastaFilename.value = attached.fastaFilename ?? "";
  if (options.fresh) {
    lastWorkspaceSnapshot = "";
    sessionStore.setLastAgpFilename("");
  }
  await ensureMapFonts();
  const newManager = new ContactMapManager({
    response: attached.response,
    filename: attached.filename,
    fastaFilename: attached.fastaFilename ?? "",
    tileSize: tileSize.value,
    contigBorderColor: contigBorderColor.value,
    mapTargetSelector: "hic-contact-map",
    networkManager: networkManager,
    minimapTarget: miniMapTarget,
  });
  if (previousSnapshots) newManager.figureSnapshots.copyFrom(previousSnapshots);
  mapManager.value = newManager;
  networkManager.mapManager = mapManager.value;
  newManager.initializeMap();
  const secondary =
    await networkManager.requestManager.getSecondarySourceStatus();
  newManager.viewAndLayersManager.setSecondaryResolutionModel(
    secondary.attached ? secondary.compatibility : undefined
  );
  await newManager.viewAndLayersManager.refreshRegisteredLayers();
  if (options.fresh)
    await newManager.visualizationManager.fetchVisualizationOptions();
  await newManager.stabilizeInitialViewport({ fit: !workspaceState });
  await newManager.linearTrackManager.refreshTrackList();
  restoreWorkspace(newManager, workspaceState);
  lastWorkspaceSnapshot = options.fresh
    ? ""
    : workspaceAutosaveFingerprint(captureWorkspace(newManager));
  workspaceConflict.value = false;
  return newManager;
}

let joinSessionInFlight = false;

async function onAttached(address = networkManager.host, automatic = false): Promise<boolean> {
  if (joinSessionInFlight) return false;
  joinSessionInFlight = true;
  automaticAttachError.value = "";
  const changedServer = address !== networkManager.host;
  try {
    await persistWorkspace();
    workspaceRestoring = true;
    if (!automatic && !(await networkManager.requestManager.canJoinSession(address))) {
      toast.message("Open a map first");
      return false;
    }
    const attached = await networkManager.requestManager.attachSession(address);
    if (automatic && (mapManager.value || openProgressVisible.value || sessionOpenInFlight)) return false;
    if (!attached.filename) {
      throw new Error("No active session to attach");
    }
    const loadLiveClientState = !mapManager.value || changedServer;
    networkManager.onHostChanged(address);
    const manager = await adoptSession(attached, { fresh: changedServer });
    const status = loadLiveClientState
      ? await networkManager.requestManager.getContinuationStatus().catch(() => undefined)
      : undefined;
    if (status) {
      recoveredUnsavedEdits.value = status.recoveredEdits ?? 0;
      const summary = networkManager.requestManager.history.summary;
      if (summary && status.session === summary.session && status.savedCurrentId !== undefined) {
        networkManager.requestManager.markAssemblySaved({ session: summary.session,
          currentId: status.savedCurrentId, position: status.savedPosition });
        if (status.clientState?.figureSnapshots) {
          const snapshots = await restoreFigureSnapshots(status.clientState.figureSnapshots).catch(() => undefined);
          if (snapshots) manager.figureSnapshots.restore(snapshots, status.unsavedFigures);
        }
      }
    }
    void refreshAutosaveStatus();
    if (automatic) {
      const count = status?.pendingEditCount ?? networkManager.requestManager.getUnsavedAssemblyEditCount();
      const toastId = "continued-running-session";
      const timestamp = (await networkManager.requestManager.autosaveStatus().catch(() => undefined))?.lastAutosaveAt;
      const next = timestamp ? ` · autosaved ${formatAutosaveTime(timestamp)}` : "";
      toast.success("Continued your session", {
        id: toastId,
        position: "bottom-right",
        icon: h("i", { class: "bi bi-link-45deg text-success", "aria-hidden": "true" }),
        duration: 6000,
        description: `${sessionBasename(attached.filename)} · ${count} ${count === 1 ? 'edit' : 'edits'}${next}`,
        action: { label: "Dismiss", onClick: () => toast.dismiss(toastId) },
      });
    } else toast.success("Attached to session " + attached.filename);
    return true;
  } catch (error) {
    if (automatic) {
      automaticAttachError.value = failureDetails("Join running session", error).message;
      if (mapManager.value) resetState();
    } else reportFailure("Join running session", error);
    return false;
  } finally {
    joinSessionInFlight = false;
    workspaceRestoring = false;
  }
}

async function onAssemblyLayerChanged() {
  const existing = mapManager.value;
  if (!existing) return;
  const workspaceState = captureWorkspace(existing);
  workspaceRestoring = true;
  try {
    const attached = await networkManager.requestManager.attachSession();
    await adoptSession(attached, { fresh: false, workspaceState });
  } catch (error) {
    reportFailure("Change assembly layer", error);
  } finally {
    workspaceRestoring = false;
  }
}

async function openFileWithOptions(
  fname: string,
  ffname: string | undefined,
  options?: { applyDefaultPreset?: boolean }
): Promise<void> {
  startOpenProgress();
  try {
    // Keep appearance, never assembly coordinates/history, when switching files.
    // The Wizard supplies its own explicit preset after opening.
    const previous =
      options?.applyDefaultPreset !== false ? mapManager.value : undefined;
    await previous?.visualizationManager.waitForPendingOptionRequests();
    const appearance = previous
      ? visualizationOptionsStore.asVisualizationOptions()
      : undefined;
    const styles = previous?.viewAndLayersManager.getTrackStylePreset();
    const pipeline = previous
      ? await networkManager.requestManager.getRenderPipelineConfig()
      : undefined;
    const openFileResponse = await networkManager.requestManager.openFile(
      fname,
      ffname
    );
    lastWorkspaceSnapshot = "";
    workspaceConflict.value = false;
    sessionStore.setLastAgpFilename("");
    matrixViewStore.reset();
    filename.value = fname;
    fastaFilename.value = ffname ?? "";
    mapManager.value?.dispose();
    await ensureMapFonts();
    const newManager = new ContactMapManager({
      response: openFileResponse,
      filename: fname,
      fastaFilename: ffname ?? "",
      tileSize: tileSize.value,
      contigBorderColor: contigBorderColor.value,
      mapTargetSelector: "hic-contact-map",
      networkManager: networkManager,
      minimapTarget: miniMapTarget,
    });
    mapManager.value = newManager;
    networkManager.mapManager = mapManager.value;
    newManager.initializeMap();
    await newManager.stabilizeInitialViewport({ fit: true });
    if (appearance) {
      // Read the new map's weight diagnostics before restoring user choices.
      await newManager.visualizationManager.fetchVisualizationOptions();
      const openingOptions = pipeline?.enabled
        ? appearance
        : newManager.visualizationManager.resolveOpeningVisualizationOptions(
            appearance
          );
      const openingOptionsWithDiagnostics = {
        ...openingOptions,
        coolerWeightsHaveNaNs: visualizationOptionsStore.coolerWeightsHaveNaNs,
        coolerWeightsNaNCount: visualizationOptionsStore.coolerWeightsNaNCount,
      };
      visualizationOptionsStore.setVisualizationOptions(
        openingOptionsWithDiagnostics
      );
      await newManager.visualizationManager.sendVisualizationOptionsToServer({
        skipAutoThresholdRefresh: true,
        visualizationOptions: openingOptionsWithDiagnostics,
      });
      if (styles) newManager.viewAndLayersManager.applyTrackStylePreset(styles);
      if (pipeline?.enabled) {
        const { layerOutputs: _previousLayerOutputs, ...transferablePipeline } = pipeline;
        const issues = pipelineTransferIssues(transferablePipeline);
        if (issues.length === 0) {
          await networkManager.requestManager.setRenderPipelineConfig(transferablePipeline);
        } else {
          toast.message(
            `Colors and thresholds retained. The custom pipeline needs ${issues.join(
              " and "
            )}; reattach them before reapplying it.`
          );
        }
      }
      if (openingOptions !== appearance) {
        await newManager.visualizationManager.applyOpeningViewportQuantileThreshold();
      }
      await newManager.reloadTilesFromBackend();
      await settleExcludedBins(appearance);
    } else if (options?.applyDefaultPreset !== false) {
      await applyDefaultVisualizationPreset();
    } else {
      await settleExcludedBins();
    }
    if (ffname && ffname.trim() !== "") {
      try {
        const linkResponse = await networkManager.requestManager.linkFASTA(
          new LinkFASTARequest({ fastaFilename: ffname, allowMismatch: true })
        );
        linkResponse.warnings.forEach((warning) =>
          toast.message(warning, {
            style: {
              "background-color": "lightyellow",
              color: "black",
            },
          })
        );
      } catch (error) {
        console.error(error);
        toast.error("Failed to link FASTA file " + ffname);
      }
    }
  } finally {
    stopOpenProgress();
  }
}

function showExampleJob(payload: {
  jobId: string;
  openWhenReady: boolean;
}): void {
  examplesOpen.value = false;
  useBackgroundJobsUiStore().open(
    `download/${payload.jobId}`,
    payload.openWhenReady
  );
}

async function openJobResult({
  output,
  verifiedExample,
}: JobOpenRequest): Promise<void> {
  try {
    const requests = networkManager.requestManager;
    if (output.action === "open_blast_results") {
      remoteBlastResults.open(output.filename);
    } else if (output.action === "example") {
      if (!verifiedExample) {
        const currentMap = mapManager.value;
        const ui = useBackgroundJobsUiStore();
        const request = ui.focusRequest;
        const status = await requests.startExampleDownload(output.filename);
        if (mapManager.value !== currentMap || ui.focusRequest !== request)
          return;
        if (!status.jobId)
          throw new Error("The server cannot verify this example through Jobs");
        showExampleJob({ jobId: status.jobId, openWhenReady: true });
        return;
      }
      const currentMap = mapManager.value;
      const request = useBackgroundJobsUiStore().focusRequest;
      const catalog = await requests.listExamples();
      if (
        mapManager.value !== currentMap ||
        useBackgroundJobsUiStore().focusRequest !== request
      )
        return;
      const example = catalog.examples.find(
        (item) => item.id === output.filename
      );
      if (!example) throw new Error("The example is no longer in the catalog");
      if (!example.downloaded)
        throw new Error(
          "The example files or catalog changed. Use Examples… to verify them again."
        );
      await openExampleInWizard({ example, folder: `examples/${example.id}` });
    } else if (output.action === "fasta_only") {
      await openFastaOnly({
        state: "READY",
        outputFilename: output.filename,
        fastaFilename: output.fastaFilename ?? null,
        agpFilename: output.agpFilename ?? null,
        warnings: [],
        contigCount: 0,
        totalBases: 0,
        progress: 1,
        message: "Finished",
        error: null,
        reused: true,
      });
    } else if (output.action === "open_map") {
      if (await confirmDiscardUnsavedEdits("open this job result"))
        await openFileWithOptions(
          output.filename,
          output.fastaFilename ?? undefined
        );
    } else {
      const manager = mapManager.value;
      if (!manager) throw new Error("Open the result's original map first");
      if (
        output.mapFilename &&
        manager.getOptions().filename !== output.mapFilename
      )
        throw new Error(
          `Open ${output.mapFilename} before displaying this result`
        );
      if (output.action === "open_tracks") {
        const tracks = manager.linearTrackManager;
        await tracks.refreshTrackList(false);
        if (
          !tracks
            .getTracksSnapshot()
            .some((track) => track.sourceFile === output.filename)
        )
          await tracks.openTrack(output.filename, "Sequence search", false);
        const track = tracks
          .getTracksSnapshot()
          .find((item) => item.sourceFile === output.filename);
        if (!track) throw new Error("The result track could not be opened");
        if (!track.visible)
          await tracks.updateTrack(track.trackId, { visible: true });
        tracks.setTrackVisibleOnAxis(track.trackId, "horizontal", true);
        tracks.setTrackVisibleOnAxis(track.trackId, "vertical", true);
        manager.scheduleWorkspaceLayoutRefresh();
      } else if (output.action === "attach_overview") {
        const status = await requests.openSecondarySource(output.filename);
        if (!status.attached || status.requiresConfirmation)
          throw Error("The overview does not match the current map.");
        manager.viewAndLayersManager.setSecondaryResolutionModel(
          status.compatibility
        );
        await manager.reloadTilesFromBackend();
      } else if (
        output.action === "attach_identity" ||
        output.action === "attach_dotplot"
      ) {
        const result = output.resultSetId
          ? await requests.showDotplotResult(output.resultSetId, true)
          : await requests.openDotplotResult(output.filename);
        await applyDotplotResult(manager, result);
      }
    }
  } catch (failure) {
    reportFailure("Open job result", failure);
  }
}

/** Hands a downloaded example to the wizard with its files already chosen, by their recipe roles. */
async function openExampleInWizard(payload: {
  example: ExampleEntry;
  folder: string;
}): Promise<void> {
  examplesOpen.value = false;
  const { example, folder } = payload;
  const nameOf = (fileId?: string) =>
    fileId ? example.files.find((f) => f.id === fileId)?.filename : undefined;
  const path = (fileId?: string) => {
    const name = nameOf(fileId);
    return name ? `${folder}/${name}` : undefined;
  };
  const recipe = example.openingRecipe;
  const availableTracks = (recipe.tracks ?? []).filter((id) => {
    const file = example.files.find((candidate) => candidate.id === id);
    return (
      file?.required !== false ||
      example.downloadedFiles === undefined ||
      example.downloadedFiles.includes(file.filename)
    );
  });
  const matrix = path(recipe.matrix);
  const fasta = recipe.fastaPreparation
    ? `${folder}/${recipe.fastaPreparation.filename}`
    : path(recipe.fasta);
  if (
    recipe.quickStart &&
    matrix &&
    !recipe.agp &&
    !recipe.assembly &&
    !recipe.tracks?.length
  ) {
    const previousManager = mapManager.value;
    const request = useBackgroundJobsUiStore().focusRequest;
    const intentCurrent = () =>
      mapManager.value === previousManager &&
      useBackgroundJobsUiStore().focusRequest === request;
    try {
      const requests = networkManager.requestManager;
      const source = await requests.resolveMatrixSource(matrix);
      if (!intentCurrent()) return;
      const openedFilename = source.resolvedFilename;
      if (
        source.action !== "OPEN_DIRECT" &&
        source.action !== "REUSE_CONVERTED"
      ) {
        const started = await requests.startConversionJob(
          new StartConversionJobRequest({
            filename: matrix,
            exampleId: example.id,
            direction: source.conversionDirection ?? undefined,
            overwrite: true,
          })
        );
        if (intentCurrent())
          useBackgroundJobsUiStore().open(`conversion/${started.jobId}`, true);
        return;
      }
      if (!intentCurrent()) return;
      if (await confirmDiscardUnsavedEdits("open this example"))
        await openFileWithOptions(openedFilename, fasta);
    } catch (failure) {
      reportFailure("Open example", failure);
    }
    return;
  }
  if (!(await confirmDiscardUnsavedEdits("open this example"))) return;
  wizardPrefill.value = {
    matrix: path(example.openingRecipe.matrix),
    fasta,
    agp: path(example.openingRecipe.agp ?? example.openingRecipe.assembly),
    tracks: availableTracks.map(path).filter((name): name is string => !!name),
  };
  if (availableTracks.length !== (recipe.tracks ?? []).length)
    toast.message(
      "Unavailable optional example tracks were left out of the wizard. Download warnings remain in Jobs."
    );
  wizardOpen.value = true;
}

/** Opens the assembly the server built from a FASTA alone, then applies its split layout. */
async function openFastaOnly(result: FastaOnlyStatus): Promise<void> {
  fastaOnlyOpen.value = false;
  if (!result.outputFilename) return;
  if (!(await confirmDiscardUnsavedEdits("open this FASTA"))) return;
  try {
    await openFileWithOptions(
      result.outputFilename,
      result.fastaFilename ?? undefined,
      { applyDefaultPreset: false }
    );
    if (result.agpFilename) {
      await networkManager.requestManager.loadAGP(
        new LoadAGPRequest({
          agpFilename: result.agpFilename,
          missingComponentsPolicy: "EXCLUDE",
        }),
        { interactiveCheck: false }
      );
    }
    // The assembly as built from the FASTA is the starting point, not an edit.
    networkManager.requestManager.markAssemblySaved();
    const pieces = mapManager.value?.contigDimensionHolder.contig_count;
    toast.success(
      `Opened ${pieces ?? result.contigCount} contigs from ${
        result.fastaFilename ?? "the FASTA"
      }. There is no contact data.`,
      { duration: 8000 }
    );
    if (result.warnings.length > 0)
      toast.message(result.warnings[0], {
        description: result.warnings.slice(1, 6).join("\n"),
        duration: 20000,
      });
  } catch (failure) {
    console.debug("Opening the FASTA-only assembly failed", failure);
    toast.error(
      (failure as Error)?.message ?? "The FASTA assembly could not be opened."
    );
  }
}

async function openPrimaryDatasetFromWizard(
  fname: string,
  ffname?: string,
  options?: { applyDefaultPreset?: boolean }
): Promise<void> {
  if (!(await confirmDiscardUnsavedEdits("open another map")))
    throw new Error(
      "Opening was cancelled to keep your unsaved assembly edits. Save the session or discard the edits, then open again."
    );
  await openFileWithOptions(fname, ffname, options);
}

function displayNewMap(fname: string, ffname?: string, converted = false) {
  if (!fname) {
    const message =
      "Cannot open non-specified files: filename=" +
      fname +
      " fastaFilename=" +
      ffname;
    toast.error(message);
    throw new Error(message);
  }
  confirmDiscardUnsavedEdits("open another map")
    .then((proceed) =>
      proceed
        ? openFileWithOptions(fname, ffname).then(() => {
            toast.success(
              converted ? `Opened ${fname.split(/[\\/]/).pop()}` : "Opened file " + fname
            );
          })
        : undefined
    )
    .catch((a) => {
      reportFailure("Open map", a);
      stopOpenProgress();
    });
}

async function applyDefaultVisualizationPreset(): Promise<void> {
  const presets =
    (
      defaultOptions as unknown as {
        data?: {
          savedLocations?: unknown[];
          savedVisualizationPresets?: unknown[];
        };
      }
    ).data?.savedLocations ??
    (
      defaultOptions as unknown as {
        data?: { savedVisualizationPresets?: unknown[] };
      }
    ).data?.savedVisualizationPresets ??
    [];
  if (!presets || presets.length === 0) {
    const manager = mapManager.value;
    if (manager) {
      await manager.visualizationManager.applyOpeningViewportQuantileThreshold();
      await manager.reloadTilesFromBackend();
      await manager.stabilizeInitialViewport({ fit: false });
      await settleExcludedBins();
    }
    return;
  }
  const first = presets[0] as Record<string, unknown>;
  const opt = (first["options"] as Record<string, unknown>) ?? {};
  const signalThresholds = first["signalThresholds"] as
    | { lowerSignalBound?: number; upperSignalBound?: number }
    | undefined;
  const trackStyles = first["trackStyles"] as
    | Record<string, unknown>
    | undefined;
  const cmap = (opt["colormap"] as Record<string, unknown>) ?? {};
  const startColor =
    (cmap["startColorRGBAString"] as string) ?? "rgba(0,255,0,0.0)";
  const endColor = (cmap["endColorRGBAString"] as string) ?? "rgba(0,96,0,1.0)";
  const minSignal = (cmap["minSignal"] as number) ?? 0;
  const maxSignal = (cmap["maxSignal"] as number) ?? 1;
  const preLogBase = (opt["preLogBase"] as number) ?? -1;
  const postLogBase = (opt["postLogBase"] as number) ?? 10;
  const applyCoolerWeights = (opt["applyCoolerWeights"] as boolean) ?? false;
  const resolutionScaling = (opt["resolutionScaling"] as boolean) ?? false;
  const resolutionLinearScaling =
    (opt["resolutionLinearScaling"] as boolean) ?? false;
  const autoThresholdEnabled =
    (opt["autoThresholdEnabled"] as boolean) ?? false;
  const autoThresholdQuantile =
    (opt["autoThresholdQuantile"] as number) ?? 0.995;
  const signalDisplayMode =
    opt["signalDisplayMode"] === "EXPECTED" ||
    opt["signalDisplayMode"] === "OBSERVED_OVER_EXPECTED"
      ? (opt["signalDisplayMode"] as "EXPECTED" | "OBSERVED_OVER_EXPECTED")
      : "OBSERVED";
  const cmapObj = new SimpleLinearGradient(
    safeColorTranslator(startColor, "rgba(0,255,0,0.0)"),
    safeColorTranslator(endColor, "rgba(0,96,0,1.0)"),
    minSignal,
    maxSignal,
    cmap["gamma"] === undefined ? 1 : Number(cmap["gamma"]),
    cmap["curve"],
    cmap["curveMode"]
  );
  let finalCmap = cmapObj;
  if (
    signalThresholds &&
    typeof signalThresholds.lowerSignalBound === "number"
  ) {
    finalCmap = new SimpleLinearGradient(
      cmapObj.startColorRGBA,
      cmapObj.endColorRGBA,
      signalThresholds.lowerSignalBound,
      typeof signalThresholds.upperSignalBound === "number"
        ? signalThresholds.upperSignalBound
        : cmapObj.maxSignal,
      cmapObj.gamma,
      cmapObj.curve,
      cmapObj.curveMode
    );
  }
  const manager = mapManager.value;
  if (!manager) return;
  const openingOptions =
    manager.visualizationManager.resolveOpeningVisualizationOptions(
      new VisualizationOptions(
        preLogBase,
        postLogBase,
        applyCoolerWeights,
        resolutionScaling,
        resolutionLinearScaling,
        finalCmap,
        autoThresholdEnabled,
        autoThresholdQuantile,
        signalDisplayMode,
        undefined,
        undefined,
        undefined,
        validatedDiagonalMask(opt["diagonalMask"])
      )
    );
  visualizationOptionsStore.setVisualizationOptions(openingOptions);
  const bg = (first["backgroundColor"] as string) ?? "rgba(255,255,255,1)";
  stylesStore.setMapBackground(safeColorTranslator(bg, "rgba(255,255,255,1)"));
  if (trackStyles && mapManager.value) {
    mapManager.value
      .getLayersManager()
      .applyTrackStylePreset(trackStyles as never);
  }
  await manager.visualizationManager.sendVisualizationOptionsToServer({
    skipAutoThresholdRefresh: true,
    visualizationOptions: openingOptions,
  });
  await manager.visualizationManager.applyOpeningViewportQuantileThreshold();
  await manager.reloadTilesFromBackend();
  await manager.stabilizeInitialViewport({ fit: false });
  await settleExcludedBins();
}

function onAgpLoaded(filename: string): void {
  lastAgpFilename.value = filename;
  sessionStore.setLastAgpFilename(filename);
}

function onFastaLinked(filename: string): void {
  fastaFilename.value = filename;
}

/** Asks, at most once at a time, before an action that would discard unsaved assembly edits. */
const unsavedPrompt = ref<{
  action: string;
  busy: boolean;
  error: string;
  closeWindow?: number;
  skipNext?: boolean;
  resolve: (proceed: boolean) => void;
} | null>(null);

useEscDismissableDialog({
  priority: 1080,
  isOpen: () => unsavedPrompt.value !== null && !unsavedPrompt.value.busy,
  requestClose: () => finishUnsavedPrompt(false),
});

/** Resolves true when the action may go ahead: nothing to lose, edits saved, or discarding chosen. */
function hasUnsavedSessionChanges(): boolean {
  return (
    networkManager.requestManager.hasUnsavedAssemblyEdits() || recoveredUnsavedEdits.value > 0 ||
    !!mapManager.value?.figureSnapshots.dirty
  );
}
function confirmDiscardUnsavedEdits(action: string): Promise<boolean> {
  if (!hasUnsavedSessionChanges()) return Promise.resolve(true);
  if (unsavedPrompt.value) return Promise.resolve(false);
  return new Promise((resolve) => {
    unsavedPrompt.value = { action, busy: false, error: "", resolve };
  });
}

let desktopCloseApproved = false;
async function confirmDesktopWindowClose(): Promise<boolean> {
  if (hasUnsavedSessionChanges() && uiSettingsStore.confirmDesktopClose) {
    if (unsavedPrompt.value) return false;
    const count = networkManager.requestManager.getUnsavedAssemblyEditCount() + recoveredUnsavedEdits.value;
    const proceed = await new Promise<boolean>((resolve) => {
      unsavedPrompt.value = { action: "close this window", busy: false, error: "", closeWindow: count || 1, resolve };
    });
    if (!proceed) return false;
  }
  desktopCloseApproved = true;
  return true;
}

const desktopWindow = window as Window & {
  hictConfirmDesktopClose?: () => Promise<boolean>;
  hictDesktop?: object;
  __TAURI__?: object;
};

function finishUnsavedPrompt(proceed: boolean): void {
  const prompt = unsavedPrompt.value;
  if (!prompt || prompt.busy) return;
  if (proceed && prompt.skipNext) uiSettingsStore.confirmDesktopClose = false;
  unsavedPrompt.value = null;
  prompt.resolve(proceed);
}

async function onUnsavedPromptSave(): Promise<void> {
  const prompt = unsavedPrompt.value;
  if (!prompt || prompt.busy) return;
  prompt.busy = true;
  prompt.error = "";
  const saved = await onSaveSession();
  const current = unsavedPrompt.value;
  if (!current) return;
  current.busy = false;
  if (saved) {
    finishUnsavedPrompt(true);
  } else {
    // A failed save never continues: the edits are still in the map.
    current.error = sessionSaveError.value || sessionSaveNotice.value;
  }
}

function warnBeforeUnload(event: BeforeUnloadEvent): void {
  if (!hasUnsavedSessionChanges()) return;
  // Tauri owns its close confirmation in the native window event.
  if (desktopCloseApproved || desktopReconnectBusy.value || desktopWindow.__TAURI__
    || (desktopWindow.hictDesktop && !uiSettingsStore.confirmDesktopClose)) return;
  event.preventDefault();
  event.returnValue = "";
}

let sessionSaveInFlight = false;
let sessionOpenInFlight = false;
/** Text of the long-running session operation currently shown in the status pill. */
const sessionBusy = ref("");
const sessionSaveError = ref("");
const sessionSaveNotice = ref("");
const sessionSaveDiagnostics = ref("");
const sessionSaveErrorDialog = ref<HTMLElement | null>(null);
useModalFocus(sessionSaveErrorDialog, () => !!sessionSaveError.value);
useEscDismissableDialog({
  priority: 1090,
  isOpen: () => !!sessionSaveError.value,
  requestClose: () => {
    sessionSaveError.value = "";
  },
});

/** Saves a portable session, marking only the captured assembly saved after a confirmed write. */
async function onSaveSession(): Promise<boolean> {
  const manager = mapManager.value;
  if (!manager) {
    toast.error("No open map to save session");
    return false;
  }
  if (sessionSaveInFlight) return false;
  if (sessionOpenInFlight && !unsavedPrompt.value) {
    toast.message("Wait for the session to finish opening.");
    return false;
  }
  sessionSaveInFlight = true;
  sessionSaveError.value = "";
  sessionSaveNotice.value = "";
  sessionBusy.value =
    "Saving session: checking the assembly and identifying files\u2026";
  try {
    const destination = await prepareFileSave("hict_session.json", "session");
    if (!destination) return false;
    if (manager !== mapManager.value)
      throw new Error(
        "The open map changed while choosing a destination. Save again."
      );
    await manager.visualizationManager.waitForPendingOptionRequests();
    const normalizationSources: NormalizationSource[] =
      sessionStore.secondaryMapFilename
        ? ["PRIMARY", "SECONDARY"]
        : ["PRIMARY"];
    const normalization = await Promise.all(
      normalizationSources.map((source) =>
        networkManager.requestManager
          .coverageNormalizationStatus(source)
          .catch(() => undefined)
      )
    );
    const captured = networkManager.requestManager.history.applied;
    const savedState = captured
      ? { session: captured.session, currentId: captured.currentId, position: captured.position }
      : null;
    const savedSnapshotRevision = manager.figureSnapshots.revision;
    const clientState = { ...captureSessionClientSettings(manager, Object.fromEntries(
        normalizationSources.flatMap((source, index) => {
          const status = normalization[index];
          return status ? [[source, status.mode]] : [];
        })
      )), figureSnapshots: manager.figureSnapshots.documents() };
    const { nameOverrideWarning, ...snapshot } = await networkManager.requestManager.getSessionSnapshot(
      true,
      true,
      true
    );
    if (manager !== mapManager.value)
      throw new Error("The open map changed while saving. Save again.");
    const envelope = createSessionEnvelope(snapshot, clientState);
    const text = JSON.stringify(envelope, null, 2);
    if (new TextEncoder().encode(text).byteLength > MAX_SESSION_BYTES) {
      throw new Error(
        "This session exceeds the 32 MiB limit. Remove figure snapshots, capture a smaller area, or export the assembly as AGP."
      );
    }
    const result = await destination.write(
      new Blob([text], { type: "application/json" })
    );
    if (result.status === "cancelled") return false;
    if (typeof nameOverrideWarning === "string") toast.warning(nameOverrideWarning);
    if (result.status === "download-started") {
      sessionSaveNotice.value =
        "Download started. Your edits remain open and marked as unsaved. Check that the browser finished saving the file before discarding edits.";
      notifyFileSave(result, "Session");
      return false;
    }
    if (manager !== mapManager.value) {
      toast.message(
        `Session saved: ${result.filename}. The open map changed; its saved state was not changed.`
      );
      return false;
    }
    networkManager.requestManager.markAssemblySaved(savedState);
    manager.figureSnapshots.markSaved(savedSnapshotRevision);
    if (captured) {
      const requests = networkManager.requestManager;
      const finalized = !manager.figureSnapshots.dirty;
      if (finalized) await requests.storeSessionClientState(captured, clientState, false).catch(() => undefined);
      try {
        const workspaceVersion = (snapshot.workspace as { workspaceVersion?: { session: string; revision: number } } | undefined)?.workspaceVersion;
        await requests.acknowledgeSessionSave(captured, finalized, (snapshot.primary as { filename: string }).filename, String(envelope.savedAt), workspaceVersion);
        recoveredUnsavedEdits.value = 0;
        void refreshAutosaveStatus();
      } catch (error) {
        console.warn("Could not acknowledge the saved session", error);
      }
    }
    const newerEdits = hasUnsavedSessionChanges();
    sessionSaveNotice.value = newerEdits
      ? "The session was saved, but newer edits remain unsaved. Save again before continuing."
      : "";
    const readSavedFile = result.readFile;
    toast.success(
      newerEdits
        ? sessionSaveNotice.value
        : `Session saved: ${result.filename}. Undo history is not saved.`,
      {
        duration: 8000,
        action: readSavedFile
          ? {
              label: "Open saved session",
              onClick: () => {
                void readSavedFile()
                  .then(onOpenSession)
                  .catch((error) => reportFailure("Open saved session", error));
              },
            }
          : undefined,
      }
    );
    return !newerEdits;
  } catch (e) {
    const failure = failureDetails("Save session", e);
    if (unsavedPrompt.value) sessionSaveNotice.value = failure.message;
    else sessionSaveError.value = failure.message;
    sessionSaveDiagnostics.value = failure.diagnostics;
    return false;
  } finally {
    sessionSaveInFlight = false;
    sessionBusy.value = "";
  }
}

const missingSessionFile = shallowRef<{
  title: string;
  kind: string;
  accept: (name: string) => boolean;
  complete: (name: string | null) => void;
}>();

function finishSessionFile(name: string | null): void {
  const pending = missingSessionFile.value;
  if (name && !pending?.accept(name)) return;
  missingSessionFile.value = undefined;
  pending?.complete(name);
}

function chooseSessionFile(
  kind: string,
  list: string[],
  title: string
): Promise<string | null> {
  if (missingSessionFile.value) return Promise.resolve(null);
  const names = new Set(list);
  return new Promise((complete) => {
    missingSessionFile.value = {
      kind,
      title,
      accept: (name) => names.has(name),
      complete,
    };
  });
}

async function resolveFilename(
  label: string,
  original: string,
  list: string[]
): Promise<string | null> {
  if (!original) return "";
  if (list.includes(original)) return original;
  const basename = pathBasename(original);
  const decision = await askForConfirmation({
    title: `Where is “${basename}”?`,
    body: `The saved session links this ${label}, but it could not be found. Choose its new location${
      label === "FASTA" ? ", or continue without it" : ""
    }.`,
    tone: "info",
    icon: "bi-folder2-open",
    confirmLabel: "Choose file…",
    cancelLabel: "Cancel restore",
    secondaryLabel: label === "FASTA" ? "Continue without FASTA" : undefined,
  });
  if (decision === "secondary" && label === "FASTA") return "";
  if (decision !== "confirm") return null;
  return chooseSessionFile(label, list, `Choose ${label} file`);
}

function pathBasename(path: string): string {
  const parts = path.split(/[\\/]/);
  return parts[parts.length - 1] ?? path;
}

function isHiCTMapFilename(path: string): boolean {
  const lower = path.toLowerCase();
  return lower.endsWith(".hict.hdf5") || lower.endsWith(".hict");
}

function stripHiCTMapSuffix(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith(".hict.hdf5")) {
    return name.slice(0, -".hict.hdf5".length);
  }
  if (lower.endsWith(".hict")) {
    return name.slice(0, -".hict".length);
  }
  return name;
}

function sessionNameStem(sessionFileName: string): string {
  return pathBasename(sessionFileName)
    .replace(/\.json$/i, "")
    .replace(/(?:^|[._-])hict(?:[._-])?session$/i, "")
    .replace(/[._-]session$/i, "")
    .toLowerCase();
}

function scoreSessionMapCandidate(candidate: string, stem: string): number {
  if (!stem) return 0;
  const candidateBase = stripHiCTMapSuffix(
    pathBasename(candidate)
  ).toLowerCase();
  const candidatePath = candidate.toLowerCase();
  if (candidateBase === stem) return 1000;
  if (candidateBase.startsWith(stem)) return 800;
  if (candidateBase.includes(stem)) return 700;
  if (stem.includes(candidateBase)) return 650;
  if (candidatePath.includes(`/${stem}/`)) return 500;
  if (candidatePath.includes(stem)) return 300;
  return 0;
}

async function resolveRequiredHiCTSessionFilename(
  original: string,
  list: string[],
  sessionFileName: string
): Promise<string | null> {
  if (original && original.trim() !== "") {
    return resolveFilename("HiCT", original, list);
  }

  const hictCandidates = list.filter(isHiCTMapFilename);
  if (hictCandidates.length === 1) {
    toast.message(
      `Session did not record a HiCT map filename; using ${hictCandidates[0]}`
    );
    return hictCandidates[0];
  }

  const stem = sessionNameStem(sessionFileName);
  const ranked = hictCandidates
    .map((candidate) => ({
      candidate,
      score: scoreSessionMapCandidate(candidate, stem),
    }))
    .sort(
      (a, b) => b.score - a.score || a.candidate.localeCompare(b.candidate)
    );
  const likely = ranked.filter((entry) => entry.score > 0);
  const visibleCandidates = (likely.length > 0 ? likely : ranked)
    .slice(0, 10)
    .map((entry) => entry.candidate);
  const decision = await askForConfirmation({
    title: "Choose a map for this saved session",
    body: "This session does not record the HiCT map filename.",
    tone: "info",
    icon: "bi-folder2-open",
    confirmLabel: "Choose file…",
    cancelLabel: "Cancel restore",
    details: visibleCandidates,
  });
  if (decision !== "confirm") return null;
  return chooseSessionFile(
    "HiCT maps",
    list.filter(isHiCTMapFilename),
    "Choose a map"
  );
}

/** Recreate the coverage required by the restored map or one of its saved tracks. */
async function restoreCoverageNormalization(
  source: NormalizationSource,
  selectForMap: boolean
): Promise<void> {
  const requests = networkManager.requestManager;
  const manager = mapManager.value;
  const label = source === "PRIMARY" ? "Primary" : "Secondary";
  sessionBusy.value = `Restoring square-root coverage for ${label}…`;
  try {
    const current = await requests.coverageNormalizationStatus(source);
    if (!current.prepared) {
      const outcome = await prepareCoverage(
        requests,
        (status) => {
          sessionBusy.value = `Restoring square-root coverage for ${label}: ${Math.round(
            status.progress * 100
          )}%`;
        },
        { source, start: current.state !== "RUNNING", shouldStop: () => manager !== mapManager.value }
      );
      if (!outcome.ok) throw new Error(outcome.message);
    }
    if (selectForMap) {
      await requests.selectNormalizationWeights("SQRT_COVERAGE", source);
      await manager?.reloadTilesFromBackend();
    }
    await manager?.linearTrackManager.clearCachesAndRender();
  } catch (error) {
    console.debug("Square-root coverage was not restored", error);
    toast.message(
      selectForMap
        ? `Square-root coverage could not be restored for ${label}. That source uses weights from the file.`
        : `Square-root coverage could not be restored for the ${label.toLowerCase()} map's track. Try preparing it from the map's normalization menu.`,
      { duration: 10000 }
    );
  }
}

async function restoreWithMissingFiles(snapshot: Record<string, unknown>, autosave?: SessionAutosaveEntry): Promise<AttachedSession | null> {
  const requests = networkManager.requestManager;
  const replacements: Record<string, string> = {};
  let candidate = snapshot;
  for (;;) {
    try {
      return await requests.restoreSession(autosave
        ? { autosaveFile: autosave.file, replacements }
        : { format: "hict-session", snapshot: candidate });
    } catch (error) {
      const response = (error as { response?: { status?: number; data?: { missingResource?: string } } }).response;
      const missing = response?.status === 409 ? response.data?.missingResource : undefined;
      if (!missing || Object.hasOwn(replacements, missing)) throw error;
      const extension = missing.toLowerCase();
      const type = isHiCTMapFilename(missing) ? "HiCT map"
        : /\.(fasta|fa|fna|fas)(\.gz)?$/.test(extension) ? "FASTA" : "track";
      const list = type === "HiCT map" ? await requests.listFiles()
        : type === "FASTA" ? await requests.listFASTAFiles() : await requests.listTrackFiles();
      const backup = sessionBusy.value;
      sessionBusy.value = "";
      try {
        const decision = await askForConfirmation({
          title: `Where is “${pathBasename(missing)}”?`,
          body: `The saved session links this ${type}, but it could not be found. Choose its new location.`,
          tone: "info", icon: "bi-folder2-open", confirmLabel: "Choose file…", cancelLabel: "Cancel restore",
        });
        if (decision !== "confirm") return null;
        const selection = await chooseSessionFile(type, list, `Choose ${type} file`);
        if (!selection || selection === missing) return null;
        replacements[missing] = selection;
        if (!autosave) candidate = replaceMissingSessionResources(snapshot, replacements);
      } finally {
        sessionBusy.value = backup;
      }
    }
  }
}

function replaceMissingSessionResources(snapshot: Record<string, unknown>, replacements: Record<string, string>): Record<string, unknown> {
  const result = structuredClone(snapshot);
  const replace = (object: unknown, ...fields: string[]): void => {
    if (!object || typeof object !== "object") return;
    const record = object as Record<string, unknown>;
    for (const field of fields) {
      const path = record[field];
      if (typeof path !== "string") continue;
      const normalized = path.replace(/\\/g, "/");
      if (Object.hasOwn(replacements, normalized)) record[field] = replacements[normalized];
    }
  };
  replace(result.primary, "filename", "fastaFilename");
  replace(result.secondary, "filename", "fastaFilename");
  for (const layer of Array.isArray(result.layers) ? result.layers : []) {
    replace(layer, "path");
    replace(layer.source, "filename", "fastaFilename");
  }
  for (const track of Array.isArray(result.tracks) ? result.tracks : []) {
    if (track.type !== "COOLER_WEIGHTS") replace(track, "sourceFile");
  }
  return result;
}

async function restoreCompleteSession(
  session: Record<string, unknown>,
  preparedSnapshots: readonly FigureSnapshot[] = [],
  autosave?: SessionAutosaveEntry
): Promise<void> {
  const snapshot = session["snapshot"] as Record<string, unknown>;
  const client = session["client"] as {
    workspace?: WorkspaceState | null;
    savedLocations?: SessionSavedLocation[];
    savedVisualizationPresets?: SessionVisualizationPreset[];
    normalizationWeights?: NormalizationWeightMode;
    sourceNormalizationWeights?: Partial<
      Record<NormalizationSource, NormalizationWeightMode>
    >;
  };
  sessionBusy.value =
    "Restoring session: checking files and rebuilding the assembly\u2026";
  workspaceRestoring = true;
  try {
    await mapManager.value?.visualizationManager.waitForPendingOptionRequests();
    const restored = await restoreWithMissingFiles(snapshot, autosave);
    if (!restored) return;
    await adoptSession(restored, {
      fresh: true,
      workspaceState: client.workspace ?? undefined,
    });
    if (autosave) recoveredUnsavedEdits.value = Math.max(1, autosave.edits);
    mapManager.value?.figureSnapshots.restore(preparedSnapshots);
    sessionStore.setSavedLocations(client.savedLocations ?? []);
    sessionStore.setSavedVisualizationPresets(
      client.savedVisualizationPresets ?? []
    );
    const normalization = client.sourceNormalizationWeights ?? {
      PRIMARY: client.normalizationWeights,
    };
    for (const source of ["PRIMARY", "SECONDARY"] as const) {
      const selectForMap = normalization[source] === "SQRT_COVERAGE";
      const hasCoverageTrack = restored.tracks?.some((track) =>
        track.type === "COOLER_WEIGHTS" && track.sourceFile === `__internal__/cooler_weights/${source}/SQRT_COVERAGE`
      );
      if (selectForMap || hasCoverageTrack)
        await restoreCoverageNormalization(source, selectForMap);
    }
    toast.success(
      "Session restored. Undo history starts from the restored assembly.",
      { duration: 6000 }
    );
    if (restored.nameOverrideWarning) toast.warning(restored.nameOverrideWarning);
  } catch (e) {
    console.debug("Session restore failed", e);
    const failure = e as {
      response?: { data?: { error?: string } };
      message?: string;
    };
    toast.error(
      failure?.response?.data?.error ??
        failure?.message ??
        "Session could not be restored",
      { duration: 10000 }
    );
  } finally {
    workspaceRestoring = false;
    sessionBusy.value = "";
  }
}

async function onOpenSession(file: File, autosave?: SessionAutosaveEntry): Promise<void> {
  if (sessionOpenInFlight || sessionSaveInFlight) {
    toast.message("Wait for the current session operation to finish.");
    return;
  }
  sessionOpenInFlight = true;
  const previousManager = mapManager.value;
  try {
    if (file.size > MAX_SESSION_BYTES) {
      throw new Error("Invalid session file: exceeds the 32 MiB limit");
    }
    const session = parseSessionDocument(await file.text());
    sessionBusy.value = "Checking saved figure snapshots…";
    let preparedSnapshots: FigureSnapshot[];
    try {
      preparedSnapshots = await restoreFigureSnapshots(
        (session.client as Record<string, unknown> | undefined)?.figureSnapshots
      );
    } finally {
      sessionBusy.value = "";
    }
    if (mapManager.value !== previousManager) {
      toast.message(
        "The open map changed while checking the session. Open the session again to continue."
      );
      return;
    }
    // The file is valid. Only now ask about edits that opening it would replace.
    if (!(await confirmDiscardUnsavedEdits("open this session"))) return;
    if (
      session.version === 3 ||
      session.version === 4 ||
      session.version === 5
    ) {
      await restoreCompleteSession(session, preparedSnapshots, autosave);
      return;
    }
    toast.message(
      `Legacy session v${session.version} restores settings and referenced files. It does not contain the edited assembly, complete processing graph or undo history.`
    );
    const sessionFilename = (session["filename"] as string) ?? "";
    const sessionFasta = (session["fastaFilename"] as string) ?? "";
    const sessionAgp = (session["agpFilename"] as string) ?? "";

    const fileList = await networkManager.requestManager.listFiles();
    const fastaList = await networkManager.requestManager.listFASTAFiles();
    const agpList = await networkManager.requestManager.listAGPFiles();

    const resolvedFile = await resolveRequiredHiCTSessionFilename(
      sessionFilename,
      fileList,
      file.name
    );
    if (resolvedFile === null) return;

    const resolvedFasta = await resolveFilename(
      "FASTA",
      sessionFasta,
      fastaList
    );
    if (resolvedFasta === null) return;

    const resolvedAgp = await resolveFilename("AGP", sessionAgp, agpList);
    if (resolvedAgp === null) return;

    filename.value = resolvedFile ?? "";
    fastaFilename.value = resolvedFasta ?? "";
    await openFileWithOptions(filename.value, fastaFilename.value);

    if (resolvedAgp) {
      await networkManager.requestManager.loadAGP(
        new LoadAGPRequest({ agpFilename: resolvedAgp })
      );
      lastAgpFilename.value = resolvedAgp;
      sessionStore.setLastAgpFilename(resolvedAgp);
    }

    const visRaw = session["visualizationOptions"] as Record<string, unknown>;
    if (visRaw) {
      const cmap = (visRaw["colormap"] as Record<string, unknown>) ?? {};
      const startColor =
        (cmap["startColorRGBAString"] as string) ?? "rgba(0,255,0,0.0)";
      const endColor =
        (cmap["endColorRGBAString"] as string) ?? "rgba(0,96,0,1.0)";
      const minSignal = (cmap["minSignal"] as number) ?? 0;
      const maxSignal = (cmap["maxSignal"] as number) ?? 1;
      const preLogBase = (visRaw["preLogBase"] as number) ?? -1;
      const postLogBase = (visRaw["postLogBase"] as number) ?? 10;
      const applyCoolerWeights =
        (visRaw["applyCoolerWeights"] as boolean) ?? false;
      const resolutionScaling =
        (visRaw["resolutionScaling"] as boolean) ?? false;
      const resolutionLinearScaling =
        (visRaw["resolutionLinearScaling"] as boolean) ?? false;
      const autoThresholdEnabled =
        (visRaw["autoThresholdEnabled"] as boolean) ?? false;
      const autoThresholdQuantile =
        (visRaw["autoThresholdQuantile"] as number) ?? 0.995;
      const signalDisplayMode =
        visRaw["signalDisplayMode"] === "EXPECTED" ||
        visRaw["signalDisplayMode"] === "OBSERVED_OVER_EXPECTED"
          ? (visRaw["signalDisplayMode"] as
              | "EXPECTED"
              | "OBSERVED_OVER_EXPECTED")
          : "OBSERVED";
      const coolerWeightsNaNPolicy =
        visRaw["coolerWeightsNaNPolicy"] === "DISABLE_WEIGHTS" ||
        visRaw["coolerWeightsNaNPolicy"] === "REPLACE_NANS_WITH_ZERO" ||
        visRaw["coolerWeightsNaNPolicy"] === "REPLACE_NANS_WITH_ONE"
          ? (visRaw["coolerWeightsNaNPolicy"] as CoolerWeightsNaNPolicy)
          : "REPLACE_NANS_WITH_ONE";
      const currentOptions = visualizationOptionsStore.asVisualizationOptions();
      const coolerWeightsHaveNaNs =
        typeof visRaw["coolerWeightsHaveNaNs"] === "boolean"
          ? visRaw["coolerWeightsHaveNaNs"]
          : currentOptions.coolerWeightsHaveNaNs ?? false;
      const rawCoolerWeightsNaNCount = Number(visRaw["coolerWeightsNaNCount"]);
      const coolerWeightsNaNCount = Number.isFinite(rawCoolerWeightsNaNCount)
        ? Math.max(0, rawCoolerWeightsNaNCount)
        : currentOptions.coolerWeightsNaNCount ?? 0;
      const cmapObj = new SimpleLinearGradient(
        safeColorTranslator(startColor, "rgba(0,255,0,0.0)"),
        safeColorTranslator(endColor, "rgba(0,96,0,1.0)"),
        minSignal,
        maxSignal,
        cmap["gamma"] === undefined ? 1 : Number(cmap["gamma"]),
        cmap["curve"],
        cmap["curveMode"]
      );
      visualizationOptionsStore.setVisualizationOptions(
        new VisualizationOptions(
          preLogBase,
          postLogBase,
          applyCoolerWeights,
          resolutionScaling,
          resolutionLinearScaling,
          cmapObj,
          autoThresholdEnabled,
          autoThresholdQuantile,
          signalDisplayMode,
          coolerWeightsNaNPolicy,
          coolerWeightsHaveNaNs,
          coolerWeightsNaNCount,
          validatedDiagonalMask(visRaw["diagonalMask"])
        )
      );
    }

    const bg = (session["backgroundColor"] as string) ?? null;
    if (bg) {
      stylesStore.setMapBackground(
        safeColorTranslator(bg, "rgba(255,255,255,1)")
      );
    }

    const trackStyles = session["trackStyles"] as Record<string, unknown>;
    if (trackStyles && mapManager.value) {
      mapManager.value
        .getLayersManager()
        .applyTrackStylePreset(trackStyles as never);
    }

    const axisTrackVisibility = session["axisTrackVisibility"] as
      | { horizontalHidden?: string[]; verticalHidden?: string[] }
      | undefined;
    mapManager.value?.linearTrackManager.applyAxisTrackVisibilityState(
      axisTrackVisibility
    );

    const savedLocs = (session["savedLocations"] as unknown[]) ?? [];
    sessionStore.setSavedLocations(savedLocs as SessionSavedLocation[]);

    const savedPresets =
      (session["savedVisualizationPresets"] as unknown[]) ?? [];
    sessionStore.setSavedVisualizationPresets(
      savedPresets as SessionVisualizationPreset[]
    );

    const viewState = session["view"] as Record<string, unknown>;
    if (viewState && mapManager.value) {
      const view = mapManager.value.getView();
      if (Array.isArray(viewState["center"])) {
        view.setCenter(viewState["center"] as [number, number]);
      }
      if (typeof viewState["resolution"] === "number") {
        view.setResolution(viewState["resolution"] as number);
      }
      if (typeof viewState["rotation"] === "number") {
        view.setRotation(viewState["rotation"] as number);
      }
      mapManager.value.viewAndLayersManager.updateCurrentHiCViewState();
    }

    await mapManager.value?.visualizationManager.sendVisualizationOptionsToServer();
    mapManager.value?.reloadTiles();
    networkManager.requestManager.markAssemblySaved();
    toast.success("Session restored");
  } catch (e) {
    console.debug("Session preflight or restore failed", e);
    const message =
      (e as { response?: { data?: { error?: string } } })?.response?.data
        ?.error ??
      (e as Error)?.message ??
      "Failed to open session";
    toast.error(message);
  } finally {
    sessionOpenInFlight = false;
  }
}

function resumeWorkspaceSync(): void {
  if (!document.hidden) void mapManager.value?.viewAndLayersManager.pollRegisteredLayerUpdates("resume");
}

watch(
  () => tileSize.value,
  (newTileSize, oldTileSize) => {
    if (newTileSize && newTileSize !== oldTileSize) {
      mapManager.value?.getLayersManager().onTileSizeChanged(newTileSize);
    }
  }
);

watch(
  () => contigBorderColor.value,
  (newContigBorderColor, oldContigBorderColor) => {
    if (newContigBorderColor && newContigBorderColor !== oldContigBorderColor) {
      mapManager.value
        ?.getLayersManager()
        .onContigBorderColorChanged(newContigBorderColor);
    }
  }
);

watch(
  () => mapBackgroundColor.value.RGB,
  () => {
    syncUiChromePalette();
  }
);

watch(
  () =>
    uiSettingsStore.inheritTrackBackgroundFromMap
      ? mapBackgroundColor.value.RGB
      : uiSettingsStore.trackBackgroundColor,
  () => {
    void mapManager.value?.linearTrackManager.render({ allowFetch: false });
  }
);

onMounted(() => {
  const desktop = (window as any).hictDesktop;
  if (typeof desktop?.recoveryStatus === "function") {
    void desktop
      .recoveryStatus()
      .then((active: boolean) => {
        desktopRecovery.value = active === true;
      })
      .catch((error: unknown) =>
        console.warn("Cannot read desktop recovery status", error)
      );
  }
  desktopWindow.hictConfirmDesktopClose = confirmDesktopWindowClose;
  window.addEventListener("beforeunload", warnBeforeUnload);
  window.addEventListener("hict:layers-assembly-changed", onAssemblyLayerChanged);
  window.addEventListener("keydown", handleGlobalEscape, true);
  window.addEventListener("focus", resumeWorkspaceSync);
  window.addEventListener("online", resumeWorkspaceSync);
  document.addEventListener("visibilitychange", resumeWorkspaceSync);
  syncUiChromePalette();
  void refreshAutosaveStatus();
  workspaceTimer = window.setInterval(() => {
    void mapManager.value?.viewAndLayersManager.pollRegisteredLayerUpdates();
    void persistWorkspace();
    void persistSessionClientState();
    if (autosaveHost !== networkManager.host || Date.now() - autosavePollTime >= 5000) {
      autosaveHost = networkManager.host;
      autosavePollTime = Date.now();
      void refreshAutosaveStatus();
    }
  }, 1000);
});

onUnmounted(() => {
  delete desktopWindow.hictConfirmDesktopClose;
  if (workspaceTimer !== undefined) window.clearInterval(workspaceTimer);
  window.removeEventListener("beforeunload", warnBeforeUnload);
  window.removeEventListener("hict:layers-assembly-changed", onAssemblyLayerChanged);
  window.removeEventListener("keydown", handleGlobalEscape, true);
  window.removeEventListener("focus", resumeWorkspaceSync);
  window.removeEventListener("online", resumeWorkspaceSync);
  document.removeEventListener("visibilitychange", resumeWorkspaceSync);
  stopOpenProgress();
});

function onFileSelected(newFilename: string, converted = false) {
  if (newFilename === filename.value && newFilename) {
    toast.message(
      "This file is already open. Use File > Close, then open it again to reset the assembly."
    );
    return;
  }
  if (newFilename !== filename.value) {
    if (newFilename.trim() !== "") {
      // Keep the current manager and source names until the server accepts the replacement.
      displayNewMap(newFilename, undefined, converted);
    }
  }
}
</script>

<style scoped>
.recovery-workspace :deep(.workspace-component) {
  background: var(--bs-tertiary-bg);
}
.recovery-workspace :deep(.workspace-component > *) {
  visibility: hidden;
}
.empty-workspace-prompt.empty-workspace-prompt--recovery {
  top: 94px;
  width: min(592px, calc(100vw - 32px));
  transform: translateX(-50%);
  padding: 0;
  border: none;
  background: transparent;
  box-shadow: none;
}
.recovery-card {
  width: 100%;
  max-width: 560px;
  padding: 14px 16px;
  margin: 0 auto;
  border: 1px solid #fedf89;
  border-inline-start: 4px solid #f79009;
  border-radius: .6rem;
  background: var(--bs-body-bg);
  box-shadow: 0 2px 8px rgba(16, 24, 40, .06);
}
.empty-workspace-prompt .recovery-card h2 { font-size: 16px; font-weight: 700; }
.recovery-card h2 .bi { color: #f79009; }
.empty-workspace-prompt .recovery-card p { margin-bottom: 4px; font-size: 14px; color: var(--bs-secondary-color); }
.empty-workspace-prompt .recovery-card .recovery-meta {
  margin: 8px 0 10px;
  padding: 6px 9px;
  border: 1px solid var(--bs-border-color);
  border-radius: .375rem;
  background: var(--bs-tertiary-bg);
  overflow-wrap: anywhere;
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
.recovery-actions { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
.recovery-open-actions { margin-top: 14px; }
.modal-notifications {
  --hict-guidance-visibility: hidden;
}

.modal-notifications :deep([data-sonner-toaster]) {
  z-index: 1030;
}

.modal-notifications :deep([data-sonner-toast][data-type="success"]) {
  visibility: hidden;
}

.session-busy {
  position: absolute;
  bottom: 18px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 1200;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  max-width: min(560px, calc(100vw - 32px));
  padding: 0.55rem 1rem;
  border: 1px solid var(--hict-surface-border, #cbd5e1);
  border-radius: 999px;
  background: var(--hict-surface-bg, #ffffff);
  color: var(--hict-surface-fg, #1f2937);
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.18);
  font-size: 0.875rem;
}

.empty-workspace-prompt {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 10;
  width: min(520px, calc(100vw - 32px));
  padding: 28px 32px;
  border: 1px solid var(--hict-border, #dfe3ea);
  border-radius: 14px;
  background: #ffffff;
  box-shadow: var(--hict-surface-shadow);
  color: #1f2937;
  text-align: center;
}

.empty-workspace-prompt h2 {
  margin-bottom: 0.375rem;
  font-size: 1.25rem;
  font-weight: 600;
}

.empty-workspace-prompt p {
  margin-bottom: 1.25rem;
  color: #475569;
  font-size: var(--hict-text-md);
}

.empty-workspace-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  margin-bottom: 0.625rem;
}

.empty-workspace-actions .btn {
  max-width: 100%;
  overflow-wrap: anywhere;
  min-height: 36px;
  padding: 6px 14px;
  font-weight: 600;
  font-size: 0.8125rem;
  border-radius: 8px;
}

.empty-workspace-actions .btn-outline-secondary {
  color: #344054;
  border-color: #d0d5dd;
}

.empty-workspace-links {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 5px;
  color: #667085;
  font-size: 0.8125rem;
}

.empty-workspace-links .btn-link {
  font-size: inherit;
  text-decoration: none;
}

.empty-workspace-links .btn-link:hover {
  text-decoration: underline;
}

.main-ui-component {
  position: relative;
  width: 100%;
  height: 100vh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.open-progress-modal {
  z-index: 1055;
}
.workspace-conflict {
  flex-shrink: 0;
  margin: 0;
  padding: 0.5rem 1rem;
  border-radius: 0;
  font-size: 14px;
}
.workspace-connection {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}
.desktop-recovery {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  background: #f8f9fa;
  border-bottom: 1px solid #dee2e6;
  font-size: 14px;
}
.open-progress-backdrop {
  z-index: 1050;
}
</style>
