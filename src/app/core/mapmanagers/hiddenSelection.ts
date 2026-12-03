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
  return hiddenRegionsWarning(holder, [{ start: region.rowStart, end: region.rowEnd }],
    [{ start: region.columnStart, end: region.columnEnd }], resolution);
}

type Interval = { start: number; end: number };

export function hiddenRegionsWarning(holder: ContigDimensionHolder, rows: readonly Interval[],
                                     columns: readonly Interval[], resolution: number) {
  const intervals: Interval[] = [];
  for (const item of [...rows, ...columns].sort((a, b) => a.start - b.start)) {
    const previous = intervals.at(-1);
    if (previous && item.start <= previous.end) previous.end = Math.max(previous.end, item.end);
    else intervals.push({ ...item });
  }
  const hidden = { count: 0, length: 0 };
  const short = { count: 0, length: 0 };
  let shortColumnBp: number | undefined, shortRowBp: number | undefined;
  for (let i = 0; i < holder.contig_count; i++) {
    const start = holder.prefix_sum_bp[i], end = holder.prefix_sum_bp[i + 1];
    let overlap = 0;
    for (const interval of intervals)
      overlap += Math.max(0, Math.min(end, interval.end) - Math.max(start, interval.start));
    if (!overlap) continue;
    if (holder.isHiddenContig(i)) {
      hidden.count++;
      hidden.length += overlap;
    } else if (isShortContigCollapsed(holder, i, resolution)) {
      short.count++;
      short.length += overlap;
      const column = columns.find((interval) => end > interval.start && start < interval.end);
      const row = rows.find((interval) => end > interval.start && start < interval.end);
      if (shortColumnBp === undefined && column)
        shortColumnBp = (Math.max(start, column.start) + Math.min(end, column.end)) / 2;
      if (shortRowBp === undefined && row)
        shortRowBp = (Math.max(start, row.start) + Math.min(end, row.end)) / 2;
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
      shortColumnBp ?? (columns[0].start + columns[0].end) / 2,
      shortRowBp ?? (rows[0].start + rows[0].end) / 2,
    ],
  };
}
