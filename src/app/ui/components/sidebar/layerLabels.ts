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
  ? "linear-gradient(90deg,#440154,#21918c,#fde725)"
  : layer.kind === "DOTPLOT" ? "#c2410c" : layer.assembly ? "#e05b5b" : "#2563eb";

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

const viridis = ["#440154", "#3b528b", "#21918c", "#5ec962", "#fde725"];

export function layerLegendEntry(layer: DataLayer, options?: VisualizationOptions): LayerLegendEntry {
  const map = options?.colormap;
  const colors = map instanceof SimpleLinearGradient
    ? map.palette === "viridis" ? viridis : [map.endColorRGBA.HEX]
    : layer.kind === "MODDOTPLOT" ? viridis : [layerSwatch(layer)];
  return {
    id: layer.id,
    label: `${layer.displayName} · ${layerKind(layer)}${layer.opacity === 1 ? "" : ` · ${Math.round(layer.opacity * 100)}%`}`,
    marker: layer.half === "UPPER" ? "◥" : layer.half === "LOWER" ? "◣" : "■",
    colors,
    opacity: layer.opacity,
  };
}
