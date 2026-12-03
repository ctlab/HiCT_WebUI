import { formatLength } from "../format/formatSignal";
import type ContigDimensionHolder from "./ContigDimensionHolder";
import type { RegionBounds } from "./regionSelection";

export function isShortContigCollapsed(holder: ContigDimensionHolder, index: number, resolution: number): boolean {
  const prefix = holder.prefix_sum_px.get(resolution);
  return !!prefix && prefix[index] === prefix[index + 1] && !holder.isHiddenContig(index) &&
    holder.prefix_sum_bp[index + 1] - holder.prefix_sum_bp[index] < resolution;
}

const contigCount = (count: number) => `${count} ${count === 1 ? "contig" : "contigs"}`;

export function collapsedContigTooltip(count: number, resolution: number): string {
  return `${contigCount(count)} shorter than one ${formatLength(resolution)} bin. Zoom in to see them.`;
}

export function hiddenSelectionWarning(holder: ContigDimensionHolder, region: RegionBounds, resolution: number) {
  const row = [region.rowStart, region.rowEnd];
  const column = [region.columnStart, region.columnEnd];
  const intervals = [[...row], [...column]]
    .sort((a, b) => a[0] - b[0]);
  if (intervals[1][0] <= intervals[0][1])
    intervals[0][1] = Math.max(intervals[0][1], intervals.pop()![1]);
  const hidden = { count: 0, length: 0 };
  const short = { count: 0, length: 0 };
  let shortColumnBp: number | undefined, shortRowBp: number | undefined;
  for (let i = 0; i < holder.contig_count; i++) {
    const start = holder.prefix_sum_bp[i], end = holder.prefix_sum_bp[i + 1];
    let overlap = 0;
    for (const [lo, hi] of intervals)
      overlap += Math.max(0, Math.min(end, hi) - Math.max(start, lo));
    if (!overlap) continue;
    if (holder.isHiddenContig(i)) {
      hidden.count++;
      hidden.length += overlap;
    } else if (isShortContigCollapsed(holder, i, resolution)) {
      short.count++;
      short.length += overlap;
      if (shortColumnBp === undefined && end > column[0] && start < column[1])
        shortColumnBp = (Math.max(start, column[0]) + Math.min(end, column[1])) / 2;
      if (shortRowBp === undefined && end > row[0] && start < row[1])
        shortRowBp = (Math.max(start, row[0]) + Math.min(end, row[1])) / 2;
    }
  }
  const lines = [
    hidden.count ? `Not shown at any zoom: no Hi-C data. ${contigCount(hidden.count)}, ${formatLength(hidden.length)}` : "",
    short.count ? `Not shown at ${formatLength(resolution)}: shorter than one bin. ${contigCount(short.count)}, ${formatLength(short.length)}. Zoom in to see them.` : "",
  ].filter(Boolean);
  const dialogLines = [
    hidden.count ? `Selection includes hidden contigs: ${contigCount(hidden.count)}, ${formatLength(hidden.length)}, not shown here.` : "",
    short.count ? `Includes ${short.count} short contigs that are drawn only at finer zoom; they are included in the result.` : "",
  ].filter(Boolean);
  return {
    lines, dialogLines, hidden, short,
    shortCenterBp: [
      shortColumnBp ?? (region.columnStart + region.columnEnd) / 2,
      shortRowBp ?? (region.rowStart + region.rowEnd) / 2,
    ],
  };
}
