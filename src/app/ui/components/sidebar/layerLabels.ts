import type { SourceLayerResponse } from "@/app/core/net/api/RequestManager";
import type { LayerHalf } from "@/app/core/net/api/request";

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
