import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import TileState from "ol/TileState.js";

function load(relative, dependencies) {
  const contents = readFileSync(new URL(relative, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(contents, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true,
    },
  });
  const module = { exports: {} };
  runInNewContext(outputText, {
    exports: module.exports, require: (name) => dependencies[name] ?? {},
  });
  return module.exports;
}

const { VersionedXYZContactMapSource } = load("../src/app/core/VersionedXYZSource.ts", {
  "ol/source/XYZ": class {},
  "ol/TileState": TileState,
  vue: { unref: value => value },
});
const state = { usesRegisteredRenderer: true, layers: [{ id: "hic", version: 4, visible: false }] };
const { LayerStackRenderer } = load("../src/app/core/mapmanagers/LayerStackRenderer.ts", {
  "ol/layer/Tile": class {},
  "@/app/stores/layersStore": { useLayersStore: () => state },
});
const manager = {
  mapManager: { getMap: () => ({ getView: () => ({ getResolution: () => 1 }) }) },
  imageSizes: [10],
};
const renderer = new LayerStackRenderer(manager);

function tileSource(initialState) {
  let state = initialState;
  const source = Object.create(VersionedXYZContactMapSource.prototype);
  Object.assign(source, {
    tileCache: { getValues: () => [{ getState: () => state }] },
    activeTileRequests: new Set(),
    layersManager: { tileSize: 256 },
    setTileState: next => { state = next; },
    dispose: () => { source.disposed = true; },
  });
  return source;
}

const completed = tileSource(TileState.LOADED);
renderer.retain("hic", "full", 4, completed);
assert.equal(renderer.takeRetained("hic/4/full"), completed);

const empty = tileSource(TileState.EMPTY);
renderer.retain("hic", "full", 4, empty);
assert.equal(renderer.takeRetained("hic/4/full"), undefined);
assert.equal(empty.disposed, true);

const cancelled = tileSource(TileState.LOADED);
renderer.retain("hic", "upper", 4, cancelled);
cancelled.setTileState(TileState.EMPTY);
assert.equal(renderer.takeRetained("hic/4/upper"), undefined);
assert.equal(cancelled.disposed, true);

const oldVersion = tileSource(TileState.LOADED);
renderer.retain("hic", "lower", 4, oldVersion);
renderer.rendered.set("hic", { tileVersion: 4, layer: { getVisible: () => false } });
state.layers[0].version = 5;
const grid = { pixelResolution: 1, imageSizeIndex: 0 };
renderer.sync(grid, 1, grid, undefined, false);
assert.equal(renderer.takeRetained("hic/4/lower"), undefined);
assert.equal(oldVersion.disposed, true);
assert.equal(renderer.retainedBytes, 0);
console.log("A layer never reuses EMPTY tiles or retains tiles across a server version change.");
