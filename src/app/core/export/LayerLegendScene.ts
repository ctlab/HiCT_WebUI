import type { LayerLegendEntry } from "@/app/ui/components/sidebar/layerLabels";

const ns = "http://www.w3.org/2000/svg";

export function paintLayerLegend(
  scene: { svg: SVGSVGElement; canvas: HTMLCanvasElement },
  entries: readonly LayerLegendEntry[],
  bounds: { left: number; top: number; width: number; height: number }
): void {
  if (entries.length === 0) return;
  const context = scene.canvas.getContext("2d")!;
  context.save();
  try {
    context.font = '12px "HiCT Sans"';
    const labelWidth = Math.min(225, Math.ceil(Math.max(...entries.map(entry => context.measureText(entry.label).width))));
    const width = labelWidth + 45;
    const height = 12 + entries.length * 18;
    const scale = Math.min(1, bounds.width / (width + 28), bounds.height / (height + 28));
    const x = bounds.left + bounds.width - (width + 14) * scale;
    const y = bounds.top + 14 * scale;
    context.translate(x, y);
    context.scale(scale, scale);
    const group = document.createElementNS(ns, "g");
    group.setAttribute("id", "hict-layer-legend");
    group.setAttribute("transform", `translate(${x} ${y}) scale(${scale})`);
    function element(tag: "rect" | "text", attributes: Record<string, string | number>) {
      const node = document.createElementNS(ns, tag);
      for (const [attribute, value] of Object.entries(attributes)) node.setAttribute(attribute, String(value));
      group.append(node);
      return node;
    }
    element("rect", { x: 0, y: 0, width, height, rx: 8, fill: "#ffffff", "fill-opacity": 0.95, stroke: "#d0d5dd" });
    context.beginPath();
    context.roundRect(0, 0, width, height, 8);
    context.fillStyle = "rgba(255,255,255,0.95)";
    context.fill();
    context.strokeStyle = "#d0d5dd";
    context.stroke();
    for (const [index, entry] of entries.entries()) {
      const baseline = 19 + index * 18;
      const xSwatch = 24;
      const stopWidth = 11 / entry.colors.length;
      for (const [stop, fill] of entry.colors.entries()) {
        const x = xSwatch + stopWidth * stop;
        element("rect", { x, y: baseline - 10, width: stopWidth, height: 11, fill, opacity: entry.opacity });
        context.globalAlpha = entry.opacity;
        context.fillStyle = fill;
        context.fillRect(x, baseline - 10, stopWidth, 11);
      }
      context.globalAlpha = 1;
      function text(value: string, x: number, fill: string) {
        element("text", { x, y: baseline, fill, "font-family": "HiCT Sans", "font-size": 12 }).textContent = value;
        context.fillStyle = fill;
        context.fillText(value, x, baseline);
      }
      let label = entry.label;
      if (context.measureText(label).width > labelWidth) {
        const shortened = Array.from(label);
        while (shortened.length && context.measureText(shortened.join("") + "…").width > labelWidth) shortened.pop();
        label = shortened.join("") + "…";
      }
      text(entry.marker, 9, "#475467");
      text(label, 41, "#344054");
    }
    scene.svg.append(group);
  } finally { context.restore(); }
}
