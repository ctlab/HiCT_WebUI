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
    const swatch = document.createElement("span");
    Object.assign(swatch.style, {
      display: "inline-block", width: "9px", height: "9px",
      borderRadius: "2px", marginRight: "4px", background: layerSwatch(layer),
    });
    swatch.setAttribute("aria-hidden", "true");
    const name = document.createElement("strong");
    name.title = layer.displayName;
    const characters = [...layer.displayName];
    name.textContent = characters.length > 35 ? characters.slice(0, 34).join("") + "…" : layer.displayName;
    row.append(swatch, name);
    let details = state;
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
      details = `${formatLength(resolution)} tile, ${production} · ${state}`;
      if (sample.metadata) details += ` · ${Math.round(sample.metadata.serverMs)} ms`;
    }
    row.append(document.createTextNode(` — ${details}`));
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

function overlayStyle(position) {
  const location =
    position === "bottom-left"
      ? "left: 12px; bottom: 12px;"
      : "right: 12px; top: 12px;";
  return [
    "display: block",
    "position: absolute",
    location,
    "max-width: min(48rem, calc(100vw - 3rem))",
    "padding: 8px 10px",
    "background: rgba(255, 255, 255, 0.96)",
    "border: 1px solid #d0d5dd",
    "border-radius: 12px",
    "color: #344054",
    "box-shadow: 0 2px 8px #17203325",
    "pointer-events: none",
  ].join("; ");
}

export default class BinMousePosition extends MousePosition {
  constructor(opt_options) {
    super(opt_options);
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
    super.setMap(map);
    this.refreshOnRender = false;
    if (!map) {
      this.pointerPixel = null;
      return;
    }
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
    this.stopSettingsWatch?.();
    this.stopSettingsWatch = null;
    super.disposeInternal();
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
      if (this.renderedHTML_ !== "") this.element.innerHTML = "";
      this.renderedHTML_ = "";
      return;
    }
    let html = this.placeholder_;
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

            this.element.style.position = "absolute";
            this.element.style.inset = "0";
            this.element.style.pointerEvents = "none";
            html = `<div style="${overlayStyle(
              osdSettings?.osdOverlayPosition
            )}">`;

            // html +=
            //   "Center coordinate: " + map.getView().getCenter().map(Math.floor);
            // html = html + "<";
            // html = html + "br/>";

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
            html += "</div>";
          } catch (error) {
            console.warn("Unable to update map mouse position overlay", error);
            html = this.placeholder_;
          }
        }
      }
    }
    if (html !== this.renderedHTML_) {
      this.element.innerHTML = html;
      this.renderedHTML_ = html;
    }
  }
}
