import { formatLength } from "../format/formatSignal";
import type ContigDimensionHolder from "./ContigDimensionHolder";
import type { RegionBounds } from "./regionSelection";

export function hiddenSelectionWarning(holder: ContigDimensionHolder, region: RegionBounds): string {
  const intervals = [[region.rowStart, region.rowEnd], [region.columnStart, region.columnEnd]]
    .sort((a, b) => a[0] - b[0]);
  if (intervals[1][0] <= intervals[0][1])
    intervals[0][1] = Math.max(intervals[0][1], intervals.pop()![1]);
  let count = 0, length = 0;
  for (let i = 0; i < holder.contig_count; i++) {
    const start = holder.prefix_sum_bp[i], end = holder.prefix_sum_bp[i + 1];
    if (!holder.isHiddenContig(i)) continue;
    let overlap = 0;
    for (const [lo, hi] of intervals)
      overlap += Math.max(0, Math.min(end, hi) - Math.max(start, lo));
    if (overlap > 0) {
      count++;
      length += overlap;
    }
  }
  return count ? `Selection includes hidden contigs: ${count} ${count === 1 ? "contig" : "contigs"}, ${formatLength(length)}, not shown here.` : "";
}
