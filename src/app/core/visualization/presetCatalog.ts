/*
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
 */

import type { TrackStylePresetBundle } from "@/app/core/tracks/TrackStylePreset";
import defaultOptions from "@/app/core/visualization/colormap/default_options.json";
import type {
  SessionVisualizationPreset,
  VisualizationPresetAction,
} from "@/app/stores/sessionStore";
import VisualizationOptions from "./VisualizationOptions";
import { validatedDiagonalMask } from "./diagonalMask";
import {
  parseRenderPipelinePreset,
  snapshotColorToRGBA,
  type RenderPipelinePreset,
} from "./renderPipelinePreset";
import Colormap from "./colormap/Colormap";
import SimpleLinearGradient from "./colormap/SimpleLinearGradient";
import MultiStopGradient from "./colormap/MultiStopGradient";
import { ColorTranslator } from "colortranslator";

export type VisualizationPresetRecord = {
  option_id: number;
  name: string;
  options: VisualizationOptions;
  backgroundColor: string;
  trackStyles?: TrackStylePresetBundle;
  signalThresholds?: {
    lowerSignalBound?: number;
    upperSignalBound?: number;
  };
  action?: VisualizationPresetAction;
  renderPipeline?: RenderPipelinePreset;
  origin: "builtin" | "session";
};

type UnknownRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is UnknownRecord =>
  typeof value === "object" && value !== null;

const safeColor = (value: unknown, fallback: string): ColorTranslator => {
  if (typeof value !== "string" || value.length > 128) {
    return new ColorTranslator(fallback, { legacyCSS: true });
  }
  try {
    return new ColorTranslator(value, { legacyCSS: true });
  } catch {
    return new ColorTranslator(fallback, { legacyCSS: true });
  }
};

export const parseVisualizationPresetAction = (
  raw: unknown
): VisualizationPresetAction | undefined => {
  if (!isRecord(raw)) {
    return undefined;
  }
  if (
    raw.type === "sequence-overlay" &&
    (raw.mode === "overlay" || raw.mode === "below" || raw.mode === "above") &&
    (raw.kind === "moddotplot" || raw.kind === "dotplot")
  ) {
    return { type: raw.type, mode: raw.mode, kind: raw.kind };
  }
  if (raw.type === "active-source-palette") {
    return {
      type: raw.type,
      startColor: safeColor(raw.startColor, "#31369500").RGBA,
      endColor: safeColor(raw.endColor, "#a50026").RGBA,
    };
  }
  return undefined;
};

export const serializeVisualizationOptions = (
  options: VisualizationOptions
): Record<string, unknown> => {
  const cmap = options.colormap;
  const colormap = cmap instanceof MultiStopGradient ? cmap.toWire() :
    cmap instanceof SimpleLinearGradient ? {
      colormapType: cmap.colormapType,
      startColorRGBAString: cmap.startColorRGBA.RGBA,
      endColorRGBAString: cmap.endColorRGBA.RGBA,
      minSignal: cmap.minSignal,
      maxSignal: cmap.maxSignal,
      ...(cmap.curve ? { curve: cmap.curve } : {}),
      ...(cmap.curveMode ? { curveMode: cmap.curveMode } : {}),
      ...(cmap.palette ? { palette: cmap.palette } : {}),
      ...(cmap.gamma !== 1 ? { gamma: cmap.gamma } : {}),
    } : { colormapType: cmap?.colormapType ?? "Unknown" };
  return {
    preLogBase: options.preLogBase,
    postLogBase: options.postLogBase,
    applyCoolerWeights: options.applyCoolerWeights ?? false,
    resolutionScaling: options.resolutionScaling ?? false,
    resolutionLinearScaling: options.resolutionLinearScaling ?? false,
    autoThresholdEnabled: options.autoThresholdEnabled ?? false,
    autoThresholdQuantile: options.autoThresholdQuantile ?? 0.995,
    signalDisplayMode: options.signalDisplayMode ?? "OBSERVED",
    coolerWeightsNaNPolicy:
      options.coolerWeightsNaNPolicy ?? "REPLACE_NANS_WITH_ONE",
    diagonalMask: options.diagonalMask,
    colormap,
  };
};

export const deserializeVisualizationOptions = (
  raw: Record<string, unknown>
): VisualizationOptions => {
  const preLogBase = typeof raw.preLogBase === "number" ? raw.preLogBase : -1;
  const postLogBase =
    typeof raw.postLogBase === "number" ? raw.postLogBase : 10;
  const applyCoolerWeights =
    typeof raw.applyCoolerWeights === "boolean"
      ? raw.applyCoolerWeights
      : false;
  const resolutionScaling =
    typeof raw.resolutionScaling === "boolean" ? raw.resolutionScaling : false;
  const resolutionLinearScaling =
    typeof raw.resolutionLinearScaling === "boolean"
      ? raw.resolutionLinearScaling
      : false;
  const autoThresholdEnabled =
    typeof raw.autoThresholdEnabled === "boolean"
      ? raw.autoThresholdEnabled
      : false;
  const autoThresholdQuantile =
    typeof raw.autoThresholdQuantile === "number" &&
    Number.isFinite(raw.autoThresholdQuantile)
      ? raw.autoThresholdQuantile
      : 0.995;
  const signalDisplayMode =
    raw.signalDisplayMode === "EXPECTED" ||
    raw.signalDisplayMode === "OBSERVED_OVER_EXPECTED"
      ? raw.signalDisplayMode
      : "OBSERVED";
  const coolerWeightsNaNPolicy =
    raw.coolerWeightsNaNPolicy === "DISABLE_WEIGHTS" ||
    raw.coolerWeightsNaNPolicy === "REPLACE_NANS_WITH_ZERO" ||
    raw.coolerWeightsNaNPolicy === "REPLACE_NANS_WITH_ONE"
      ? raw.coolerWeightsNaNPolicy
      : "REPLACE_NANS_WITH_ONE";
  let cmapRaw = isRecord(raw.colormap) ? raw.colormap : {};
  if (cmapRaw.type === "SimpleLinearGradient") {
    cmapRaw = { ...cmapRaw, colormapType: "SimpleLinearGradient",
      startColorRGBAString: snapshotColorToRGBA(cmapRaw.startColor),
      endColorRGBAString: snapshotColorToRGBA(cmapRaw.endColor) };
  } else if (cmapRaw.type === "MultiStopGradient" && Array.isArray(cmapRaw.stops)) {
    const stops = cmapRaw.stops.map((stop: unknown) => {
      if (!isRecord(stop)) throw new Error("Invalid saved gradient stop.");
      return { position: stop.position, colorRGBAString: snapshotColorToRGBA(stop.color) };
    });
    cmapRaw = { ...cmapRaw, colormapType: "MultiStopGradient", stops };
  }
  const cmapType =
    typeof cmapRaw.colormapType === "string" ? cmapRaw.colormapType : "Unknown";
  let cmap: Colormap;
  if (cmapType === "SimpleLinearGradient") {
    const startColor =
      typeof cmapRaw.startColorRGBAString === "string"
        ? cmapRaw.startColorRGBAString
        : "rgba(0,255,0,0.0)";
    const endColor =
      typeof cmapRaw.endColorRGBAString === "string"
        ? cmapRaw.endColorRGBAString
        : "rgba(0,96,0,1.0)";
    const minSignal =
      typeof cmapRaw.minSignal === "number" ? cmapRaw.minSignal : 0;
    const maxSignal =
      typeof cmapRaw.maxSignal === "number" ? cmapRaw.maxSignal : 1;
    cmap = new SimpleLinearGradient(
      safeColor(startColor, "rgba(0,255,0,0.0)"),
      safeColor(endColor, "rgba(0,96,0,1.0)"),
      minSignal,
      maxSignal,
      cmapRaw.gamma === undefined ? 1 : Number(cmapRaw.gamma),
      cmapRaw.curve,
      cmapRaw.curveMode,
      cmapRaw.palette === "viridis" ? "viridis" : undefined
    );
  } else if (cmapType === "MultiStopGradient") {
    cmap = MultiStopGradient.fromWire(cmapRaw);
  } else {
    cmap = new Colormap(cmapType);
  }
  return new VisualizationOptions(
    preLogBase,
    postLogBase,
    applyCoolerWeights,
    resolutionScaling,
    resolutionLinearScaling,
    cmap,
    autoThresholdEnabled,
    autoThresholdQuantile,
    signalDisplayMode,
    coolerWeightsNaNPolicy,
    false,
    0,
    validatedDiagonalMask(raw.diagonalMask)
  );
};

export const getVisualizationSignalThresholds = (
  options: VisualizationOptions
): {
  lowerSignalBound?: number;
  upperSignalBound?: number;
} => {
  const cmap = options.colormap;
  if (cmap instanceof SimpleLinearGradient || cmap instanceof MultiStopGradient) {
    return {
      lowerSignalBound: cmap.minSignal,
      upperSignalBound: cmap.maxSignal,
    };
  }
  return {};
};

const toPresetRecord = (
  option: {
    option_id?: number;
    name?: string;
    options?: Record<string, unknown>;
    backgroundColor?: string;
    trackStyles?: TrackStylePresetBundle;
    signalThresholds?: {
      lowerSignalBound?: number;
      upperSignalBound?: number;
    };
    action?: unknown;
    renderPipeline?: unknown;
  },
  optionId: number,
  origin: "builtin" | "session"
): VisualizationPresetRecord => ({
  option_id: option.option_id ?? optionId,
  name: option.name ?? `Preset ${optionId}`,
  options: deserializeVisualizationOptions(option.options ?? {}),
  backgroundColor: option.backgroundColor ?? "rgba(255,255,255,1.0)",
  trackStyles: option.trackStyles,
  action: parseVisualizationPresetAction(option.action),
  renderPipeline: parseRenderPipelinePreset(option.renderPipeline),
  signalThresholds:
    option.signalThresholds ??
    getVisualizationSignalThresholds(
      deserializeVisualizationOptions(option.options ?? {})
    ),
  origin,
});

const extractBuiltinPresetRows = (): Array<{
  option_id?: number;
  name?: string;
  options?: Record<string, unknown>;
  backgroundColor?: string;
  trackStyles?: TrackStylePresetBundle;
  signalThresholds?: {
    lowerSignalBound?: number;
    upperSignalBound?: number;
  };
  action?: unknown;
}> => {
  const data = isRecord(defaultOptions)
    ? ((defaultOptions as UnknownRecord).data as UnknownRecord | undefined)
    : undefined;
  if (!data) {
    return [];
  }
  const source = Array.isArray(data.savedVisualizationPresets)
    ? data.savedVisualizationPresets
    : Array.isArray(data.savedLocations)
    ? data.savedLocations
    : [];
  return source.filter(isRecord) as Array<{
    option_id?: number;
    name?: string;
    options?: Record<string, unknown>;
    backgroundColor?: string;
    trackStyles?: TrackStylePresetBundle;
    signalThresholds?: {
      lowerSignalBound?: number;
      upperSignalBound?: number;
    };
    action?: unknown;
    renderPipeline?: unknown;
  }>;
};

export const loadBuiltinVisualizationPresets =
  (): VisualizationPresetRecord[] =>
    extractBuiltinPresetRows().map((option, index) =>
      toPresetRecord(option, index, "builtin")
    );

export const mergeVisualizationPresets = (
  sessionPresets: SessionVisualizationPreset[]
): VisualizationPresetRecord[] => {
  const builtins = loadBuiltinVisualizationPresets();
  const session = sessionPresets.filter(preset => !preset.layerKind).map((preset, index) =>
    toPresetRecord(
      {
        option_id: preset.option_id ?? index,
        name: preset.name,
        options: preset.options,
        backgroundColor: preset.backgroundColor,
        trackStyles: preset.trackStyles as TrackStylePresetBundle | undefined,
        signalThresholds: preset.signalThresholds,
        action: preset.action,
        renderPipeline: preset.renderPipeline,
      },
      index,
      "session"
    )
  );
  return [...builtins, ...session];
};
