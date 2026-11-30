import type { ContactMapManager } from "@/app/core/mapmanagers/ContactMapManager";
import type { SecondarySourceStatusResponse } from "@/app/core/net/api/RequestManager";
import {
  GetVisualizationOptionsRequest,
  SetVisualizationOptionsRequest,
} from "@/app/core/net/api/request";
import { buildColorExpression } from "@/app/core/visualization/renderPipelineWizard";
import { useLayersStore } from "@/app/stores/layersStore";
import { useVisualizationOptionsStore } from "@/app/stores/visualizationOptionsStore";
import { useMatrixViewStore } from "@/app/stores/matrixViewStore";
import { modDotPlotLowerExpression } from "./modDotPlot";

export async function displaySequenceOverlay(
  manager: ContactMapManager,
  mode: "overlay" | "below" | "above",
  kind: "dotplot" | "moddotplot",
  status?: SecondarySourceStatusResponse,
  minimumIdentity = 80,
  preserveSecondaryStyle = false
): Promise<void> {
  const api = manager.networkManager.requestManager;
  if (!status) {
    const layers = useLayersStore();
    const matchesKind = kind === "moddotplot" ? "MODDOTPLOT" : "DOTPLOT";
    const layer = layers.usesRegisteredRenderer
      ? layers.layers.find(candidate => candidate.kind === matchesKind && !candidate.error)
      : undefined;
    if (layer) {
      const half = mode === "overlay" ? "FULL" : mode === "above" ? "UPPER" : "LOWER";
      await api.manageSources({ path: "/sources/update", options: { id: layer.id, half } });
      layers.update(layer.id, { half, visible: true, opacity: mode === "overlay" ? 0.65 : 1 });
      await manager.viewAndLayersManager.refreshRegisteredLayers();
      return;
    }
  }
  status ??= await api.getSecondarySourceStatus();
  if (!status.attached)
    throw new Error(
      "Attach a generated overlay using Tools → ModDotPlot… or View → Layers…"
    );
  if (kind === "moddotplot" && status.sequenceAnalysis?.kind !== "moddotplot")
    throw new Error(
      "This preset requires a ModDotPlot identity overlay. Alignment dotplots contain counts, not identity percentages."
    );
  manager.viewAndLayersManager.setSecondaryResolutionModel(
    status.compatibility
  );
  const options = useVisualizationOptionsStore();
  const primaryOptions = await api.getVisualizationOptions(
    new GetVisualizationOptionsRequest({})
  );
  if (options.signalDisplayMode !== "OBSERVED") {
    options.signalDisplayMode = "OBSERVED";
    await api.setVisualizationOptions(
      new SetVisualizationOptionsRequest({
        options: { ...primaryOptions, signalDisplayMode: "OBSERVED" },
        preserveRenderPipeline: true,
      })
    );
  }
  const existing = await api.getRenderPipelineConfig();
  // The shared sidebar store may currently display SECONDARY. Read PRIMARY
  // from its existing graph before replacing or regenerating the overlay.
  const findSource = (
    node: unknown,
    source: "PRIMARY" | "SECONDARY"
  ): Record<string, unknown> | undefined => {
    if (!node || typeof node !== "object") return undefined;
    const expression = node as Record<string, unknown>;
    const sources = new Set<string>();
    const visit = (value: unknown): void => {
      if (!value || typeof value !== "object") return;
      const item = value as Record<string, unknown>;
      if (item.type === "source") sources.add(String(item.source));
      Object.values(item).forEach(visit);
    };
    visit(expression);
    if (
      sources.size === 1 &&
      sources.has(source) &&
      ["colormap", "pixel_blend", "rgb", "hsl", "hsv"].includes(
        String(expression.type)
      )
    )
      return expression;
    for (const child of Object.values(expression)) {
      const found = findSource(child, source);
      if (found) return found;
    }
    return undefined;
  };
  const primary = existing.enabled
    ? findSource(existing.upperExpression, "PRIMARY") ??
      findSource(existing.lowerExpression, "PRIMARY") ??
      buildColorExpression("PRIMARY", primaryOptions)
    : buildColorExpression("PRIMARY", primaryOptions);
  const savedSecondary =
    preserveSecondaryStyle && existing.enabled
      ? findSource(existing.upperExpression, "SECONDARY") ??
        findSource(existing.lowerExpression, "SECONDARY")
      : undefined;
  const secondary =
    savedSecondary ??
    (kind === "dotplot"
      ? {
          type: "colormap",
          mode: "LINEAR",
          input: { type: "source", source: "SECONDARY" },
          startColor: "#00008000",
          endColor: "#000080ff",
          minSignal: 0,
          maxSignal: 20,
        }
      : modDotPlotLowerExpression(
          status.sequenceAnalysis?.minimumIdentity ?? minimumIdentity,
          status.sequenceAnalysis?.scoreScale ?? 10000
        ));
  const overlay = {
    type: "pixel_blend",
    mode: "OVER",
    top: secondary,
    bottom: primary,
    topOpacity: 0.65,
    bottomOpacity: 1,
  };
  await api.setRenderPipelineConfig({
    enabled: true,
    swapUpperLower: false,
    upperExpression:
      mode === "overlay" ? overlay : mode === "above" ? secondary : primary,
    lowerExpression:
      mode === "overlay" ? overlay : mode === "above" ? primary : secondary,
  });
  const matrixView = useMatrixViewStore();
  matrixView.setPresentationMode(mode === "overlay" ? "overlay" : "split");
  matrixView.setActiveVisualizationSource("SECONDARY");
  matrixView.setLayersSwapped(mode === "above");
  await manager.reloadTilesFromBackend();
}
