import type { SourceCapabilities } from "../net/SourceCapabilities";
import { formatLength } from "../format/formatSignal";

type MatrixSource = "PRIMARY" | "SECONDARY";
type Placement = "upper" | "lower" | "base" | "overlay";

export interface SourceResolutionInfo {
  name: string;
  filename: string;
  placement: Placement;
  requestedBp: number;
  displayedBp?: number;
  loading: boolean;
}

export function layerTileResolution(
  tile: {
    nativeBp: number;
    legacyProjection?: unknown;
    sample?: { resolution: number; metadata?: { nativeBp: number; path?: string; serverMs: number } };
  },
  desiredBp?: number
) {
  const native = tile.sample?.metadata?.nativeBp ?? tile.nativeBp;
  const resolution = Math.round(tile.sample?.resolution ?? native);
  if (!Number.isFinite(resolution) || resolution <= 0) return undefined;
  const path = tile.sample?.metadata?.path;
  const projected = path ? path === "projected" : Boolean(tile.legacyProjection);
  const description = path === "sequence-bp" || (resolution === 1 && native > 1)
    ? "base-pair grid"
    : projected && Number.isFinite(native) && native > 0
      ? `projected ×${Number((resolution / native).toPrecision(3))} from ${formatLength(native)}`
      : desiredBp !== undefined && resolution !== desiredBp
        ? `shown at ${formatLength(resolution)}`
        : "native";
  return {
    bp: formatLength(resolution), description, resolution, native,
    serverMs: tile.sample?.metadata?.serverMs,
    compact: projected && native !== resolution && Number.isFinite(native) && native > 0
      ? `${formatLength(resolution)} · from ${formatLength(native)}`
      : `${formatLength(resolution)} · ${description}`,
  };
}

function sourceReferences(value: unknown, found = new Set<MatrixSource>()) {
  if (!value || typeof value !== "object") return found;
  if (
    "source" in value &&
    (value.source === "PRIMARY" || value.source === "SECONDARY")
  )
    found.add(value.source);
  for (const child of Object.values(value)) sourceReferences(child, found);
  return found;
}

const cachedPlacements = new WeakMap<
  Record<string, unknown>,
  [Placement, Placement]
>();

export function sourcePlacements(
  config: Record<string, unknown> | undefined
): [Placement, Placement] {
  if (!config) return ["upper", "lower"];
  const cached = cachedPlacements.get(config);
  if (cached) return cached;
  let result: [Placement, Placement] = ["upper", "lower"];
  if (config.enabled) {
    const upper = sourceReferences(config.upperExpression);
    const lower = sourceReferences(config.lowerExpression);
    if (
      upper.size === 1 &&
      lower.size === 1 &&
      upper.has("SECONDARY") &&
      lower.has("PRIMARY")
    )
      result = ["lower", "upper"];
    else if (
      !(
        upper.size === 1 &&
        lower.size === 1 &&
        upper.has("PRIMARY") &&
        lower.has("SECONDARY")
      )
    )
      result = ["base", "overlay"];
  }
  if (config.swapUpperLower && result[0] !== "base")
    result = [result[1], result[0]];
  cachedPlacements.set(config, result);
  return result;
}

export function resolutionSourceName(
  source: MatrixSource,
  filename: string,
  capabilities?: SourceCapabilities
): string {
  switch (capabilities?.units) {
    case "CONTACT_COUNT":
      return source === "PRIMARY" ? "Hi-C" : "Hi-C (2nd map)";
    case "IDENTITY_PERCENT":
      return "ModDotPlot";
    case "ALIGNMENT_PRESENCE":
    case "ALIGNMENT_SAMPLE_COUNT":
      return "Dotplot";
    case "SEQUENCE_ONLY":
      return "FASTA";
    default:
      return (
        filename
          .split(/[/\\]/)
          .at(-1)
          ?.replace(/\.(?:hict\.)?hdf5$|\.m?cool$|\.hic$/i, "") ||
        (source === "PRIMARY" ? "Hi-C" : "Secondary map")
      );
  }
}

export function sourceResolutionRatio(bp: number): string {
  return `1:${bp.toLocaleString("en-US")}`;
}

export function sourceResolutionValue(source: SourceResolutionInfo): string {
  const requested = sourceResolutionRatio(source.requestedBp);
  if (!source.loading)
    return sourceResolutionRatio(source.displayedBp ?? source.requestedBp);
  return source.displayedBp === undefined
    ? `${requested} · loading`
    : `${requested} · loading, showing ${sourceResolutionRatio(
        source.displayedBp
      )}`;
}

export function sourceResolutionLabel(
  sources: readonly SourceResolutionInfo[]
): string {
  return sources
    .map(
      (source) =>
        `${source.placement} ${source.name} ${sourceResolutionValue(source)}`
    )
    .join("; ");
}
