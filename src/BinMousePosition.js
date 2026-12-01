/*
 Copyright (c) 2021-2026 Aleksandr Serdiukov, Anton Zamyatin, Aleksandr Sinitsyn, Vitalii Dravgelis and Computer Technologies Laboratory ITMO University team.

 Permission is hereby granted, free of charge, to any person obtaining a copy of
 this software and associated documentation files (the "Software"), to deal in
 the Software without restriction, including without limitation the rights to
 use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
 the Software, and to permit persons to whom the Software is furnished to do so,
 subject to the following conditions:

 The above copyright notice and this permission notice shall be included in all
 copies or substantial portions of the Software.

 THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
 FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
 COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
 IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
 CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

"use strict";

import { MousePosition } from "ol/control";
import {
  getTransformFromProjections,
  getUserProjection,
  identityTransform,
} from "ol/proj";
import TileLayer from "ol/layer/Tile";
import { inView } from "ol/layer/Layer";
import { containsCoordinate } from "ol/extent";
import { watch } from "vue";
import { useUiSettingsStore } from "@/app/stores/uiSettingsStore";
import { layerSwatch } from "@/app/ui/components/sidebar/layerLabels";

import { formatBp, formatLength } from "./app/core/format/formatSignal";
import {
  sourceResolutionLabel,
  sourceResolutionValue,
} from "./app/core/visualization/sourceResolutionInfo";

function resolutionRows(sources) {
  const rows = document.createElement("div");
  rows.className = "hict-source-resolutions";
  for (const source of sources) {
    const placement = document.createElement("span");
    placement.className = "source-placement";
    placement.textContent = source.placement;
    const name = document.createElement("span");
    name.className = "source-name";
    name.title = source.filename || source.name;
    const characters = [...source.name];
    name.textContent =
      characters.length > 18
        ? characters.slice(0, 17).join("") + "…"
        : source.name;
    const resolution = document.createElement("span");
    resolution.className = source.loading
      ? "source-resolution loading"
      : "source-resolution";
    resolution.textContent = sourceResolutionValue(source);
    rows.append(placement, name, resolution);
  }
  return rows.outerHTML;
}

function tileResolutionRows(layers, desiredBp) {
  const rows = document.createElement("div");
  rows.className = "hict-layer-resolutions";
  rows.setAttribute("aria-label", "Layer resolutions");
  for (const { layer, nativeBp, sample, legacyProjection, state } of layers) {
    const row = document.createElement("div");
    row.className = "hict-layer-resolution";
    row.dataset.layerId = layer.id;
    const label = document.createElement("span");
    label.className = "layer-resolution-label";
    const swatch = document.createElement("span");
    swatch.className = "layer-resolution-swatch";
    swatch.style.background = layerSwatch(layer);
    swatch.setAttribute("aria-hidden", "true");
    const name = document.createElement("strong");
    name.className = "layer-resolution-name";
    name.title = layer.displayName;
    const characters = [...layer.displayName];
    name.textContent = characters.length > 24 ? characters.slice(0, 23).join("") + "…" : layer.displayName;
    label.append(swatch, name);
    const details = document.createElement("span");
    details.className = "layer-resolution-details";
    const append = (className, text) => {
      if (details.childElementCount) details.append(" · ");
      const part = document.createElement("span");
      part.className = className;
      part.textContent = text;
      details.append(part);
    };
    if (sample) {
      const resolution = Math.round(sample.resolution);
      const native = sample.metadata?.nativeBp ?? nativeBp;
      const path = sample.metadata?.path;
      const projected = path ? path === "projected" : !!legacyProjection;
      const production = path === "sequence-bp" || resolution === 1 && native > 1
        ? "base-pair grid"
        : projected
          ? `projected ×${Number((resolution / native).toPrecision(3))} from ${formatLength(native)}`
          : resolution !== desiredBp
            ? `shown at ${formatLength(resolution)} (no ${formatLength(desiredBp)} data)`
            : "native";
      append("layer-resolution-size", formatLength(resolution));
      append("layer-resolution-path", production);
      if (sample.metadata) append("layer-resolution-time", `${Math.round(sample.metadata.serverMs)} ms`);
    }
    if (!sample?.metadata || state !== "loaded") append("layer-resolution-state", state);
    row.append(label, " ", details);
    rows.appendChild(row);
  }
  return rows.childElementCount ? rows.outerHTML : "";
}

function getOsdSettings() {
  try {
    return useUiSettingsStore();
  } catch {
    return null;
  }
}

export default class BinMousePosition extends MousePosition {
  constructor(opt_options) {
    super(opt_options);
    this.element.classList.add("hict-map-info-host");
    this.readout = document.createElement("div");
    this.readout.className = "hict-map-info";
    this.element.append(this.readout);
    this.readoutObserver = new ResizeObserver(() => {
      this.getMap()?.getTargetElement()?.style.setProperty(
        "--hict-info-height", `${this.readout.offsetHeight}px`
      );
    });
    this.moreFields = new URLSearchParams(window.location.search).get("dev") === "1";
    this.layerResolutionHTML = "";
    this.layerResolutionSampleTime = -Infinity;
    this.element.addEventListener("click", (event) => {
      const button = event.target.closest(".hict-info-more");
      if (!button) return;
      event.stopPropagation();
      this.moreFields = !this.moreFields;
      this.updateHTML_(this.pointerPixel);
      this.element
        .querySelector(".hict-info-more")
        ?.focus({ preventScroll: true });
    });
    this.element.addEventListener("pointerdown", (event) => {
      if (event.target.closest(".hict-info-more")) event.stopPropagation();
    });
    this.element.addEventListener("pointermove", (event) => {
      if (event.target.closest(".hict-info-more")) event.stopPropagation();
    });

    if (opt_options.dimension_holder) {
      this.dimension_holder = opt_options.dimension_holder;
    }
    if (opt_options.layers) {
      this.layers = opt_options.layers;
    }
    if (opt_options.scaffold_holder) {
      this.scaffold_holder = opt_options.scaffold_holder;
    }
    if (opt_options.layersManager) {
      this.layersManager = opt_options.layersManager;
    }
  }

  setMap(map) {
    this.stopLayerResolutionUpdates();
    this.stopSettingsWatch?.();
    this.stopSettingsWatch = null;
    this.stopObservingReadout();
    super.setMap(map);
    this.refreshOnRender = false;
    if (!map) {
      this.pointerPixel = null;
      return;
    }
    this.readoutObserver.observe(this.readout, { box: "border-box" });
    const settings = getOsdSettings();
    if (settings)
      this.stopSettingsWatch = watch(
        () => [
          settings.osdOverlayVisible,
          settings.osdOverlayPosition,
          settings.osdOverlayFields,
          settings.osdOverlayFieldOrder,
        ],
        () => this.updateHTML_(this.pointerPixel),
        { deep: true }
      );
    this.listenerKeys.push(
      map.getView().on("change:resolution", () => {
        this.refreshOnRender = true;
      }),
      map.on("moveend", () => {
        this.refreshOnRender = true;
        map.render();
      }),
      map.on("rendercomplete", () => {
        if (this.pointerPixel) this.updateHTML_(this.pointerPixel);
      })
    );
  }

  disposeInternal() {
    this.stopLayerResolutionUpdates();
    this.stopObservingReadout();
    this.stopSettingsWatch?.();
    this.stopSettingsWatch = null;
    super.disposeInternal();
  }

  stopObservingReadout() {
    this.readoutObserver.disconnect();
    this.getMap()?.getTargetElement()?.style.removeProperty("--hict-info-height");
  }

  visibleMatrixLayer(map, coordinate) {
    const extent = map.getView().getProjection().getExtent();
    if (extent && !containsCoordinate(extent, coordinate)) return null;
    const owned = new Set(this.layers ?? []);
    const viewState = map.getView().getState();
    let top = null;
    for (const state of map.getLayerGroup().getLayerStatesArray()) {
      if (
        !(state.layer instanceof TileLayer) ||
        (!owned.has(state.layer) && typeof state.layer.get("layerId") !== "string") ||
        state.opacity <= 0 ||
        !inView(state, viewState) ||
        (state.extent && !containsCoordinate(state.extent, coordinate))
      )
        continue;
      if (!top || (state.zIndex ?? 0) >= (top.zIndex ?? 0)) top = state;
    }
    return top?.layer ?? null;
  }

  render(event) {
    super.render(event);
    if (event.frameState && this.refreshOnRender) {
      this.refreshOnRender = false;
      if (this.pointerPixel) this.updateHTML_(this.pointerPixel);
    }
  }

  getGuidanceResolutionDescriptor(fallbackDescriptor) {
    if (this.layersManager?.getFinestVisibleSourceResolutionDescriptor) {
      const descriptor =
        this.layersManager.getFinestVisibleSourceResolutionDescriptor();
      if (
        descriptor &&
        Number.isFinite(descriptor.bpResolution) &&
        Number.isFinite(descriptor.pixelResolution)
      ) {
        return this.layersManager?.ensureGuidanceResolutionDescriptor
          ? this.layersManager.ensureGuidanceResolutionDescriptor(descriptor)
          : descriptor;
      }
    }
    return this.layersManager?.ensureGuidanceResolutionDescriptor
      ? this.layersManager.ensureGuidanceResolutionDescriptor(
          fallbackDescriptor
        )
      : fallbackDescriptor;
  }

  getDimensionHolderForDescriptor(descriptor) {
    return (
      this.layersManager?.getDimensionHolderForSource?.(
        descriptor.sourceName ?? "PRIMARY"
      ) ?? this.dimension_holder
    );
  }

  stopLayerResolutionUpdates() {
    window.clearTimeout(this.layerResolutionTimer);
    this.layerResolutionTimer = undefined;
    this.layerResolutionHTML = "";
    this.layerResolutionSampleTime = -Infinity;
  }

  layerResolutionsAt(coordinate, desiredBp) {
    if (!this.moreFields || !this.layersManager?.inspectLayersAt) return " ";
    const now = performance.now();
    const remaining = 100 - (now - this.layerResolutionSampleTime);
    let waiting = remaining > 0;
    if (!waiting) {
      const layers = this.layersManager.inspectLayersAt(coordinate);
      this.layerResolutionHTML = tileResolutionRows(layers, desiredBp);
      this.layerResolutionSampleTime = now;
      waiting = layers.some(({ state }) => state === "loading…");
    }
    if (waiting && this.layerResolutionTimer === undefined) {
      this.layerResolutionTimer = window.setTimeout(() => {
        this.layerResolutionTimer = undefined;
        this.updateHTML_(this.pointerPixel);
      }, remaining > 0 ? remaining : 100);
    }
    return this.layerResolutionHTML || " ";
  }

  updateHTML_(pixel) {
    this.pointerPixel = pixel;
    const osdSettings = getOsdSettings();
    if (!this.moreFields || !pixel || !osdSettings?.osdOverlayFields.layerResolutions ||
        !osdSettings.osdOverlayVisible) this.stopLayerResolutionUpdates();
    if (osdSettings && !osdSettings.osdOverlayVisible) {
      if (this.renderedHTML_ !== "") this.readout.innerHTML = "";
      this.renderedHTML_ = "";
      return;
    }
    this.readout.classList.toggle("bottom-left", osdSettings?.osdOverlayPosition === "bottom-left");
    let html = "";
    if (pixel && this.mapProjection_) {
      if (!this.transform_) {
        const projection = this.getProjection();
        if (projection) {
          this.transform_ = getTransformFromProjections(
            this.mapProjection_,
            projection
          );
        } else {
          this.transform_ = identityTransform;
        }
      }
      const map = this.getMap();
      const coordinate = map.getCoordinateFromPixelInternal(pixel);
      if (coordinate) {
        const mapCoordinate = [...coordinate];
        const userProjection = getUserProjection();
        if (userProjection) {
          this.transform_ = getTransformFromProjections(
            this.mapProjection_,
            userProjection
          );
        }
        this.transform_(coordinate, coordinate);

        // Coordinates and resolution do not depend on GPU pixel readback or loaded tiles.
        const hovered_layer = this.visibleMatrixLayer(map, mapCoordinate);
        if (hovered_layer) {
          try {
            const bpResolutionString = hovered_layer.get("bpResolution");
            const hoveredBpResolution = Number(bpResolutionString);
            const hoveredPixelResolution = Number(
              hovered_layer.get("pixelResolution")
            );
            const fallbackDescriptor = {
              sourceName:
                hovered_layer.get("sourceName") === "SECONDARY"
                  ? "SECONDARY"
                  : "PRIMARY",
              bpResolution: hoveredBpResolution,
              pixelResolution: hoveredPixelResolution,
            };
            const guidanceDescriptor =
              this.getGuidanceResolutionDescriptor(fallbackDescriptor);
            const dimensionHolder =
              this.getDimensionHolderForDescriptor(guidanceDescriptor);
            const bpResolution = guidanceDescriptor.bpResolution;
            const pixelResolution = guidanceDescriptor.pixelResolution;
            const fields = osdSettings?.osdOverlayFields ?? {};
            const fieldOrder = osdSettings?.osdOverlayFieldOrder ?? [];
            const osdLines = {};
            const fieldEnabled = (field) => fields[field] !== false;
            const appendLine = (field, text) => {
              if (fieldEnabled(field)) {
                osdLines[field] = String(text).replace(
                  /[&<>"']/g,
                  (character) =>
                    ({
                      "&": "&amp;",
                      "<": "&lt;",
                      ">": "&gt;",
                      '"': "&quot;",
                      "'": "&#39;",
                    }[character])
                );
              }
            };
            const fixed_coordinates = mapCoordinate.map((c) =>
              Math.ceil(c / pixelResolution)
            );
            const int_coordinates_px =
              dimensionHolder.clampPxCoordinatesAtResolution(
                [
                  Math.floor(fixed_coordinates[0]),
                  -Math.floor(fixed_coordinates[1]),
                ],
                bpResolution
              );

            if (fixed_coordinates) {
              appendLine(
                "resolution",
                guidanceDescriptor.displayGrid === "SEQUENCE_BP"
                  ? "Base scale; native bins: " +
                      formatLength(guidanceDescriptor.sourceBpResolution)
                  : "Resolution: " + formatLength(bpResolution)
              );
              const sources =
                this.layersManager?.getDisplayedSourceResolutions?.() ?? [];
              if (sources.length > 1) {
                if (fieldEnabled("resolution")) {
                  const key = JSON.stringify(sources);
                  if (key !== this.sourceRowsKey) {
                    this.sourceRowsKey = key;
                    this.sourceRowsHTML = resolutionRows(sources);
                  }
                  osdLines.resolution = "Resolution" + this.sourceRowsHTML;
                }
                appendLine(
                  "source",
                  "Showing data from: " + sourceResolutionLabel(sources)
                );
              } else if (guidanceDescriptor.sourceName) {
                appendLine(
                  "source",
                  "Showing data from: " +
                    guidanceDescriptor.sourceName.toLowerCase()
                );
              }
              if (sources.length)
                appendLine(
                  "visibleResolutions",
                  "Available resolutions: " +
                    sources
                      .map(
                        (source) =>
                          source.name + " " + sourceResolutionValue(source)
                      )
                      .join("; ")
                );
              appendLine(
                "pixels",
                "Matrix cell (display): " +
                  int_coordinates_px[0] +
                  " × " +
                  int_coordinates_px[1]
              );
            }

            if (dimensionHolder) {
              const int_coordinates_bins = dimensionHolder.pixelsToBins(
                int_coordinates_px,
                bpResolution
              );
              appendLine(
                "bins",
                "Matrix cell (stored): " +
                  int_coordinates_bins[0] +
                  " × " +
                  int_coordinates_bins[1]
              );
              const bp1 = dimensionHolder.getStartBpOfPx(
                int_coordinates_px[0],
                bpResolution
              );
              const bp2 = dimensionHolder.getStartBpOfPx(
                int_coordinates_px[1],
                bpResolution
              );
              const ctg1 = dimensionHolder.getContigNameByPx(
                int_coordinates_px[0],
                bpResolution
              );
              const ctg2 = dimensionHolder.getContigNameByPx(
                int_coordinates_px[1],
                bpResolution
              );
              appendLine(
                "global",
                `Position: ${formatBp(bp2 + 1)} × ${formatBp(bp1 + 1)} bp`
              );
              appendLine(
                "basePairs",
                `Map position (0-based): ${formatBp(bp2)} × ${formatBp(bp1)} bp`
              );
              appendLine("contigs", "Contigs: ctg1=" + ctg1 + " ctg2=" + ctg2);
              if (dimensionHolder.getContigLocusByPx) {
                const locus1 = dimensionHolder.getContigLocusByPx(
                  int_coordinates_px[0],
                  bpResolution
                );
                const locus2 = dimensionHolder.getContigLocusByPx(
                  int_coordinates_px[1],
                  bpResolution
                );
                appendLine(
                  "inContig",
                  "Position in contig: +" +
                    locus1.inContigBp +
                    " × +" +
                    locus2.inContigBp
                );
              }
              if (this.scaffold_holder?.getScaffoldLocusByBp) {
                const scaffold1 =
                  this.scaffold_holder.getScaffoldLocusByBp(bp1);
                const scaffold2 =
                  this.scaffold_holder.getScaffoldLocusByBp(bp2);
                appendLine(
                  "scaffolds",
                  "Scaffolds: scf1=" +
                    (scaffold1 ? scaffold1.scaffoldName : "unscaffolded") +
                    " × " +
                    (scaffold2 ? scaffold2.scaffoldName : "unscaffolded")
                );
                appendLine(
                  "inScaffold",
                  "Position in scaffold: " +
                    (scaffold1 ? "+" + scaffold1.inScaffoldBp : "n/a") +
                    " × " +
                    (scaffold2 ? "+" + scaffold2.inScaffoldBp : "n/a")
                );
              }
            }

            if (fields.layerResolutions === true) {
              osdLines.layerResolutions = this.layerResolutionsAt(mapCoordinate, bpResolution);
            }

            const orderedFields = [
              ...fieldOrder,
              ...Object.keys(osdLines).filter(
                (field) => !fieldOrder.includes(field)
              ),
            ];
            const mainFields = new Set(["global", "resolution"]);
            const base = orderedFields.filter((field) => mainFields.has(field));
            const extra = orderedFields.filter(
              (field) => !mainFields.has(field) && osdLines[field]
            );
            html += base
              .map((field) => osdLines[field])
              .filter(Boolean)
              .join("<br/>");
            if (extra.length) {
              html += ` <button type="button" class="btn btn-sm btn-link hict-info-more p-0"
                style="pointer-events: auto;" aria-expanded="${
                  this.moreFields
                }">${this.moreFields ? "Less" : "More…"}</button>`;
              if (this.moreFields)
                html +=
                  "<br/>" + extra.map((field) => osdLines[field]).join("<br/>");
            }
          } catch (error) {
            console.warn("Unable to update map mouse position overlay", error);
            html = "";
          }
        }
      }
    }
    if (html !== this.renderedHTML_) {
      this.readout.innerHTML = html;
      this.renderedHTML_ = html;
    }
  }
}
