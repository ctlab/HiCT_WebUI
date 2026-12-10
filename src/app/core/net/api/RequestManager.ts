import { BackgroundResultDelivery } from "../../sequence/backgroundResultDelivery";
import {
  BackgroundJobsRequest,
  CancelBackgroundJobRequest,
  type ExampleTlsTrust,
  RemoteBlastRetrievalRequest,
  type RemoteBlastRetrievalSettings,
} from "./request";
/*
 Copyright (c) 2021-2026 Aleksandr Serdiukov, Anton Zamyatin, Aleksandr Sinitsyn, Vitalii Dravgelis and Computer Technologies Laboratory ITMO University team.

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
 */

import {
  chooseMissingComponents,
  AgpImportCancelledError,
  AgpReviewCancelledError,
  reviewAgp,
  type AgpCheckReport,
} from "../agpImportChoice";
import axios, { type AxiosRequestConfig, type AxiosResponse } from "axios";
import type { WorkspaceState } from "@/app/core/mapmanagers/WorkspaceState";
import type { AssemblyInfo } from "../../domain/AssemblyInfo";
import {
  AssemblyInfoDTO,
  OpenFileResponseDTO,
  VisualizationOptionsDTO,
} from "../dto/dto";
import { decodeDotplotRegion, HiCTAPIRequestDTO } from "../dto/requestDTO";
import type { DotplotRegion } from "./request";
export type { DotplotRegion } from "./request";
import {
  ConversionJobResponseDTO,
  ConversionToolchainStatusResponseDTO,
  CurrentSignalRangeResponseDTO,
  FastaLinkResponseDTO,
  NameMappingResponseDTO,
  TracksPrecomputeStatusResponseDTO,
  TrackCompatibilityReportResponseDTO,
  FileEntryResponseDTO,
  MatrixSourceResolutionResponseDTO,
  TrackFeatureContextResponseDTO,
  TrackFeatureSearchResponseDTO,
  TrackPrecomputeCacheProbeResponseDTO,
  TrackQueryResponseDTO,
  TrackSummaryResponseDTO,
  WorkerSchedulerDiagnosticsResponseDTO,
} from "../dto/responseDTO";
import type { OpenFileResponse } from "../netcommon";
import {
  parseSourceCapabilities,
  type SourceCapabilities,
} from "../SourceCapabilities";
import type { NetworkManager } from "../NetworkManager";
import {
  AlignmentDetailRequest,
  type AlignmentDetailOptions,
  GetAGPForAssemblyRequest,
  GetCurrentSignalRangeRequest,
  GetFastaForAssemblyRequest,
  GetFastaForSelectionRequest,
  GroupContigsIntoScaffoldRequest,
  LinkFASTARequest,
  ListAGPFilesRequest,
  ListCoolerFilesRequest,
  ListConvertibleMatrixFilesRequest,
  ListDirectoryRequest,
  ListFilesDetailedRequest,
  ListFASTAFilesRequest,
  ListFilesRequest,
  ResolveMatrixSourceRequest,
  DropAllCachesRequest,
  CleanupProcessedStorageRequest,
  type ProcessedStorageAction,
  LoadAGPRequest,
  CheckAGPRequest,
  MoveSelectionRangeRequest,
  OpenFileRequest,
  ReverseSelectionRangeRequest,
  UngroupContigsFromScaffoldRequest,
  type HiCTAPIRequest,
  SplitContigRequest,
  SplitContigAtBpRequest,
  MoveSelectionToDebrisRequest,
  GetVisualizationOptionsRequest,
  SetVisualizationOptionsRequest,
  SetViewportExpectedProfileRequest,
  StartBatchConversionJobsRequest,
  MatrixExportInfoRequest,
  StartConversionJobRequest,
  StartDotplotJobsRequest,
  ListDotplotJobsRequest,
  StopDotplotJobRequest,
  ListConversionJobsRequest,
  GetConversionJobRequest,
  GetConversionToolchainStatusRequest,
  SetDotplotAlignerPreferenceRequest,
  ConvertAssemblyToAgpRequest,
  ApplyJuiceboxAssemblyRequest,
  StopConversionJobRequest,
  RenameContigRequest,
  RenameScaffoldRequest,
  ExportNameMappingRequest,
  ImportNameMappingRequest,
  ReloadTilesRequest,
  GetSessionSnapshotRequest,
  SessionAutosaveRequest,
  type AutosaveDelete,
  type SessionAutosaveStatus,
  type SessionAutosaveList,
  RestoreSessionRequest,
  AttachSessionRequest,
  SessionAvailabilityRequest,
  CloseFileRequest,
  OpenProgressRequest,
  OpenSecondarySourceRequest,
  CloseSecondarySourceRequest,
  GetSecondarySourceStatusRequest,
  SetAssemblyInfoSourceRequest,
  ListTrackFilesRequest,
  OpenTrackRequest,
  OpenCoolerWeightsTrackRequest,
  ListExamplesRequest,
  StartExampleDownloadRequest,
  ExampleDownloadStatusRequest,
  CancelExampleDownloadRequest,
  StartFastaOnlyRequest,
  FastaOnlyStatusRequest,
  CancelFastaOnlyRequest,
  PrepareCoverageNormalizationRequest,
  CoverageNormalizationStatusRequest,
  ViewportWeightCoverageRequest,
  CancelCoverageNormalizationRequest,
  SelectNormalizationWeightsRequest,
  ProbeTrackCompatibilityRequest,
  ListTracksRequest,
  UpdateTrackRequest,
  RemoveTrackRequest,
  ReorderTrackRequest,
  QueryTracks1DRequest,
  SearchTrackFeaturesRequest,
  GetTrackFeatureContextRequest,
  StartTracksPrecomputeRequest,
  GetTracksPrecomputeStatusRequest,
  ProbeTrackPrecomputeCacheRequest,
  GetWorkerDiagnosticsRequest,
  GetNativeProcessingStatusRequest,
  GetLauncherUpdateStatusRequest,
  GetServerStatisticsRequest,
  SetNativeProcessingEnabledRequest,
  GetRenderPipelineRequest,
  GetLayerRenderPipelineRequest,
  SetRenderPipelineRequest,
  ResetRenderPipelineRequest,
} from "./request";
import {
  ConversionJobResponse,
  ConversionToolchainStatusResponse,
  CurrentSignalRangeResponse,
  FastaLinkResponse,
  FileEntryResponse,
  MatrixSourceResolutionResponse,
  NameMappingResponse,
  TrackCompatibilityReportResponse,
  TrackFeatureContextResponse,
  TrackFeatureSearchResponse,
  TrackPrecomputeCacheProbeResponse,
  TracksPrecomputeStatusResponse,
  TrackQueryResponse,
  TrackSummaryResponse,
  WorkerSchedulerDiagnosticsResponse,
} from "./response";
import { toast } from "vue-sonner";
import { SequenceAnalysisRequest, type SequenceAnalysisEstimate, type SequenceAnalysisJob } from "./SequenceAnalysisRequest";
import { SourceRequest, type SourceCommand, type LayerHalf, type LayerComparisonMode } from "./request";
import { EstimateFastaDotplotRequest, SequenceOverlayRequest, type OverlayGenerationStatus, type SequenceOverlayOptions } from "./request";
import { ListDotplotResultsRequest, OpenDotplotResultRequest, ShowDotplotResultRequest,
  DeleteDotplotResultRequest, DownloadDotplotResultRequest } from "./request";
import { useSessionStore } from "@/app/stores/sessionStore";
import VisualizationOptions from "../../visualization/VisualizationOptions";
import { extractErrorMessage } from "./errorMessage";
import {
  parseLauncherUpdateStatus,
  type LauncherUpdateStatus,
} from "./launcherUpdateStatus";

export interface BackgroundJobOutput {
  displayName?: string;
  resultSetId?: string;
  displayMode?: "overlay" | "below" | "above" | "none" | null;
  mapFilename?: string | null;
  filename: string;
  action:
    | "open_map"
    | "download"
    | "open_tracks"
    | "open_blast_results"
    | "attach_overview"
    | "attach_identity"
    | "attach_dotplot"
    | "fasta_only"
    | "example";
  fastaFilename?: string | null;
  agpFilename?: string | null;
}
export interface BackgroundJob {
  id: string;
  kind: string;
  state: string;
  canCancel: boolean;
  progress: number | null;
  createdAtMs: number | null;
  startedAtMs: number | null;
  finishedAtMs: number | null;
  message: string | null;
  error: string | null;
  outputs: BackgroundJobOutput[];
  details?: {
    title?: string;
    completedBytes?: number;
    totalBytes?: number;
    currentFile?: string | null;
    warnings?: string[];
    exampleId?: string | null;
    conversionResources?: import("./response").ConversionJobResources;
  } | null;
}

export type AlignmentDetailSegment = {
  rowStart: number;
  rowEnd: number;
  columnStart: number;
  columnEnd: number;
  operation: "MATCH" | "SUBSTITUTION" | "INSERTION" | "DELETION" | "AMBIGUOUS";
  reverse: boolean;
  alignment: number;
};

export type AlignmentDetailResponse = {
  jobId: string;
  status: "submitted" | "running" | "finished" | "failed" | "cancelled";
  error?: string;
  result?: {
    coordinateSystem: "ASSEMBLY_BP" | "PADDED_SEQUENCE" | "VISIBLE_BP";
    segments: AlignmentDetailSegment[];
    alignmentCount: number;
    method?: string;
    aligner?: string;
    alignerSha256?: string;
    rowSha256?: string;
    columnSha256?: string;
    snapshot?: string;
    profile?: {
      name: string;
      kmer: number;
      window: number;
      chainScore: number;
      seeds: number;
      alignmentScore: number;
    };
    message?: string;
  };
};

export type SecondarySourceCompatibility = {
  sameResolutions: boolean;
  sameMatrixSizes: boolean;
  sharedReference?: boolean;
  exactMatch: boolean;
  primaryMaxBins: number;
  secondaryMaxBins: number;
  primaryResolutions: number[];
  secondaryResolutions: number[];
  primaryPixelResolutions: number[];
  secondaryPixelResolutions: number[];
  primaryBinsByResolution: number[];
  secondaryBinsByResolution: number[];
  mismatchedResolutionOrders: number[];
};

export type SourceLayerResponse = {
  id: string;
  kind: "HIC" | "DOTPLOT" | "MODDOTPLOT" | "COMPARISON";
  path: string | null;
  displayName: string;
  half: LayerHalf;
  assembly: boolean;
  version: number;
  contentVersion?: number;
  visualizationVersion?: number;
  capabilities?: ReturnType<typeof parseSourceCapabilities>;
  compatibility?: SecondarySourceCompatibility;
  comparison?: { a: string; b: string; mode: LayerComparisonMode };
  resultSetId?: string;
  generation?: OverlayGenerationStatus;
  pipelineMode?: "STANDARD" | "CUSTOM";
  error?: string;
};

export type SecondarySourceStatusResponse = {
  assemblyInfo?: AssemblyInfo;
  capabilities?: SourceCapabilities;
  attached: boolean;
  filename: string;
  assemblySource: "PRIMARY" | "SECONDARY";
  requiresConfirmation: boolean;
  requestedFilename?: string;
  warnings: string[];
  compatibility?: SecondarySourceCompatibility;
  sequenceAnalysis?: {
    kind: string;
    minimumIdentity: number;
    scoreScale: number;
    scoreUnit: string;
  };
};

export type NativeProcessingStatusResponse = {
  requested: boolean;
  enabled: boolean;
  available: boolean;
  version: string;
  source: string;
  reason: string;
  lastFailure: string;
  nativeSessionActive?: boolean;
  nativeOperationCount?: number;
  nativeFailedOperationCount?: number;
  nativeHdf5BackendAvailable?: boolean;
};

export type ServerEndpointStatisticsResponse = {
  path: string;
  totalRequests: number;
  requestsPerSecondLast10s: number;
  requestsPerSecondLast60s: number;
};

export type ServerStatisticsResponse = {
  timestampMs: number;
  startedMs: number;
  uptimeSeconds: number;
  totalRequests: number;
  inFlightRequests: number;
  meanRequestsPerSecond: number;
  requestsPerSecondLast10s: number;
  requestsPerSecondLast60s: number;
  heapUsedBytes: number;
  heapCommittedBytes: number;
  heapMaxBytes: number;
  nonHeapUsedBytes: number;
  availableProcessors: number;
  liveThreads: number;
  daemonThreads: number;
  peakThreads: number;
  endpoints: ServerEndpointStatisticsResponse[];
  nativeProcessing: NativeProcessingStatusResponse;
};

import { shallowReactive } from "vue";
import {
  UnscaffoldAllRequest,
  AssemblyHistoryRequest,
  RestoreAssemblyHistoryRequest,
} from "./request";
export type HistorySummary = {
  session: string;
  revision: number;
  currentId: number;
  position: number;
  size: number;
  canUndo: boolean;
  canRedo: boolean;
};
export type HistoryPage = {
  summary: HistorySummary | null;
  offset: number;
  entries: { id: number; label: string; timestamp: string }[];
};
const assemblyMutationPaths = new Set([
  "/reverse_selection_range",
  "/move_selection_range",
  "/split_contig_at_bin",
  "/split_contig_at_bp",
  "/unscaffold_all",
  "/group_contigs_into_scaffold",
  "/ungroup_contigs_from_scaffold",
  "/move_selection_to_debris",
  "/load_agp",
  "/apply_juicebox_assembly",
  "/names/contig",
  "/names/scaffold",
  "/names/import",
]);
const assemblySessionPaths = new Set([
  "/open",
  "/close",
  "/secondary/open",
  "/secondary/close",
  "/secondary/set_assembly_source",
  "/sequence/overlays/open",
  "/sequence/overlays/show",
  "/sequence/overlays/delete",
  "/session/restore",
]);

export interface AttachedSession {
  filename: string;
  fastaFilename: string;
  response: OpenFileResponse;
  workspaceState?: WorkspaceState;
  /** Present on restore and attach: status of the attached overlay source. */
  secondarySource?: Record<string, unknown>;
  assemblySource?: "PRIMARY" | "SECONDARY";
  /** Present only on restore: the saved processing graph, visualization options and track definitions. */
  renderPipeline?: Record<string, unknown>;
  visualizationOptions?: Record<string, unknown>;
  tracks?: Record<string, unknown>[];
  nameOverrideWarning?: string;
}

export type NormalizationSource = "PRIMARY" | "SECONDARY";
export type NormalizationWeightMode = "FILE" | "SQRT_COVERAGE";

/** State of the square-root coverage preparation job and of the weights tiles use. */
export type CoverageNormalizationStatus = {
  state: "IDLE" | "RUNNING" | "READY" | "FAILED" | "CANCELLED";
  progress: number;
  message: string;
  algorithm: string;
  error: string | null;
  source: NormalizationSource;
  jobId: number;
  /** All resolutions of this source have coverage vectors. */
  prepared: boolean;
  mode: NormalizationWeightMode;
  estimatedBytes: number;
};

/** One example dataset of the catalog, as the server sends it. Text is shown as text, never as markup. */
export type ExampleFile = {
  id: string;
  role: string;
  format: string;
  url: string;
  filename: string;
  required: boolean;
  bytes?: number;
  sha256?: string;
  description?: string;
};
export type ExampleEntry = {
  id: string;
  sectionId: string;
  title: string;
  description: string;
  organism?: string;
  tags?: string[];
  publications: {
    title: string;
    citation: string;
    url: string;
    doi?: string;
    kind?: string;
  }[];
  files: ExampleFile[];
  attribution: {
    provider: string;
    url: string;
    termsUrl: string;
    acknowledgement: string;
    licenseName?: string;
    licenseUrl?: string;
    restrictions?: string;
  };
  openingRecipe: {
    quickStart?: boolean;
    fastaPreparation?: {
      filename: string;
      sha256: string;
      records: Array<{ source: string; target: string; length: number }>;
    };
    matrix?: string;
    fasta?: string;
    agp?: string;
    assembly?: string;
    tracks?: string[];
    referenceId?: string;
  };
  provenance?: { reviewStatus?: string; retrieved?: string; origin?: string };
  source: string;
  bundled: boolean;
  /** The manifest and every required file are on the server. */
  downloaded?: boolean;
  /** Cached file names from the current manifest, including prepared references. */
  downloadedFiles?: string[];
};
export type ExamplesCatalogResponse = {
  sections: {
    id: string;
    title: string;
    description?: string;
    order?: number;
  }[];
  examples: ExampleEntry[];
  problems: { source: string; pointer: string; message: string }[];
};
export type ExampleDownloadStatus = {
  jobId?: string | null;
  state: "IDLE" | "RUNNING" | "READY" | "FAILED" | "CANCELLED";
  exampleId: string | null;
  progress: number;
  message: string;
  error: string | null;
  downloadedBytes: number;
  totalBytes: number;
  currentFile: string | null;
  files: string[];
  skippedOptional: string[];
  allRequiredPresent: boolean;
  certificateFailure?: {
    trustMode: ExampleTlsTrust;
    sha256Pinned: boolean;
    allFilesPinned: boolean;
  } | null;
};

/** State of the job that builds an assembly from a FASTA file alone. */
export type FastaOnlyStatus = {
  state: "IDLE" | "RUNNING" | "READY" | "FAILED" | "CANCELLED";
  progress: number;
  message: string;
  error: string | null;
  /** Paths relative to the server data folder. */
  outputFilename: string | null;
  agpFilename: string | null;
  fastaFilename: string | null;
  contigCount: number;
  totalBases: number;
  warnings: string[];
  reused: boolean;
};

const quietStatusPrefixes = ["/normalization/", "/fasta_only/", "/examples/"];
const quietStatusPath = (path: string): boolean =>
  quietStatusPrefixes.some((prefix) => path.startsWith(prefix));

const journalResetPaths = new Set([
  "/secondary/open",
  "/secondary/close",
  "/secondary/set_assembly_source",
  "/sequence/overlays/open",
  "/sequence/overlays/show",
  "/sequence/overlays/delete",
]);

export type DotplotDisplayMode = "overlay" | "above" | "below";
export type DotplotResult = {
  id: string;
  kind: "dotplot" | "moddotplot";
  name: string;
  settingsSummary: string;
  file: string;
  downloadFilename: string;
  sizeBytes: number;
  resolutions: number[];
  shown: boolean;
  displayMode: DotplotDisplayMode;
  regions: DotplotRegion[];
  layerId?: string | null;
};
export type DotplotResultMutation = Pick<DotplotResult, "id" | "kind" | "shown" | "displayMode"> & {
  layer?: SourceLayerResponse | null;
  secondarySource?: SecondarySourceStatusResponse;
};

export type ProcessedStorageCategory = "cache" | "coverage" | "maps" | "dotplots" | "scratch" | "sequence" | "metadata" | "other";

export type ProcessedStorageFile = {
  id: string;
  path: string;
  category: ProcessedStorageCategory;
  bytes: number;
  modifiedAtMs: number;
  action: ProcessedStorageAction | null;
  protectedReason: string | null;
};

export type ProcessedStorage = {
  roots: string[];
  files: ProcessedStorageFile[];
  jobsActive: boolean;
  oldDays: number;
  unreadable: number;
};

export type ProcessedStorageCleanup = {
  deleted: number;
  bytes: number;
  changedOrMissing: number;
  skipped: { path: string; reason: string }[];
};

class RequestManager {
  private workspaceVersion?: { session: string; revision: number };
  private pendingSessionClose?: Promise<void>;
  public renderPipelineRevision = 0;
  public lastRenderPipelineConfig?: Readonly<Record<string, unknown>>;
  private readonly sequenceState = shallowReactive({
    revision: 0,
    linked: false,
  });
  private readonly sequenceListeners = new Set<() => void>();
  /** Advances whenever sequence content or its linkage may have changed. */
  public get sequenceRevision(): number {
    return this.sequenceState.revision;
  }
  /** Whether a FASTA file is linked. Changing it notifies sequence views. */
  public get hasLinkedFasta(): boolean {
    return this.sequenceState.linked;
  }
  public set hasLinkedFasta(value: boolean) {
    if (this.sequenceState.linked === value) return;
    this.sequenceState.linked = value;
    this.bumpSequenceRevision();
  }
  /** The one place that invalidates sequence caches and asks sequence views to repaint. */
  public bumpSequenceRevision(): void {
    this.sequenceState.revision++;
    for (const listener of [...this.sequenceListeners]) {
      try {
        listener();
      } catch (error) {
        console.debug("Sequence listener failed", error);
      }
    }
  }
  public onSequenceChange(listener: () => void): () => void {
    this.sequenceListeners.add(listener);
    return () => this.sequenceListeners.delete(listener);
  }
  public sourceCapabilities: Partial<
    Record<"PRIMARY" | "SECONDARY", SourceCapabilities>
  > = {};
  private readonly sequenceViewState = shallowReactive({ readOnly: false });
  public get sequenceViewReadOnly(): boolean {
    return this.sequenceViewState.readOnly;
  }
  public set sequenceViewReadOnly(value: boolean) {
    this.sequenceViewState.readOnly = value;
  }
  public readonly history = shallowReactive({
    summary: null as HistorySummary | null,
    applied: null as HistorySummary | null,
    busy: 0,
  });

  /** Journal state of the last open, restore or completed save. Null while unknown, for example after Attach. */
  private assemblySavedMark: { session: string; currentId: number; position?: number } | null =
    null;

  /**
   * Records a journal state as the saved baseline. Defaults to the latest known state, so call it with the
   * state captured at the moment of a save rather than after later awaits.
   */
  public markAssemblySaved(
    state: (Pick<HistorySummary, "session" | "currentId"> & Partial<Pick<HistorySummary, "position">>) | null = this.history
      .summary
  ): void {
    this.assemblySavedMark = state
      ? { session: state.session, currentId: state.currentId, position: state.position }
      : null;
  }

  /** True when the assembly differs from the last opened or saved state. Undoing back to it counts as clean. */
  public hasUnsavedAssemblyEdits(): boolean {
    const summary = this.history.summary;
    if (!summary) return false;
    const mark = this.assemblySavedMark;
    if (!mark) return summary.position > 0;
    return (
      mark.session !== summary.session || mark.currentId !== summary.currentId
    );
  }

  public getUnsavedAssemblyEditCount(): number {
    if (!this.hasUnsavedAssemblyEdits()) return 0;
    const summary = this.history.summary;
    const saved = this.assemblySavedMark;
    return Math.max(1, Math.abs((summary?.position ?? 0) - (saved?.session === summary?.session ? saved?.position ?? 0 : 0)));
  }

  public async getAssemblyHistory(offset?: number): Promise<HistoryPage> {
    const response = await this.sendRequest(
      new AssemblyHistoryRequest({ offset, limit: 100 })
    );
    return response.data as HistoryPage;
  }

  public async refreshDisplayedAssembly(onlyIfChanged = false): Promise<boolean> {
    const { summary } = await this.getAssemblyHistory();
    if (!summary) throw new Error("No assembly is open.");
    const applied = this.history.applied;
    if (onlyIfChanged && summary.session === applied?.session && summary.revision === applied.revision) {
      return false;
    }
    if (this.history.busy) throw new Error("Wait for the current assembly edit to finish, then try again.");
    await this.restoreAssemblyHistory("restore", summary.currentId);
    return true;
  }

  public async restoreAssemblyHistory(
    action: "undo" | "redo" | "restore",
    id?: number
  ): Promise<void> {
    const summary = this.history.summary;
    if (!summary || this.history.busy) return;
    const response = await this.sendRequest(
      new RestoreAssemblyHistoryRequest({
        session: summary.session,
        revision: summary.revision,
        action,
        id,
        assemblyFormat: "compact-v1",
      })
    );
    const assembly = new AssemblyInfoDTO(
      this.normalizeAssemblyInfo(response.data)
    ).toEntity();
    const manager = this.networkManager.mapManager;
    if (!manager) return;
    manager.deactivateTranslocation();
    manager.viewAndLayersManager.currentViewState.activeTool = undefined;
    manager.eventManager.applyAssemblyInfo(assembly, action === "restore" ? "clear" : action);
    manager.reloadVisuals();
  }

  constructor(public readonly networkManager: NetworkManager) {}

  private notifyInboundPayload(payload: unknown): void {
    if (!payload || typeof payload !== "object") {
      return;
    }
    const json = payload as Record<string, unknown>;
    if (typeof json.info === "string" && json.info.trim().length > 0) {
      toast.success(json.info);
    }
    if (typeof json.message === "string" && json.message.trim().length > 0) {
      toast.message(json.message);
    }
    if (typeof json.warning === "string" && json.warning.trim().length > 0) {
      toast.message(json.warning, {
        style: {
          "background-color": "lightyellow",
          color: "black",
        },
      });
    }
  }

  private normalizeAssemblyInfo(
    json: Record<string, unknown>
  ): Record<string, unknown> {
    const assemblyInfo = json["assemblyInfo"] as
      | Record<string, unknown>
      | undefined;
    return assemblyInfo ?? json;
  }

  private parseSecondarySourceStatus(
    json: Record<string, unknown>
  ): SecondarySourceStatusResponse {
    if (typeof json.error === "string" && json.error.trim().length > 0) {
      throw new Error(json.error);
    }
    const compatibilityRaw =
      (json.compatibility as Record<string, unknown> | undefined) ?? undefined;
    const compatibility: SecondarySourceCompatibility | undefined =
      compatibilityRaw
        ? {
            sameResolutions: Boolean(compatibilityRaw.sameResolutions ?? false),
            sameMatrixSizes: Boolean(compatibilityRaw.sameMatrixSizes ?? false),
            sharedReference: Boolean(compatibilityRaw.sharedReference ?? false),
            exactMatch: Boolean(compatibilityRaw.exactMatch ?? false),
            primaryMaxBins: Number(compatibilityRaw.primaryMaxBins ?? 0),
            secondaryMaxBins: Number(compatibilityRaw.secondaryMaxBins ?? 0),
            primaryResolutions: Array.isArray(
              compatibilityRaw.primaryResolutions
            )
              ? (compatibilityRaw.primaryResolutions as unknown[]).map(
                  (value) => Number(value ?? 0)
                )
              : [],
            secondaryResolutions: Array.isArray(
              compatibilityRaw.secondaryResolutions
            )
              ? (compatibilityRaw.secondaryResolutions as unknown[]).map(
                  (value) => Number(value ?? 0)
                )
              : [],
            primaryPixelResolutions: Array.isArray(
              compatibilityRaw.primaryPixelResolutions
            )
              ? (compatibilityRaw.primaryPixelResolutions as unknown[]).map(
                  (value) => Number(value ?? 0)
                )
              : [],
            secondaryPixelResolutions: Array.isArray(
              compatibilityRaw.secondaryPixelResolutions
            )
              ? (compatibilityRaw.secondaryPixelResolutions as unknown[]).map(
                  (value) => Number(value ?? 0)
                )
              : [],
            primaryBinsByResolution: Array.isArray(
              compatibilityRaw.primaryBinsByResolution
            )
              ? (compatibilityRaw.primaryBinsByResolution as unknown[]).map(
                  (value) => Number(value ?? 0)
                )
              : [],
            secondaryBinsByResolution: Array.isArray(
              compatibilityRaw.secondaryBinsByResolution
            )
              ? (compatibilityRaw.secondaryBinsByResolution as unknown[]).map(
                  (value) => Number(value ?? 0)
                )
              : [],
            mismatchedResolutionOrders: Array.isArray(
              compatibilityRaw.mismatchedResolutionOrders
            )
              ? (compatibilityRaw.mismatchedResolutionOrders as unknown[]).map(
                  (value) => Number(value ?? 0)
                )
              : [],
          }
        : undefined;
    return {
      attached: Boolean(json.attached ?? false),
      filename: String(json.filename ?? ""),
      assemblySource:
        String(json.assemblySource ?? "PRIMARY").toUpperCase() === "SECONDARY"
          ? "SECONDARY"
          : "PRIMARY",
      requiresConfirmation: Boolean(json.requiresConfirmation ?? false),
      requestedFilename:
        typeof json.requestedFilename === "string"
          ? json.requestedFilename
          : undefined,
      warnings: Array.isArray(json.warnings)
        ? (json.warnings as unknown[]).map((value) => String(value))
        : [],
      compatibility,
      assemblyInfo: json.assemblyInfo
        ? new AssemblyInfoDTO(
            json.assemblyInfo as Record<string, unknown>
          ).toEntity()
        : undefined,
      capabilities: parseSourceCapabilities(json.capabilities),
      sequenceAnalysis: json.sequenceAnalysis
        ? {
            kind: String(
              (json.sequenceAnalysis as Record<string, unknown>).kind ?? ""
            ),
            minimumIdentity: Number(
              (json.sequenceAnalysis as Record<string, unknown>)
                .minimumIdentity ?? 80
            ),
            scoreScale: Number(
              (json.sequenceAnalysis as Record<string, unknown>).scoreScale ??
                10000
            ),
            scoreUnit: String(
              (json.sequenceAnalysis as Record<string, unknown>).scoreUnit ?? ""
            ),
          }
        : undefined,
    };
  }

  private parseNativeProcessingStatus(
    json: Record<string, unknown>
  ): NativeProcessingStatusResponse {
    return {
      requested: Boolean(json.requested ?? false),
      enabled: Boolean(json.enabled ?? false),
      available: Boolean(json.available ?? false),
      version: String(json.version ?? "unknown"),
      source: String(json.source ?? ""),
      reason: String(json.reason ?? ""),
      lastFailure: String(json.lastFailure ?? ""),
      nativeSessionActive: Boolean(json.nativeSessionActive ?? false),
      nativeOperationCount: Number(json.nativeOperationCount ?? 0),
      nativeFailedOperationCount: Number(json.nativeFailedOperationCount ?? 0),
      nativeHdf5BackendAvailable: Boolean(
        json.nativeHdf5BackendAvailable ?? false
      ),
    };
  }

  private parseServerStatistics(
    json: Record<string, unknown>
  ): ServerStatisticsResponse {
    const endpointsRaw = Array.isArray(json.endpoints)
      ? (json.endpoints as Record<string, unknown>[])
      : [];
    const nativeProcessingRaw =
      (json.nativeProcessing as Record<string, unknown> | undefined) ?? {};
    return {
      timestampMs: Number(json.timestampMs ?? 0),
      startedMs: Number(json.startedMs ?? 0),
      uptimeSeconds: Number(json.uptimeSeconds ?? 0),
      totalRequests: Number(json.totalRequests ?? 0),
      inFlightRequests: Number(json.inFlightRequests ?? 0),
      meanRequestsPerSecond: Number(json.meanRequestsPerSecond ?? 0),
      requestsPerSecondLast10s: Number(json.requestsPerSecondLast10s ?? 0),
      requestsPerSecondLast60s: Number(json.requestsPerSecondLast60s ?? 0),
      heapUsedBytes: Number(json.heapUsedBytes ?? 0),
      heapCommittedBytes: Number(json.heapCommittedBytes ?? 0),
      heapMaxBytes: Number(json.heapMaxBytes ?? 0),
      nonHeapUsedBytes: Number(json.nonHeapUsedBytes ?? 0),
      availableProcessors: Number(json.availableProcessors ?? 0),
      liveThreads: Number(json.liveThreads ?? 0),
      daemonThreads: Number(json.daemonThreads ?? 0),
      peakThreads: Number(json.peakThreads ?? 0),
      endpoints: endpointsRaw.map((endpoint) => ({
        path: String(endpoint.path ?? ""),
        totalRequests: Number(endpoint.totalRequests ?? 0),
        requestsPerSecondLast10s: Number(
          endpoint.requestsPerSecondLast10s ?? 0
        ),
        requestsPerSecondLast60s: Number(
          endpoint.requestsPerSecondLast60s ?? 0
        ),
      })),
      nativeProcessing: this.parseNativeProcessingStatus(nativeProcessingRaw),
    };
  }

  public async retrieveRemoteBlast(
    settings: RemoteBlastRetrievalSettings
  ): Promise<AxiosResponse> {
    return this.sendRequest(new RemoteBlastRetrievalRequest(settings));
  }

  public async sendRequest(
    request: HiCTAPIRequest,
    axiosConfig?: AxiosRequestConfig,
    address = this.networkManager.host
  ): Promise<AxiosResponse> {
    if (
      this.pendingSessionClose &&
      ((assemblySessionPaths.has(request.requestPath) &&
        request.requestPath !== "/close") ||
        request.requestPath === "/attach" ||
        request.requestPath === "/session/availability")
    ) {
      await this.pendingSessionClose.catch(() => undefined);
    }
    const host = address.replace(/\/+$/, "");
    const path = request.requestPath.replace(/^\/+/, "");
    const mutation = assemblyMutationPaths.has(request.requestPath);
    if (
      this.sequenceViewReadOnly &&
      (mutation || request.requestPath === "/assembly/history/restore")
    ) {
      throw new Error("Return to the contact map before editing the assembly.");
    }
    const tracked =
      mutation ||
      assemblySessionPaths.has(request.requestPath) ||
      request.requestPath === "/assembly/history/restore";
    // Attaching or detaching a source starts a new journal. That is not an edit, so a clean
    // assembly must stay clean, while an edited one stays marked as unsaved.
    const keepCleanState =
      journalResetPaths.has(request.requestPath) &&
      !this.hasUnsavedAssemblyEdits();
    const summary = this.history.applied;
    const sequenceSnapshot =
      !(
        request instanceof SequenceAnalysisRequest &&
        request.options &&
        "searchTarget" in request.options &&
        request.options.searchTarget === "NCBI_REMOTE"
      ) &&
      request.requestPath.startsWith("/sequence/") &&
      (request.requestPath.endsWith("/jobs") ||
        request.requestPath === "/sequence/alignment_detail" ||
        request.requestPath === "/sequence/repeat_period");
    const historyHeaders =
      (mutation ||
        sequenceSnapshot ||
        request.requestPath === "/session/snapshot") &&
      summary
        ? {
            "X-HiCT-History-Session": summary.session,
            "X-HiCT-History-Revision": String(summary.revision),
          }
        : {};
    if (tracked) this.history.busy++;
    const mergedConfig: AxiosRequestConfig = {
      ...(axiosConfig ?? {}),
      headers: {
        Accept: "application/json",
        ...historyHeaders,
        ...((axiosConfig ?? {}).headers ?? {}),
      },
    };
    return Promise.resolve()
      .then(() =>
        mergedConfig.method === "GET"
          ? axios.get(`${host}/${path}`, mergedConfig)
          : axios.post(
              `${host}/${path}`,
              HiCTAPIRequestDTO.toDTOClass(request).toDTO(),
              mergedConfig
            )
      )
      .then((req) => {
        if (typeof req.data === "string") {
          try {
            req.data = JSON.parse(req.data);
          } catch (e) {
            throw new Error(
              `Invalid response from ${request.requestPath}: ${req.data.slice(
                0,
                200
              )}`
            );
          }
        }
        const header = req.headers["x-hict-history"];
        if (typeof header === "string") {
          const next = JSON.parse(header) as HistorySummary | null;
          const current = this.history.summary;
          if (
            !next ||
            !current ||
            next.session !== current.session ||
            next.revision > current.revision
          )
            this.history.summary = next;
          // Listing history may observe another client's edit. It must not advance
          // the coordinate guard until this client's assembly model is refreshed.
          if (
            (tracked && req.data?.requiresMissingComponentsChoice !== true) ||
            request.requestPath === "/attach"
          )
            this.history.applied = next;
        }
        if (keepCleanState) this.markAssemblySaved();
        // Job status answers carry a progress message of their own. The dialogs that poll them show it
        // where it belongs, so it must not also appear as a toast on every poll.
        if (!quietStatusPath(request.requestPath))
          this.notifyInboundPayload(req.data);
        return req;
      })
      .catch((err) => {
        // A failed/conflicting command can leave another client's newer journal.
        if (tracked) void this.getAssemblyHistory().catch(() => undefined);
        if (axios.isAxiosError(err) && !err.response && !axios.isCancel(err)) {
          throw new Error(
            `Can't reach the HiCT server at ${host}. Start HiCT, or check the address in File → Join running session.`,
            { cause: err }
          );
        }
        throw err;
      })
      .finally(() => {
        if (tracked) this.history.busy--;
      });
  }

  public async openFile(
    filename: string,
    fastaFilename: string | undefined
  ): Promise<OpenFileResponse> {
    return this.sendRequest(
      new OpenFileRequest({ filename: filename, fastaFilename: fastaFilename })
    )
      .then((response) => response.data)
      .then((json) => {
        this.workspaceVersion = json.workspaceVersion;
        this.hasLinkedFasta = false;
        this.bumpSequenceRevision();
        this.markAssemblySaved();
        const response = new OpenFileResponseDTO(json).toEntity();
        this.resetNormalization("PRIMARY");
        this.resetNormalization("SECONDARY");
        this.sourceCapabilities = { PRIMARY: response.capabilities };
        this.lastRenderPipelineConfig = undefined;
        return response;
      });
  }

  public async getOpenProgress(): Promise<{ stage: string; progress: number }> {
    return this.sendRequest(new OpenProgressRequest())
      .then((response) => response.data)
      .then((json) => {
        return {
          stage: String((json as Record<string, unknown>)?.stage ?? "unknown"),
          progress: Number((json as Record<string, unknown>)?.progress ?? 0),
        };
      });
  }

  /** Keeps the "open files" display in step with every attach/detach, whichever dialog caused it. */
  private publishSecondarySourceStatus(
    status: SecondarySourceStatusResponse,
    replaced = false
  ): SecondarySourceStatusResponse {
    if (!status.requiresConfirmation) {
      const session = useSessionStore();
      const filename = status.attached ? status.filename : "";
      if (replaced || session.secondaryMapFilename !== filename)
        this.resetNormalization("SECONDARY");
      this.sourceCapabilities = {
        ...this.sourceCapabilities,
        SECONDARY: status.attached ? status.capabilities : undefined,
      };
      session.setSecondaryMapFilename(filename);
    }
    return status;
  }

  /** Capture server state for a portable session without advancing displayed coordinates. */
  public async getSessionSnapshot(
    verifyAssemblyRoundTrip = false,
    fingerprintFiles = false,
    verifyTrackDefinitions = false,
    fullFingerprints = false
  ): Promise<Record<string, unknown>> {
    if (!this.history.applied)
      throw new Error(
        "Attach to the current assembly before saving a session."
      );
    const response = await this.sendRequest(
      new GetSessionSnapshotRequest(
        verifyAssemblyRoundTrip,
        fingerprintFiles,
        verifyTrackDefinitions,
        fullFingerprints
      )
    );
    const snapshot = response.data as Record<string, unknown>;
    if (snapshot.snapshotVersion !== 1 && snapshot.snapshotVersion !== 2)
      throw new Error("Unsupported server session snapshot version");
    if (verifyAssemblyRoundTrip && snapshot.assemblyVerified !== true)
      throw new Error("Server did not verify assembly reconstruction");
    if (fingerprintFiles && snapshot.filesFingerprinted !== true)
      throw new Error("Server did not fingerprint session resources");
    if (verifyTrackDefinitions && snapshot.tracksVerified !== true)
      throw new Error("Server did not verify session track definitions");
    return snapshot;
  }

  public async getSecondarySourceStatus(): Promise<SecondarySourceStatusResponse> {
    return this.sendRequest(new GetSecondarySourceStatusRequest())
      .then((response) => response.data as Record<string, unknown>)
      .then((json) => this.parseSecondarySourceStatus(json))
      .then((status) => this.publishSecondarySourceStatus(status));
  }

  public async openSecondarySource(
    filename: string,
    allowMismatch = false
  ): Promise<SecondarySourceStatusResponse> {
    return this.sendRequest(
      new OpenSecondarySourceRequest({ filename, allowMismatch })
    )
      .then((response) => response.data as Record<string, unknown>)
      .then((json) => this.parseSecondarySourceStatus(json))
      .then((status) => this.publishSecondarySourceStatus(status, true));
  }

  public async closeSecondarySource(): Promise<SecondarySourceStatusResponse> {
    return this.sendRequest(new CloseSecondarySourceRequest())
      .then((response) => response.data as Record<string, unknown>)
      .then((json) => this.parseSecondarySourceStatus(json))
      .then((status) => this.publishSecondarySourceStatus(status, true));
  }

  public async listDotplotResults(): Promise<DotplotResult[]> {
    const { data } = await this.sendRequest(new ListDotplotResultsRequest());
    return data.map((result: DotplotResult) => ({ ...result, regions: result.regions.map(decodeDotplotRegion) }));
  }

  private async mutateDotplotResult(
    request: OpenDotplotResultRequest | ShowDotplotResultRequest | DeleteDotplotResultRequest
  ): Promise<DotplotResultMutation> {
    const { data } = await this.sendRequest(request);
    const secondarySource = data.secondarySource
      ? this.publishSecondarySourceStatus(this.parseSecondarySourceStatus(data.secondarySource), true)
      : undefined;
    return { ...data, secondarySource };
  }

  public openDotplotResult(filename: string): Promise<DotplotResultMutation> {
    return this.mutateDotplotResult(new OpenDotplotResultRequest(filename));
  }

  public showDotplotResult(id: string, shown: boolean): Promise<DotplotResultMutation> {
    return this.mutateDotplotResult(new ShowDotplotResultRequest(id, shown));
  }

  public deleteDotplotResult(id: string): Promise<DotplotResultMutation> {
    return this.mutateDotplotResult(new DeleteDotplotResultRequest(id));
  }

  public downloadDotplotResult(id: string): Promise<Response> {
    const request = new DownloadDotplotResultRequest(id);
    const address = this.networkManager.host.replace(/\/+$/, "");
    const params = new URLSearchParams(HiCTAPIRequestDTO.toDTOClass(request).toDTO() as { id: string });
    return fetch(`${address}${request.requestPath}?${params}`);
  }

  public async setAssemblyInfoSource(
    assemblySource: "PRIMARY" | "SECONDARY"
  ): Promise<{
    assemblySource: "PRIMARY" | "SECONDARY";
    assemblyInfo: AssemblyInfo;
  }> {
    return this.sendRequest(
      new SetAssemblyInfoSourceRequest({ assemblySource })
    )
      .then((response) => response.data as Record<string, unknown>)
      .then((json) => ({
        assemblySource:
          String(json.assemblySource ?? "PRIMARY").toUpperCase() === "SECONDARY"
            ? "SECONDARY"
            : "PRIMARY",
        assemblyInfo: new AssemblyInfoDTO(
          (json.assemblyInfo ?? {}) as Record<string, unknown>
        ).toEntity(),
      }));
  }

  public closeFile(pendingOptions?: Promise<void>, discardAutosave = false): Promise<void> {
    const close = async () => {
      await pendingOptions?.catch(() => undefined);
      await this.sendRequest(new CloseFileRequest(discardAutosave));
      this.assemblySavedMark = null;
      this.resetNormalization("PRIMARY");
      this.resetNormalization("SECONDARY");
      this.sourceCapabilities = {};
      this.lastRenderPipelineConfig = undefined;
      this.workspaceVersion = undefined;
      this.hasLinkedFasta = false;
      this.bumpSequenceRevision();
    };
    this.pendingSessionClose ??= close().finally(() => {
      this.pendingSessionClose = undefined;
    });
    return this.pendingSessionClose;
  }

  public async canJoinSession(address?: string): Promise<boolean> {
    return (await this.getSessionAvailability(address)).available;
  }

  public async getSessionAvailability(address?: string): Promise<{ available: boolean; filename?: string }> {
    const reply = await this.sendRequest(
      new SessionAvailabilityRequest(), { method: "GET" }, address
    );
    const available = reply.data?.available === true;
    const filename = reply.data?.filename;
    return { available, filename: available && typeof filename === "string" ? filename : undefined };
  }

  public async getContinuationStatus(): Promise<{
    session?: string; pendingEditCount?: number; savedCurrentId?: number; savedPosition?: number;
    unsavedFigures?: boolean; recoveredEdits?: number; clientState?: { figureSnapshots?: unknown };
  }> {
    const host = this.networkManager.host.replace(/\/+$/, "");
    const response = await axios.get(`${host}/launcher/session`, { params: { saveDetails: 1 } });
    return response.data;
  }

  public async attachSession(address?: string): Promise<AttachedSession> {
    return this.sendRequest(new AttachSessionRequest(), undefined, address)
      .then((response) => response.data as Record<string, unknown>)
      .then((json) => this.adoptSessionPayload(json));
  }

  /**
   * Replaces the live server session with a saved v3 snapshot. The server prepares
   * every resource first, so a rejected snapshot leaves the current session usable.
   */
  public async restoreSession(
    document: Record<string, unknown>
  ): Promise<AttachedSession> {
    // The caller reports one actionable message, so the generic request toast is off.
    return this.sendRequest(new RestoreSessionRequest(document))
      .then((response) => response.data as Record<string, unknown>)
      .then((json) => {
        // The restored assembly is the saved one, so it starts clean.
        this.markAssemblySaved();
        return this.adoptSessionPayload(json);
      });
  }

  private adoptSessionPayload(json: Record<string, unknown>): AttachedSession {
    if (json && typeof json === "object" && "error" in json) {
      throw new Error(String((json as Record<string, unknown>).error));
    }
    const filename = (json["filename"] as string) ?? "";
    this.workspaceVersion =
      json.workspaceVersion as typeof this.workspaceVersion;
    const fastaFilename = (json["fastaFilename"] as string) ?? "";
    this.hasLinkedFasta = Boolean(fastaFilename);
    this.bumpSequenceRevision();
    const response = new OpenFileResponseDTO(
      json["openFileResponse"] as Record<string, unknown>
    ).toEntity();
    this.resetNormalization("PRIMARY");
    this.resetNormalization("SECONDARY");
    this.sourceCapabilities = { PRIMARY: response.capabilities };
    this.lastRenderPipelineConfig = json.renderPipeline as
      | Record<string, unknown>
      | undefined;
    return {
      filename,
      fastaFilename,
      response,
      workspaceState: json.workspaceState as WorkspaceState | undefined,
      secondarySource: json.secondarySource as
        | Record<string, unknown>
        | undefined,
      assemblySource: json.assemblySource as
        | "PRIMARY"
        | "SECONDARY"
        | undefined,
      renderPipeline: json.renderPipeline as
        | Record<string, unknown>
        | undefined,
      visualizationOptions: json.visualizationOptions as
        | Record<string, unknown>
        | undefined,
      tracks: json.tracks as Record<string, unknown>[] | undefined,
      nameOverrideWarning: typeof json.nameOverrideWarning === "string"
        ? json.nameOverrideWarning : undefined,
    };
  }

  public async getSignalRanges(
    tileVersion: number
  ): Promise<CurrentSignalRangeResponse> {
    return this.sendRequest(
      new GetCurrentSignalRangeRequest({ tileVersion: tileVersion })
    )
      .then((response) => response.data)
      .then((json) => new CurrentSignalRangeResponseDTO(json).toEntity());
  }

  public async saveWorkspaceState(
    filename: string,
    state: WorkspaceState
  ): Promise<void> {
    const host = this.networkManager.host.replace(/\/+$/, "");
    const expectedVersion = this.workspaceVersion;
    if (!expectedVersion)
      throw new Error(
        "Attach to a compatible server before saving workspace settings."
      );
    const response = await axios.post(`${host}/workspace/state`, {
      filename,
      state,
      expectedVersion,
    });
    // A delayed save from the previous map must not replace an Open/Attach token.
    if (this.workspaceVersion === expectedVersion)
      this.workspaceVersion = response.data.workspaceVersion;
  }

  public async storeSessionClientState(
    version: Pick<HistorySummary, "session" | "revision">,
    state: Record<string, unknown>,
    unsavedFigures: boolean
  ): Promise<void> {
    await this.sendRequest(new SessionAutosaveRequest({
      action: "client-state", session: version.session, revision: version.revision, state, unsavedFigures,
    }));
  }

  public async acknowledgeSessionSave(
    version: Pick<HistorySummary, "session" | "revision">,
    figuresSaved: boolean, map: string, savedAt: string,
    workspaceVersion?: { session: string; revision: number }
  ): Promise<void> {
    await this.sendRequest(new SessionAutosaveRequest({
      action: "saved", session: version.session, revision: version.revision, figuresSaved, map, savedAt, workspaceVersion,
    }));
  }

  public async autosaveStatus(): Promise<SessionAutosaveStatus> {
    const host = this.networkManager.host.replace(/\/+$/, "");
    const request = new SessionAutosaveRequest({ action: "status" });
    return (await axios.get(`${host}${request.requestPath}`)).data;
  }

  public async listAutosaves(): Promise<SessionAutosaveList> {
    const host = this.networkManager.host.replace(/\/+$/, "");
    const request = new SessionAutosaveRequest({ action: "list" });
    return (await axios.get(`${host}${request.requestPath}`)).data;
  }

  public async readAutosave(file: string): Promise<Record<string, unknown>> {
    const host = this.networkManager.host.replace(/\/+$/, "");
    const request = new SessionAutosaveRequest({ action: "file", file });
    return (await axios.get(`${host}${request.requestPath}`, { params: { file } })).data;
  }

  public async deleteAutosaves(selection: AutosaveDelete): Promise<void> {
    await this.sendRequest(new SessionAutosaveRequest({ action: "delete", selection }));
  }

  public async showAutosaveInFolder(file: string): Promise<void> {
    await this.sendRequest(new SessionAutosaveRequest({ action: "show", file }));
  }

  public async listFiles(): Promise<string[]> {
    const response = await this.sendRequest(new ListFilesRequest());
    return response.data as string[];
  }

  public async listFilesDetailed(): Promise<FileEntryResponse[]> {
    return this.sendRequest(new ListFilesDetailedRequest())
      .then((response) => response.data as Record<string, unknown>[])
      .then((items) =>
        items.map((item) => new FileEntryResponseDTO(item).toEntity())
      );
  }

  public async listDirectory(directory = "", trackPicker?: boolean): Promise<FileEntryResponse[]> {
    return this.sendRequest(new ListDirectoryRequest({ directory, trackPicker }))
      .then((response) => response.data as Record<string, unknown>[])
      .then((items) =>
        items.map((item) => new FileEntryResponseDTO(item).toEntity())
      );
  }

  public async listCoolers(): Promise<string[]> {
    const response = await this.sendRequest(new ListCoolerFilesRequest());
    return response.data as string[];
  }

  public async listConvertibleMatrices(): Promise<string[]> {
    const response = await this.sendRequest(
      new ListConvertibleMatrixFilesRequest()
    );
    return response.data as string[];
  }

  public async listTrackFiles(): Promise<string[]> {
    const response = await this.sendRequest(new ListTrackFilesRequest());
    return response.data as string[];
  }

  public async resolveMatrixSource(
    filename: string,
    options: {
      readonly buildResolutionPyramid?: boolean;
      readonly balanceInputCoolers?: boolean;
    } = {}
  ): Promise<MatrixSourceResolutionResponse> {
    return this.sendRequest(
      new ResolveMatrixSourceRequest({ filename, ...options })
    )
      .then((response) => response.data)
      .then((json) => new MatrixSourceResolutionResponseDTO(json).toEntity());
  }

  public async dropAllCaches(): Promise<{
    status: string;
    matrixMetadataDeleted: number;
    trackCacheEntriesDeleted: number;
  }> {
    return this.sendRequest(new DropAllCachesRequest())
      .then((response) => response.data as Record<string, unknown>)
      .then((json) => ({
        status: String(json.status ?? "unknown"),
        matrixMetadataDeleted: Number(json.matrixMetadataDeleted ?? 0),
        trackCacheEntriesDeleted: Number(json.trackCacheEntriesDeleted ?? 0),
      }));
  }

  public async getProcessedStorage(): Promise<ProcessedStorage> {
    const response = await this.sendRequest(
      { requestPath: "/storage/processed" },
      { method: "GET" }
    );
    return response.data;
  }

  public async cleanupProcessedStorage(
    action: ProcessedStorageAction,
    ids: string[]
  ): Promise<ProcessedStorageCleanup> {
    const response = await this.sendRequest(new CleanupProcessedStorageRequest(action, ids));
    return response.data;
  }

  public async openTrack(
    filename: string,
    name?: string,
    color?: string,
    options?: { signal?: AbortSignal; checkCompatibility?: boolean }
  ): Promise<TrackSummaryResponse> {
    return this.sendRequest(
      new OpenTrackRequest({ filename, name, color, checkCompatibility: options?.checkCompatibility }),
      { signal: options?.signal }
    )
      .then((response) => response.data)
      .then((json) => new TrackSummaryResponseDTO(json).toEntity());
  }

  private readonly normalizationState = shallowReactive<
    Record<
      NormalizationSource,
      { mode: NormalizationWeightMode; revision: number }
    >
  >({
    PRIMARY: { mode: "FILE", revision: 0 },
    SECONDARY: { mode: "FILE", revision: 0 },
  });

  public getNormalizationWeightsMode(
    source: NormalizationSource
  ): NormalizationWeightMode {
    return this.normalizationState[source].mode;
  }

  public getNormalizationSourceRevision(source: NormalizationSource): number {
    return this.normalizationState[source].revision;
  }

  private resetNormalization(source: NormalizationSource): void {
    this.normalizationState[source] = {
      mode: "FILE",
      revision: this.getNormalizationSourceRevision(source) + 1,
    };
  }

  private noteNormalization(
    source: NormalizationSource,
    mode: NormalizationWeightMode,
    revision: number,
    receivedSource: NormalizationSource | undefined
  ): void {
    if ((receivedSource ?? "PRIMARY") !== source)
      throw new Error(
        "The server returned normalization for a different source."
      );
    const current = this.normalizationState[source];
    if (
      revision === current.revision &&
      (mode === "FILE" || mode === "SQRT_COVERAGE") &&
      current.mode !== mode
    )
      this.normalizationState[source] = { mode, revision };
  }

  public readonly backgroundResultDelivery = new BackgroundResultDelivery();
  private readonly localJobs = new Map<string, { job: BackgroundJob; cancel: () => void }>();

  public showLocalBackgroundJob(job: BackgroundJob, cancel: () => void): void {
    this.localJobs.set(job.id, { job, cancel });
    const finished = [...this.localJobs.values()].filter(({ job }) => job.finishedAtMs !== null);
    for (const entry of finished.slice(0, Math.max(0, finished.length - 20))) {
      this.localJobs.delete(entry.job.id);
    }
  }

  public async backgroundJobs(): Promise<BackgroundJob[]> {
    return this.sendRequest(new BackgroundJobsRequest(), {
      method: "GET",
    }).then((response) => {
      const jobs = [
        ...(response.data as BackgroundJob[]),
        ...Array.from(this.localJobs.values(), ({ job }) => job),
      ];
      void this.backgroundResultDelivery.process(jobs);
      return jobs;
    });
  }

  public async cancelBackgroundJob(id: string): Promise<void> {
    const local = this.localJobs.get(id);
    if (local) {
      local.cancel();
      return;
    }
    await this.sendRequest(new CancelBackgroundJobRequest(id));
  }

  public backgroundDownloadUrl(path: string): string {
    if (
      !/^\/(?:convert\/download\/[a-zA-Z0-9-]+|dotplot\/jobs\/[a-zA-Z0-9-]+\/download)$/.test(
        path
      )
    )
      throw new Error("Invalid job download path");
    return `${this.networkManager.host.replace(/\/+$/, "")}${path}`;
  }

  public async listExamples(): Promise<ExamplesCatalogResponse> {
    return this.sendRequest(new ListExamplesRequest()).then(
      (response) => response.data as ExamplesCatalogResponse
    );
  }

  public async startExampleDownload(
    exampleId: string,
    tlsTrust?: ExampleTlsTrust,
  ): Promise<ExampleDownloadStatus> {
    return this.sendRequest(
      new StartExampleDownloadRequest({ exampleId, tlsTrust })
    ).then((response) => response.data as ExampleDownloadStatus);
  }

  public async exampleDownloadStatus(): Promise<ExampleDownloadStatus> {
    return this.sendRequest(new ExampleDownloadStatusRequest()).then(
      (response) => response.data as ExampleDownloadStatus
    );
  }

  public async cancelExampleDownload(): Promise<ExampleDownloadStatus> {
    return this.sendRequest(new CancelExampleDownloadRequest()).then(
      (response) => response.data as ExampleDownloadStatus
    );
  }

  public async startFastaOnly(options: {
    fastaFilename: string;
    splitAtN: boolean;
    minNRun: number;
  }): Promise<FastaOnlyStatus> {
    return this.sendRequest(new StartFastaOnlyRequest(options)).then(
      (response) => response.data as FastaOnlyStatus
    );
  }

  public async fastaOnlyStatus(): Promise<FastaOnlyStatus> {
    return this.sendRequest(new FastaOnlyStatusRequest()).then(
      (response) => response.data as FastaOnlyStatus
    );
  }

  public async cancelFastaOnly(): Promise<FastaOnlyStatus> {
    return this.sendRequest(new CancelFastaOnlyRequest()).then(
      (response) => response.data as FastaOnlyStatus
    );
  }

  public async viewportWeightCoverage(
    request: ViewportWeightCoverageRequest,
    signal: AbortSignal
  ): Promise<{ bins: number; maskedBins: number } | undefined> {
    const response = await this.sendRequest(request, { signal });
    return response.status === 204 ? undefined : response.data;
  }

  private async requestNormalizationStatus(
    request: HiCTAPIRequest,
    source: NormalizationSource
  ): Promise<CoverageNormalizationStatus> {
    const revision = this.getNormalizationSourceRevision(source);
    const { data } = await this.sendRequest(request);
    const status = data as CoverageNormalizationStatus;
    this.noteNormalization(source, status.mode, revision, status.source);
    return status;
  }

  public async prepareCoverageNormalization(
    source: NormalizationSource = "PRIMARY"
  ): Promise<CoverageNormalizationStatus> {
    try {
      return await this.requestNormalizationStatus(
        new PrepareCoverageNormalizationRequest({ source }),
        source
      );
    } catch (error) {
      throw new Error(
        extractErrorMessage(error, "Coverage preparation request failed")
      );
    }
  }

  public coverageNormalizationStatus(
    source: NormalizationSource = "PRIMARY"
  ): Promise<CoverageNormalizationStatus> {
    return this.requestNormalizationStatus(
      new CoverageNormalizationStatusRequest({ source }),
      source
    );
  }

  public cancelCoverageNormalization(
    source: NormalizationSource = "PRIMARY"
  ): Promise<CoverageNormalizationStatus> {
    return this.requestNormalizationStatus(
      new CancelCoverageNormalizationRequest({ source }),
      source
    );
  }

  /** Selects vectors only for the source whose signal settings are being edited. */
  public async selectNormalizationWeights(
    mode: NormalizationWeightMode,
    source: NormalizationSource = "PRIMARY"
  ): Promise<{ mode: NormalizationWeightMode; version: number }> {
    const revision = this.getNormalizationSourceRevision(source);
    const { data } = await this.sendRequest(
      new SelectNormalizationWeightsRequest({ mode, source })
    );
    const result = data as {
      source: NormalizationSource;
      mode: NormalizationWeightMode;
      version: number;
    };
    this.noteNormalization(source, result.mode, revision, result.source);
    return result;
  }

  public async openCoolerWeightsTrack(
    name?: string,
    color?: string,
    source?: "PRIMARY" | "SECONDARY",
    mode?: NormalizationWeightMode
  ): Promise<TrackSummaryResponse> {
    return this.sendRequest(
      new OpenCoolerWeightsTrackRequest({ name, color, source, mode })
    )
      .then((response) => response.data)
      .then((json) => new TrackSummaryResponseDTO(json).toEntity());
  }

  public async probeTrackCompatibility(
    filename: string
  ): Promise<TrackCompatibilityReportResponse> {
    return this.sendRequest(new ProbeTrackCompatibilityRequest({ filename }))
      .then((response) => response.data)
      .then((json) => new TrackCompatibilityReportResponseDTO(json).toEntity());
  }

  public async listTracks(): Promise<TrackSummaryResponse[]> {
    return this.sendRequest(new ListTracksRequest())
      .then((response) => response.data as Record<string, unknown>[])
      .then((items) =>
        items.map((item) => new TrackSummaryResponseDTO(item).toEntity())
      );
  }

  public async updateTrack(
    trackId: string,
    options: {
      visible?: boolean;
      color?: string;
      name?: string;
      renderMode?: string;
      aggregationMode?: string;
      logScale?: boolean;
      rangeAuto?: boolean;
      rangeMin?: number;
      rangeMax?: number;
    }
  ): Promise<TrackSummaryResponse> {
    return this.sendRequest(
      new UpdateTrackRequest({
        trackId,
        visible: options.visible,
        color: options.color,
        name: options.name,
        renderMode: options.renderMode,
        aggregationMode: options.aggregationMode,
        logScale: options.logScale,
        rangeAuto: options.rangeAuto,
        rangeMin: options.rangeMin,
        rangeMax: options.rangeMax,
      })
    )
      .then((response) => response.data)
      .then((json) => new TrackSummaryResponseDTO(json).toEntity());
  }

  public async removeTrack(trackId: string, action?: "remove_with_undo" | "undo_remove"): Promise<void> {
    await this.sendRequest(new RemoveTrackRequest({ trackId, action }));
  }

  public async reorderTrack(
    trackId: string,
    targetIndex: number
  ): Promise<TrackSummaryResponse[]> {
    return this.sendRequest(new ReorderTrackRequest({ trackId, targetIndex }))
      .then((response) => response.data as Record<string, unknown>[])
      .then((items) =>
        items.map((item) => new TrackSummaryResponseDTO(item).toEntity())
      );
  }

  public async queryTracks1D(
    startPx: number,
    endPx: number,
    widthPx: number,
    bpResolution: number
  ): Promise<TrackQueryResponse> {
    const layers = this.networkManager.mapManager?.viewAndLayersManager;
    if (layers?.isSequenceScale && bpResolution === 1)
      return this.queryTracks1DByUnits({
        unit: "BP",
        start: startPx,
        end: endPx,
        widthPx,
        bpResolution: layers.getNativeResolutionDescriptor().bpResolution,
        sequenceScale: true,
      });
    return this.sendRequest(
      new QueryTracks1DRequest({
        unit: "PIXELS",
        startPx,
        endPx,
        widthPx,
        bpResolution,
      })
    )
      .then((response) => response.data)
      .then((json) => new TrackQueryResponseDTO(json).toEntity());
  }

  public async queryTracks1DByUnits(
    options: {
      unit: "PIXELS" | "BINS" | "BP";
      start: number;
      end: number;
      widthPx: number;
      bpResolution: number;
      sequenceScale?: boolean;
    },
    signal?: AbortSignal
  ): Promise<TrackQueryResponse> {
    const layers = this.networkManager.mapManager?.viewAndLayersManager;
    if (
      options.sequenceScale && layers?.isSequenceScale &&
      options.bpResolution === 1 &&
      options.unit !== "BINS"
    )
      options = {
        ...options,
        unit: "BP",
        bpResolution: layers.getNativeResolutionDescriptor().bpResolution,
      };
    const payload: {
      unit: "PIXELS" | "BINS" | "BP";
      sequenceScale?: boolean;
      widthPx: number;
      bpResolution: number;
      startPx?: number;
      endPx?: number;
      startBin?: number;
      endBin?: number;
      startBP?: number;
      endBP?: number;
    } = {
      unit: options.unit,
      widthPx: options.widthPx,
      bpResolution: options.bpResolution,
    };
    if (
      options.sequenceScale && layers?.isSequenceScale &&
      options.unit === "BP" &&
      this.sourceCapabilities.PRIMARY?.sequenceScaleTracks === true
    )
      payload.sequenceScale = true;
    if (options.unit === "PIXELS") {
      payload.startPx = options.start;
      payload.endPx = options.end;
    } else if (options.unit === "BINS") {
      payload.startBin = options.start;
      payload.endBin = options.end;
    } else {
      payload.startBP = options.start;
      payload.endBP = options.end;
    }
    return this.sendRequest(new QueryTracks1DRequest(payload), { signal })
      .then((response) => response.data)
      .then((json) => new TrackQueryResponseDTO(json).toEntity());
  }

  public async searchTrackFeatures(options: {
    query: string;
    limit?: number;
    offset?: number;
    trackId?: string;
  }): Promise<TrackFeatureSearchResponse> {
    return this.sendRequest(
      new SearchTrackFeaturesRequest({
        query: options.query,
        limit: options.limit,
        offset: options.offset,
        trackId: options.trackId,
      })
    )
      .then((response) => response.data)
      .then((json) => new TrackFeatureSearchResponseDTO(json).toEntity());
  }

  public async getTrackFeatureContext(options: {
    unit: "PIXELS" | "BINS" | "BP";
    start: number;
    end: number;
    widthPx: number;
    bpResolution: number;
    marginScreens?: number;
  }): Promise<TrackFeatureContextResponse> {
    const layers = this.networkManager.mapManager?.viewAndLayersManager;
    if (
      layers?.isSequenceScale &&
      options.bpResolution === 1 &&
      options.unit !== "BINS"
    )
      options = {
        ...options,
        unit: "BP",
        bpResolution: layers.getNativeResolutionDescriptor().bpResolution,
      };
    const payload: {
      unit: "PIXELS" | "BINS" | "BP";
      sequenceScale?: boolean;
      widthPx: number;
      bpResolution: number;
      marginScreens?: number;
      startPx?: number;
      endPx?: number;
      startBin?: number;
      endBin?: number;
      startBP?: number;
      endBP?: number;
    } = {
      unit: options.unit,
      widthPx: options.widthPx,
      bpResolution: options.bpResolution,
      marginScreens: options.marginScreens,
    };
    if (
      layers?.isSequenceScale &&
      options.unit === "BP" &&
      this.sourceCapabilities.PRIMARY?.sequenceScaleTracks === true
    )
      payload.sequenceScale = true;
    if (options.unit === "PIXELS") {
      payload.startPx = options.start;
      payload.endPx = options.end;
    } else if (options.unit === "BINS") {
      payload.startBin = options.start;
      payload.endBin = options.end;
    } else {
      payload.startBP = options.start;
      payload.endBP = options.end;
    }
    return this.sendRequest(new GetTrackFeatureContextRequest(payload))
      .then((response) => response.data)
      .then((json) => new TrackFeatureContextResponseDTO(json).toEntity());
  }

  public async startTracksPrecompute(
    trackId?: string,
    force = false
  ): Promise<TracksPrecomputeStatusResponse> {
    return this.sendRequest(
      new StartTracksPrecomputeRequest({ trackId, force })
    )
      .then((response) => response.data)
      .then((json) => new TracksPrecomputeStatusResponseDTO(json).toEntity());
  }

  public async getTracksPrecomputeStatus(): Promise<TracksPrecomputeStatusResponse> {
    return this.sendRequest(new GetTracksPrecomputeStatusRequest())
      .then((response) => response.data)
      .then((json) => new TracksPrecomputeStatusResponseDTO(json).toEntity());
  }

  public async probeTrackPrecomputeCache(
    filename: string
  ): Promise<TrackPrecomputeCacheProbeResponse> {
    return this.sendRequest(new ProbeTrackPrecomputeCacheRequest({ filename }))
      .then((response) => response.data)
      .then((json) =>
        new TrackPrecomputeCacheProbeResponseDTO(json).toEntity()
      );
  }

  public async getWorkerDiagnostics(): Promise<WorkerSchedulerDiagnosticsResponse> {
    return this.sendRequest(new GetWorkerDiagnosticsRequest())
      .then((response) => response.data)
      .then((json) =>
        new WorkerSchedulerDiagnosticsResponseDTO(json).toEntity()
      );
  }

  public async getNativeProcessingStatus(): Promise<NativeProcessingStatusResponse> {
    return this.sendRequest(new GetNativeProcessingStatusRequest())
      .then((response) => response.data as Record<string, unknown>)
      .then((json) => this.parseNativeProcessingStatus(json));
  }

  public async getServerStatistics(): Promise<ServerStatisticsResponse> {
    return this.sendRequest(new GetServerStatisticsRequest())
      .then((response) => response.data as Record<string, unknown>)
      .then((json) => this.parseServerStatistics(json));
  }

  public async setNativeProcessingEnabled(
    enabled: boolean
  ): Promise<NativeProcessingStatusResponse> {
    return this.sendRequest(new SetNativeProcessingEnabledRequest({ enabled }))
      .then((response) => response.data as Record<string, unknown>)
      .then((json) => this.parseNativeProcessingStatus(json));
  }

  public async getRenderPipelineConfig(layers = false, signal?: AbortSignal): Promise<Record<string, unknown>> {
    const revision = this.renderPipelineRevision;
    const session = this.workspaceVersion?.session;
    const request = layers ? new GetLayerRenderPipelineRequest() : new GetRenderPipelineRequest();
    const response = await this.sendRequest(request, { signal });
    const config = response.data as Record<string, unknown>;
    if (
      !layers && revision === this.renderPipelineRevision &&
      session === this.workspaceVersion?.session
    )
      this.lastRenderPipelineConfig = config;
    return config;
  }

  public async setRenderPipelineConfig(
    config: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    const revision = ++this.renderPipelineRevision;
    const response = await this.sendRequest(
      new SetRenderPipelineRequest(config)
    );
    if (revision === this.renderPipelineRevision)
      this.lastRenderPipelineConfig = response.data as Record<string, unknown>;
    if (typeof window !== "undefined")
      window.dispatchEvent(new CustomEvent("hict:render-pipeline-changed"));
    return response.data as Record<string, unknown>;
  }

  public async resetRenderPipelineConfig(): Promise<Record<string, unknown>> {
    const revision = ++this.renderPipelineRevision;
    const response = await this.sendRequest(new ResetRenderPipelineRequest());
    if (revision === this.renderPipelineRevision)
      this.lastRenderPipelineConfig = response.data as Record<string, unknown>;
    if (typeof window !== "undefined")
      window.dispatchEvent(new CustomEvent("hict:render-pipeline-changed"));
    return response.data as Record<string, unknown>;
  }

  public async listFASTAFiles(): Promise<string[]> {
    const response = await this.sendRequest(new ListFASTAFilesRequest());
    return response.data as string[];
  }

  public async linkFASTA(
    request: LinkFASTARequest
  ): Promise<FastaLinkResponse> {
    return this.sendRequest(request)
      .then((response) => response.data)
      .then((json) => {
        const result = new FastaLinkResponseDTO(json).toEntity();
        this.bumpSequenceRevision();
        this.hasLinkedFasta = result.linked;
        this.networkManager.mapManager?.getMap().render();
        return result;
      })
      .catch((err) => {
        throw Object.assign(
          new Error(extractErrorMessage(err, "Cannot link FASTA file")),
          { cause: err }
        );
      });
  }

  public async startConversionJob(
    request: StartConversionJobRequest
  ): Promise<{ status: string; jobId: string }> {
    return this.sendRequest(request).then((response) => response.data);
  }

  public async matrixExportInfo(filename: string, outputFilename: string): Promise<import("./response").MatrixExportInfo> {
    const response = await this.sendRequest(new MatrixExportInfoRequest(filename, outputFilename));
    return response.data;
  }

  public async convertAssemblyToAgp(options: {
    filename: string;
    outputFilename?: string;
    overwrite?: boolean;
  }): Promise<{
    status: string;
    inputFilename: string;
    outputFilename: string;
  }> {
    return this.sendRequest(new ConvertAssemblyToAgpRequest(options)).then(
      (response) => response.data
    );
  }

  public async startBatchConversionJobs(
    request: StartBatchConversionJobsRequest
  ): Promise<{ status: string; groupId: string; jobIds: string[] }> {
    return this.sendRequest(request).then((response) => response.data);
  }

  public async estimateSequenceOverlay(
    kind: "dotplot" | "moddotplot",
    options: SequenceOverlayOptions
  ): Promise<SequenceAnalysisEstimate> {
    const response = await this.sendRequest(new SequenceOverlayRequest(kind, "estimate", options));
    return response.data;
  }

  public async listSequenceJobs(): Promise<SequenceAnalysisJob[]> {
    const response = await this.sendRequest(new SequenceAnalysisRequest("/sequence/jobs/list"));
    return response.data;
  }

  public async startDotplotJobs(
    request: StartDotplotJobsRequest
  ): Promise<{ status: string; groupId: string; jobIds: string[] }> {
    return this.sendRequest(request).then((response) => response.data);
  }

  public async estimateFastaDotplot(
    options: StartDotplotJobsRequest["options"]
  ): Promise<SequenceAnalysisEstimate> {
    const result = await this.sendRequest(new EstimateFastaDotplotRequest(options));
    return result.data;
  }

  public async listDotplotJobs(): Promise<ConversionJobResponse[]> {
    return this.sendRequest(new ListDotplotJobsRequest()).then((response) =>
      (response.data as Record<string, unknown>[]).map((job) =>
        new ConversionJobResponseDTO(job).toEntity()
      )
    );
  }

  public async stopDotplotJob(
    jobId: string
  ): Promise<{ status: string; jobId: string }> {
    return this.sendRequest(new StopDotplotJobRequest(jobId)).then(
      (response) => response.data
    );
  }

  public async listConversionJobs(): Promise<ConversionJobResponse[]> {
    return this.sendRequest(new ListConversionJobsRequest()).then((response) =>
      (response.data as Record<string, unknown>[]).map((job) =>
        new ConversionJobResponseDTO(job).toEntity()
      )
    );
  }

  public async getConversionJob(jobId: string): Promise<ConversionJobResponse> {
    return this.sendRequest(new GetConversionJobRequest(jobId)).then(
      (response) => new ConversionJobResponseDTO(response.data).toEntity()
    );
  }

  public async stopConversionJob(
    jobId: string
  ): Promise<{ status: string; jobId: string }> {
    return this.sendRequest(new StopConversionJobRequest(jobId)).then(
      (response) => response.data
    );
  }

  public async getConversionToolchainStatus(): Promise<ConversionToolchainStatusResponse> {
    return this.sendRequest(new GetConversionToolchainStatusRequest()).then(
      (response) =>
        new ConversionToolchainStatusResponseDTO(response.data).toEntity()
    );
  }

  public async setDotplotAlignerPreference(
    alignerPreference: string
  ): Promise<ConversionToolchainStatusResponse> {
    return this.sendRequest(
      new SetDotplotAlignerPreferenceRequest(alignerPreference)
    ).then((response) =>
      new ConversionToolchainStatusResponseDTO(response.data).toEntity()
    );
  }

  public async renameContig(
    contigId: number,
    newName: string | null
  ): Promise<AssemblyInfo> {
    return this.sendRequest(new RenameContigRequest({ contigId, newName }))
      .then((response) => response.data)
      .then((json) =>
        new AssemblyInfoDTO(this.normalizeAssemblyInfo(json)).toEntity()
      );
  }

  public async renameScaffold(
    scaffoldId: number,
    newName: string | null
  ): Promise<AssemblyInfo> {
    return this.sendRequest(new RenameScaffoldRequest({ scaffoldId, newName }))
      .then((response) => response.data)
      .then((json) =>
        new AssemblyInfoDTO(this.normalizeAssemblyInfo(json)).toEntity()
      );
  }

  public async exportNameMapping(): Promise<NameMappingResponse> {
    return this.sendRequest(new ExportNameMappingRequest(), { method: "GET" })
      .then((response) => response.data)
      .then((json) => new NameMappingResponseDTO(json).toEntity());
  }

  public async importNameMapping(
    contigs: { contigId: number; name: string }[],
    scaffolds: { scaffoldId: number; name: string }[]
  ): Promise<AssemblyInfo> {
    return this.sendRequest(
      new ImportNameMappingRequest({ contigs, scaffolds })
    )
      .then((response) => response.data)
      .then((json) =>
        new AssemblyInfoDTO(this.normalizeAssemblyInfo(json)).toEntity()
      );
  }

  public async reloadTilesVersion(): Promise<number> {
    return this.sendRequest(new ReloadTilesRequest())
      .then((response) => response.data)
      .then((json) => Number(json.version ?? 0));
  }

  public async getBackendVersion(): Promise<
    | { version: string; webuiVersion?: string; backendRevision?: string }
    | string
  > {
    const host = this.networkManager.host.replace(/\/+$/, "");
    return axios
      .get(`${host}/version`)
      .then((resp) => resp.data ?? { version: "unknown" })
      .catch(() => "unknown");
  }

  public async getLauncherUpdateStatus(): Promise<LauncherUpdateStatus | null> {
    try {
      const { data } = await this.sendRequest(new GetLauncherUpdateStatusRequest(), {
        method: "GET",
        timeout: 3000,
      });
      return parseLauncherUpdateStatus(data);
    } catch {
      return null;
    }
  }

  public async getChangelog(): Promise<string> {
    const host = this.networkManager.host.replace(/\/+$/, "");
    return axios
      .get(`${host}/changelog`, { headers: { Accept: "application/json" } })
      .then((resp) => {
        const data = resp.data;
        if (typeof data === "string") {
          return data;
        }
        return String(
          data?.text ?? "Changelog for this build was not detected"
        );
      })
      .catch(() => "Changelog for this build was not detected");
  }

  public async queryAlignmentDetail(
    options: AlignmentDetailOptions,
    signal?: AbortSignal
  ): Promise<AlignmentDetailResponse> {
    return (
      await this.sendRequest(new AlignmentDetailRequest(options), {
        signal,
        timeout: 15_000,
      })
    ).data;
  }

  public async querySequenceRegion(
    startBp: number,
    endBp: number,
    signal?: AbortSignal,
    options: { includeGaps?: boolean; assemblyAnchorBp?: number } = {}
  ): Promise<{
    linked: boolean;
    startBp?: number;
    sequence?: string;
    totalLength?: number;
    coordinateSystem?: string;
    segments?: {
      start: number;
      end: number;
      assemblyStart: number | null;
      assemblyEnd: number | null;
      source: string | null;
      sourceStart: number | null;
      sourceEnd: number | null;
      contig: string | null;
      scaffold: string | null;
      reversed: boolean;
      gap: boolean;
    }[];
  }> {
    const host = this.networkManager.host.replace(/\/+$/, "");
    const version = this.history.applied;
    const headers = version
      ? {
          "X-HiCT-History-Session": version.session,
          "X-HiCT-History-Revision": String(version.revision),
        }
      : undefined;
    return (
      await axios.post(
        `${host}/sequence/region`,
        { startBp, endBp, ...options },
        { signal, headers }
      )
    ).data;
  }

  public async querySignalStatistics(options: {
    bpResolution: number;
    signalMode?: "PIPELINE_SIGNAL" | "TRADITIONAL_NORMALIZED";
    metadataOnly?: boolean;
    revision?: string;
    startRowPx?: number;
    startColPx?: number;
    expression?: Record<string, unknown>;
    signal?: AbortSignal;
  }): Promise<{
    revision: string;
    size: number;
    rows?: number;
    cols?: number;
    min?: number | null;
    max?: number | null;
    count?: number;
  }> {
    const { signal, ...request } = options;
    const host = this.networkManager.host.replace(/\/+$/, "");
    return (await axios.post(`${host}/matrix/statistics`, request, { signal }))
      .data;
  }

  public async queryMatrixFloat32(options: {
    bpResolution: number;
    unit?: "PIXELS" | "BINS";
    startRowPx: number;
    endRowPx: number;
    startColPx: number;
    endColPx: number;
    source?: "PRIMARY" | "SECONDARY";
    signalMode?:
      | "RAW_COUNTS"
      | "COOLER_WEIGHTED"
      | "TRADITIONAL_NORMALIZED"
      | "PIPELINE_SIGNAL";
    expression?: Record<string, unknown>;
    signal?: AbortSignal;
    respectDiagonalMask?: boolean;
  }): Promise<{
    rows: number;
    cols: number;
    values: Float32Array;
  }> {
    const host = this.networkManager.host.replace(/\/+$/, "");
    const response = await axios.post(
      `${host}/matrix/query`,
      {
        unit: options.unit ?? "PIXELS",
        bpResolution: options.bpResolution,
        ...(options.unit === "BINS"
          ? {
              startRowBin: options.startRowPx,
              endRowBin: options.endRowPx,
              startColBin: options.startColPx,
              endColBin: options.endColPx,
            }
          : {
              startRowPx: options.startRowPx,
              endRowPx: options.endRowPx,
              startColPx: options.startColPx,
              endColPx: options.endColPx,
            }),
        source: options.source ?? "PRIMARY",
        signalMode: options.signalMode ?? "TRADITIONAL_NORMALIZED",
        format: "BINARY_FLOAT32",
        expression: options.expression,
        ...(options.respectDiagonalMask ? { respectDiagonalMask: true } : {}),
      },
      {
        responseType: "arraybuffer",
        signal: options.signal,
        headers: {
          Accept: "application/octet-stream",
        },
      }
    );
    const rows = Number.parseInt(response.headers["x-hict-rows"] || "0", 10);
    const cols = Number.parseInt(response.headers["x-hict-cols"] || "0", 10);
    const buffer = response.data as ArrayBuffer;
    const count = Math.max(0, Math.floor(buffer.byteLength / 4));
    const view = new DataView(buffer);
    const values = new Float32Array(count);
    for (let index = 0; index < count; index += 1) {
      values[index] = view.getFloat32(index * 4, true);
    }
    return {
      rows,
      cols,
      values,
    };
  }

  public async listAGPFiles(): Promise<string[]> {
    const response = await this.sendRequest(new ListAGPFilesRequest());
    return response.data as string[];
  }

  public async loadAGP(
    request: LoadAGPRequest,
    options: { updateAssemblyState?: boolean; interactiveCheck?: boolean } = {}
  ): Promise<AssemblyInfo> {
    try {
      if (options.interactiveCheck !== false) {
        const { agpFilename, source } = request.options;
        const preflight = await this.sendRequest(new CheckAGPRequest({ agpFilename, source }));
        const check = preflight.data.agpCheck as AgpCheckReport;
        if (check.warningCount || check.errorCount || !check.canApply) {
          const choice = await reviewAgp(check);
          if (choice !== "apply") throw new AgpReviewCancelledError(check, choice === "replace");
        }
        request = new LoadAGPRequest({
          ...request.options,
          checkedSha256: check.sha256,
          skipProblemLines: check.problemLineCount > 0 || undefined,
        });
      }
      let response = await this.sendRequest(request);
      if (response.data.requiresMissingComponentsChoice === true) {
        const policy = await chooseMissingComponents(
          response.data.importReport
        );
        if (!policy) throw new AgpImportCancelledError();
        response = await this.sendRequest(
          new LoadAGPRequest({
            ...request.options,
            missingComponentsPolicy: policy,
          })
        );
      }
      const asmInfo = new AssemblyInfoDTO(response.data).toEntity();
      if (options.updateAssemblyState !== false) {
        this.networkManager.mapManager?.contigDimensionHolder.updateContigData(
          asmInfo.contigDescriptors
        );
        this.networkManager.mapManager?.scaffoldHolder.updateScaffoldData(
          asmInfo.scaffoldDescriptors
        );
        this.networkManager.mapManager?.getLayersManager().reapplyAxisScopes();
        const version = response.data.version;
        this.networkManager.mapManager?.reloadVisuals(
          Number.isSafeInteger(version) && version >= 0 ? version : undefined
        );
      }
      return asmInfo;
    } catch (err) {
      if (err instanceof AgpImportCancelledError) throw err;
      throw new Error(extractErrorMessage(err, "Cannot link AGP file"));
    }
  }

  public async applyJuiceboxAssembly(
    request: ApplyJuiceboxAssemblyRequest
  ): Promise<AssemblyInfo> {
    return this.sendRequest(request)
      .then((response) => response.data)
      .then((json) => new AssemblyInfoDTO(json).toEntity())
      .then((asmInfo) => {
        this.networkManager.mapManager?.contigDimensionHolder.updateContigData(
          asmInfo.contigDescriptors
        );
        this.networkManager.mapManager?.scaffoldHolder.updateScaffoldData(
          asmInfo.scaffoldDescriptors
        );
        this.networkManager.mapManager?.getLayersManager().reapplyAxisScopes();
        this.networkManager.mapManager?.reloadVisuals();
        return asmInfo;
      })
      .catch((err) => {
        throw new Error(
          extractErrorMessage(err, "Cannot apply Juicebox assembly")
        );
      });
  }

  public coordinateDownloadRequest(
    request:
      | GetFastaForAssemblyRequest
      | GetFastaForSelectionRequest
      | GetAGPForAssemblyRequest,
    version = this.history.applied
  ): import("../../export/FileSave").CoordinateDownloadRequest {
    const host = this.networkManager.host.replace(/\/+$/, "");
    const path = request.requestPath.replace(/^\/+/, "");
    return {
      url: `${host}/${path}`,
      headers: {
        "Content-Type": "application/json",
        Accept: "text/plain",
        ...(version
          ? {
              "X-HiCT-History-Session": version.session,
              "X-HiCT-History-Revision": String(version.revision),
            }
          : {}),
      },
      body: JSON.stringify(HiCTAPIRequestDTO.toDTOClass(request).toDTO()),
    };
  }

  /** Streaming coordinate download; the caller owns cancellation and consumes the body once. */
  public async openCoordinateDownload(
    request:
      | GetFastaForAssemblyRequest
      | GetFastaForSelectionRequest
      | GetAGPForAssemblyRequest,
    version = this.history.applied,
    signal?: AbortSignal
  ): Promise<ReadableStream<Uint8Array>> {
    const spec = this.coordinateDownloadRequest(request, version);
    const response = await fetch(spec.url, {
      method: "POST",
      headers: spec.headers,
      body: spec.body,
      signal,
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(
        response.status === 409
          ? "The displayed assembly changed. Refresh the map and export again."
          : `Export failed (HTTP ${response.status}). Check the linked files and retry.`
      );
    }
    const type = response.headers
      .get("content-type")
      ?.split(";")[0]
      .trim()
      .toLowerCase();
    if (
      !response.body ||
      (type !== "text/plain" && type !== "application/octet-stream")
    ) {
      await response.body?.cancel();
      throw new Error(
        "The server did not return an assembly file. No file was saved."
      );
    }
    return response.body;
  }

  public async getFASTAForAssembly(
    request: GetFastaForAssemblyRequest,
    version = this.history.applied
  ): Promise<unknown> {
    return this.sendRequest(request, {
      responseType: "arraybuffer",
      headers: version
        ? {
            "X-HiCT-History-Session": version.session,
            "X-HiCT-History-Revision": String(version.revision),
          }
        : {},
    })
      .then((response) => response.data)
      .catch((err) => {
        throw new Error(
          extractErrorMessage(err, "Cannot download FASTA for assembly")
        );
      });
  }

  public async getAGPForAssembly(
    request: GetAGPForAssemblyRequest,
    version = this.history.applied
  ): Promise<unknown> {
    return this.sendRequest(request, {
      responseType: "arraybuffer",
      headers: version
        ? {
            "X-HiCT-History-Session": version.session,
            "X-HiCT-History-Revision": String(version.revision),
          }
        : {},
    })
      .then((response) => response.data)
      .catch((err) => {
        throw new Error(
          extractErrorMessage(err, "Cannot download AGP for assembly")
        );
      });
  }

  public async getFASTAForSelection(
    request: GetFastaForSelectionRequest,
    version = this.history.applied
  ): Promise<unknown> {
    return this.sendRequest(request, {
      responseType: "arraybuffer",
      headers: version
        ? {
            "X-HiCT-History-Session": version.session,
            "X-HiCT-History-Revision": String(version.revision),
          }
        : {},
    })
      .then((response) => response.data)
      .catch((err) => {
        throw new Error(
          extractErrorMessage(err, "Cannot download FASTA for selection")
        );
      });
  }

  public async groupContigsIntoScaffold(
    request: GroupContigsIntoScaffoldRequest
  ): Promise<AssemblyInfo> {
    return this.sendRequest(request)
      .then((response) => response.data)
      .then((json) =>
        new AssemblyInfoDTO(this.normalizeAssemblyInfo(json)).toEntity()
      );
  }

  public async unscaffoldAll(): Promise<AssemblyInfo> {
    const response = await this.sendRequest(new UnscaffoldAllRequest());
    return new AssemblyInfoDTO(
      this.normalizeAssemblyInfo(response.data)
    ).toEntity();
  }

  public async ungroupContigsFromScaffold(
    request: UngroupContigsFromScaffoldRequest
  ): Promise<AssemblyInfo> {
    return this.sendRequest(request)
      .then((response) => response.data)
      .then((json) =>
        new AssemblyInfoDTO(this.normalizeAssemblyInfo(json)).toEntity()
      );
  }

  public async moveSelectionToDebris(
    request: MoveSelectionToDebrisRequest
  ): Promise<AssemblyInfo> {
    return this.sendRequest(request)
      .then((response) => response.data)
      .then((json) =>
        new AssemblyInfoDTO(this.normalizeAssemblyInfo(json)).toEntity()
      );
  }

  public async reverseSelectionRange(
    request: ReverseSelectionRangeRequest
  ): Promise<AssemblyInfo> {
    return this.sendRequest(request)
      .then((response) => response.data)
      .then((json) =>
        new AssemblyInfoDTO(this.normalizeAssemblyInfo(json)).toEntity()
      );
  }

  public async moveSelectionRange(
    request: MoveSelectionRangeRequest
  ): Promise<AssemblyInfo> {
    return this.sendRequest(request)
      .then((response) => response.data)
      .then((json) =>
        new AssemblyInfoDTO(this.normalizeAssemblyInfo(json)).toEntity()
      );
  }

  public async splitContigAtPx(
    request: SplitContigRequest
  ): Promise<AssemblyInfo> {
    return this.sendRequest(request)
      .then((response) => response.data)
      .then((json) =>
        new AssemblyInfoDTO(this.normalizeAssemblyInfo(json)).toEntity()
      );
  }

  public async splitContigAtBp(
    contigId: number,
    offsetBp: number
  ): Promise<AssemblyInfo> {
    const summary = this.history.applied;
    if (!summary)
      throw new Error(
        "Attach to the current assembly before cutting a contig."
      );
    const response = await this.sendRequest(
      new SplitContigAtBpRequest({
        contigId,
        offsetBp,
        expectedRevision: summary.revision,
      })
    );
    return new AssemblyInfoDTO(
      this.normalizeAssemblyInfo(response.data)
    ).toEntity();
  }

  public async manageSources(command: SourceCommand, signal?: AbortSignal): Promise<{
    sources?: SourceLayerResponse[];
    assemblyInfo?: AssemblyInfo;
    source?: SourceLayerResponse;
  }> {
    const { data } = await this.sendRequest(new SourceRequest(command), { signal });
    if (Array.isArray(data.sources)) {
      return {
        sources: data.sources.map((source: SourceLayerResponse) => ({
          ...source,
          capabilities: parseSourceCapabilities(source.capabilities),
        })),
        assemblyInfo: data.assemblyInfo ? new AssemblyInfoDTO(data.assemblyInfo).toEntity() : undefined,
      };
    }
    return { source: { ...data, capabilities: parseSourceCapabilities(data.capabilities) } };
  }

  public async getVisualizationOptions(
    request: GetVisualizationOptionsRequest,
    source?: string,
    signal?: AbortSignal
  ): Promise<VisualizationOptions> {
    return this.sendRequest(request, { params: { source }, signal })
      .then((response) => response.data)
      .then((json) => new VisualizationOptionsDTO(json).toEntity());
  }

  public async setVisualizationOptions(
    request: SetVisualizationOptionsRequest,
    source?: string
  ): Promise<VisualizationOptions> {
    const publishesPipeline = source === undefined && request.options.renderPipeline !== undefined;
    if (publishesPipeline) ++this.renderPipelineRevision;
    const revision = this.renderPipelineRevision;
    const response = await this.sendRequest(request, { params: { source } });
    if (publishesPipeline && revision === this.renderPipelineRevision)
      this.lastRenderPipelineConfig = request.options.renderPipeline;
    if (publishesPipeline && typeof window !== "undefined")
      window.dispatchEvent(new CustomEvent("hict:render-pipeline-changed"));
    return new VisualizationOptionsDTO(response.data).toEntity();
  }

  public async createRenderCapture(bounds: {
    unit?: "PIXELS" | "BINS";
    bpResolution: number;
    startRowPx: number;
    endRowPx: number;
    startColPx: number;
    endColPx: number;
  }): Promise<{ id: string; [key: string]: unknown }> {
    const host = this.networkManager.host.replace(/\/+$/, "");
    // Keep the response observable on cancellation so its context can be released.
    return (await axios.post(`${host}/visualization/captures`, bounds)).data;
  }

  public async validateRenderCapture(id: string): Promise<void> {
    const host = this.networkManager.host.replace(/\/+$/, "");
    await axios.post(
      `${host}/visualization/captures/${encodeURIComponent(id)}/validate`,
      {}
    );
  }

  public async releaseRenderCapture(id: string): Promise<void> {
    const host = this.networkManager.host.replace(/\/+$/, "");
    await axios.post(
      `${host}/visualization/captures/${encodeURIComponent(id)}/release`,
      {}
    );
  }

  public async setViewportExpectedProfile(options: {
    unit?: "PIXELS" | "BINS";
    bpResolution: number;
    startRowPx: number;
    endRowPx: number;
    startColPx: number;
    endColPx: number;
  }): Promise<void> {
    await this.sendRequest(new SetViewportExpectedProfileRequest(options));
  }

  /*
  public async loadTilePOSTFunction(tile: Tile, requestPath: string): Promise<void> {
    assert(tile instanceof ImageTile, "TileLoadPOSTRequest is only applicable for loading ImageTiles");
    return axios.get("requestPath").then(
      (response) => {
        return new TilePOSTResponseDTO(response.data).toEntity()
      }
    ).then((resp) => {
      const imageTile: ImageTile = tile as ImageTile;
      const image: HTMLImageElement | HTMLVideoElement =
        imageTile.getImage() as HTMLImageElement | HTMLVideoElement;
    }).catch(() => tile.setState(TileState.ERROR));
  }*/
}

export { RequestManager };
