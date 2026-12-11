import {
  BackgroundJobsRequest,
  RemoteBlastRetrievalRequest,
  CancelBackgroundJobRequest,
} from "../api/request";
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
  AlignmentDetailRequest,
  GetSessionSnapshotRequest,
  RestoreSessionRequest,
  SessionAutosaveRequest,
  ListFilesRequest,
  ListFilesDetailedRequest,
  ListDirectoryRequest,
  OpenFileRequest,
  CloseFileRequest,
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
  AttachSessionRequest,
  SessionAvailabilityRequest,
  GetFastaForAssemblyRequest,
  type HiCTAPIRequest,
  GroupContigsIntoScaffoldRequest,
  UngroupContigsFromScaffoldRequest,
  ReverseSelectionRangeRequest,
  ListFASTAFilesRequest,
  LinkFASTARequest,
  MoveSelectionRangeRequest,
  ListAGPFilesRequest,
  LoadAGPRequest,
  CheckAGPRequest,
  ApplyJuiceboxAssemblyRequest,
  OpenProgressRequest,
  OpenSecondarySourceRequest,
  CloseSecondarySourceRequest,
  GetSecondarySourceStatusRequest,
  SetAssemblyInfoSourceRequest,
  GetWorkerDiagnosticsRequest,
  GetLauncherUpdateStatusRequest,
  SourceRequest,
  GetNativeProcessingStatusRequest,
  SetNativeProcessingEnabledRequest,
  GetRenderPipelineRequest,
  GetLayerRenderPipelineRequest,
  SetRenderPipelineRequest,
  ResetRenderPipelineRequest,
  GetFastaForSelectionRequest,
  SetNormalizationRequest,
  SetContrastRangeRequest,
  GetCurrentSignalRangeRequest,
  GetAGPForAssemblyRequest,
  ListCoolerFilesRequest,
  ListConvertibleMatrixFilesRequest,
  ListTrackFilesRequest,
  ResolveMatrixSourceRequest,
  DropAllCachesRequest,
  CleanupProcessedStorageRequest,
  OpenTrackRequest,
  OpenCoolerWeightsTrackRequest,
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
  MatrixExportInfoRequest,
  StartConversionJobRequest,
  StartBatchConversionJobsRequest,
  StartDotplotJobsRequest,
  SetDotplotAlignerPreferenceRequest,
  ConvertAssemblyToAgpRequest,
  ListDotplotJobsRequest,
  StopDotplotJobRequest,
  ListConversionJobsRequest,
  GetConversionJobRequest,
  StopConversionJobRequest,
  RenameContigRequest,
  RenameScaffoldRequest,
  ExportNameMappingRequest,
  ImportNameMappingRequest,
  ReloadTilesRequest,
  SplitContigRequest,
  SplitContigAtBpRequest,
  MoveSelectionToDebrisRequest,
  GetVisualizationOptionsRequest,
  SetVisualizationOptionsRequest,
  SetViewportExpectedProfileRequest,
} from "../api/request";
import { ColormapDTO, OutboundDTO, VisualizationOptionsDTO } from "./dto";

import {
  AssemblyHistoryRequest,
  RestoreAssemblyHistoryRequest,
  ListDotplotResultsRequest,
  OpenDotplotResultRequest,
  ShowDotplotResultRequest,
  DeleteDotplotResultRequest,
  DownloadDotplotResultRequest,
  SequenceOverlayRequest,
} from "../api/request";
import { SequenceAnalysisRequest } from "../api/SequenceAnalysisRequest";

abstract class HiCTAPIRequestDTO<
  T extends HiCTAPIRequest
> extends OutboundDTO<T> {
  public readonly requestPath: string;

  public constructor(entity: T) {
    super(entity);
    this.requestPath = entity.requestPath;
  }

  static toDTOClass(entity: HiCTAPIRequest) {
    switch (true) {
      case entity instanceof BackgroundJobsRequest:
        return { toDTO: () => ({}) };
      case entity instanceof CancelBackgroundJobRequest:
        return {
          toDTO: () => ({ id: (entity as CancelBackgroundJobRequest).id }),
        };
      case entity instanceof AlignmentDetailRequest:
        return { toDTO: () => (entity as AlignmentDetailRequest).options };
      case entity instanceof RemoteBlastRetrievalRequest:
        return new RemoteBlastRetrievalRequestDTO(
          entity as RemoteBlastRetrievalRequest
        );
      case entity instanceof SequenceOverlayRequest:
        return { toDTO: () => ({ ...(entity as SequenceOverlayRequest).options }) };
      case entity instanceof SequenceAnalysisRequest:
        return { toDTO: () => (entity as SequenceAnalysisRequest).options };
      case entity instanceof ListDotplotResultsRequest:
        return { toDTO: () => ({}) };
      case entity instanceof OpenDotplotResultRequest:
        return { toDTO: () => ({ filename: (entity as OpenDotplotResultRequest).filename }) };
      case entity instanceof ShowDotplotResultRequest: {
        const { id, shown } = entity as ShowDotplotResultRequest;
        return { toDTO: () => ({ id, shown }) };
      }
      case entity instanceof DeleteDotplotResultRequest:
      case entity instanceof DownloadDotplotResultRequest:
        return { toDTO: () => ({ id: (entity as DeleteDotplotResultRequest | DownloadDotplotResultRequest).id }) };
      case entity instanceof AssemblyHistoryRequest:
      case entity instanceof RestoreAssemblyHistoryRequest:
        return {
          toDTO: () =>
            (entity as AssemblyHistoryRequest | RestoreAssemblyHistoryRequest)
              .options,
        };
      case entity instanceof GetCurrentSignalRangeRequest:
        return new GetCurrentSignalRangeRequestDTO(
          entity as GetCurrentSignalRangeRequest
        );
      case entity instanceof ReverseSelectionRangeRequest:
        return new ReverseSelectionRangeRequestDTO(
          entity as ReverseSelectionRangeRequest
        );
      case entity instanceof MoveSelectionRangeRequest:
        return new MoveSelectionRangeRequestDTO(
          entity as MoveSelectionRangeRequest
        );
      case entity instanceof GroupContigsIntoScaffoldRequest:
        return new GroupContigsIntoScaffoldRequestDTO(
          entity as GroupContigsIntoScaffoldRequest
        );
      case entity instanceof SplitContigRequest:
        return new SplitContigRequestDTO(entity as SplitContigRequest);
      case entity instanceof SplitContigAtBpRequest:
        return new SplitContigAtBpRequestDTO(entity as SplitContigAtBpRequest);
      case entity instanceof MatrixExportInfoRequest:
        return new MatrixExportInfoRequestDTO(entity as MatrixExportInfoRequest);
      case entity instanceof StartConversionJobRequest:
        return new StartConversionJobRequestDTO(
          entity as StartConversionJobRequest
        );
      case entity instanceof StartBatchConversionJobsRequest:
        return new StartBatchConversionJobsRequestDTO(
          entity as StartBatchConversionJobsRequest
        );
      case entity instanceof ConvertAssemblyToAgpRequest:
        return new ConvertAssemblyToAgpRequestDTO(
          entity as ConvertAssemblyToAgpRequest
        );
      case entity instanceof StartDotplotJobsRequest:
        return new StartDotplotJobsRequestDTO(
          entity as StartDotplotJobsRequest
        );
      case entity instanceof SetDotplotAlignerPreferenceRequest:
        return new SetDotplotAlignerPreferenceRequestDTO(
          entity as SetDotplotAlignerPreferenceRequest
        );
      case entity instanceof ListDotplotJobsRequest:
        return new ListDotplotJobsRequestDTO(entity as ListDotplotJobsRequest);
      case entity instanceof StopDotplotJobRequest:
        return new StopDotplotJobRequestDTO(entity as StopDotplotJobRequest);
      case entity instanceof UngroupContigsFromScaffoldRequest:
        return new UngroupContigsFromScaffoldRequestDTO(
          entity as UngroupContigsFromScaffoldRequest
        );
      case entity instanceof MoveSelectionToDebrisRequest:
        return new MoveSelectionRangeRequestDTO(
          entity as MoveSelectionRangeRequest
        );
      case entity instanceof SetNormalizationRequest:
        return new SetNormalizationRequestDTO(
          entity as SetNormalizationRequest
        );
      case entity instanceof SetContrastRangeRequest:
        return new SetContrastRangeRequestDTO(
          entity as SetContrastRangeRequest
        );
      case entity instanceof OpenFileRequest:
        return new OpenFileRequestDTO(entity as OpenFileRequest);
      case entity instanceof ListFilesRequest:
        return new ListFilesRequestDTO(entity);
      case entity instanceof ListFilesDetailedRequest:
        return new ListFilesDetailedRequestDTO(entity);
      case entity instanceof ListDirectoryRequest:
        return new ListDirectoryRequestDTO(entity as ListDirectoryRequest);
      case entity instanceof ListCoolerFilesRequest:
        return new ListCoolerFilesRequestDTO(entity);
      case entity instanceof ListConvertibleMatrixFilesRequest:
        return new ListConvertibleMatrixFilesRequestDTO(entity);
      case entity instanceof ListTrackFilesRequest:
        return new ListTrackFilesRequestDTO(entity);
      case entity instanceof ResolveMatrixSourceRequest:
        return new ResolveMatrixSourceRequestDTO(
          entity as ResolveMatrixSourceRequest
        );
      case entity instanceof DropAllCachesRequest:
        return new DropAllCachesRequestDTO(entity as DropAllCachesRequest);
      case entity instanceof CleanupProcessedStorageRequest:
        return new CleanupProcessedStorageRequestDTO(entity as CleanupProcessedStorageRequest);
      case entity instanceof OpenTrackRequest:
        return new OpenTrackRequestDTO(entity as OpenTrackRequest);
      case entity instanceof OpenCoolerWeightsTrackRequest:
        return new OpenCoolerWeightsTrackRequestDTO(
          entity as OpenCoolerWeightsTrackRequest
        );
      case entity instanceof ProbeTrackCompatibilityRequest:
        return new ProbeTrackCompatibilityRequestDTO(
          entity as ProbeTrackCompatibilityRequest
        );
      case entity instanceof ListTracksRequest:
        return new ListTracksRequestDTO(entity);
      case entity instanceof UpdateTrackRequest:
        return new UpdateTrackRequestDTO(entity as UpdateTrackRequest);
      case entity instanceof RemoveTrackRequest:
        return new RemoveTrackRequestDTO(entity as RemoveTrackRequest);
      case entity instanceof ReorderTrackRequest:
        return new ReorderTrackRequestDTO(entity as ReorderTrackRequest);
      case entity instanceof QueryTracks1DRequest:
        return new QueryTracks1DRequestDTO(entity as QueryTracks1DRequest);
      case entity instanceof SearchTrackFeaturesRequest:
        return new SearchTrackFeaturesRequestDTO(
          entity as SearchTrackFeaturesRequest
        );
      case entity instanceof GetTrackFeatureContextRequest:
        return new GetTrackFeatureContextRequestDTO(
          entity as GetTrackFeatureContextRequest
        );
      case entity instanceof StartTracksPrecomputeRequest:
        return new StartTracksPrecomputeRequestDTO(
          entity as StartTracksPrecomputeRequest
        );
      case entity instanceof GetTracksPrecomputeStatusRequest:
        return new GetTracksPrecomputeStatusRequestDTO(
          entity as GetTracksPrecomputeStatusRequest
        );
      case entity instanceof ProbeTrackPrecomputeCacheRequest:
        return new ProbeTrackPrecomputeCacheRequestDTO(
          entity as ProbeTrackPrecomputeCacheRequest
        );
      case entity instanceof ListConversionJobsRequest:
        return new ListConversionJobsRequestDTO(entity);
      case entity instanceof GetConversionJobRequest:
        return new GetConversionJobRequestDTO(
          entity as GetConversionJobRequest
        );
      case entity instanceof StopConversionJobRequest:
        return new StopConversionJobRequestDTO(
          entity as StopConversionJobRequest
        );
      case entity instanceof RenameContigRequest:
        return new RenameContigRequestDTO(entity as RenameContigRequest);
      case entity instanceof RenameScaffoldRequest:
        return new RenameScaffoldRequestDTO(entity as RenameScaffoldRequest);
      case entity instanceof ExportNameMappingRequest:
        return new ExportNameMappingRequestDTO(entity);
      case entity instanceof ImportNameMappingRequest:
        return new ImportNameMappingRequestDTO(
          entity as ImportNameMappingRequest
        );
      case entity instanceof ReloadTilesRequest:
        return new ReloadTilesRequestDTO(entity);
      case entity instanceof ListFASTAFilesRequest:
        return new ListFASTAFilesRequestDTO(entity);
      case entity instanceof LinkFASTARequest:
        return new LinkFASTARequestDTO(entity as LinkFASTARequest);
      case entity instanceof ListAGPFilesRequest:
        return new ListAGPFilesRequestDTO(entity);
      case entity instanceof LoadAGPRequest:
        return new LoadAGPRequestDTO(entity as LoadAGPRequest);
      case entity instanceof CheckAGPRequest:
        return new CheckAGPRequestDTO(entity as CheckAGPRequest);
      case entity instanceof ApplyJuiceboxAssemblyRequest:
        return new ApplyJuiceboxAssemblyRequestDTO(
          entity as ApplyJuiceboxAssemblyRequest
        );
      case entity instanceof OpenProgressRequest:
        return new OpenProgressRequestDTO(entity);
      case entity instanceof OpenSecondarySourceRequest:
        return new OpenSecondarySourceRequestDTO(
          entity as OpenSecondarySourceRequest
        );
      case entity instanceof CloseSecondarySourceRequest:
        return new CloseSecondarySourceRequestDTO(
          entity as CloseSecondarySourceRequest
        );
      case entity instanceof SessionAutosaveRequest: {
        const { action, ...payload } = (entity as SessionAutosaveRequest).options;
        return { toDTO: () => action === "delete" && "selection" in payload ? payload.selection : payload };
      }
      case entity instanceof RestoreSessionRequest:
        return new RestoreSessionRequestDTO(entity as RestoreSessionRequest);
      case entity instanceof GetSessionSnapshotRequest:
        return new GetSessionSnapshotRequestDTO(
          entity as GetSessionSnapshotRequest
        );
      case entity instanceof GetSecondarySourceStatusRequest:
        return new GetSecondarySourceStatusRequestDTO(
          entity as GetSecondarySourceStatusRequest
        );
      case entity instanceof SetAssemblyInfoSourceRequest:
        return new SetAssemblyInfoSourceRequestDTO(
          entity as SetAssemblyInfoSourceRequest
        );
      case entity instanceof GetWorkerDiagnosticsRequest:
        return new GetWorkerDiagnosticsRequestDTO(entity);
      case entity instanceof SourceRequest:
        return new SourceRequestDTO(entity as SourceRequest);
      case entity instanceof GetLauncherUpdateStatusRequest:
        return new GetLauncherUpdateStatusRequestDTO(entity as GetLauncherUpdateStatusRequest);
      case entity instanceof GetNativeProcessingStatusRequest:
        return new GetNativeProcessingStatusRequestDTO(entity);
      case entity instanceof SetNativeProcessingEnabledRequest:
        return new SetNativeProcessingEnabledRequestDTO(
          entity as SetNativeProcessingEnabledRequest
        );
      case entity instanceof GetLayerRenderPipelineRequest:
      case entity instanceof GetRenderPipelineRequest:
        return new GetRenderPipelineRequestDTO(entity);
      case entity instanceof SetRenderPipelineRequest:
        return new SetRenderPipelineRequestDTO(
          entity as SetRenderPipelineRequest
        );
      case entity instanceof ResetRenderPipelineRequest:
        return new ResetRenderPipelineRequestDTO(entity);
      case entity instanceof CloseFileRequest:
        return new CloseFileRequestDTO(entity as CloseFileRequest);
      case entity instanceof ListExamplesRequest:
      case entity instanceof ExampleDownloadStatusRequest:
      case entity instanceof CancelExampleDownloadRequest:
      case entity instanceof FastaOnlyStatusRequest:
      case entity instanceof CancelFastaOnlyRequest:
        return new EmptyBodyRequestDTO(entity);
      case entity instanceof PrepareCoverageNormalizationRequest:
      case entity instanceof CoverageNormalizationStatusRequest:
      case entity instanceof ViewportWeightCoverageRequest:
      case entity instanceof CancelCoverageNormalizationRequest:
      case entity instanceof SelectNormalizationWeightsRequest:
        return new NormalizationRequestDTO(entity as NormalizationRequest);
      case entity instanceof StartExampleDownloadRequest:
        return new StartExampleDownloadRequestDTO(
          entity as StartExampleDownloadRequest
        );
      case entity instanceof StartFastaOnlyRequest:
        return new StartFastaOnlyRequestDTO(entity as StartFastaOnlyRequest);
      case entity instanceof SessionAvailabilityRequest:
        return new SessionAvailabilityRequestDTO(entity);
      case entity instanceof AttachSessionRequest:
        return new AttachSessionRequestDTO(entity as AttachSessionRequest);
      case entity instanceof GetFastaForAssemblyRequest:
        return new GetFastaForAssemblyRequestDTO(
          entity as GetFastaForAssemblyRequest
        );
      case entity instanceof GetAGPForAssemblyRequest:
        return new GetAGPForAssemblyRequestDTO(
          entity as GetAGPForAssemblyRequest
        );
      case entity instanceof GetFastaForSelectionRequest:
        return new GetFastaForSelectionRequestDTO(
          entity as GetFastaForSelectionRequest
        );
      case entity instanceof GetVisualizationOptionsRequest:
        return new GetVisualizationOptionsRequestDTO(
          entity as GetVisualizationOptionsRequest
        );
      case entity instanceof SetVisualizationOptionsRequest:
        return new SetVisualizationOptionsRequestDTO(
          entity as SetVisualizationOptionsRequest
        );
      case entity instanceof SetViewportExpectedProfileRequest:
        return new SetViewportExpectedProfileRequestDTO(
          entity as SetViewportExpectedProfileRequest
        );
      default:
        return HiCTAPIRequestDTO.toDTOByRequestPath(entity);
    }
  }

  private static toDTOByRequestPath(entity: HiCTAPIRequest) {
    switch (entity.requestPath) {
      case "/matrix/weight-coverage":
        return new NormalizationRequestDTO(entity as ViewportWeightCoverageRequest);
      case "/render_pipeline/get":
      case "/render_pipeline/get?layers=true":
        return new GetRenderPipelineRequestDTO(entity);
      case "/sequence/remote_blast/retrieve":
        return new RemoteBlastRetrievalRequestDTO(
          entity as RemoteBlastRetrievalRequest
        );
      case "/split_contig_at_bp":
        return new SplitContigAtBpRequestDTO(entity as SplitContigAtBpRequest);
      case "/tracks/open_cooler_weights":
        return new OpenCoolerWeightsTrackRequestDTO(
          entity as OpenCoolerWeightsTrackRequest
        );
      case "/secondary/open":
        return new OpenSecondarySourceRequestDTO(
          entity as OpenSecondarySourceRequest
        );
      case "/secondary/close":
        return new CloseSecondarySourceRequestDTO(
          entity as CloseSecondarySourceRequest
        );
      case "/secondary/status":
        return new GetSecondarySourceStatusRequestDTO(
          entity as GetSecondarySourceStatusRequest
        );
      case "/secondary/set_assembly_source":
        return new SetAssemblyInfoSourceRequestDTO(
          entity as SetAssemblyInfoSourceRequest
        );
      case "/tracks/search_features":
        return new SearchTrackFeaturesRequestDTO(
          entity as SearchTrackFeaturesRequest
        );
      case "/tracks/feature_context":
        return new GetTrackFeatureContextRequestDTO(
          entity as GetTrackFeatureContextRequest
        );
      case "/tracks/reorder":
        return new ReorderTrackRequestDTO(entity as ReorderTrackRequest);
      case "/convert/export-info":
        return new MatrixExportInfoRequestDTO(entity as MatrixExportInfoRequest);
      case "/list_convertible_matrices":
        return new ListConvertibleMatrixFilesRequestDTO(
          entity as ListConvertibleMatrixFilesRequest
        );
      case "/native_processing/status":
        return new GetNativeProcessingStatusRequestDTO(
          entity as GetNativeProcessingStatusRequest
        );
      case "/sources/list":
      case "/sources/attach":
      case "/sources/attach_comparison":
      case "/sources/detach":
      case "/sources/update":
      case "/sources/set_assembly":
        return new SourceRequestDTO(entity as SourceRequest);
      case "/update/status":
        return new GetLauncherUpdateStatusRequestDTO(
          entity as GetLauncherUpdateStatusRequest
        );
      case "/native_processing/enabled":
        return new SetNativeProcessingEnabledRequestDTO(
          entity as SetNativeProcessingEnabledRequest
        );
      default:
        if (!("options" in entity)) {
          return new EmptyRequestDTO(entity);
        }
        throw new Error(
          `Unknown HiCTAPIRequest type: ${typeof entity}, constructor ${
            entity.constructor
          } cannot be transformed to DTO class.`
        );
    }
  }
}

class EmptyRequestDTO extends HiCTAPIRequestDTO<HiCTAPIRequest> {
  toDTO(): Record<string, unknown> {
    return {};
  }
}

class GetVisualizationOptionsRequestDTO extends HiCTAPIRequestDTO<GetVisualizationOptionsRequest> {
  toDTO(): Record<string, unknown> {
    return {};
  }
}

class OpenProgressRequestDTO extends HiCTAPIRequestDTO<OpenProgressRequest> {
  toDTO(): Record<string, unknown> {
    return {};
  }
}

class OpenSecondarySourceRequestDTO extends HiCTAPIRequestDTO<OpenSecondarySourceRequest> {
  toDTO(): Record<string, unknown> {
    return {
      filename: this.entity.options.filename,
      allowMismatch: this.entity.options.allowMismatch ?? false,
    };
  }
}

class CloseSecondarySourceRequestDTO extends HiCTAPIRequestDTO<CloseSecondarySourceRequest> {
  toDTO(): Record<string, unknown> {
    return {};
  }
}

class GetSecondarySourceStatusRequestDTO extends HiCTAPIRequestDTO<GetSecondarySourceStatusRequest> {
  toDTO(): Record<string, unknown> {
    return {};
  }
}

class SetAssemblyInfoSourceRequestDTO extends HiCTAPIRequestDTO<SetAssemblyInfoSourceRequest> {
  toDTO(): Record<string, unknown> {
    return {
      assemblySource: this.entity.options.assemblySource,
    };
  }
}

class GetWorkerDiagnosticsRequestDTO extends HiCTAPIRequestDTO<GetWorkerDiagnosticsRequest> {
  toDTO(): Record<string, unknown> {
    return {};
  }
}

class GetNativeProcessingStatusRequestDTO extends HiCTAPIRequestDTO<GetNativeProcessingStatusRequest> {
  toDTO(): Record<string, unknown> {
    return {};
  }
}

class SourceRequestDTO extends HiCTAPIRequestDTO<SourceRequest> {
  toDTO(): Record<string, unknown> {
    const { command } = this.entity;
    return "options" in command ? { ...command.options } : {};
  }
}

class GetLauncherUpdateStatusRequestDTO extends HiCTAPIRequestDTO<GetLauncherUpdateStatusRequest> {
  toDTO(): Record<string, unknown> {
    return {};
  }
}

class SetNativeProcessingEnabledRequestDTO extends HiCTAPIRequestDTO<SetNativeProcessingEnabledRequest> {
  toDTO(): Record<string, unknown> {
    return {
      enabled: this.entity.options.enabled,
    };
  }
}

class GetRenderPipelineRequestDTO extends HiCTAPIRequestDTO<GetRenderPipelineRequest> {
  toDTO(): Record<string, unknown> {
    return {};
  }
}

class SetRenderPipelineRequestDTO extends HiCTAPIRequestDTO<SetRenderPipelineRequest> {
  toDTO(): Record<string, unknown> {
    return this.entity.options;
  }
}

class ResetRenderPipelineRequestDTO extends HiCTAPIRequestDTO<ResetRenderPipelineRequest> {
  toDTO(): Record<string, unknown> {
    return {};
  }
}

function finiteNumberOr(value: unknown, fallback: number): number {
  if (typeof value === "string" && value.trim() === "") {
    return fallback;
  }
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
}

class SetVisualizationOptionsRequestDTO extends HiCTAPIRequestDTO<SetVisualizationOptionsRequest> {
  toDTO(): Record<string, unknown> {
    const options = this.entity.options.options;
    return {
      preLogBase: finiteNumberOr(options.preLogBase, -1),
      postLogBase: finiteNumberOr(options.postLogBase, -1),
      applyCoolerWeights: options.applyCoolerWeights,
      resolutionScaling: options.resolutionScaling,
      resolutionLinearScaling: options.resolutionLinearScaling,
      autoThresholdEnabled: options.autoThresholdEnabled,
      autoThresholdQuantile: finiteNumberOr(
        options.autoThresholdQuantile,
        0.995
      ),
      signalDisplayMode: options.signalDisplayMode,
      coolerWeightsNaNPolicy: options.coolerWeightsNaNPolicy,
      diagonalMask: options.diagonalMask,
      preserveRenderPipeline:
        this.entity.options.preserveRenderPipeline ?? false,
      renderPipeline: this.entity.options.renderPipeline,
      colormap: ColormapDTO.fromEntity(options.colormap).json,
    };
  }
}

class SetViewportExpectedProfileRequestDTO extends HiCTAPIRequestDTO<SetViewportExpectedProfileRequest> {
  toDTO(): Record<string, unknown> {
    return {
      bpResolution: this.entity.options.bpResolution,
      startRowPx: this.entity.options.startRowPx,
      endRowPx: this.entity.options.endRowPx,
      startColPx: this.entity.options.startColPx,
      endColPx: this.entity.options.endColPx,
    };
  }
}

class ReverseSelectionRangeRequestDTO extends HiCTAPIRequestDTO<ReverseSelectionRangeRequest> {
  toDTO(): Record<string, unknown> {
    return {
      assemblyFormat: "compact-v1",
      startBP: this.entity.options.startBP,
      endBP: this.entity.options.endBP,
      ...(this.entity.options.exactContig ? { exactContig: true } : {}),
    };
  }
}
class MatrixExportInfoRequestDTO extends HiCTAPIRequestDTO<MatrixExportInfoRequest> {
  toDTO(): Record<string, unknown> {
    return { filename: this.entity.filename, outputFilename: this.entity.outputFilename };
  }
}

class StartConversionJobRequestDTO extends HiCTAPIRequestDTO<StartConversionJobRequest> {
  toDTO(): Record<string, unknown> {
    return {
      filename: this.entity.options.filename,
      exampleId: this.entity.options.exampleId,
      assemblyFilename: this.entity.options.assemblyFilename,
      useCurrentAssembly: this.entity.options.useCurrentAssembly,
      approximateRebin: this.entity.options.approximateRebin,
      direction: this.entity.options.direction,
      outputFilename: this.entity.options.outputFilename,
      overwrite: this.entity.options.overwrite,
      resolutions: this.entity.options.resolutions,
      compression: this.entity.options.compression,
      compressionAlgorithm: this.entity.options.compressionAlgorithm,
      chunkSize: this.entity.options.chunkSize,
      parallelism: this.entity.options.parallelism,
      exportMode: this.entity.options.exportMode,
      baseResolution: this.entity.options.baseResolution,
      targetResolutions: this.entity.options.targetResolutions,
      balancing: this.entity.options.balancing,
      rebalanceDirect: this.entity.options.rebalanceDirect,
      memoryLimitBytes: this.entity.options.memoryLimitBytes,
      exportAllResolutions: this.entity.options.exportAllResolutions,
      buildResolutionPyramid: this.entity.options.buildResolutionPyramid,
      balanceInputCoolers: this.entity.options.balanceInputCoolers,
      balanceExportedCoolers: this.entity.options.balanceExportedCoolers,
      binTableFilename: this.entity.options.binTableFilename,
      chromSizesFilename: this.entity.options.chromSizesFilename,
      binSize: this.entity.options.binSize,
      oneBased: this.entity.options.oneBased,
      countAsFloat: this.entity.options.countAsFloat,
    };
  }
}

class StartBatchConversionJobsRequestDTO extends HiCTAPIRequestDTO<StartBatchConversionJobsRequest> {
  toDTO(): Record<string, unknown> {
    return {
      files: this.entity.options.files,
      assemblyFilename: this.entity.options.assemblyFilename,
      assemblyFilenameByFile: this.entity.options.assemblyFilenameByFile,
      approximateRebin: this.entity.options.approximateRebin,
      parallelJobs: this.entity.options.parallelJobs,
      parallelism: this.entity.options.parallelism,
      overwrite: this.entity.options.overwrite,
      resolutions: this.entity.options.resolutions,
      compression: this.entity.options.compression,
      compressionAlgorithm: this.entity.options.compressionAlgorithm,
      chunkSize: this.entity.options.chunkSize,
      exportMode: this.entity.options.exportMode,
      baseResolution: this.entity.options.baseResolution,
      targetResolutions: this.entity.options.targetResolutions,
      balancing: this.entity.options.balancing,
      rebalanceDirect: this.entity.options.rebalanceDirect,
      memoryLimitBytes: this.entity.options.memoryLimitBytes,
      exportAllResolutions: this.entity.options.exportAllResolutions,
      buildResolutionPyramid: this.entity.options.buildResolutionPyramid,
      balanceInputCoolers: this.entity.options.balanceInputCoolers,
      balanceExportedCoolers: this.entity.options.balanceExportedCoolers,
      binTableFilename: this.entity.options.binTableFilename,
      chromSizesFilename: this.entity.options.chromSizesFilename,
      binSize: this.entity.options.binSize,
      oneBased: this.entity.options.oneBased,
      countAsFloat: this.entity.options.countAsFloat,
    };
  }
}

class ConvertAssemblyToAgpRequestDTO extends HiCTAPIRequestDTO<ConvertAssemblyToAgpRequest> {
  toDTO(): Record<string, unknown> {
    return {
      filename: this.entity.options.filename,
      outputFilename: this.entity.options.outputFilename,
      overwrite: this.entity.options.overwrite,
    };
  }
}

class StartDotplotJobsRequestDTO extends HiCTAPIRequestDTO<StartDotplotJobsRequest> {
  toDTO(): Record<string, unknown> {
    return {
      fastaFiles: this.entity.options.fastaFiles,
      outputDirectory: this.entity.options.outputDirectory,
      binSize: this.entity.options.binSize,
      resolutions: this.entity.options.resolutions,
      referenceMapFilename: this.entity.options.referenceMapFilename,
      assemblyAgpFilename: this.entity.options.assemblyAgpFilename,
      minimizerK: this.entity.options.minimizerK,
      minimizerWindow: this.entity.options.minimizerWindow,
      minChainScore: this.entity.options.minChainScore,
      skipDiagonal: this.entity.options.skipDiagonal,
      dropNearDiagonalBins: this.entity.options.dropNearDiagonalBins,
      sampleBp: this.entity.options.sampleBp,
      minAlignmentLength: this.entity.options.minAlignmentLength,
      extraMinimap2Args: this.entity.options.extraMinimap2Args,
      alignerPreference: this.entity.options.alignerPreference,
      alignmentThreads: this.entity.options.alignmentThreads,
      conversionThreads: this.entity.options.conversionThreads,
      overwrite: this.entity.options.overwrite,
      acceptLargeOutput: this.entity.options.acceptLargeOutput,
    };
  }
}

class SetDotplotAlignerPreferenceRequestDTO extends HiCTAPIRequestDTO<SetDotplotAlignerPreferenceRequest> {
  toDTO(): Record<string, unknown> {
    return {
      alignerPreference: this.entity.alignerPreference,
    };
  }
}

class ListDotplotJobsRequestDTO extends HiCTAPIRequestDTO<ListDotplotJobsRequest> {
  toDTO(): Record<string, unknown> {
    return {};
  }
}

class StopDotplotJobRequestDTO extends HiCTAPIRequestDTO<StopDotplotJobRequest> {
  toDTO(): Record<string, unknown> {
    return {};
  }
}

class ListConversionJobsRequestDTO extends HiCTAPIRequestDTO<ListConversionJobsRequest> {
  toDTO(): Record<string, unknown> {
    return {};
  }
}

class GetConversionJobRequestDTO extends HiCTAPIRequestDTO<GetConversionJobRequest> {
  toDTO(): Record<string, unknown> {
    return {};
  }
}

class StopConversionJobRequestDTO extends HiCTAPIRequestDTO<StopConversionJobRequest> {
  toDTO(): Record<string, unknown> {
    return {};
  }
}

class RenameContigRequestDTO extends HiCTAPIRequestDTO<RenameContigRequest> {
  toDTO(): Record<string, unknown> {
    return {
      contigId: this.entity.options.contigId,
      newName: this.entity.options.newName,
    };
  }
}

class RenameScaffoldRequestDTO extends HiCTAPIRequestDTO<RenameScaffoldRequest> {
  toDTO(): Record<string, unknown> {
    return {
      scaffoldId: this.entity.options.scaffoldId,
      newName: this.entity.options.newName,
    };
  }
}

class ExportNameMappingRequestDTO extends HiCTAPIRequestDTO<ExportNameMappingRequest> {
  toDTO(): Record<string, unknown> {
    return {};
  }
}

class ImportNameMappingRequestDTO extends HiCTAPIRequestDTO<ImportNameMappingRequest> {
  toDTO(): Record<string, unknown> {
    return {
      contigs: this.entity.options.contigs,
      scaffolds: this.entity.options.scaffolds,
    };
  }
}

class ReloadTilesRequestDTO extends HiCTAPIRequestDTO<ReloadTilesRequest> {
  toDTO(): Record<string, unknown> {
    return {};
  }
}

class MoveSelectionRangeRequestDTO extends HiCTAPIRequestDTO<MoveSelectionRangeRequest> {
  toDTO(): Record<string, unknown> {
    return {
      assemblyFormat: "compact-v1",
      startBP: this.entity.options.startBP,
      endBP: this.entity.options.endBP,
      targetStartBP: this.entity.options.targetStartBP,
      ...(this.entity.options.exactContig ? { exactContig: true } : {}),
    };
  }
}

class SplitContigRequestDTO extends HiCTAPIRequestDTO<SplitContigRequest> {
  toDTO(): Record<string, unknown> {
    return {
      assemblyFormat: "compact-v1",
      splitPx: this.entity.options.splitPx,
      bpResolution: this.entity.options.bpResolution,
    };
  }
}

class SplitContigAtBpRequestDTO extends HiCTAPIRequestDTO<SplitContigAtBpRequest> {
  toDTO(): Record<string, unknown> {
    return { assemblyFormat: "compact-v1", ...this.entity.options };
  }
}

class OpenFileRequestDTO extends HiCTAPIRequestDTO<OpenFileRequest> {
  toDTO(): Record<string, unknown> {
    return {
      filename: this.entity.options.filename,
      fastaFilename: this.entity.options.fastaFilename,
    };
  }
}

class LinkFASTARequestDTO extends HiCTAPIRequestDTO<LinkFASTARequest> {
  toDTO(): Record<string, unknown> {
    return {
      fastaFilename: this.entity.options.fastaFilename,
      allowMismatch: this.entity.options.allowMismatch,
      source: this.entity.options.source,
    };
  }
}
class LoadAGPRequestDTO extends HiCTAPIRequestDTO<LoadAGPRequest> {
  toDTO(): Record<string, unknown> {
    return {
      agpFilename: this.entity.options.agpFilename,
      source: this.entity.options.source,
      missingComponentsPolicy: this.entity.options.missingComponentsPolicy,
      skipProblemLines: this.entity.options.skipProblemLines,
      checkedSha256: this.entity.options.checkedSha256,
    };
  }
}

class CheckAGPRequestDTO extends HiCTAPIRequestDTO<CheckAGPRequest> {
  toDTO(): Record<string, unknown> {
    return { agpFilename: this.entity.options.agpFilename, source: this.entity.options.source };
  }
}

class ApplyJuiceboxAssemblyRequestDTO extends HiCTAPIRequestDTO<ApplyJuiceboxAssemblyRequest> {
  toDTO(): Record<string, unknown> {
    return {
      assemblyFilename: this.entity.options.assemblyFilename,
      fastaFilename: this.entity.options.fastaFilename,
      source: this.entity.options.source,
    };
  }
}

class GroupContigsIntoScaffoldRequestDTO extends HiCTAPIRequestDTO<GroupContigsIntoScaffoldRequest> {
  toDTO(): Record<string, unknown> {
    return {
      assemblyFormat: "compact-v1",
      startBP: this.entity.options.startBP,
      endBP: this.entity.options.endBP,
      scaffoldName: this.entity.options.newScaffoldName,
      spacerLength: this.entity.options.spacerLength,
    };
  }
}

class SetNormalizationRequestDTO extends HiCTAPIRequestDTO<SetNormalizationRequest> {
  toDTO(): Record<string, unknown> {
    return this.entity.options.normalizationSettings as unknown as Record<
      string,
      unknown
    >;
  }
}

class SetContrastRangeRequestDTO extends HiCTAPIRequestDTO<SetContrastRangeRequest> {
  toDTO(): Record<string, unknown> {
    return this.entity.options.contrastRangeSettings as unknown as Record<
      string,
      unknown
    >;
  }
}

class GetCurrentSignalRangeRequestDTO extends HiCTAPIRequestDTO<GetCurrentSignalRangeRequest> {
  toDTO(): Record<string, unknown> {
    return this.entity.options;
  }
}

class UngroupContigsFromScaffoldRequestDTO extends HiCTAPIRequestDTO<UngroupContigsFromScaffoldRequest> {
  toDTO(): Record<string, unknown> {
    return {
      assemblyFormat: "compact-v1",
      startBP: this.entity.options.startBP,
      endBP: this.entity.options.endBP,
    };
  }
}

class MoveSelectionToDebrisRequestDTO extends HiCTAPIRequestDTO<MoveSelectionToDebrisRequest> {
  toDTO(): Record<string, unknown> {
    return {
      assemblyFormat: "compact-v1",
      startBP: this.entity.options.startBP,
      endBP: this.entity.options.endBP,
    };
  }
}

class ListFilesRequestDTO extends HiCTAPIRequestDTO<ListFilesRequest> {
  toDTO(): Record<string, unknown> {
    return {};
  }
}

class ListFilesDetailedRequestDTO extends HiCTAPIRequestDTO<ListFilesDetailedRequest> {
  toDTO(): Record<string, unknown> {
    return {};
  }
}

class ListDirectoryRequestDTO extends HiCTAPIRequestDTO<ListDirectoryRequest> {
  toDTO(): Record<string, unknown> {
    return {
      directory: this.entity.options.directory,
      trackPicker: this.entity.options.trackPicker,
    };
  }
}

class ListCoolerFilesRequestDTO extends HiCTAPIRequestDTO<ListCoolerFilesRequest> {
  toDTO(): Record<string, unknown> {
    return {};
  }
}

class ListConvertibleMatrixFilesRequestDTO extends HiCTAPIRequestDTO<ListConvertibleMatrixFilesRequest> {
  toDTO(): Record<string, unknown> {
    return {};
  }
}

class ListTrackFilesRequestDTO extends HiCTAPIRequestDTO<ListTrackFilesRequest> {
  toDTO(): Record<string, unknown> {
    return {};
  }
}

class ResolveMatrixSourceRequestDTO extends HiCTAPIRequestDTO<ResolveMatrixSourceRequest> {
  toDTO(): Record<string, unknown> {
    return {
      filename: this.entity.options.filename,
      buildResolutionPyramid: this.entity.options.buildResolutionPyramid,
      balanceInputCoolers: this.entity.options.balanceInputCoolers,
    };
  }
}

class DropAllCachesRequestDTO extends HiCTAPIRequestDTO<DropAllCachesRequest> {
  toDTO(): Record<string, unknown> {
    return {};
  }
}

class CleanupProcessedStorageRequestDTO extends HiCTAPIRequestDTO<CleanupProcessedStorageRequest> {
  toDTO(): Record<string, unknown> {
    return { action: this.entity.action, ids: this.entity.ids };
  }
}

class OpenTrackRequestDTO extends HiCTAPIRequestDTO<OpenTrackRequest> {
  toDTO(): Record<string, unknown> {
    return {
      checkCompatibility: this.entity.options.checkCompatibility,
      filename: this.entity.options.filename,
      name: this.entity.options.name,
      color: this.entity.options.color,
    };
  }
}

class OpenCoolerWeightsTrackRequestDTO extends HiCTAPIRequestDTO<OpenCoolerWeightsTrackRequest> {
  toDTO(): Record<string, unknown> {
    return {
      mode: this.entity.options.mode,
      name: this.entity.options.name,
      color: this.entity.options.color,
      source: this.entity.options.source,
    };
  }
}

class ProbeTrackCompatibilityRequestDTO extends HiCTAPIRequestDTO<ProbeTrackCompatibilityRequest> {
  toDTO(): Record<string, unknown> {
    return {
      filename: this.entity.options.filename,
    };
  }
}

class ListTracksRequestDTO extends HiCTAPIRequestDTO<ListTracksRequest> {
  toDTO(): Record<string, unknown> {
    return {};
  }
}

class UpdateTrackRequestDTO extends HiCTAPIRequestDTO<UpdateTrackRequest> {
  toDTO(): Record<string, unknown> {
    return {
      trackId: this.entity.options.trackId,
      visible: this.entity.options.visible,
      color: this.entity.options.color,
      name: this.entity.options.name,
      renderMode: this.entity.options.renderMode,
      aggregationMode: this.entity.options.aggregationMode,
      logScale: this.entity.options.logScale,
      rangeAuto: this.entity.options.rangeAuto,
      rangeMin: this.entity.options.rangeMin,
      rangeMax: this.entity.options.rangeMax,
    };
  }
}

class RemoveTrackRequestDTO extends HiCTAPIRequestDTO<RemoveTrackRequest> {
  toDTO(): Record<string, unknown> {
    return {
      action: this.entity.options.action,
      trackId: this.entity.options.trackId,
    };
  }
}

class ReorderTrackRequestDTO extends HiCTAPIRequestDTO<ReorderTrackRequest> {
  toDTO(): Record<string, unknown> {
    return {
      trackId: this.entity.options.trackId,
      targetIndex: this.entity.options.targetIndex,
    };
  }
}

class QueryTracks1DRequestDTO extends HiCTAPIRequestDTO<QueryTracks1DRequest> {
  toDTO(): Record<string, unknown> {
    const dto: Record<string, unknown> = {
      widthPx: this.entity.options.widthPx,
      bpResolution: this.entity.options.bpResolution,
    };
    if (this.entity.options.sequenceScale !== undefined)
      dto.sequenceScale = this.entity.options.sequenceScale;
    if (this.entity.options.unit) {
      dto.unit = this.entity.options.unit;
    }
    if (this.entity.options.startPx !== undefined) {
      dto.startPx = this.entity.options.startPx;
    }
    if (this.entity.options.endPx !== undefined) {
      dto.endPx = this.entity.options.endPx;
    }
    if (this.entity.options.startBin !== undefined) {
      dto.startBin = this.entity.options.startBin;
    }
    if (this.entity.options.endBin !== undefined) {
      dto.endBin = this.entity.options.endBin;
    }
    if (this.entity.options.startBP !== undefined) {
      dto.startBP = this.entity.options.startBP;
    }
    if (this.entity.options.endBP !== undefined) {
      dto.endBP = this.entity.options.endBP;
    }
    return dto;
  }
}

class SearchTrackFeaturesRequestDTO extends HiCTAPIRequestDTO<SearchTrackFeaturesRequest> {
  toDTO(): Record<string, unknown> {
    return {
      query: this.entity.options.query,
      limit: this.entity.options.limit,
      offset: this.entity.options.offset,
      trackId: this.entity.options.trackId,
    };
  }
}

class GetTrackFeatureContextRequestDTO extends HiCTAPIRequestDTO<GetTrackFeatureContextRequest> {
  toDTO(): Record<string, unknown> {
    const dto: Record<string, unknown> = {
      widthPx: this.entity.options.widthPx,
      bpResolution: this.entity.options.bpResolution,
      marginScreens: this.entity.options.marginScreens,
    };
    if (this.entity.options.sequenceScale !== undefined)
      dto.sequenceScale = this.entity.options.sequenceScale;
    if (this.entity.options.unit) {
      dto.unit = this.entity.options.unit;
    }
    if (this.entity.options.startPx !== undefined) {
      dto.startPx = this.entity.options.startPx;
    }
    if (this.entity.options.endPx !== undefined) {
      dto.endPx = this.entity.options.endPx;
    }
    if (this.entity.options.startBin !== undefined) {
      dto.startBin = this.entity.options.startBin;
    }
    if (this.entity.options.endBin !== undefined) {
      dto.endBin = this.entity.options.endBin;
    }
    if (this.entity.options.startBP !== undefined) {
      dto.startBP = this.entity.options.startBP;
    }
    if (this.entity.options.endBP !== undefined) {
      dto.endBP = this.entity.options.endBP;
    }
    return dto;
  }
}

class StartTracksPrecomputeRequestDTO extends HiCTAPIRequestDTO<StartTracksPrecomputeRequest> {
  toDTO(): Record<string, unknown> {
    return {
      trackId: this.entity.options.trackId,
      force: this.entity.options.force,
    };
  }
}

class GetTracksPrecomputeStatusRequestDTO extends HiCTAPIRequestDTO<GetTracksPrecomputeStatusRequest> {
  toDTO(): Record<string, unknown> {
    return {};
  }
}

class ProbeTrackPrecomputeCacheRequestDTO extends HiCTAPIRequestDTO<ProbeTrackPrecomputeCacheRequest> {
  toDTO(): Record<string, unknown> {
    return {
      filename: this.entity.options.filename,
    };
  }
}

class ListFASTAFilesRequestDTO extends HiCTAPIRequestDTO<ListFASTAFilesRequest> {
  toDTO(): Record<string, unknown> {
    return {};
  }
}
class ListAGPFilesRequestDTO extends HiCTAPIRequestDTO<ListAGPFilesRequest> {
  toDTO(): Record<string, unknown> {
    return {};
  }
}

class EmptyBodyRequestDTO extends HiCTAPIRequestDTO<HiCTAPIRequest> {
  toDTO(): Record<string, unknown> {
    return {};
  }
}

class StartExampleDownloadRequestDTO extends HiCTAPIRequestDTO<StartExampleDownloadRequest> {
  toDTO(): Record<string, unknown> {
    const { exampleId, tlsTrust } = this.entity.options;
    return tlsTrust === undefined ? { exampleId } : { exampleId, tlsTrust };
  }
}

class StartFastaOnlyRequestDTO extends HiCTAPIRequestDTO<StartFastaOnlyRequest> {
  toDTO(): Record<string, unknown> {
    return {
      fastaFilename: this.entity.options.fastaFilename,
      splitAtN: this.entity.options.splitAtN,
      minNRun: this.entity.options.minNRun,
    };
  }
}

type NormalizationRequest =
  | PrepareCoverageNormalizationRequest
  | CoverageNormalizationStatusRequest
  | ViewportWeightCoverageRequest
  | CancelCoverageNormalizationRequest
  | SelectNormalizationWeightsRequest;

class NormalizationRequestDTO extends HiCTAPIRequestDTO<NormalizationRequest> {
  toDTO(): Record<string, unknown> {
    return { ...this.entity.options };
  }
}

class CloseFileRequestDTO extends HiCTAPIRequestDTO<CloseFileRequest> {
  toDTO(): Record<string, unknown> {
    return this.entity.discardAutosave ? { discardAutosave: true } : {};
  }
}

class SessionAvailabilityRequestDTO extends HiCTAPIRequestDTO<SessionAvailabilityRequest> {
  toDTO(): Record<string, never> {
    return {};
  }
}

class AttachSessionRequestDTO extends HiCTAPIRequestDTO<AttachSessionRequest> {
  toDTO(): Record<string, unknown> {
    return {};
  }
}

class GetFastaForAssemblyRequestDTO extends HiCTAPIRequestDTO<GetFastaForAssemblyRequest> {
  toDTO(): Record<string, unknown> {
    return {
      source: this.entity.options.source,
      preserveImportedGaps: true,
      useRenamedContigs: this.entity.options.useRenamedContigs,
    };
  }
}
class GetAGPForAssemblyRequestDTO extends HiCTAPIRequestDTO<GetAGPForAssemblyRequest> {
  toDTO(): Record<string, unknown> {
    return { preserveImportedGaps: true, useRenamedContigs: this.entity.options.useRenamedContigs };
  }
}

class GetFastaForSelectionRequestDTO extends HiCTAPIRequestDTO<GetFastaForSelectionRequest> {
  toDTO(): Record<string, unknown> {
    return {
      fromBpX: this.entity.options.fromBpX,
      fromBpY: this.entity.options.fromBpY,
      toBpX: this.entity.options.toBpX,
      toBpY: this.entity.options.toBpY,
      horizontalSource: this.entity.options.horizontalSource,
      verticalSource: this.entity.options.verticalSource,
    };
  }
}

export {
  HiCTAPIRequestDTO,
  OpenFileRequestDTO,
  ListFilesRequestDTO,
  ListFilesDetailedRequestDTO,
  ListDirectoryRequestDTO,
  CloseFileRequestDTO,
  AttachSessionRequestDTO,
  ResolveMatrixSourceRequestDTO,
  DropAllCachesRequestDTO,
  MatrixExportInfoRequestDTO,
  StartConversionJobRequestDTO,
  StartBatchConversionJobsRequestDTO,
  StartDotplotJobsRequestDTO,
  SetDotplotAlignerPreferenceRequestDTO,
  ListDotplotJobsRequestDTO,
  StopDotplotJobRequestDTO,
  ListConversionJobsRequestDTO,
  GetConversionJobRequestDTO,
  StopConversionJobRequestDTO,
  RenameContigRequestDTO,
  RenameScaffoldRequestDTO,
  ExportNameMappingRequestDTO,
  ImportNameMappingRequestDTO,
  ReloadTilesRequestDTO,
  GetFastaForAssemblyRequestDTO,
  GetAGPForAssemblyRequestDTO,
  GroupContigsIntoScaffoldRequestDTO,
  UngroupContigsFromScaffoldRequestDTO,
  ReverseSelectionRangeRequestDTO,
  SetNormalizationRequestDTO,
  SetContrastRangeRequestDTO,
  GetCurrentSignalRangeRequestDTO,
  ListTrackFilesRequestDTO,
  OpenTrackRequestDTO,
  ProbeTrackCompatibilityRequestDTO,
  ListTracksRequestDTO,
  UpdateTrackRequestDTO,
  RemoveTrackRequestDTO,
  ReorderTrackRequestDTO,
  QueryTracks1DRequestDTO,
  SearchTrackFeaturesRequestDTO,
  GetTrackFeatureContextRequestDTO,
  StartTracksPrecomputeRequestDTO,
  GetTracksPrecomputeStatusRequestDTO,
  ProbeTrackPrecomputeCacheRequestDTO,
  ListCoolerFilesRequestDTO,
  SplitContigRequestDTO,
  SplitContigAtBpRequestDTO,
  MoveSelectionToDebrisRequestDTO,
  GetVisualizationOptionsRequestDTO,
  SetVisualizationOptionsRequestDTO,
  SetViewportExpectedProfileRequestDTO,
  GetWorkerDiagnosticsRequestDTO,
  GetNativeProcessingStatusRequestDTO,
  SetNativeProcessingEnabledRequestDTO,
};

class RestoreSessionRequestDTO extends HiCTAPIRequestDTO<RestoreSessionRequest> {
  toDTO(): Record<string, unknown> {
    return this.entity.document;
  }
}

class GetSessionSnapshotRequestDTO extends HiCTAPIRequestDTO<GetSessionSnapshotRequest> {
  toDTO(): Record<string, unknown> {
    return {
      verifyAssemblyRoundTrip: this.entity.verifyAssemblyRoundTrip,
      fingerprintFiles: this.entity.fingerprintFiles,
      verifyTrackDefinitions: this.entity.verifyTrackDefinitions,
      fullFingerprints: this.entity.fullFingerprints,
    };
  }
}

export class RemoteBlastRetrievalRequestDTO {
  constructor(private readonly entity: RemoteBlastRetrievalRequest) {}
  toDTO(): object {
    return this.entity.options;
  }
}
import type { DotplotRegion } from "../api/request";

/** Older servers only sent bounding ranges. A split bound cannot recover its pieces. */
export function decodeDotplotRegion(
  region: Omit<DotplotRegion, "rowFragments" | "columnFragments"> &
    Partial<Pick<DotplotRegion, "rowFragments" | "columnFragments">>
): DotplotRegion {
  return {
    ...region,
    rowFragments: region.rowFragments ?? (region.split ? [] : [region.rows]),
    columnFragments: region.columnFragments ?? (region.split ? [] : [region.columns]),
  };
}
