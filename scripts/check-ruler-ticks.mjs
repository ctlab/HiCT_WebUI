import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
function load(path, overrides = {}) {
  const file = new URL(path, import.meta.url);
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  }).outputText;
  vm.runInNewContext(code, {
    module,
    exports: module.exports,
    require: (name) => overrides[name] ?? require(name),
  });
  return module.exports;
}

const core = "../src/app/core";
const common = load(`${core}/domain/common.ts`);
const { default: Holder } = load(
  `${core}/mapmanagers/ContigDimensionHolder.ts`,
  {
    "@/CommonUtils": {
      __esModule: true,
      default: { clamp: (x, min, max) => Math.max(min, Math.min(max, x)) },
    },
    "../domain/common": common,
  }
);
const ticks = load(`${core}/controls/rulerTicks.ts`);
const hiddenSelection = load(`${core}/mapmanagers/hiddenSelection.ts`, {
  "../format/formatSignal": load(`${core}/format/formatSignal.ts`),
});
const { RulerControl } = load(`${core}/controls/RulerControl.ts`, {
  "./rulerTicks": ticks,
  "../visualization/floatingPanel": {},
  "../mapmanagers/hiddenSelection": hiddenSelection,
  "ol/control": { Control: class {} },
  "ol/proj": {},
  "@/app/stores/styleStore": {},
  "@/app/stores/uiSettingsStore": {},
});
const { ContigDirection, ContigHideType } = common;
const resolution = 1000;
const makeContig = (id, length, { hidden = false, reversed = false, binSize = resolution } = {}) => ({
  contigId: id,
  contigName: `contig ${id}`,
  contigLengthBp: length,
  direction: reversed ? ContigDirection.REVERSED : ContigDirection.FORWARD,
  contigLengthBins: new Map([[binSize, Math.ceil(length / binSize)]]),
  presenceAtResolution: new Map([
    [
      binSize,
      hidden ? ContigHideType.FORCED_HIDDEN : ContigHideType.FORCED_SHOWN,
    ],
  ]),
});
const holder = new Holder([
  makeContig(0, 2501),
  makeContig(1, 900, { hidden: true }),
  makeContig(2, 1500, { reversed: true }),
  makeContig(3, 500),
  // Two components from a split, with a nonaligned source boundary.
  makeContig(4, 1701),
  makeContig(5, 2401),
]);
const prefix = holder.prefix_sum_px.get(resolution);
const pixelMapSize = prefix.at(-1);
const control = Object.create(RulerControl.prototype);
control.contigDimensionHolder = holder;
control.rulerCoordinateMode = { value: "global" };
control.mapManager = {
  scaffoldHolder: {
    getScaffoldLocusByBp: (bp) => ({
      scaffoldId: bp < 4901 ? 0 : 1,
      scaffoldName: bp < 4901 ? "scaffold A" : "scaffold B",
      startBp: bp < 4901 ? 0 : 4901,
    }),
  },
};

assert.equal(ticks.rulerMajorStep(1), 100);
assert.equal(ticks.rulerMajorStep(11), 2000);
assert.equal(ticks.rulerMajorStep(0.005), 1);
const fraction = 0.002;
const mapStartScreen = 14.25;
const options = {
  axisStart: mapStartScreen,
  axisEnd: mapStartScreen + pixelMapSize / fraction,
  mapStartScreen,
  fraction,
  pixelMapSize,
  resolutionDescriptor: { bpResolution: resolution },
};
for (const mode of ["global", "contig", "scaffold"]) {
  control.rulerCoordinateMode.value = mode;
  const layout = control.getRulerLayout(options);
  assert.ok(layout.ticks.length > 20, mode);
  assert.equal(layout.unit, "bp");
  assert.equal(layout.breaks.length, 1);
  assert.equal(layout.breaks[0].bp, 900);
  assert.equal(layout.breaks[0].count, 1);
  assert.equal(layout.breaks[0].screen, mapStartScreen + prefix[2] / fraction);
  for (const tick of layout.ticks) {
    assert.ok(tick.bp < 2501 || tick.bp >= 3401, "tick in a hidden interval");
    const px = (tick.screen - mapStartScreen) * fraction;
    assert.ok(
      Math.abs(holder.getFractionalBpOfPx(px, resolution) - tick.bp) < 1e-6,
      `${mode}: tick at ${tick.screen} represents bp ${tick.bp}`
    );
    assert.equal(Boolean(tick.label), tick.major, "minor ticks are unlabeled");
  }
  if (mode === "contig") {
    for (const bp of [0, 3401, 4901, 5401, 7102])
      assert.ok(
        layout.ticks.some((tick) => tick.bp === bp && tick.label === "0")
      );
  }
  if (mode === "scaffold")
    assert.ok(
      layout.ticks.some((tick) => tick.bp === 4901 && tick.label === "0")
    );
}

const scoped = control.getRulerLayout({
  ...options,
  axisStart: mapStartScreen + 4.2 / fraction,
  axisEnd: mapStartScreen + 6.5 / fraction,
});
assert.ok(scoped.ticks.length > 0);
assert.ok(
  scoped.ticks.every(
    (tick) =>
      tick.screen >= mapStartScreen + 4.2 / fraction &&
      tick.screen <= mapStartScreen + 6.5 / fraction
  )
);
const dense = control.getRulerLayout({
  ...options,
  axisEnd: mapStartScreen + pixelMapSize / 4,
  fraction: 4,
});
assert.ok(dense.contigs.some((band) => band.count > 1));

const edges = new Holder([
  makeContig(0, 600, { hidden: true }),
  makeContig(1, 1500),
  makeContig(2, 700, { hidden: true }),
]);
control.contigDimensionHolder = edges;
const edgePixelSize = edges.prefix_sum_px.get(resolution).at(-1);
const edgeLayout = control.getRulerLayout({
  ...options,
  axisEnd: mapStartScreen + edgePixelSize / fraction,
  pixelMapSize: edgePixelSize,
});
assert.deepEqual(
  Array.from(edgeLayout.breaks, ({ bp }) => bp),
  [600, 700]
);

console.log(
  "Ruler ticks preserve assembly coordinates across hidden spans, reversals, split components, scopes and one-bin contigs."
);

// At 50 kb an assembly coordinate can jump by a full major step at a
// collapsed span. Capture the actual text calls on both ruler axes.
const coarseBp = 50_000;
const atBothLevels = (id, length, { hidden = false, short = false } = {}) => {
  const contig = makeContig(id, length, { hidden });
  contig.contigLengthBins.set(coarseBp, Math.ceil(length / coarseBp));
  contig.presenceAtResolution.set(coarseBp, hidden || short ? ContigHideType.FORCED_HIDDEN : ContigHideType.FORCED_SHOWN);
  return contig;
};
const coarseHolder = new Holder([
  atBothLevels(0, 200_020_000),
  ...Array.from({ length: 520 }, (_, index) =>
    atBothLevels(index + 1, 48_000, { short: true })
  ),
  atBothLevels(521, 26_000_000),
]);
const coarseSize = coarseHolder.prefix_sum_px.get(coarseBp).at(-1);
const coarseRuler = Object.create(RulerControl.prototype);
coarseRuler.contigDimensionHolder = coarseHolder;
coarseRuler.rulerCoordinateMode = { value: "global" };
coarseRuler.mapBackgroundColor = { value: { L: 100 } };
coarseRuler.mapManager = { scaffoldHolder: { getScaffoldLocusByBp: () => undefined } };
const coarseLayout = coarseRuler.getRulerLayout({
  axisStart: 0,
  axisEnd: 680,
  mapStartScreen: -3700,
  fraction: 1,
  pixelMapSize: coarseSize,
  resolutionDescriptor: { bpResolution: coarseBp },
});
assert.equal(coarseLayout.unit, "Mb");
assert.equal(coarseLayout.breaks.length, 1);
assert.equal(coarseLayout.breaks[0].count, 520);
assert.equal(coarseLayout.breaks[0].shortCount, 520);
assert.equal(hiddenSelection.collapsedContigTooltip(coarseLayout.breaks[0].shortCount, coarseBp),
  "520 contigs shorter than one 50 kb bin. Zoom in to see them.");
for (const direction of ["horizontal", "vertical"]) {
  coarseRuler.direction = direction;
  coarseRuler.canvas = direction === "horizontal"
    ? { width: 680, height: 64 } : { width: 112, height: 680 };
  const labels = [];
  const context = {
    save() {},
    restore() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    stroke() {},
    measureText: (label) => ({ width: label.length * 6 }),
    fillText(label, x, y) {
      const length = label.length * 6;
      labels.push(direction === "vertical" ? [y - 6, y + 6] :
        this.textAlign === "center" ? [x - length / 2, x + length / 2] : [x - length, x]);
    },
  };
  coarseRuler.drawRulerTicks(context, coarseLayout.ticks, coarseLayout.unit, 0, 680);
  assert.ok(labels.length > 3, direction);
  labels.sort(([a], [b]) => a - b);
  labels.slice(1).forEach(([start], index) => {
    assert.ok(start > labels[index][1], `${direction}: overlapping labels around collapsed contigs`);
  });
}

console.log("Both ruler axes keep major labels separate at a collapsed span on the 50 kb grid.");

const warningHolder = new Holder([
  atBothLevels(0, 100_000),
  atBothLevels(1, 4_000, { hidden: true }),
  atBothLevels(2, 26_000, { short: true }),
  atBothLevels(3, 100_000),
]);
const warn = (columnStart, columnEnd, rowStart, rowEnd, bp) =>
  hiddenSelection.hiddenSelectionWarning(warningHolder, { columnStart, columnEnd, rowStart, rowEnd }, bp);
const permanent = warn(98_000, 103_000, 102_000, 104_000, coarseBp);
assert.deepEqual(Array.from(permanent.lines), ["Not shown at any zoom: no Hi-C data. 1 contig, 4 kb"]);
const coarseOnly = warn(110_000, 130_000, 100, 200, coarseBp);
assert.equal(coarseOnly.hidden.count, 0);
assert.equal(coarseOnly.short.count, 1);
assert.equal(coarseOnly.short.length, 20_000);
assert.deepEqual(Array.from(coarseOnly.shortCenterBp), [120_000, 150]);
const both = warn(98_000, 130_000, 99_000, 120_000, coarseBp);
assert.equal(both.lines.length, 2);
assert.equal(both.short.length, 26_000);
assert.equal(both.hidden.length, 4_000);
assert.equal(both.dialogLines.length, 2);
const fine = warn(98_000, 130_000, 99_000, 120_000, resolution);
assert.deepEqual(Array.from(fine.lines), Array.from(permanent.lines));
console.log("Selection warnings distinguish the two visibility causes, avoid double-counting and follow zoom.");

// Enumerate source-bin/base intersections independently of the mapping formula.
for (const reversed of [false, true]) {
  for (const anchor of [-999, -501, -1, 0]) {
    const length = 2501;
    const intervals = [];
    for (let start = anchor; start < length; start += resolution) {
      intervals.push([
        Math.max(0, start),
        Math.min(length, start + resolution),
      ]);
    }
    if (reversed) intervals.reverse();
    const d = makeContig(0, length, { reversed });
    d.contigLengthBins.set(resolution, intervals.length);
    d.contigBinOffsets = new Map([[resolution, anchor]]);
    const clipped = new Holder([d]);
    // The live renderer ensures native levels as well as synthetic levels.
    clipped.ensureResolution(resolution);
    intervals.forEach(([start, end], bin) => {
      const expectedStart = reversed ? length - end : start;
      const expectedEnd = reversed ? length - start : end;
      assert.equal(clipped.getStartBpOfPx(bin, resolution), expectedStart);
      assert.equal(clipped.getStartBpOfBin(bin, resolution), expectedStart);
      for (let bp = expectedStart; bp < expectedEnd; bp++) {
        assert.equal(clipped.getPxContainingBp(bp, resolution), bin);
        assert.equal(clipped.getBinContainingBp(bp, resolution), bin);
        const pixel = clipped.getFractionalPxOfBp(bp + 0.5, resolution);
        assert.ok(
          Math.abs(clipped.getFractionalBpOfPx(pixel, resolution) - bp - 0.5) <
            1e-8
        );
      }
    });
  }
}
console.log(
  "Partial source-bin intersections preserve exact forward/reverse base and fractional coordinates."
);

// Sub-padding bands retain their rectangles but need no expensive text shaping.
const bandControl = Object.create(RulerControl.prototype);
bandControl.direction = "horizontal";
bandControl.canvas = { width: 100, height: 70 };
bandControl.getRulerStrokeColors = () => ({ mainStroke: "black" });
bandControl.setFillStrokeContrastColors = () => {};
const measured = [],
  rectangles = [],
  labels = [];
const context = new Proxy(
  {
    measureText: (label) => {
      measured.push(label);
      return { width: 8 };
    },
    fillRect: (...args) => rectangles.push(args),
    fillText: (label) => labels.push(label),
  },
  { get: (target, key) => target[key] ?? (() => {}) }
);
bandControl.drawEntityBands(context, {
  contigs: [
    { start: 0, end: 0.1, label: "tiny", count: 1 },
    { start: 1, end: 6.99, label: "narrow", count: 1 },
    { start: 7, end: 13, label: "boundary", count: 1 },
    { start: 14, end: 30, label: "fits", count: 1 },
  ],
  scaffolds: [],
  breaks: [],
});
assert.equal(rectangles.length, 4);
assert.deepEqual(measured, ["boundary", "fits"]);
assert.deepEqual(labels, ["fits"]);
console.log(
  "Dense ruler bands skip impossible labels while preserving geometry and fit boundaries."
);
