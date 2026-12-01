import MultiStopGradient from "@/app/core/visualization/colormap/MultiStopGradient";
import { layerColorPresets } from "@/app/core/visualization/colormap/layerColorMaps";
import type { SourceLayerResponse } from "@/app/core/net/api/RequestManager";
import type { LayerHalf } from "@/app/core/net/api/request";
import type VisualizationOptions from "@/app/core/visualization/VisualizationOptions";
import SimpleLinearGradient from "@/app/core/visualization/colormap/SimpleLinearGradient";
import type { DataLayer } from "@/app/stores/layersStore";

const names = { HIC: "Hi-C", DOTPLOT: "Dotplot", MODDOTPLOT: "ModDotPlot", COMPARISON: "Comparison" };

export const layerKind = (layer: SourceLayerResponse) => names[layer.kind];
export const layerPlacement = (half: LayerHalf) =>
  half === "UPPER" ? "above diagonal" : half === "LOWER" ? "below diagonal" : "full square";

export const layerSwatch = (layer: SourceLayerResponse) => layer.kind === "MODDOTPLOT"
  ? "linear-gradient(90deg,#2c7bb6,#ffffbf,#d7191c)"
  : layer.kind === "DOTPLOT" ? "#000000" : layer.assembly ? "#e05b5b" : "#2563eb";

export const layerHalves: readonly { id: LayerHalf; short: string; label: string }[] = [
  { id: "FULL", short: "Full", label: "Full square" },
  { id: "UPPER", short: "◥ Above", label: "◥ Above diagonal" },
  { id: "LOWER", short: "◣ Below", label: "◣ Below diagonal" },
];

export interface LayerLegendEntry {
  id: string;
  label: string;
  marker: string;
  colors: readonly string[];
  opacity: number;
}

export function layerLegendEntry(layer: DataLayer, options?: VisualizationOptions): LayerLegendEntry {
  const map = options?.colormap;
  const colors = map instanceof MultiStopGradient ? map.stops.map(stop => stop.color.HEXA)
    : map instanceof SimpleLinearGradient
      ? map.palette === "viridis" ? layerColorPresets.Viridis : [map.endColorRGBA.HEX]
      : layer.kind === "MODDOTPLOT" ? layerColorPresets["Blue–Yellow–Red"]
      : layer.kind === "DOTPLOT" ? ["#000000"] : [layerSwatch(layer)];
  return {
    id: layer.id,
    label: `${layer.displayName} · ${layerKind(layer)}${layer.opacity === 1 ? "" : ` · ${Math.round(layer.opacity * 100)}%`}`,
    marker: layer.half === "UPPER" ? "◥" : layer.half === "LOWER" ? "◣" : "■",
    colors,
    opacity: layer.opacity,
  };
}
