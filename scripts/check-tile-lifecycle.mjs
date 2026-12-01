import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const states = { LOADING: 1, EMPTY: 4, ERROR: 3 };
class Request {
  constructor() {
    this.listeners = {};
    this.headers = {};
    this.requestHeaders = {};
  }
  getResponseHeader(name) {
    return this.headers[name] ?? null;
  }
  getAllResponseHeaders() {
    return Object.entries(this.headers).map(([name, value]) => `${name}: ${value}\r\n`).join("");
  }
  addEventListener(name, fn) {
    this.listeners[name] = fn;
  }
  open(method, url) {
    this.method = method;
    this.url = url;
  }
  send(body) {
    this.body = body;
  }
  setRequestHeader(name, value) {
    this.requestHeaders[name] = value;
  }
  abort() {
    this.listeners.abort();
  }
}
const transpile = (file) => ts.transpileModule(fs.readFileSync(file, "utf8"), {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2020,
    esModuleInterop: true,
  },
}).outputText;
const activityModule = { exports: {} };
const activityFile = new URL("../src/app/core/mapmanagers/LayerTileActivity.ts", import.meta.url);
vm.runInNewContext(transpile(activityFile), {
  module: activityModule, exports: activityModule.exports, performance,
});
const { LayerTileActivity } = activityModule.exports;
const module = { exports: {} };
const file = new URL("../src/app/core/VersionedXYZSource.ts", import.meta.url);
vm.runInNewContext(
  transpile(file),
  {
    module,
    exports: module.exports,
    XMLHttpRequest: Request,
    require: (name) => {
      if (name === "ol/TileState") return states;
      if (name === "ol/source/XYZ") return class {};
      if (name === "vue") return { unref: (x) => x };
      if (name === "./mapmanagers/LayerTileActivity") return activityModule.exports;
      return {};
    },
  }
);
const Source = module.exports.VersionedXYZContactMapSource;
for (const method of ["loadPngTile", "loadBinarySignalTile"]) {
  for (const invalidated of [false, true]) {
    const source = Object.create(Source.prototype);
    Object.assign(source, {
      tileRequestEpoch: 0,
      activeTileRequests: new Set(),
      tileMetadata: new WeakMap(),
      tileFailure: new WeakMap(),
      figureTileContexts: new WeakMap(),
      layersManager: {
        tileActivity: new LayerTileActivity(),
        mapManager: { networkManager: { host: "http://localhost" } },
      },
      parseTileUrl: () => ({
        startRowPx: 0,
        endRowPx: 1,
        startColPx: 0,
        endColPx: 1,
      }),
    });
    let state = states.LOADING,
      transitions = 0;
    const tile = {
      setState: (value) => {
        state = value;
        transitions++;
      },
    };
    source[method](tile, {}, "http://localhost/get_tile");
    const request = [...source.activeTileRequests][0];
    if (invalidated) source.invalidatePendingTileRequests();
    else request.abort();
    assert.equal(
      state,
      states.EMPTY,
      `${method}: aborted tile must release its queue slot`
    );
    assert.equal(source.activeTileRequests.size, 0);
    request.listeners.error();
    assert.equal(transitions, 1, "late events cannot settle a tile twice");
  }
}
for (const method of ["loadPngTile", "loadBinarySignalTile"]) {
  for (const cached of [false, true]) {
    for (const marker of method === "loadPngTile"
      ? ["header", "json"]
      : ["header"]) {
      const source = Object.create(Source.prototype);
      Object.assign(source, {
        tileRequestEpoch: 0,
        activeTileRequests: new Set(),
        tileMetadata: new WeakMap(),
        tileFailure: new WeakMap(),
        figureTileContexts: new WeakMap(),
        layersManager: {
          tileActivity: new LayerTileActivity(),
          mapManager: { networkManager: { host: "http://localhost" } },
        },
        parseTileUrl: () => ({
          startRowPx: 0,
          endRowPx: 1,
          startColPx: 0,
          endColPx: 1,
        }),
      });
      const transitions = [];
      const previous = cached ? { image: "previous" } : undefined;
      const tile = {
        lastResponse: previous,
        setState: (state) => transitions.push(state),
      };
      const image = { src: "unchanged" };
      source[method](tile, image, "http://localhost/get_tile");
      const request = [...source.activeTileRequests][0];
      request.status = 200;
      request.response = {
        image: "cancelled-placeholder",
        cancelled: marker === "json",
      };
      if (marker === "header") request.headers["x-hict-cancelled"] = "true";
      request.listeners.load();
      request.listeners.error();
      assert.deepEqual(
        transitions,
        [states.EMPTY],
        `${method}: server cancellation settles exactly once`
      );
      assert.equal(
        image.src,
        "unchanged",
        "Do not decode cancellation placeholders or repaint cached pixels"
      );
      assert.equal(
        tile.lastResponse,
        previous,
        "Do not cache a cancelled result"
      );
      assert.equal(source.activeTileRequests.size, 0);
      if (method === "loadPngTile") assert.equal(source.tileFailure.get(tile), "cancelled");
    }
  }
}
console.log("PNG and binary tile abort lifecycle regressions passed.");

for (const stale of [false, true]) {
  const source = Object.create(Source.prototype);
  let failures = 0;
  const tile = { setState() {} };
  Object.assign(source, {
    tileRequestEpoch: 0,
    activeTileRequests: new Set(),
    tileMetadata: new WeakMap(),
    tileFailure: new WeakMap(),
    figureTileContexts: new WeakMap([[tile, "captured-context"]]),
    layersManager: {
      tileActivity: new LayerTileActivity(),
      figureRenderCaptureId: stale ? "next-context" : "captured-context",
      figureRenderCaptureFailed: () => failures++,
    },
  });
  source.loadPngTile(tile, {}, "http://localhost/get_tile");
  const request = [...source.activeTileRequests][0];
  request.listeners.error();
  assert.equal(
    failures,
    stale ? 0 : 1,
    "Only the active capture may fail on its tile error"
  );
  assert.equal(!!source.layersManager.figureRenderCaptureError, !stale);
  assert.equal(source.layersManager.tileActivity.perSecond(source.sourceName).errors, 1);
}
console.log(
  "Captured tile failures reject the active figure and ignore obsolete contexts."
);
