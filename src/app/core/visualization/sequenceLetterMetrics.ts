const BASES = "ACGTNW";
const DENSE_BASES = "ACGTNWRYSKMBDHVX";
const FULL_FONT = "bold 14px 'HiCT Sans', sans-serif";
const DENSE_MIN = 8;
const EXIT_RATIO = 0.9;
const widthCache = new Map<string, number>();
let context: CanvasRenderingContext2D | null | undefined;

function glyphWidth(font: string, bases: string, fallback: number, ink: boolean): number {
  const fonts = document.fonts;
  if (fonts?.status === "loading") widthCache.clear();
  const cached = widthCache.get(font);
  if (cached !== undefined) return cached;
  context ??= document.createElement("canvas").getContext("2d");
  if (!context) return fallback;
  context.font = font;
  const width = Math.max(...Array.from(bases, base => {
    const metrics = context!.measureText(base);
    const bounds = metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight;
    return ink && Number.isFinite(bounds) ? Math.max(metrics.width, bounds) : metrics.width;
  })) || fallback;
  if (fonts?.status !== "loading") widthCache.set(font, width);
  return width;
}

const denseFont = (px: number) => `${px}px 'HiCT Mono', monospace`;

/** Use CSS pixel spacing for every consumer, independent of the canvas backing size. */
export function sequenceLetterLayout(pxPerBase: number, alreadyVisible = false) {
  const minGlyphWidth = glyphWidth(denseFont(DENSE_MIN), DENSE_BASES, 4.8, true);
  const threshold = Math.max(4.5, (minGlyphWidth + 0.5) / EXIT_RATIO);
  const fullThreshold = glyphWidth(FULL_FONT, BASES, 10, false) + 3;
  const show = pxPerBase >= threshold * (alreadyVisible ? EXIT_RATIO : 1);
  if (pxPerBase >= fullThreshold) {
    return { show, fontPx: 14, font: FULL_FONT, threshold };
  }
  const fraction = pxPerBase > threshold ? (pxPerBase - threshold) / (fullThreshold - threshold) : 0;
  let fontPx = Math.min(14, Math.floor(DENSE_MIN + (14 - DENSE_MIN) * fraction));
  while (fontPx > DENSE_MIN && glyphWidth(denseFont(fontPx), DENSE_BASES, fontPx * 0.6, true) > pxPerBase - 0.5) {
    fontPx--;
  }
  return { show, fontPx, font: denseFont(fontPx), threshold };
}
