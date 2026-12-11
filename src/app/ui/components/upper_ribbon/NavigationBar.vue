<!--
 Copyright (c) 2021-2026 Aleksandr Serdiukov, Anton Zamyatin, Aleksandr Sinitsyn, Vitalii Dravgelis, Zakhar Lobanov, Nikita Zheleznov and Computer Technologies Laboratory ITMO University team.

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
 -->

<template>
  <RegionSelectionDialog
    v-if="regionByCoordinates && props.mapManager"
    :map-manager="props.mapManager"
    @dismissed="regionByCoordinates = false"
  />
  <nav class="navbar-bar navbar navbar-expand">
    <div class="container-fluid">
      <!-- Logo -->
      <a class="navbar-brand hict-navbar-brand" href="#">
        <img
          :src="hictLogo"
          alt=""
          class="hict-navbar-logo"
          aria-hidden="true"
        />
        <span>HiCT</span>
      </a>

      <div id="navbarSupportedContent" class="collapse navbar-collapse">
        <ul class="navbar-nav me-auto mb-2 mb-lg-0">
          <!-- File -->
          <li class="nav-item dropdown">
            <a
              class="nav-link active dropdown-toggle"
              data-bs-toggle="dropdown"
              :data-bs-popper-config="navbarPopperConfig"
              href="#"
              >File</a
            >
            <ul class="dropdown-menu">
              <li>
                <a
                  class="dropdown-item menu-shortcut-row"
                  href="#"
                  aria-label="Open map…"
                  aria-keyshortcuts="Control+O Meta+O"
                  title="Open map (Ctrl+O)"
                  @click.prevent="onOpenFile"
                  >Open map…<span class="menu-shortcut" aria-hidden="true"
                    >Ctrl+O</span
                  ></a
                >
              </li>
              <li>
                <a class="dropdown-item" href="#" @click.prevent="onOpenWizard"
                  >Open with options…</a
                >
              </li>
              <li>
                <a
                  class="dropdown-item"
                  href="#"
                  title="Make an assembly from a FASTA file with no contact data"
                  @click.prevent="emit('fastaOnlyRequested')"
                  >Open FASTA only…</a
                >
              </li>
              <li>
                <a
                  class="dropdown-item"
                  href="#"
                  @click.prevent="emit('examplesRequested')"
                  >Examples…</a
                >
              </li>
              <li class="layer-file-submenu">
                <button class="dropdown-item" type="button" :disabled="!props.mapManager"
                  :aria-expanded="fileLayerMenu" @click.stop="openAddLayer">Add layer ▸</button>
                <div v-if="fileLayerMenu" class="dropdown-menu show">
                  <button class="dropdown-item" @click="fileLayerAction('contact')">Contact map (.hict.hdf5, .mcool, .cool)…</button>
                  <button class="dropdown-item" @click="fileLayerAction('processed')">From processed data…</button>
                  <hr class="dropdown-divider">
                  <h6 class="dropdown-header">Dotplot results for this map</h6>
                  <button v-for="item in fileDotplots" :key="item.id" class="dropdown-item" @click="fileLayerAction(item.id)">
                    {{ item.name }} <span v-if="layerStack.layers.some(layer => layer.path === item.file)" class="small text-muted ms-2">in layers</span>
                  </button>
                  <button class="dropdown-item" @click="fileLayerAction('dotplot')">Open dotplot file…</button>
                  <hr class="dropdown-divider">
                  <button class="dropdown-item" @click="fileLayerAction('comparison')">Comparison of two Hi-C layers…</button>
                  <hr class="dropdown-divider">
                  <button class="dropdown-item" @click="fileLayerAction('generate-dotplot')">Generate a dotplot…</button>
                  <button class="dropdown-item" @click="fileLayerAction('generate-moddotplot')">Generate a ModDotPlot…</button>
                </div>
              </li>
              <li><hr class="dropdown-divider" /></li>
              <li>
                <a
                  class="dropdown-item"
                  href="#"
                  @click.prevent="onOpenSessionClicked"
                  >Open session…</a
                >
                <input
                  ref="sessionFileInput"
                  type="file"
                  accept="application/json"
                  @change="onSessionFileSelected"
                  hidden
                />
              </li>
              <li>
                <a
                  class="dropdown-item menu-shortcut-row"
                  href="#"
                  aria-label="Save session…"
                  aria-keyshortcuts="Control+S Meta+S"
                  :class="{ disabled: !props.mapManager }"
                  title="Save session (Ctrl+S)"
                  @click.prevent="onSaveSessionClicked"
                  >Save session…<span class="menu-shortcut" aria-hidden="true"
                    >Ctrl+S</span
                  ></a
                >
              </li>
              <li v-if="props.autosaveStatusLine" class="dropdown-item-text text-success small">
                <i class="bi bi-check2-circle me-2" aria-hidden="true"></i>{{ props.autosaveStatusLine }}
              </li>
              <li>
                <button type="button" class="dropdown-item" @click="emit('autosaves')">
                  <i class="bi bi-life-preserver me-2" aria-hidden="true"></i>Autosaved sessions…
                </button>
              </li>
              <li><hr class="dropdown-divider" /></li>
              <li>
                <a
                  class="dropdown-item"
                  href="#"
                  :class="{ disabled: !props.mapManager }"
                  @click.prevent="onCloseClicked"
                  >Close map</a
                >
              </li>
              <li>
                <a
                  class="dropdown-item"
                  href="#"
                  title="Show the map that is already open in another window or tab"
                  @click.prevent="onAttachClicked"
                  >Join running session</a
                >
              </li>
              <li><hr class="dropdown-divider" /></li>
              <li>
                <a
                  class="dropdown-item"
                  href="#"
                  @click.prevent="onConvertCoolersClicked"
                  >Convert matrices…</a
                >
              </li>
              <li>
                <button
                  type="button"
                  class="dropdown-item"
                  @click="processedStorageOpen = true"
                >
                  Processed data manager…
                </button>
              </li>
              <li>
                <a
                  class="dropdown-item"
                  href="#"
                  @click.prevent="exportingMatrix = true"
                  >Export matrix…</a
                >
              </li>
              <li>
                <a
                  class="dropdown-item"
                  href="#"
                  @click.prevent="exportedFigureOpen = true"
                  >Open exported figure…</a
                >
              </li>
              <li><hr class="dropdown-divider" /></li>
              <li v-if="canQuit">
                <a class="dropdown-item" href="#" @click.prevent="onQuitClicked"
                  >Quit HiCT</a
                >
              </li>
            </ul>
          </li>
          <li class="nav-item dropdown">
            <a
              class="nav-link active dropdown-toggle"
              data-bs-toggle="dropdown"
              :data-bs-popper-config="navbarPopperConfig"
              href="#"
              @click="refreshUndoLabel"
              >Edit</a
            >
            <ul class="dropdown-menu">
              <li>
                <button
                  class="dropdown-item menu-shortcut-row"
                  type="button"
                  :disabled="!historyCan('undo')"
                  :title="
                    props.mapManager ? 'Undo (Ctrl+Z)' : 'Open a map to edit'
                  "
                  @click="editHistory('undo')"
                >
                  <span>
                    <i
                      class="bi bi-arrow-counterclockwise me-2"
                      aria-hidden="true"
                    ></i>
                    {{ undoLabel }}
                  </span>
                  <span class="menu-shortcut" aria-hidden="true">Ctrl+Z</span>
                </button>
              </li>
              <li>
                <button
                  class="dropdown-item menu-shortcut-row"
                  type="button"
                  :disabled="!historyCan('redo')"
                  :title="
                    props.mapManager
                      ? 'Redo (Ctrl+Shift+Z)'
                      : 'Open a map to edit'
                  "
                  @click="editHistory('redo')"
                >
                  <span>
                    <i class="bi bi-arrow-clockwise me-2" aria-hidden="true"></i>
                    Redo
                  </span>
                  <span class="menu-shortcut" aria-hidden="true">Ctrl+Shift+Z</span>
                </button>
              </li>
              <li><hr class="dropdown-divider" /></li>
              <li>
                <button
                  class="dropdown-item"
                  type="button"
                  :disabled="!props.mapManager"
                  title="Open a map to select a region"
                  @click="regionByCoordinates = true"
                >
                  Select region by coordinates…
                </button>
              </li>
              <li>
                <button
                  class="dropdown-item menu-shortcut-row"
                  type="button"
                  :disabled="!props.mapManager"
                  aria-keyshortcuts="Escape"
                  title="Open a map to clear a selection"
                  @click="
                    props.mapManager?.viewAndLayersManager.clearSelections()
                  "
                >
                  Clear selection<span class="menu-shortcut" aria-hidden="true"
                    >Esc</span
                  >
                </button>
              </li>
              <li><hr class="dropdown-divider" /></li>
              <li>
                <button
                  class="dropdown-item"
                  type="button"
                  :disabled="!props.mapManager"
                  title="Open a map to view edit history"
                  @click="showEditHistory"
                >
                  Edit history…
                </button>
              </li>
            </ul>
          </li>
          <!-- Assembly -->
          <li class="nav-item dropdown">
            <a
              class="nav-link active dropdown-toggle"
              data-bs-toggle="dropdown"
              :data-bs-popper-config="navbarPopperConfig"
              href="#"
              >Assembly</a
            >
            <ul class="dropdown-menu">
              <li>
                <button
                  class="dropdown-item menu-shortcut-row"
                  type="button"
                  :disabled="!props.mapManager || props.mapManager.networkManager.requestManager.sequenceViewReadOnly"
                  aria-keyshortcuts="Shift+R"
                  @click="props.mapManager?.eventManager.onReverseSelectionClicked()"
                >
                  Reverse selection<span class="menu-shortcut" aria-hidden="true">Shift+R</span>
                </button>
              </li>
              <li><hr class="dropdown-divider" /></li>
              <li>
                <a
                  class="dropdown-item"
                  href="#"
                  :class="{ disabled: !props.mapManager }"
                  @click.prevent="onOpenFASTAFile"
                  >Link FASTA…</a
                >
              </li>
              <li>
                <a
                  class="dropdown-item"
                  href="#"
                  :class="{ disabled: !props.mapManager }"
                  @click.prevent="onLoadAGP"
                  >Load AGP…</a
                >
              </li>
              <li>
                <a
                  class="dropdown-item"
                  href="#"
                  :class="{ disabled: !props.mapManager }"
                  @click.prevent="onApplyJuiceboxAssembly"
                  >Apply .assembly file…</a
                >
              </li>
              <li><hr class="dropdown-divider" /></li>
              <li>
                <a
                  class="dropdown-item"
                  href="#"
                  :class="{ disabled: !props.mapManager }"
                  @click.prevent="onAssemblyFASTARequest"
                  >Export FASTA…</a
                >
              </li>
              <li>
                <a
                  class="dropdown-item"
                  href="#"
                  :class="{ disabled: !props.mapManager }"
                  @click.prevent="onSelectionFASTARequest"
                  >Export FASTA for selection…</a
                >
              </li>
              <li>
                <a
                  class="dropdown-item"
                  href="#"
                  :class="{ disabled: !props.mapManager }"
                  @click.prevent="onAssemblyAGPRequest"
                  >Export AGP…</a
                >
              </li>
            </ul>
          </li>
          <!-- View -->
          <li class="nav-item dropdown">
            <a
              class="nav-link active dropdown-toggle"
              data-bs-toggle="dropdown"
              :data-bs-popper-config="navbarPopperConfig"
              href="#"
              >View</a
            >
            <ul class="dropdown-menu">
              <li>
                <a
                  class="dropdown-item"
                  href="#"
                  :class="{ disabled: !props.mapManager }"
                  @click.prevent="trackManagerOpen = 'tracks'"
                  >1D tracks…</a
                >
              </li>
              <li>
                <a
                  class="dropdown-item"
                  href="#"
                  :class="{ disabled: !props.mapManager }"
                  @click.prevent="focusLayers"
                  >Layers…</a
                >
              </li>
              <li>
                <a
                  class="dropdown-item"
                  href="#"
                  :class="{ disabled: !props.mapManager }"
                  @click.prevent="onOpenRenderingPipeline"
                  >Rendering pipeline…</a
                >
              </li>
              <li><hr class="dropdown-divider" /></li>
              <li>
                <a
                  class="dropdown-item"
                  href="#"
                  @click.prevent="osdSettingsOpen = true"
                  >Info settings…</a
                >
              </li>
              <li>
                <a
                  class="dropdown-item"
                  href="#"
                  :class="{ disabled: !props.mapManager }"
                  @click.prevent="openResolutionSettings"
                  >Restrict resolutions…</a
                >
              </li>
              <li>
                <button
                  class="dropdown-item"
                  type="button"
                  role="menuitemcheckbox"
                  :aria-checked="uiSettingsStore.showMapZoomControls"
                  @click="uiSettingsStore.showMapZoomControls = !uiSettingsStore.showMapZoomControls"
                >
                  <i
                    class="bi me-1"
                    :class="uiSettingsStore.showMapZoomControls ? 'bi-check-square' : 'bi-square'"
                    aria-hidden="true"
                  ></i>
                  Show zoom controls
                </button>
              </li>
              <li v-if="canQuit">
                <button class="dropdown-item" type="button" role="menuitemcheckbox"
                  :aria-checked="uiSettingsStore.confirmDesktopClose"
                  @click="uiSettingsStore.confirmDesktopClose = !uiSettingsStore.confirmDesktopClose">
                  <i class="bi me-1" aria-hidden="true"
                    :class="uiSettingsStore.confirmDesktopClose ? 'bi-check-square' : 'bi-square'"></i>
                  Confirm before closing a window with unsaved edits
                </button>
              </li>
              <li><hr class="dropdown-divider" /></li>
              <li>
                <button
                  class="dropdown-item"
                  role="menuitemcheckbox"
                  :aria-checked="uiSettingsStore.automaticAlignmentEnabled"
                  aria-describedby="automatic-alignment-description"
                  @click="
                    uiSettingsStore.automaticAlignmentEnabled =
                      !uiSettingsStore.automaticAlignmentEnabled
                  "
                >
                  <i
                    class="bi me-1"
                    :class="
                      uiSettingsStore.automaticAlignmentEnabled
                        ? 'bi-check-square'
                        : 'bi-square'
                    "
                    aria-hidden="true"
                  ></i>
                  Align visible FASTA automatically
                </button>
                <small
                  id="automatic-alignment-description"
                  class="d-block px-3 pb-2 text-muted"
                  style="max-width: 22rem; white-space: normal"
                >
                  At letter zoom, compares the horizontal and vertical FASTA
                  regions. Updates as you pan or zoom.
                </small>
              </li>
              <li>
                <a
                  class="dropdown-item"
                  href="#"
                  role="menuitemcheckbox"
                  :aria-checked="uiSettingsStore.sequenceShowReverseStrand"
                  title="Adds a reverse-complement row under the FASTA track when zoomed to bases"
                  @click.prevent="
                    uiSettingsStore.sequenceShowReverseStrand =
                      !uiSettingsStore.sequenceShowReverseStrand
                  "
                  ><i
                    class="bi me-1"
                    :class="
                      uiSettingsStore.sequenceShowReverseStrand
                        ? 'bi-check-square'
                        : 'bi-square'
                    "
                    aria-hidden="true"
                  ></i
                  >Show reverse strand of FASTA</a
                >
              </li>
              <li>
                <button
                  class="dropdown-item"
                  type="button"
                  role="menuitemcheckbox"
                  :aria-checked="uiSettingsStore.scrollTracksWithWheel"
                  @click="uiSettingsStore.scrollTracksWithWheel = !uiSettingsStore.scrollTracksWithWheel"
                >
                  <i
                    class="bi me-1"
                    :class="uiSettingsStore.scrollTracksWithWheel ? 'bi-check-square' : 'bi-square'"
                    aria-hidden="true"
                  ></i>
                  Scroll 1D tracks with mouse wheel
                </button>
              </li>
            </ul>
          </li>
          <!-- Tools -->
          <li class="nav-item dropdown">
            <a
              class="nav-link active dropdown-toggle"
              data-bs-toggle="dropdown"
              :data-bs-popper-config="navbarPopperConfig"
              href="#"
              >Tools</a
            >
            <ul class="dropdown-menu">
              <li><h6 class="dropdown-header">Sequences</h6></li>
              <li>
                <button
                  class="dropdown-item"
                  :disabled="!props.mapManager"
                  @click="
                    sequenceSearchRemote = false;
                    sequenceSearchOpen = true;
                  "
                >
                  Find sequences in linked FASTA…
                </button>
              </li>
              <li>
                <button
                  class="dropdown-item"
                  @click="
                    sequenceSearchRemote = true;
                    sequenceSearchOpen = true;
                  "
                >
                  Search NCBI databases…
                </button>
              </li>
              <li><h6 class="dropdown-header">Dotplots</h6></li>
              <li>
                <a
                  class="dropdown-item"
                  href="#"
                  @click.prevent="onGenerateDotplotClicked"
                  >Dotplot from FASTA files…</a
                >
              </li>
              <li>
                <button
                  class="dropdown-item"
                  type="button"
                  @click="generatingFastaModDotPlots = true"
                >
                  ModDotPlot from FASTA files…
                </button>
              </li>
              <li>
                <button
                  class="dropdown-item"
                  :disabled="!props.mapManager"
                  @click="assemblyDotPlotOpen = true"
                >
                  Dotplot from current assembly…
                </button>
              </li>
              <li>
                <button
                  class="dropdown-item"
                  :disabled="!props.mapManager"
                  @click="modDotPlotOpen = true"
                >
                  ModDotPlot…
                </button>
              </li>
              <li>
                <button type="button" class="dropdown-item" :disabled="!props.mapManager" @click="dotplotResults.dialogOpen = true">
                  <i class="bi bi-collection" aria-hidden="true"></i> Dotplot results…
                </button>
              </li>
            </ul>
          </li>
          <!-- Dev -->
          <li v-if="developerToolsVisible" class="nav-item dropdown">
            <a
              aria-current="page"
              class="nav-link active dropdown-toggle"
              data-bs-toggle="dropdown"
              :data-bs-popper-config="navbarPopperConfig"
              href="#"
              >Dev</a
            >
            <ul class="dropdown-menu p-3">
              <li class="form-check">
                <input
                  id="toggle-request-errors"
                  class="form-check-input"
                  type="checkbox"
                  v-model="requestErrorToastsEnabled"
                />
                <label class="form-check-label" for="toggle-request-errors">
                  Show request error toasts
                </label>
              </li>
              <li class="form-check mt-2">
                <input
                  id="toggle-webui-errors"
                  class="form-check-input"
                  type="checkbox"
                  v-model="webuiErrorToastsEnabled"
                />
                <label class="form-check-label" for="toggle-webui-errors">
                  Show WebUI error toasts
                </label>
              </li>
              <li class="form-check mt-2">
                <input
                  id="toggle-custom-zoomslider"
                  class="form-check-input"
                  type="checkbox"
                  v-model="customZoomSliderEnabled"
                />
                <label class="form-check-label" for="toggle-custom-zoomslider">
                  Use custom ZoomSlider
                </label>
              </li>
              <li class="form-check mt-2">
                <input
                  id="toggle-binary-tiles"
                  class="form-check-input"
                  type="checkbox"
                  v-model="binaryTileTransportEnabled"
                />
                <label class="form-check-label" for="toggle-binary-tiles">
                  Render tiles from binary signal (experimental)
                </label>
              </li>
              <li class="form-check mt-2">
                <input
                  id="toggle-native-processing"
                  class="form-check-input"
                  type="checkbox"
                  v-model="nativeProcessingRequested"
                  :disabled="nativeProcessingBusy"
                  @change="onNativeProcessingChanged"
                />
                <label class="form-check-label" for="toggle-native-processing">
                  Use native code processing
                </label>
                <div
                  class="native-processing-status"
                  :class="nativeProcessingStatusClass"
                >
                  {{ nativeProcessingStatusText }}
                </div>
              </li>
              <li class="mt-3" @click.stop>
                <label class="form-label mb-1" for="dotplot-aligner-preference">
                  Dotplot aligner
                </label>
                <select
                  id="dotplot-aligner-preference"
                  v-model="dotplotAlignerPreference"
                  class="form-select form-select-sm"
                  :disabled="dotplotAlignerBusy"
                  @change="onDotplotAlignerPreferenceChanged"
                >
                  <option value="auto">
                    Auto (mm2-plus AVX-512 -> AVX2 -> minimap2)
                  </option>
                  <option value="mm2plus">mm2-plus best available</option>
                  <option
                    value="mm2plus-avx512"
                    :disabled="!toolchainStatus?.mm2PlusAvx512Available"
                  >
                    mm2-plus AVX-512{{
                      toolchainStatus?.mm2PlusAvx512Available
                        ? ""
                        : " (not bundled)"
                    }}
                  </option>
                  <option
                    value="mm2plus-avx2"
                    :disabled="!toolchainStatus?.mm2PlusAvx2Available"
                  >
                    mm2-plus AVX2{{
                      toolchainStatus?.mm2PlusAvx2Available
                        ? ""
                        : " (not bundled)"
                    }}
                  </option>
                  <option
                    value="minimap2"
                    :disabled="!toolchainStatus?.minimap2Available"
                  >
                    minimap2{{
                      toolchainStatus?.minimap2Available ? "" : " (not bundled)"
                    }}
                  </option>
                </select>
                <div
                  class="native-processing-status"
                  :class="dotplotAlignerStatusClass"
                >
                  {{ dotplotAlignerStatusText }}
                </div>
              </li>
              <li><hr class="dropdown-divider" /></li>
              <li>
                <a
                  class="dropdown-item px-0 mt-2"
                  href="#"
                  @click.prevent="onOpenServerStatistics"
                >
                  Runtime statistics…
                </a>
              </li>
              <li>
                <a
                  class="dropdown-item px-0 mt-2"
                  href="#"
                  @click.prevent="onOpenWorkerDiagnostics"
                >
                  Worker diagnostics…
                </a>
              </li>
              <li><hr class="dropdown-divider" /></li>
              <li>
                <a
                  class="dropdown-item px-0 mt-2"
                  href="#"
                  @click.prevent="onDropCachesClicked"
                >
                  Drop caches
                </a>
              </li>
              <li>
                <a
                  id="reload-tiles-button"
                  class="dropdown-item"
                  href="#"
                  @click.prevent="onReloadTiles"
                  >Reload tiles</a
                >
              </li>
            </ul>
          </li>
          <!-- Help -->
          <li class="nav-item dropdown">
            <a
              class="nav-link active dropdown-toggle"
              data-bs-toggle="dropdown"
              :data-bs-popper-config="navbarPopperConfig"
              href="#"
              >Help</a
            >
            <ul class="dropdown-menu">
              <li>
                <a
                  class="dropdown-item"
                  href="#"
                  @click.prevent="guideOpen = true"
                  >User guide and shortcuts…</a
                >
              </li>
              <li>
                <a
                  class="dropdown-item"
                  href="#"
                  @click.prevent="emit('examplesRequested')"
                  >Examples…</a
                >
              </li>
              <li><hr class="dropdown-divider" /></li>
              <li>
                <a
                  class="dropdown-item menu-shortcut-row"
                  href="#"
                  @click.prevent="onOpenApiDocs"
                  >API documentation…<i
                    class="bi bi-box-arrow-up-right menu-shortcut"
                    aria-hidden="true"
                  ></i></a
                >
              </li>
              <li>
                <a
                  class="dropdown-item"
                  href="#"
                  @click.prevent="openConnection"
                  >Connection…</a
                >
              </li>
              <li><hr class="dropdown-divider" /></li>
              <li>
                <button class="dropdown-item" type="button" :disabled="!props.mapManager || recordingDiagnostics"
                  @click="saveMapDiagnostics">
                  {{ recordingDiagnostics ? "Recording diagnostics…" : "Save diagnostics…" }}
                </button>
              </li>
              <li>
                <a class="dropdown-item" href="#" @click.prevent="openAbout"
                  >About HiCT…</a
                >
              </li>
              <li>
                <a
                  class="dropdown-item menu-shortcut-row"
                  href="https://github.com/ctlab/HiCT/issues"
                  target="_blank"
                  rel="noopener noreferrer"
                  >Report a bug…<i
                    class="bi bi-box-arrow-up-right menu-shortcut"
                    aria-hidden="true"
                  ></i></a
                >
              </li>
            </ul>
          </li>
        </ul>
        <div class="file-chips ms-auto" data-escape-disclosure @keydown.esc="closeSourceDetails">
          <button
            v-if="props.mapManager"
            ref="sourceDetailsToggle"
            type="button"
            class="btn btn-sm btn-outline-secondary source-details-toggle"
            aria-controls="hict-source-details"
            :aria-expanded="sourceDetailsOpen"
            @click="sourceDetailsOpen = !sourceDetailsOpen"
          >
            Sources
          </button>
          <div
            v-if="props.mapManager"
            id="hict-source-details"
            class="source-details"
            :class="{ 'source-details--open': sourceDetailsOpen }"
          >
            <p class="source-details-active">
              Visualization options apply to
              {{ selectedLegacySource === "SECONDARY" && secondaryMapFilename ? "the secondary map" : "the primary map" }}.
            </p>
            <span
              v-if="openMapFilename"
              class="btn btn-sm btn-outline-secondary file-chip file-chip--static"
              :title="
                primaryApproximation
                  ? `${openMapFilename}\n${primaryApproximation.description}\nMethod: ${primaryApproximation.method}`
                  : openMapFilename
              "
            >
              {{
                primaryApproximation
                  ? "Estimated"
                  : noContactData
                  ? "Assembly"
                  : "Hi-C"
              }}:
              <span class="file-chip-short">{{ shortFileLabel(openMapFilename, 15) }}</span>
              <span class="file-chip-full">{{ openMapFilename }}</span>
            </span>
            <button v-if="layerStack.layers.length" type="button"
              class="btn btn-sm btn-outline-secondary file-chip" title="Show the Layers panel"
              @click="focusLayers">
              <i class="bi bi-layers"></i> Layers {{ shownLayers }}/{{ layerStack.layers.length }}
            </button>
            <button
              type="button"
              class="btn btn-sm file-chip"
              :class="
                linkedFastaFilename
                  ? 'btn-outline-secondary'
                  : 'btn-outline-warning'
              "
              :title="
                linkedFastaFilename || 'Link the FASTA that matches this map'
              "
              @click="onOpenFASTAFile"
            >
              <i
                class="bi"
                :class="linkedFastaFilename ? 'bi-check2' : 'bi-link-45deg'"
                aria-hidden="true"
              ></i>
              {{
                linkedFastaFilename
                  ? "FASTA:"
                  : "Link FASTA…"
              }}
              <template v-if="linkedFastaFilename">
                <span class="file-chip-short">{{ shortFileLabel(linkedFastaFilename, 13) }}</span>
                <span class="file-chip-full">{{ linkedFastaFilename }}</span>
              </template>
            </button>
            <button
              type="button"
              class="btn btn-sm file-chip btn-outline-secondary"
              :title="lastAgpFilename || 'No AGP loaded. Click to load one.'"
              @click="onLoadAGP"
            >
              AGP:
              <span class="file-chip-short">{{ lastAgpFilename ? shortFileLabel(lastAgpFilename) : "none" }}</span>
              <span class="file-chip-full">{{ lastAgpFilename || "none" }}</span>
            </button>
          </div>
          <BackgroundJobsPanel
            :requests="props.networkManager.requestManager"
            @open="emit('jobResult', $event)"
            @examplesRequested="emit('examplesRequested')"
          />
        </div>
      </div>
    </div>
  </nav>
  <UserGuideModal
    v-if="guideOpen"
    :network-manager="props.networkManager"
    @dismissed="guideOpen = false"
  />
  <UniversalFileSelector
    :network-manager="props.networkManager"
    v-if="openingFile"
    require-selection
    @selected="onFileSelected"
    @dismissed="onFileDismissed"
    :error-message="errorMessage"
    :title="'Open Hi-C dataset'"
    :file-type="'.hict.hdf5, .hic, .cool, .mcool, .matrix, .coo, .tsv, .csv, .bg2, .bedpe, .pairs, .validPairs'"
    :note="'Files outside .hict.hdf5 must be converted into HiCT internal format before opening. Text matrix formats are loaded through hictk.'"
    :file-name-predicate="isOpenableAssemblyFilename"
  ></UniversalFileSelector>
  <UniversalFileSelector
    :network-manager="props.networkManager"
    v-if="openingFASTAFile"
    @selected="linkFASTA"
    @dismissed="onFASTAFileDismissed"
    :busy="fastaLinking"
    :error-message="errorMessage"
    :title="'Select FASTA file'"
    :file-name-predicate="isFastaFilename"
  ></UniversalFileSelector>
  <UniversalFileSelector
    :network-manager="props.networkManager"
    v-if="openingAGPFile"
    @selected="openAGP"
    @dismissed="onAGPFileDismissed"
    :busy="agpLoading"
    :error-message="errorMessage"
    :title="'Load AGP'"
    :note="'Loading an AGP replaces the current assembly layout. Source files stay intact, and Undo restores the previous layout.'"
    :file-name-predicate="(name: string) => name.toLowerCase().endsWith('.agp')"
  ></UniversalFileSelector>
  <UniversalFileSelector
    :network-manager="props.networkManager"
    v-if="openingJuiceboxAssemblyFile"
    @selected="onJuiceboxAssemblySelected"
    @dismissed="onJuiceboxAssemblyFileDismissed"
    :error-message="errorMessage"
    :title="'Apply .assembly file'"
    :file-type="'.agp, .assembly'"
    :note="'Select an .assembly file to convert it to AGP and apply it to the current map state. If you also have the original contig FASTA, selecting it will improve contig-border matching; otherwise the apply step will run in best-effort mode.'"
    :file-name-predicate="isAssemblyFilename"
  ></UniversalFileSelector>
  <UniversalFileSelector
    :network-manager="props.networkManager"
    v-if="openingJuiceboxAssemblyFastaFile"
    @selected="onJuiceboxAssemblyFastaSelected"
    @dismissed="onJuiceboxAssemblyFastaFileDismissed"
    :error-message="errorMessage"
    :title="'Select original FASTA for exact assembly matching'"
    :file-type="'.fasta, .fa, .fna, .fas, .gz'"
    :note="'Optional. If selected, the assembly apply step will first link the FASTA so contig matching can be exact when the sequence names and lengths line up. Without it, the assembly will be applied in best-effort mode.'"
    :file-name-predicate="isFastaFilename"
  ></UniversalFileSelector>
  <CoolerConverter
    :network-manager="networkManager"
    :initial-cooler-filename="coolerToConvert"
    v-if="convertingCoolers"
    @dismissed="onConvertCoolersDismissed"
    @open-map="emit('selected', $event, true)"
  >
  </CoolerConverter>
  <MatrixExportModal
    v-if="exportingMatrix"
    :network-manager="props.networkManager"
    :initial-source-filename="currentPrimaryHictFilename"
    @dismissed="exportingMatrix = false"
  />
  <ExportedFigureModal
    v-if="exportedFigureOpen"
    @dismissed="exportedFigureOpen = false"
  />
  <DotplotGenerator
    v-if="generatingDotplots"
    :network-manager="networkManager"
    :initial-fasta-filename="linkedFastaFilename || undefined"
    :initial-reference-map-filename="currentPrimaryHictFilename"
    :initial-resolutions="defaultDotplotResolutions()"
    @dismissed="onGenerateDotplotDismissed"
  />
  <DotplotGenerator
    v-if="generatingFastaModDotPlots"
    mod-dot-plot
    :network-manager="networkManager"
    :initial-reference-map-filename="currentPrimaryHictFilename"
    :initial-fasta-filename="linkedFastaFilename || undefined"
    :initial-resolutions="props.mapManager?.viewAndLayersManager.resolutions"
    @dismissed="generatingFastaModDotPlots = false"
  />
  <ModDotPlotModal
    v-if="assemblyDotPlotOpen && props.mapManager"
    kind="dotplot"
    :map-manager="props.mapManager"
    :initial-options="overlayRegeneration"
    @dismissed="dismissAssemblyDotplot"
  />
  <ModDotPlotModal
    v-if="modDotPlotOpen && props.mapManager"
    :map-manager="props.mapManager"
    :initial-options="overlayRegeneration"
    @dismissed="dismissAssemblyDotplot"
  />
  <DotplotResultsModal v-if="dotplotResults.dialogOpen && props.mapManager" :map-manager="props.mapManager"
    @dismissed="dotplotResults.dialogOpen = false" />
  <SequenceSearchModal
    v-if="sequenceSearchOpen && (props.mapManager || sequenceSearchRemote)"
    :map-manager="props.mapManager"
    :requests="props.networkManager.requestManager"
    :initial-remote="sequenceSearchRemote"
    @dismissed="sequenceSearchOpen = false"
  />
  <TrackManager
    v-if="trackManagerOpen"
    :map-manager="props.mapManager"
    :range-track-id="activeTrackRange"
    @dismissed="trackManagerOpen = null; activeTrackRange = undefined"
  />
  <LayerPipelineModal
    v-if="renderingPipelineOpen === 'layers' && props.mapManager"
    :manager="props.mapManager"
    @dismissed="renderingPipelineOpen = null"
  />
  <RenderingPipelineModal
    v-else-if="renderingPipelineOpen"
    :map-manager="props.mapManager"
    @dismissed="renderingPipelineOpen = null"
  />
  <WorkerDiagnosticsModal
    v-if="workerDiagnosticsOpen"
    :network-manager="props.networkManager"
    @dismissed="workerDiagnosticsOpen = false"
  />
  <ServerStatisticsModal
    v-if="serverStatisticsOpen"
    :network-manager="props.networkManager"
    @dismissed="serverStatisticsOpen = false"
  />
  <ProcessedStorageModal
    v-if="processedStorageOpen"
    :requests="props.networkManager.requestManager"
    @dismissed="processedStorageOpen = false"
  />
  <FastaLinkWarningModal
    v-if="fastaLinkReport"
    :report="fastaLinkReport"
    @cancel="cancelFastaLinkWarning"
    @proceed="proceedFastaLinkWarning"
    @choose-another="chooseAnotherFasta"
  />
  <AGPExportModal
    v-if="assemblyAgpExportOpen && props.mapManager"
    :busy="assemblyExportBusy"
    @dismissed="assemblyAgpExportOpen = false"
    @agp="exportAgpFromDialog"
    @fasta="exportAssemblyFile('fasta', true, assemblyAgpVersion)"
  />
  <div
    v-if="juiceboxFastaPromptOpen"
    class="settings-backdrop"
    @click.self="cancelJuiceboxFlow"
  >
    <div
      ref="juiceboxFastaPromptElement"
      aria-labelledby="juicebox-fasta-title"
      class="settings-modal juicebox-fasta-modal"
      role="dialog"
      aria-modal="true"
    >
      <div class="settings-header">
        <h2 id="juicebox-fasta-title">Apply .assembly file…</h2>
        <button
          class="btn-close"
          type="button"
          aria-label="Close"
          @click="cancelJuiceboxFlow"
        ></button>
      </div>
      <div class="settings-body">
        <p>
          Link the original contig FASTA for exact contig matching? It is
          optional, but recommended when you have the FASTA used to build this
          .assembly layout. Without it the assembly is applied in best-effort
          mode.
        </p>
      </div>
      <div class="settings-footer gap-2">
        <button
          class="btn btn-outline-secondary me-auto"
          type="button"
          @click="cancelJuiceboxFlow"
        >
          Cancel
        </button>
        <button
          class="btn btn-outline-primary"
          type="button"
          @click="applyJuiceboxWithoutFasta"
        >
          Apply without FASTA
        </button>
        <button
          class="btn btn-primary"
          type="button"
          @click="chooseJuiceboxFasta"
        >
          Choose FASTA…
        </button>
      </div>
    </div>
  </div>
  <div
    v-if="osdSettingsOpen"
    class="settings-backdrop"
    @click.self="osdSettingsOpen = false"
  >
    <div
      ref="osdSettingsElement"
      class="settings-modal osd-settings-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Info settings"
    >
      <div class="settings-header">
        <h2>Info settings</h2>
        <button
          type="button"
          class="btn-close"
          aria-label="Close dialog"
          @click="osdSettingsOpen = false"
        ></button>
      </div>
      <div class="settings-body">
        <div class="form-check form-switch mb-3">
          <input
            id="toggle-osd-visible"
            v-model="osdOverlayVisible"
            class="form-check-input"
            type="checkbox"
            role="switch"
          />
          <label class="form-check-label" for="toggle-osd-visible">
            Show Info overlay
          </label>
        </div>
        <div class="form-check form-switch mb-3">
          <input id="layer-legend-visible" v-model="layerStack.legendVisible" class="form-check-input" type="checkbox" role="switch" />
          <label class="form-check-label" for="layer-legend-visible">Layer legend</label>
        </div>
        <label class="form-label" for="osd-position-select">Position</label>
        <select
          id="osd-position-select"
          v-model="osdOverlayPosition"
          class="form-select form-select-sm mb-3"
        >
          <option value="top-right">Top right</option>
          <option value="bottom-left">Bottom left</option>
        </select>
        <div class="fw-semibold mb-2">Fields</div>
        <div
          v-for="field in primaryOsdFields"
          :key="field"
          class="osd-field-row"
        >
          <div class="form-check form-switch">
            <input
              :id="`osd-field-${field}`"
              v-model="osdOverlayFields[field]"
              class="form-check-input"
              type="checkbox"
              role="switch"
            />
            <label class="form-check-label" :for="`osd-field-${field}`">
              {{ osdFieldLabels[field] ?? field }}
            </label>
          </div>
          <div class="btn-group btn-group-sm">
            <button
              class="btn btn-outline-secondary"
              type="button"
              @click="moveOsdField(field, -1)"
            >
              Up
            </button>
            <button
              class="btn btn-outline-secondary"
              type="button"
              @click="moveOsdField(field, 1)"
            >
              Down
            </button>
          </div>
        </div>
        <AdvancedSection dialog-id="info-settings" class="mt-3">
          <div
            v-for="field in additionalOsdFields"
            :key="field"
            class="osd-field-row"
          >
            <div class="form-check form-switch">
              <input
                :id="`osd-field-${field}`"
                v-model="osdOverlayFields[field]"
                :disabled="field === 'layerResolutions' && uiSettingsStore.forceLayerResolutions"
                class="form-check-input"
                type="checkbox"
                role="switch"
              />
              <label
                class="form-check-label"
                :for="`osd-field-${field}`"
                :title="osdFieldDescriptions[field]"
              >
                {{ osdFieldLabels[field] ?? field }}
              </label>
            </div>
            <div class="btn-group btn-group-sm">
              <button
                class="btn btn-outline-secondary"
                type="button"
                @click="moveOsdField(field, -1)"
              >
                Up
              </button>
              <button
                class="btn btn-outline-secondary"
                type="button"
                @click="moveOsdField(field, 1)"
              >
                Down
              </button>
            </div>
          </div>
        </AdvancedSection>
      </div>
      <div class="settings-footer">
        <button
          class="btn btn-primary"
          type="button"
          @click="osdSettingsOpen = false"
        >
          Done
        </button>
      </div>
    </div>
  </div>
  <div
    v-if="connectionOpen"
    class="settings-backdrop"
    @click.self="connectionOpen = false"
  >
    <form
      ref="connectionElement"
      class="settings-modal"
      role="dialog"
      aria-modal="true"
      :aria-label="joiningSession ? 'Join running session' : 'Connection settings'"
      @submit.prevent="onGatewayChanged"
    >
      <div class="settings-header">
        <h2>{{ joiningSession ? "Join running session" : "Connection" }}</h2>
        <button
          type="button"
          class="btn-close"
          aria-label="Close connection settings"
          @click="connectionOpen = false"
        ></button>
      </div>
      <div class="settings-body">
        <label class="form-label" for="api-gateway-input">HiCT server address</label>
        <div id="connection-settings-input-group" class="input-group">
          <input
            id="api-gateway-input"
            class="form-control"
            type="url"
            pattern="https?://.+"
            required
            v-model="gatewayAddress"
          />
          <button
            id="set-gateway-btn"
            type="submit"
            class="btn btn-outline-primary"
          >
            Connect
          </button>
        </div>
        <div class="form-text">
          Pre-filled with the server that served this page. Change it only to join
          a HiCT running on another computer.
        </div>
      </div>
    </form>
  </div>
  <div v-if="aboutOpen" class="about-backdrop" @click.self="aboutOpen = false">
    <div
      ref="aboutElement"
      class="about-modal"
      role="dialog"
      aria-modal="true"
      aria-label="About HiCT"
    >
      <div class="about-header">
        <h2>HiCT</h2>
        <button
          type="button"
          class="btn-close"
          aria-label="Close dialog"
          @click="aboutOpen = false"
        ></button>
      </div>
      <div class="about-tabs" role="tablist" aria-label="About HiCT">
        <button
          type="button"
          class="about-tab"
          :class="{ active: aboutActiveTab === 'about' }"
          @click="aboutActiveTab = 'about'"
        >
          About
        </button>
        <button
          type="button"
          class="about-tab"
          :class="{ active: aboutActiveTab === 'attribution' }"
          @click="aboutActiveTab = 'attribution'"
        >
          Attribution
        </button>
        <button
          type="button"
          class="about-tab"
          :class="{ active: aboutActiveTab === 'changelog' }"
          @click="aboutActiveTab = 'changelog'"
        >
          Changelog
        </button>
      </div>
      <div v-if="aboutActiveTab === 'about'" class="about-body">
        <p class="about-authors">{{ projectAttribution.authors }}</p>
        <p class="about-note">{{ projectAttribution.note }}</p>
        <div class="about-versions">
          <div><strong>Backend:</strong> {{ backendVersion }}</div>
          <div><strong>WebUI revision:</strong> {{ webuiCommit }}</div>
        </div>
        <p v-if="availableUpdate" class="about-note" role="status">
          HiCT {{ availableUpdate }} is available. Install it from the Launcher.
        </p>
        <label class="form-check-label d-block mb-3">
          <input
            type="checkbox"
            v-model="developerToolsEnabled"
            class="form-check-input me-2"
          />
          Show developer tools
        </label>
        <section class="how-to-cite">
          <h3>How to cite</h3>
          <p>{{ citation }}</p>
          <button
            type="button"
            class="btn btn-sm btn-outline-secondary me-2"
            :disabled="!backendRevision || backendVersion === 'loading...'"
            @click="copyText(citation, 'Citation')"
          >
            Copy citation
          </button>
          <a
            href="./docs/CITATION.cff"
            target="_blank"
            rel="noopener noreferrer"
            >Machine-readable software citation</a
          >
        </section>
        <section class="ask-authors">
          <h3>Ask Authors</h3>
          <div class="ask-authors-grid">
            <article>
              <div class="ask-authors-title">
                Implementation details, technical inquiries
              </div>
              <a href="mailto:ntwwwnt@gmail.com">ntwwwnt@gmail.com</a>
              <a href="mailto:anserdiukov@itmo.ru">anserdiukov@itmo.ru</a>
            </article>
            <article>
              <div class="ask-authors-title">
                Fundamental design, conceptual questions
              </div>
              <a href="mailto:zamyatin.anton@gmail.com"
                >zamyatin.anton@gmail.com</a
              >
              <a href="mailto:azamyatin@psu.edu">azamyatin@psu.edu</a>
            </article>
          </div>
        </section>
        <pre class="about-license">{{ licenseText }}</pre>
      </div>
      <div
        v-else-if="aboutActiveTab === 'attribution'"
        class="about-body attribution-panel"
      >
        <section class="attribution-section">
          <h3>Project</h3>
          <article class="attribution-card">
            <div class="attribution-title">{{ projectAttribution.name }}</div>
            <div>{{ projectAttribution.authors }}</div>
            <div>
              <strong>License:</strong> {{ projectAttribution.license }}
            </div>
            <div v-if="projectAttribution.note">
              {{ projectAttribution.note }}
            </div>
            <div
              v-if="projectAttribution.links?.length"
              class="attribution-links"
            >
              <a
                v-for="link in projectAttribution.links"
                :key="link.href"
                :href="link.href"
                target="_blank"
                rel="noopener noreferrer"
              >
                {{ link.label }}
              </a>
            </div>
          </article>
        </section>
        <section class="attribution-section">
          <h3>Runtime and Conversion</h3>
          <article
            v-for="entry in runtimeAttributions"
            :key="entry.name"
            class="attribution-card"
          >
            <div class="attribution-title">{{ entry.name }}</div>
            <div>{{ entry.authors }}</div>
            <div><strong>License:</strong> {{ entry.license }}</div>
            <div v-if="entry.note">{{ entry.note }}</div>
            <div v-if="entry.citation"><DoiCitation :value="entry.citation" /></div>
            <div v-if="entry.links?.length" class="attribution-links">
              <a
                v-for="link in entry.links"
                :key="link.href"
                :href="link.href"
                target="_blank"
                rel="noopener noreferrer"
              >
                {{ link.label }}
              </a>
            </div>
          </article>
        </section>
        <section class="attribution-section">
          <h3>WebUI</h3>
          <article
            v-for="entry in webAttributions"
            :key="entry.name"
            class="attribution-card"
          >
            <div class="attribution-title">{{ entry.name }}</div>
            <div>{{ entry.authors }}</div>
            <div><strong>License:</strong> {{ entry.license }}</div>
            <div v-if="entry.note">{{ entry.note }}</div>
            <div v-if="entry.links?.length" class="attribution-links">
              <a
                v-for="link in entry.links"
                :key="link.href"
                :href="link.href"
                target="_blank"
                rel="noopener noreferrer"
              >
                {{ link.label }}
              </a>
            </div>
          </article>
        </section>
        <section class="attribution-section">
          <h3>Redistribution Notes</h3>
          <ul class="attribution-notes">
            <li v-for="note in redistributionNotes" :key="note">{{ note }}</li>
          </ul>
        </section>
      </div>
      <div v-else class="about-body">
        <div v-if="changelogLoading" class="d-flex align-items-center gap-2">
          <span
            class="spinner-border spinner-border-sm"
            aria-hidden="true"
          ></span>
          <span>Loading changelog…</span>
        </div>
        <div
          v-else
          class="about-changelog markdown-body"
          v-html="renderedChangelog"
        ></div>
      </div>
    </div>
  </div>
  <div
    v-if="resolutionSettingsOpen"
    class="settings-backdrop"
    @click.self="resolutionSettingsOpen = false"
  >
    <div
      ref="resolutionSettingsElement"
      aria-labelledby="resolution-settings-title"
      class="settings-modal resolution-settings-modal"
      role="dialog"
      aria-modal="true"
    >
      <div class="settings-header">
        <h2 id="resolution-settings-title">Restrict resolutions</h2>
        <button
          type="button"
          class="btn-close"
          aria-label="Close dialog"
          @click="resolutionSettingsOpen = false"
        ></button>
      </div>
      <div class="settings-body">
        <p class="settings-description">
          Disable resolutions that should not be used while zooming the map.
        </p>
        <div class="resolution-limit-grid mb-2">
          <label class="small" for="resolution-finest-limit">
            Finest
            <input
              id="resolution-finest-limit"
              v-model.number="resolutionFinestLimit"
              type="number"
              class="form-control form-control-sm"
              min="1"
              step="1"
            />
          </label>
          <label class="small" for="resolution-coarsest-limit">
            Coarsest
            <input
              id="resolution-coarsest-limit"
              v-model.number="resolutionCoarsestLimit"
              type="number"
              class="form-control form-control-sm"
              min="1"
              step="1"
            />
          </label>
        </div>
        <button
          class="btn btn-sm btn-outline-primary w-100 mb-3"
          type="button"
          @click="applyResolutionLimits"
        >
          Set limits
        </button>
        <div v-if="availableResolutions.length > 0" class="resolution-list">
          <div
            v-for="resolution in availableResolutions"
            :key="resolution"
            class="form-check form-switch"
          >
            <input
              :id="`resolution-modal-${resolution}`"
              :checked="enabledResolutionSet.has(resolution)"
              :disabled="
                enabledResolutionSet.size === 1 &&
                enabledResolutionSet.has(resolution)
              "
              title="At least one map resolution must stay enabled."
              class="form-check-input"
              type="checkbox"
              role="switch"
              @change="
                toggleResolution(
                  resolution,
                  ($event.target as HTMLInputElement).checked
                )
              "
            />
            <label
              class="form-check-label"
              :for="`resolution-modal-${resolution}`"
            >
              1:{{ resolution.toLocaleString() }}
            </label>
          </div>
        </div>
        <div v-else class="text-muted small">
          No map resolutions are available yet.
        </div>
      </div>
      <DeferredVisualizationChange v-if="resolutionRestrictionPending" class="mx-3 mb-2"
        @apply="commitResolutionRestriction" @revert="refreshResolutionRestrictionState" />
      <div class="settings-footer">
        <button
          class="btn btn-primary"
          type="button"
          @click="resolutionSettingsOpen = false"
        >
          Done
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import DeferredVisualizationChange from "../common/DeferredVisualizationChange.vue";
import { resolveApiBase } from "@/app/core/net/apiBase";
import AdvancedSection from "../common/AdvancedSection.vue";
import UserGuideModal from "./UserGuideModal.vue";
import RegionSelectionDialog from "../common/RegionSelectionDialog.vue";
import {
  LINK_FASTA_FOR_TOOL,
  type ToolFastaLinkRequest,
} from "@/app/ui/useToolFastaLink";
import { offerFastaLink } from "@/app/ui/fastaExportPrerequisite";
import { copyText } from "@/app/core/mapmanagers/contextMenuActions";
import { captureMapDiagnostics } from "@/app/core/mapmanagers/MapDiagnostics";

import { defaultSequenceResolutions } from "@/app/core/sequence/generationDefaults";
/* global __HICT_WEBUI_BUILD_VERSION__, __HICT_WEBUI_BUILD_COMMIT__ */
import BackgroundJobsPanel from "./BackgroundJobsPanel.vue";
import AGPExportModal from "./AGPExportModal.vue";
import type { JobOpenRequest } from "@/app/stores/backgroundJobsUiStore";
import { reportFailure } from "@/app/ui/reportFailure";
import {
  prepareFileSave,
  canPickSessionFile,
  pickSessionFile,
} from "@/app/core/export/FileSave";
import { writeCoordinateFile } from "@/app/core/export/CoordinateFileExport";
import { AgpImportCancelledError, AgpReviewCancelledError } from "@/app/core/net/agpImportChoice";
import type { NetworkManager } from "@/app/core/net/NetworkManager.js";
import { marked } from "marked";
import {
  computed,
  defineAsyncComponent,
  onBeforeUnmount,
  onMounted,
  Ref,
  ref,
  watch,
} from "vue";
import {
  GetAGPForAssemblyRequest,
  GetFastaForAssemblyRequest,
  LinkFASTARequest,
  LoadAGPRequest,
  ApplyJuiceboxAssemblyRequest,
} from "@/app/core/net/api/request";
import { ContactMapManager } from "@/app/core/mapmanagers/ContactMapManager";
import FastaLinkWarningModal from "@/app/ui/components/upper_ribbon/FastaLinkWarningModal.vue";
import WorkerDiagnosticsModal from "@/app/ui/components/upper_ribbon/WorkerDiagnosticsModal.vue";
import ServerStatisticsModal from "@/app/ui/components/upper_ribbon/ServerStatisticsModal.vue";
import { toast } from "vue-sonner";
import { storeToRefs } from "pinia";
import { useErrorToastStore } from "@/app/stores/errorToastStore";
import { useUiSettingsStore } from "@/app/stores/uiSettingsStore";
import { useLayersStore, type DataLayer } from "@/app/stores/layersStore";
import type { SequenceOverlayOptions } from "@/app/core/net/api/request";
import { useSessionStore } from "@/app/stores/sessionStore";
import { useDotplotResultsStore } from "@/app/stores/dotplotResultsStore";
import { useMatrixViewStore } from "@/app/stores/matrixViewStore";
import {
  hasAnyOpenEscDialog,
  useEscDismissableDialog,
} from "@/app/ui/escapeDialogRegistry";
import type {
  ConversionToolchainStatusResponse,
  FastaLinkResponse,
} from "@/app/core/net/api/response";
import type { NativeProcessingStatusResponse } from "@/app/core/net/api/RequestManager";
import { claimLauncherUpdateNotice } from "@/app/core/net/api/launcherUpdateStatus";
import {
  licenseText,
  projectAttribution,
  redistributionNotes,
  runtimeAttributions,
  webAttributions,
} from "@/app/core/attribution";
import DoiCitation from "@/app/ui/components/common/DoiCitation.vue";
import { useModalFocus } from "@/app/ui/modalFocus";
import hictLogo from "@/assets/hict-logo.png";
const openingFile = ref(false);
const openingFASTAFile = ref(false);
const openingAGPFile = ref(false);
const openingJuiceboxAssemblyFile = ref(false);
const openingJuiceboxAssemblyFastaFile = ref(false);
const convertingCoolers = ref(false);
const exportingMatrix = ref(false);
const exportedFigureOpen = ref(false);
const generatingDotplots = ref(false);
const sequenceSearchOpen = ref(false);
const sequenceSearchRemote = ref(false);
const generatingFastaModDotPlots = ref(false);
const modDotPlotOpen = ref(false);
const assemblyDotPlotOpen = ref(false);
const overlayRegeneration = ref<SequenceOverlayOptions>();
function dismissAssemblyDotplot() {
  assemblyDotPlotOpen.value = false;
  modDotPlotOpen.value = false;
  overlayRegeneration.value = undefined;
}
const coolerToConvert = ref<string | undefined>(undefined);
const trackManagerOpen = ref<"tracks" | null>(null);
const renderingPipelineOpen = ref<"layers" | "triangles" | null>(null);
let triangleEditorMap: typeof props.mapManager;
const workerDiagnosticsOpen = ref(false);
const serverStatisticsOpen = ref(false);
const processedStorageOpen = ref(false);
const gatewayAddress: Ref<string> = ref(
  resolveApiBase(window.location, import.meta.env)
);
const aboutOpen = ref(false);
const availableUpdate = ref<string | null>(null);
const announcedUpdates = new Set<string>();
let updateStatusTimer: number | undefined;
let updateStatusGeneration = 0;
const osdSettingsOpen = ref(false);
const guideOpen = ref(false);
const connectionOpen = ref(false);
const joiningSession = ref(false);
const resolutionSettingsOpen = ref(false);
const aboutActiveTab = ref<"about" | "attribution" | "changelog">("about");
const changelogText = ref("Changelog for this build was not detected");
const changelogLoading = ref(false);
const renderedChangelog = computed(() => renderMarkdown(changelogText.value));
const pendingFastaFilename = ref<string | null>(null);
const fastaLinkReport = ref<FastaLinkResponse | null>(null);
const layerStack = useLayersStore();
const recordingDiagnostics = ref(false);
let diagnosticsController: AbortController | undefined;
const shownLayers = computed(() => layerStack.layers.filter(layer => layer.visible && !layer.error).length);
function focusLayers() { window.dispatchEvent(new Event("hict:show-map-layers")); }
const fileLayerMenu = ref(false);
const fileDotplots = ref<import("@/app/core/net/api/RequestManager").DotplotResult[]>([]);
async function openAddLayer() {
  fileLayerMenu.value = !fileLayerMenu.value;
  if (!fileLayerMenu.value || !props.mapManager) return;
  try { fileDotplots.value = await props.mapManager.networkManager.requestManager.listDotplotResults(); }
  catch { fileDotplots.value = []; }
}
function fileLayerAction(action: string) {
  fileLayerMenu.value = false;
  focusLayers();
  window.dispatchEvent(new CustomEvent("hict:file-add-layer", { detail: action }));
}
function generateLayerPlot(event: Event) {
  if ((event as CustomEvent<string>).detail === "moddotplot") generatingFastaModDotPlots.value = true;
  else onGenerateDotplotClicked();
}
function regenerateLayerPlot(event: Event) {
  const layer = (event as CustomEvent<DataLayer>).detail;
  if (!layer.generation?.options || assemblyDotPlotOpen.value || modDotPlotOpen.value) return;
  overlayRegeneration.value = layer.generation.options;
  if (layer.kind === "DOTPLOT") assemblyDotPlotOpen.value = true;
  else modDotPlotOpen.value = true;
}
const sessionStore = useSessionStore();
const dotplotResults = useDotplotResultsStore();
const { selectedLegacySource } = storeToRefs(useMatrixViewStore());
const sourceDetailsOpen = ref(false);
const sourceDetailsToggle = ref<HTMLButtonElement>();

function closeSourceDetails(event: KeyboardEvent): void {
  if (!sourceDetailsOpen.value || !sourceDetailsToggle.value?.getClientRects().length) return;
  event.stopPropagation();
  sourceDetailsOpen.value = false;
  sourceDetailsToggle.value.focus();
}
const {
  linkedFastaFilename,
  lastAgpFilename,
  openMapFilename,
  secondaryMapFilename,
} = storeToRefs(sessionStore);
const fastaLinking = ref(false);
const agpLoading = ref(false);
const juiceboxFastaPromptOpen = ref(false);
let pendingToolFastaLink: ToolFastaLinkRequest | undefined;
const pendingJuiceboxAssemblyFilename = ref("");
const pendingJuiceboxAssemblyFastaFilename = ref("");
const nativeProcessingStatus = ref<NativeProcessingStatusResponse | null>(null);
const nativeProcessingRequested = ref(false);
const nativeProcessingBusy = ref(false);
const toolchainStatus = ref<ConversionToolchainStatusResponse | null>(null);
const dotplotAlignerPreference = ref("auto");
const dotplotAlignerBusy = ref(false);
const backendVersion = ref("loading...");
const backendRevision = ref("");
const webuiCommit = __HICT_WEBUI_BUILD_COMMIT__;
const citation = computed(
  () =>
    `${projectAttribution.authors} HiCT ${
      backendVersion.value
    }. https://github.com/ctlab/HiCT_JVM. JVM revision ${
      backendRevision.value || "unknown"
    }. WebUI revision ${webuiCommit}.`
);
const CoolerConverter = defineAsyncComponent(
  () => import("./CoolerConverter.vue")
);
const MatrixExportModal = defineAsyncComponent(
  () => import("./MatrixExportModal.vue")
);
const ExportedFigureModal = defineAsyncComponent(
  () => import("./ExportedFigureModal.vue")
);
const ModDotPlotModal = defineAsyncComponent(
  () => import("./ModDotPlotModal.vue")
);
const DotplotResultsModal = defineAsyncComponent(() => import("./DotplotResultsModal.vue"));
const DotplotGenerator = defineAsyncComponent(
  () => import("./DotplotGenerator.vue")
);
const ProcessedStorageModal = defineAsyncComponent(
  () => import("./ProcessedStorageModal.vue")
);
const SequenceSearchModal = defineAsyncComponent(
  () => import("./SequenceSearchModal.vue")
);
const UniversalFileSelector = defineAsyncComponent(
  () => import("./UniversalFileSelector.vue")
);
const TrackManager = defineAsyncComponent(() => import("./TrackManager.vue"));
const LayerPipelineModal = defineAsyncComponent(
  () => import("@/app/ui/components/upper_ribbon/LayerPipelineModal.vue")
);
const RenderingPipelineModal = defineAsyncComponent(
  () => import("@/app/ui/components/upper_ribbon/RenderingPipelineModal.vue")
);
/** A map made from a FASTA alone has no contacts, so it is an assembly and not a Hi-C map. */
const noContactData = computed(
  () =>
    props.mapManager?.networkManager.requestManager.sourceCapabilities.PRIMARY
      ?.contactDataState === "ABSENT"
);
const primaryApproximation = computed(
  () =>
    props.mapManager?.networkManager.requestManager.sourceCapabilities.PRIMARY
      ?.approximation
);
const aboutElement = ref<HTMLElement | null>(null);
const connectionElement = ref<HTMLElement | null>(null);
useModalFocus(connectionElement, () => connectionOpen.value);
useEscDismissableDialog({
  priority: 1041,
  isOpen: () => connectionOpen.value,
  requestClose: () => {
    connectionOpen.value = false;
  },
});
const osdSettingsElement = ref<HTMLElement | null>(null);
const resolutionSettingsElement = ref<HTMLElement | null>(null);
const juiceboxFastaPromptElement = ref<HTMLElement | null>(null);
useModalFocus(aboutElement, () => aboutOpen.value);
useModalFocus(osdSettingsElement, () => osdSettingsOpen.value);
useModalFocus(resolutionSettingsElement, () => resolutionSettingsOpen.value);
useModalFocus(juiceboxFastaPromptElement, () => juiceboxFastaPromptOpen.value);

const emit = defineEmits<{
  (e: "jobResult", request: JobOpenRequest): void;
  (e: "selected", filename: string, converted?: boolean): void;
  (e: "closed"): void;
  (e: "attached", address: string): void;
  (e: "saveSession"): void;
  (e: "autosaves"): void;
  (e: "openSession", file: File): void;
  (e: "agpLoaded", filename: string): void;
  (e: "fastaLinked", filename: string): void;
  (e: "wizardRequested"): void;
  (e: "fastaOnlyRequested"): void;
  (e: "examplesRequested"): void;
}>();

useEscDismissableDialog({
  priority: 1040,
  isOpen: () => aboutOpen.value,
  requestClose: () => {
    aboutOpen.value = false;
  },
});

useEscDismissableDialog({
  priority: 1041,
  isOpen: () => osdSettingsOpen.value,
  requestClose: () => {
    osdSettingsOpen.value = false;
  },
});

useEscDismissableDialog({
  priority: 1041,
  isOpen: () => resolutionSettingsOpen.value,
  requestClose: () => {
    resolutionSettingsOpen.value = false;
  },
});

useEscDismissableDialog({
  priority: 2200,
  isOpen: () => fastaLinkReport.value !== null,
  requestClose: () => {
    cancelFastaLinkWarning();
  },
});

useEscDismissableDialog({
  priority: 1042,
  isOpen: () => juiceboxFastaPromptOpen.value,
  requestClose: () => {
    cancelJuiceboxFlow();
  },
});

// Navbar dropdowns otherwise disable Popper positioning and can leave a narrow viewport.
const navbarPopperConfig = JSON.stringify({
  modifiers: [
    { name: "applyStyles", enabled: true },
    { name: "preventOverflow", options: { padding: 8 } },
  ],
});

const props = defineProps<{
  networkManager: NetworkManager;
  mapManager?: ContactMapManager;
  autosaveStatusLine?: string;
}>();

const errorMessage: Ref<unknown | null> = ref(null);
const errorToastStore = useErrorToastStore();
const uiSettingsStore = useUiSettingsStore();
const { requestErrorToastsEnabled, webuiErrorToastsEnabled } =
  storeToRefs(errorToastStore);
const developerToolsVisible = computed(
  () =>
    uiSettingsStore.developerToolsEnabled ||
    new URLSearchParams(window.location.search).get("dev") === "1"
);
const {
  developerToolsEnabled,
  customZoomSliderEnabled,
  binaryTileTransportEnabled,
  osdOverlayVisible,
  osdOverlayPosition,
  osdOverlayFields,
  osdOverlayFieldOrder,
} = storeToRefs(uiSettingsStore);

const osdFieldLabels: Record<string, string> = {
  global: "Position",
  resolution: "Resolution",
  source: "Showing data from",
  visibleResolutions: "Available resolutions",
  layerResolutions: "Layer resolutions",
  pixels: "Matrix cell (display)",
  bins: "Matrix cell (stored)",
  basePairs: "Map position",
  contigs: "Contigs",
  inContig: "Position in contig",
  scaffolds: "Scaffolds",
  inScaffold: "Position in scaffold",
};

const osdFieldOrder = computed(() =>
  osdOverlayFieldOrder.value.filter((field) => field in osdFieldLabels)
);
const primaryOsdFields = computed(() =>
  osdFieldOrder.value.filter(
    (field) => field === "global" || field === "resolution"
  )
);
const additionalOsdFields = computed(() =>
  osdFieldOrder.value.filter(
    (field) => field !== "global" && field !== "resolution"
  )
);
const osdFieldDescriptions: Record<string, string> = {
  source: "Which map supplies the displayed data at the pointer.",
  pixels: "The displayed cell at the current zoom level.",
  bins: "The stored contact bin containing the pointer.",
  visibleResolutions: "The available detail levels for visible sources.",
};
const enabledResolutions = ref<number[]>([]);
const appliedResolutions = ref<number[]>([]);
const resolutionRestrictionPending = computed(() =>
  appliedResolutions.value.join(",") !== enabledResolutions.value.join(","));
function commitResolutionRestriction(): void {
  props.mapManager?.getLayersManager().setEnabledBpResolutions(enabledResolutions.value);
  refreshResolutionRestrictionState();
}
const resolutionFinestLimit = ref<number | null>(null);
const resolutionCoarsestLimit = ref<number | null>(null);
const availableResolutions = computed(
  () =>
    props.mapManager?.getLayersManager().getAllNavigationBpResolutions() ?? []
);
const enabledResolutionSet = computed(() => new Set(enabledResolutions.value));

function moveOsdField(field: string, delta: number): void {
  const order = [...osdOverlayFieldOrder.value];
  const from = order.indexOf(field);
  if (from < 0) {
    return;
  }
  const to = Math.max(0, Math.min(order.length - 1, from + delta));
  if (from === to) {
    return;
  }
  order.splice(from, 1);
  order.splice(to, 0, field);
  osdOverlayFieldOrder.value = order;
}

function refreshResolutionRestrictionState(): void {
  const manager = props.mapManager?.getLayersManager();
  const all = manager?.getAllNavigationBpResolutions() ?? [];
  appliedResolutions.value = manager?.getEnabledBpResolutions() ?? all;
  enabledResolutions.value = [...appliedResolutions.value];
  resolutionFinestLimit.value = enabledResolutions.value[0] ?? all[0] ?? null;
  resolutionCoarsestLimit.value =
    enabledResolutions.value[enabledResolutions.value.length - 1] ??
    all[all.length - 1] ??
    null;
}

function openResolutionSettings(): void {
  refreshResolutionRestrictionState();
  resolutionSettingsOpen.value = true;
}

function applyEnabledResolutions(next: number[]): void {
  const all = availableResolutions.value;
  const normalized = next
    .filter((resolution) => all.includes(resolution))
    .sort((a, b) => a - b);
  if (normalized.length === 0 && all.length > 0) {
    toast.error("At least one map resolution must stay enabled.");
    return;
  }
  enabledResolutions.value = normalized;
}

function toggleResolution(resolution: number, enabled: boolean): void {
  const next = new Set(enabledResolutions.value);
  if (enabled) {
    next.add(resolution);
  } else {
    next.delete(resolution);
  }
  applyEnabledResolutions([...next]);
}

function applyResolutionLimits(): void {
  const finest = Number(resolutionFinestLimit.value);
  const coarsest = Number(resolutionCoarsestLimit.value);
  if (
    !Number.isFinite(finest) ||
    !Number.isFinite(coarsest) ||
    finest > coarsest
  ) {
    toast.error(
      "Resolution limits must be valid and finest must not exceed coarsest."
    );
    return;
  }
  applyEnabledResolutions(
    availableResolutions.value.filter(
      (resolution) => resolution >= finest && resolution <= coarsest
    )
  );
}

watch(
  () => props.mapManager,
  () => refreshResolutionRestrictionState(),
  { immediate: true }
);

const currentPrimaryHictFilename = computed(() => {
  const filename = props.mapManager?.getOptions().filename ?? "";
  return filename.toLowerCase().endsWith(".hict.hdf5") ? filename : "";
});

const nativeProcessingStatusClass = computed(() => ({
  "text-success": nativeProcessingStatus.value?.enabled,
  "text-warning":
    nativeProcessingStatus.value?.requested &&
    !nativeProcessingStatus.value?.enabled,
  "text-muted": !nativeProcessingStatus.value?.requested,
}));

const nativeProcessingStatusText = computed(() => {
  const status = nativeProcessingStatus.value;
  if (!status) {
    return "Status is not loaded yet.";
  }
  if (status.enabled) {
    return `Native backend active (${status.version}).`;
  }
  if (status.requested && !status.available) {
    return `Native backend unavailable: ${status.reason}`;
  }
  if (status.requested) {
    return `Native backend disabled: ${status.reason}`;
  }
  return status.available
    ? `Available (${status.version}), currently disabled.`
    : "Not bundled; Java backend is active.";
});

const dotplotAlignerStatusClass = computed(() => ({
  "text-success": toolchainStatus.value?.selectedDotplotAligner !== "none",
  "text-warning": toolchainStatus.value?.selectedDotplotAligner === "none",
  "text-muted": !toolchainStatus.value,
}));

const dotplotAlignerStatusText = computed(() => {
  const status = toolchainStatus.value;
  if (!status) {
    return "Toolchain status is not loaded yet.";
  }
  if (!status.selectedDotplotAlignerCommand) {
    return "No usable dotplot aligner for this preference.";
  }
  return `Selected: ${status.selectedDotplotAligner}.`;
});

type HictDesktopBridge = {
  platform?: string;
  quit?: () => Promise<unknown> | unknown;
};

type TauriBridge = {
  core?: {
    invoke?: (
      command: string,
      args?: Record<string, unknown>
    ) => Promise<unknown>;
  };
  invoke?: (
    command: string,
    args?: Record<string, unknown>
  ) => Promise<unknown>;
};

const regionByCoordinates = ref(false);
const canQuit = computed(() => {
  const desktop = (window as unknown as { hictDesktop?: HictDesktopBridge })
    .hictDesktop;
  const tauri = (window as unknown as { __TAURI__?: TauriBridge }).__TAURI__;
  return !!(desktop?.quit || tauri?.core?.invoke || tauri?.invoke);
});
const undoEntry = ref<{ session: string; revision: number; label: string }>();
const undoLabel = computed(() => {
  const summary =
    props.mapManager?.networkManager.requestManager.history.summary;
  const entry = undoEntry.value;
  return entry &&
    entry.session === summary?.session &&
    entry.revision === summary.revision
    ? `Undo ${entry.label}`
    : "Undo";
});

async function refreshUndoLabel(): Promise<void> {
  const api = props.mapManager?.networkManager.requestManager;
  const summary = api?.history.summary;
  if (!api || !summary?.canUndo) return;
  try {
    const page = await api.getAssemblyHistory(summary.position);
    if (
      props.mapManager?.networkManager.requestManager !== api ||
      api.history.summary !== summary
    )
      return;
    const entry = page.entries.find(({ id }) => id === summary.currentId);
    if (entry) {
      undoEntry.value = {
        session: summary.session,
        revision: summary.revision,
        label: entry.label,
      };
    }
  } catch {
    // Keep Undo available if the journal label cannot be fetched.
  }
}

function historyCan(action: "undo" | "redo"): boolean {
  const api = props.mapManager?.networkManager.requestManager;
  return (
    !!api &&
    !api.history.busy &&
    !api.sequenceViewReadOnly &&
    !!(action === "undo"
      ? api.history.summary?.canUndo
      : api.history.summary?.canRedo)
  );
}
function editHistory(action: "undo" | "redo"): void {
  if (!historyCan(action)) return;
  void props.networkManager.requestManager
    .restoreAssemblyHistory(action)
    .catch((error) =>
      reportFailure(action === "undo" ? "Undo" : "Redo", error)
    );
}
function showEditHistory(): void {
  window.dispatchEvent(new Event("hict:show-edit-history"));
}

async function saveMapDiagnostics(): Promise<void> {
  const manager = props.mapManager;
  if (!manager || recordingDiagnostics.value) return;
  const controller = new AbortController();
  diagnosticsController = controller;
  recordingDiagnostics.value = true;
  try {
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    const destination = await prepareFileSave(`hict-diagnostics-${stamp}.json`, "other");
    if (!destination || controller.signal.aborted) return;
    const version = props.networkManager.requestManager.getBackendVersion()
      .then((value) => typeof value === "string" ? value : value.version)
      .catch(() => undefined);
    const layers = layerStack.layers.map((layer) => ({
      id: layer.id,
      name: layer.displayName,
      kind: layer.kind,
      visible: layer.visible,
      nativeBp: layer.assembly ? [...manager.viewAndLayersManager.resolutions]
        : layer.compatibility?.secondaryResolutions?.slice() ?? [],
    }));
    toast.message("Recording diagnostics for 30 seconds. Reproduce the issue on the map.");
    const captured = await captureMapDiagnostics(manager.viewAndLayersManager.tileActivity, controller.signal);
    const blob = new Blob([JSON.stringify({
      schemaVersion: 1,
      version: { app: await version, webUi: __HICT_WEBUI_BUILD_VERSION__,
        webUiCommit: __HICT_WEBUI_BUILD_COMMIT__ },
      layers,
      ...captured,
    }, null, 2)], { type: "application/json" });
    if (controller.signal.aborted) return;
    const result = await destination.write(blob);
    if (result.status === "saved") toast.success("Diagnostics saved.");
  } catch (error) {
    if (!controller.signal.aborted) reportFailure("Save diagnostics", error);
  } finally {
    recordingDiagnostics.value = false;
    diagnosticsController = undefined;
  }
}
let pendingFastaExport:
  | { manager: ContactMapManager; resume: () => void }
  | undefined;
function linkFastaForExport(event: Event): void {
  const detail = (event as CustomEvent<typeof pendingFastaExport>).detail;
  if (!detail || detail.manager !== props.mapManager) return;
  pendingFastaExport = detail;
  onOpenFASTAFile();
}

function onOpenFile() {
  openingFile.value = true;
}

defineExpose({ openFile: onOpenFile, openSession: onOpenSessionClicked });

function onOpenWizard(): void {
  emit("wizardRequested");
}

function defaultDotplotResolutions(): number[] {
  const view = props.mapManager?.viewAndLayersManager;
  return view
    ? defaultSequenceResolutions(
        view.resolutions,
        view.currentViewState.resolutionDesciptor.bpResolution
      )
    : [];
}

function onGenerateDotplotClicked(): void {
  generatingDotplots.value = true;
}

function onGenerateDotplotDismissed(): void {
  generatingDotplots.value = false;
}

watch(() => layerStack.pipelineRequest, () => { renderingPipelineOpen.value = "layers"; });

async function onOpenRenderingPipeline() {
  const manager = props.mapManager;
  if (!manager) return;
  const requests = manager.networkManager.requestManager;
  if (layerStack.layers.length === 1 && layerStack.layers[0].pipelineMode !== "CUSTOM"
      && triangleEditorMap !== manager) {
    await requests.getRenderPipelineConfig().catch(() => undefined);
    if (props.mapManager !== manager || renderingPipelineOpen.value) return;
  }
  const singleTriangleGraph = layerStack.layers.length === 1
    && layerStack.layers[0].pipelineMode !== "CUSTOM"
    && (triangleEditorMap === manager || requests.lastRenderPipelineConfig?.enabled === true);
  const editLayers = !singleTriangleGraph && (layerStack.usesRegisteredRenderer || layerStack.layers.length === 1);
  if (editLayers) layerStack.enabled = true;
  renderingPipelineOpen.value = editLayers ? "layers" : "triangles";
  triangleEditorMap = editLayers ? undefined : manager;
}

function onOpenWorkerDiagnostics() {
  workerDiagnosticsOpen.value = true;
}

function onOpenServerStatistics() {
  serverStatisticsOpen.value = true;
}

async function refreshNativeProcessingStatus(): Promise<void> {
  nativeProcessingBusy.value = true;
  try {
    const status =
      await props.networkManager.requestManager.getNativeProcessingStatus();
    nativeProcessingStatus.value = status;
    nativeProcessingRequested.value = status.requested;
  } catch (error) {
    nativeProcessingStatus.value = {
      requested: false,
      enabled: false,
      available: false,
      version: "unknown",
      source: "",
      reason: "Failed to query native backend status: " + String(error),
      lastFailure: "",
    };
  } finally {
    nativeProcessingBusy.value = false;
  }
}

async function onNativeProcessingChanged(): Promise<void> {
  nativeProcessingBusy.value = true;
  try {
    const status =
      await props.networkManager.requestManager.setNativeProcessingEnabled(
        nativeProcessingRequested.value
      );
    nativeProcessingStatus.value = status;
    nativeProcessingRequested.value = status.requested;
    if (status.enabled) {
      toast.success("Native code processing enabled.");
    } else if (status.requested) {
      toast.message(
        "Native code processing is unavailable; Java backend remains active.",
        {
          style: {
            "background-color": "lightyellow",
            color: "black",
          },
        }
      );
    } else {
      toast.message("Native code processing disabled; Java backend is active.");
    }
    props.mapManager?.reloadTiles();
  } catch (error) {
    reportFailure("Update native processing settings", error);
    await refreshNativeProcessingStatus();
  } finally {
    nativeProcessingBusy.value = false;
  }
}

async function refreshConversionToolchainStatus(): Promise<void> {
  dotplotAlignerBusy.value = true;
  try {
    const status =
      await props.networkManager.requestManager.getConversionToolchainStatus();
    toolchainStatus.value = status;
    dotplotAlignerPreference.value = status.dotplotAlignerPreference || "auto";
  } catch (error) {
    toolchainStatus.value = null;
    console.error("Failed to query conversion toolchain status", error);
  } finally {
    dotplotAlignerBusy.value = false;
  }
}

async function onDotplotAlignerPreferenceChanged(): Promise<void> {
  dotplotAlignerBusy.value = true;
  try {
    const status =
      await props.networkManager.requestManager.setDotplotAlignerPreference(
        dotplotAlignerPreference.value
      );
    toolchainStatus.value = status;
    dotplotAlignerPreference.value = status.dotplotAlignerPreference || "auto";
    if (status.selectedDotplotAlignerCommand) {
      toast.success(`Dotplot aligner set to ${status.selectedDotplotAligner}.`);
    } else {
      toast.message("No usable dotplot aligner for this preference.", {
        style: {
          "background-color": "lightyellow",
          color: "black",
        },
      });
    }
  } catch (error) {
    reportFailure("Update the dotplot aligner", error);
    await refreshConversionToolchainStatus();
  } finally {
    dotplotAlignerBusy.value = false;
  }
}

function onOpenApiDocs(): void {
  const base = props.networkManager.host.replace(/\/+$/, "");
  window.open(`${base}/api/v1/`, "_blank", "noopener,noreferrer");
}

function onQuitClicked(): void {
  const desktopBridge = (
    window as unknown as { hictDesktop?: HictDesktopBridge }
  ).hictDesktop;
  if (typeof desktopBridge?.quit === "function") {
    void Promise.resolve(desktopBridge.quit()).catch((error) => {
      console.error("Failed to close Electron HiCT WebUI", error);
      reportFailure("Close bundled WebUI", error);
    });
    return;
  }

  const tauriBridge = (window as unknown as { __TAURI__?: TauriBridge })
    .__TAURI__;
  const invoke = tauriBridge?.core?.invoke ?? tauriBridge?.invoke;
  if (typeof invoke === "function") {
    void invoke("quit_app")
      .catch(() => invoke("quit-app"))
      .catch((error) => {
        console.error("Failed to close Tauri HiCT WebUI", error);
        reportFailure("Close bundled WebUI", error);
      });
    return;
  }

  const message =
    "File -> Quit closes only bundled Electron/Tauri WebUI windows. Use the browser tab/window controls here.";
  console.info(message);
  toast.message(message);
}

function onLoadAGP() {
  openingAGPFile.value = true;
}

function onApplyJuiceboxAssembly(): void {
  pendingJuiceboxAssemblyFilename.value = "";
  pendingJuiceboxAssemblyFastaFilename.value = "";
  openingJuiceboxAssemblyFile.value = true;
}

function onFileDismissed() {
  openingFile.value = false;
  errorMessage.value = null;
}

function onCloseClicked(): void {
  emit("closed");
  errorMessage.value = null;
}

function onAttachClicked(): void {
  gatewayAddress.value = props.networkManager.host;
  joiningSession.value = true;
  connectionOpen.value = true;
  errorMessage.value = null;
}

function onSaveSessionClicked(): void {
  emit("saveSession");
  errorMessage.value = null;
}

function fileShortcut(event: KeyboardEvent): void {
  if (event.defaultPrevented || event.repeat || event.altKey) return;
  const key = event.key.toLowerCase();
  if (event.shiftKey && !event.ctrlKey && !event.metaKey && key === "r") {
    if (
      !props.mapManager ||
      (event.target instanceof HTMLElement &&
        event.target.closest("input, textarea, select, [contenteditable]")) ||
      hasAnyOpenEscDialog() ||
      document.querySelector('.modal.show, [role="dialog"][aria-modal="true"]')
    ) return;
    event.preventDefault();
    props.mapManager.eventManager.onReverseSelectionClicked();
    return;
  }
  if (
    event.shiftKey ||
    !(event.ctrlKey || event.metaKey)
  )
    return;
  if (key !== "o" && key !== "s") return;
  if (
    hasAnyOpenEscDialog() ||
    document.querySelector('.modal.show, [role="dialog"][aria-modal="true"]')
  )
    return;
  if (key === "s" && !props.mapManager) return;
  event.preventDefault();
  if (key === "o") onOpenFile();
  else onSaveSessionClicked();
}

const sessionFileInput = ref<HTMLInputElement | null>(null);

async function onOpenSessionClicked(): Promise<void> {
  if (!canPickSessionFile()) {
    sessionFileInput.value?.click();
    return;
  }
  try {
    const file = await pickSessionFile();
    if (file) emit("openSession", file);
  } catch (error) {
    reportFailure("Open session", error);
  }
}

function onSessionFileSelected(event: Event): void {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  emit("openSession", file);
  input.value = "";
  errorMessage.value = null;
}

function onConvertCoolersClicked(): void {
  coolerToConvert.value = undefined;
  convertingCoolers.value = true;
}

async function onDropCachesClicked(): Promise<void> {
  try {
    const result = await props.networkManager.requestManager.dropAllCaches();
    toast.success(
      `Dropped caches: ${result.matrixMetadataDeleted} matrix metadata entries, ${result.trackCacheEntriesDeleted} track cache files`
    );
  } catch (error) {
    reportFailure("Clear caches", error);
  }
}

function onConvertCoolersDismissed(): void {
  coolerToConvert.value = undefined;
  convertingCoolers.value = false;
}

function openAbout(): void {
  aboutOpen.value = true;
  aboutActiveTab.value = "about";
  backendVersion.value = "loading...";
  backendRevision.value = "";
  loadChangelog();
  void refreshLauncherUpdateStatus();
  props.networkManager.requestManager
    .getBackendVersion()
    .then((v) => {
      if (typeof v === "string") {
        backendVersion.value = v;
      } else {
        backendRevision.value =
          v.backendRevision === "unknown" ? "" : v.backendRevision ?? "";
        backendVersion.value = v.version ?? "unknown";
      }
    })
    .catch(() => (backendVersion.value = "unknown"));
}

async function refreshLauncherUpdateStatus(): Promise<void> {
  window.clearTimeout(updateStatusTimer);
  const generation = ++updateStatusGeneration;
  const host = props.networkManager.host;
  const status = await props.networkManager.requestManager.getLauncherUpdateStatus();
  if (generation !== updateStatusGeneration || host !== props.networkManager.host)
    return;
  availableUpdate.value = status?.available ?? null;
  if (
    availableUpdate.value &&
    claimLauncherUpdateNotice(availableUpdate.value, announcedUpdates, () => window.localStorage)
  ) {
    toast.message(`HiCT ${availableUpdate.value} is available.`, {
      description: "Install it from the Launcher window when convenient.",
    });
  }
  if (status !== null) {
    updateStatusTimer = window.setTimeout(refreshLauncherUpdateStatus, 60_000);
  }
}

function loadChangelog(): void {
  changelogLoading.value = true;
  props.networkManager.requestManager
    .getChangelog()
    .then((text) => {
      changelogText.value = text || "Changelog for this build was not detected";
    })
    .catch(() => {
      changelogText.value = "Changelog for this build was not detected";
    })
    .finally(() => {
      changelogLoading.value = false;
    });
}

function renderMarkdown(markdown: string): string {
  return marked.parse(markdown || "Changelog for this build was not detected", {
    async: false,
    breaks: false,
    gfm: true,
    headerIds: false,
    mangle: false,
  }) as string;
}

function shortFileLabel(path: string, limit = 15): string {
  const base = path.split(/[\\/]/).filter(Boolean).pop() ?? path;
  if (base.length <= limit) return base;
  const prefix = Math.ceil((limit - 1) / 2);
  const suffix = limit - 1 - prefix;
  return base.slice(0, prefix) + "…" + base.slice(-suffix);
}

function linkFastaForTool(event: Event): void {
  const detail = (event as CustomEvent<ToolFastaLinkRequest>).detail;
  if (!detail || detail.manager !== props.mapManager || pendingToolFastaLink)
    return;
  event.preventDefault();
  pendingToolFastaLink = detail;
  onOpenFASTAFile();
}

function finishToolFastaLink(linked: boolean): void {
  const request = pendingToolFastaLink;
  pendingToolFastaLink = undefined;
  if (request) {
    request.resume(linked && request.manager === props.mapManager &&
      !request.manager.isDisposed);
  }
}

function chooseAnotherFasta(): void {
  pendingFastaFilename.value = null;
  fastaLinkReport.value = null;
  openingFASTAFile.value = true;
}

function onOpenFASTAFile() {
  pendingFastaFilename.value = null;
  fastaLinkReport.value = null;
  openingFASTAFile.value = true;
}

function onFASTAFileDismissed() {
  pendingFastaExport = undefined;
  openingFASTAFile.value = false;
  finishToolFastaLink(false);
  pendingFastaFilename.value = null;
  fastaLinkReport.value = null;
}

function openConnection(): void {
  gatewayAddress.value = props.networkManager.host;
  joiningSession.value = false;
  connectionOpen.value = true;
}
function onGatewayChanged(): void {
  const address = gatewayAddress.value.trim().replace(/\/+$/, "");
  connectionOpen.value = false;
  if (joiningSession.value) {
    emit("attached", address);
  } else {
    props.networkManager.onHostChanged(address);
    availableUpdate.value = null;
    void refreshLauncherUpdateStatus();
    toast.success("Server connection updated");
  }
}
async function onReloadTiles(): Promise<void> {
  try {
    await props.mapManager?.reloadTilesFromBackend();
  } catch (error) {
    toast.error("Tiles could not be reloaded");
    console.debug("Reload tiles failed", error);
  }
}

function onAGPFileDismissed() {
  openingAGPFile.value = false;
}

function onJuiceboxAssemblyFileDismissed(): void {
  openingJuiceboxAssemblyFile.value = false;
  pendingJuiceboxAssemblyFilename.value = "";
}

function onJuiceboxAssemblyFastaFileDismissed(): void {
  // Cancelling the optional FASTA picker must not apply anything: go back to the prompt.
  openingJuiceboxAssemblyFastaFile.value = false;
  pendingJuiceboxAssemblyFastaFilename.value = "";
  juiceboxFastaPromptOpen.value = true;
}

function cancelJuiceboxFlow(): void {
  juiceboxFastaPromptOpen.value = false;
  openingJuiceboxAssemblyFile.value = false;
  openingJuiceboxAssemblyFastaFile.value = false;
  pendingJuiceboxAssemblyFilename.value = "";
  pendingJuiceboxAssemblyFastaFilename.value = "";
}

function applyJuiceboxWithoutFasta(): void {
  juiceboxFastaPromptOpen.value = false;
  pendingJuiceboxAssemblyFastaFilename.value = "";
  void applyPendingJuiceboxAssembly().catch((error) => {
    reportFailure("Apply assembly", error);
  });
}

function chooseJuiceboxFasta(): void {
  juiceboxFastaPromptOpen.value = false;
  openingJuiceboxAssemblyFastaFile.value = true;
}

async function onFileSelected(filename: string) {
  if (filename && filename !== "") {
    const lowered = filename.toLowerCase();
    if (lowered.endsWith(".hict") || lowered.endsWith(".hict.hdf5")) {
      openingFile.value = false;
      emit("selected", filename);
    } else if (
      lowered.endsWith(".hic") ||
      lowered.endsWith(".cool") ||
      lowered.endsWith(".mcool") ||
      isHictkLoadFilename(lowered)
    ) {
      try {
        const resolution =
          await props.networkManager.requestManager.resolveMatrixSource(
            filename
          );
        if (resolution.action === "REUSE_CONVERTED") {
          openingFile.value = false;
          resolution.warnings.forEach((warning) => toast.message(warning));
          emit("selected", resolution.resolvedFilename);
          return;
        }
        openingFile.value = false;
        coolerToConvert.value = filename;
        convertingCoolers.value = true;
        resolution.warnings.forEach((warning) =>
          toast.message(warning, {
            style: {
              "background-color": "lightyellow",
              color: "black",
            },
          })
        );
      } catch (error) {
        errorMessage.value = error;
      }
    } else if (lowered.endsWith(".agp")) {
      openAGP(filename);
    } else if (lowered.endsWith(".fasta") || lowered.endsWith(".fa")) {
      linkFASTA(filename);
    } else {
      errorMessage.value = "Unknown type of file to be opened: " + filename;
      reportFailure("Choose map", errorMessage.value);
      errorMessage.value = null;
    }
  }
}

function isOpenableAssemblyFilename(name: string): boolean {
  const lowered = name.toLowerCase();
  return (
    lowered.endsWith(".hict.hdf5") ||
    lowered.endsWith(".hic") ||
    lowered.endsWith(".cool") ||
    lowered.endsWith(".mcool") ||
    isHictkLoadFilename(lowered)
  );
}

function stripCompressionSuffix(name: string): string {
  return name.replace(/\.(gz|bgz|xz|zst|zstd|bz2|lz4|lzo)$/i, "");
}

function isHictkLoadFilename(name: string): boolean {
  const lowered = stripCompressionSuffix(name.toLowerCase());
  return (
    lowered.endsWith(".matrix") ||
    lowered.endsWith(".coo") ||
    lowered.endsWith(".coo.tsv") ||
    lowered.endsWith(".coo.csv") ||
    lowered.endsWith(".tsv") ||
    lowered.endsWith(".csv") ||
    lowered.endsWith(".bg2") ||
    lowered.endsWith(".bedgraph2") ||
    lowered.endsWith(".bedpe") ||
    lowered.endsWith(".pairs") ||
    lowered.endsWith(".validpairs")
  );
}

function openAGP(filename: string) {
  agpLoading.value = true;
  props.networkManager.requestManager
    .loadAGP(new LoadAGPRequest({ agpFilename: filename }))
    .then(() => {
      openingFile.value = false;
      openingAGPFile.value = false;
      errorMessage.value = null;
      emit("agpLoaded", filename);
      toast.message("Assembly loaded from AGP file " + filename);
    })
    .catch((e) => {
      if (e instanceof AgpReviewCancelledError) {
        openingAGPFile.value = e.chooseAnotherFile;
        openingFile.value = false;
        errorMessage.value = null;
        return;
      }
      if (e instanceof AgpImportCancelledError) {
        openingAGPFile.value = false;
        openingFile.value = false;
        errorMessage.value = null;
        toast.message(e.message);
        return;
      }
      errorMessage.value = e;
      reportFailure("Load AGP", e);
    })
    .finally(() => {
      agpLoading.value = false;
    });
}

function isAssemblyFilename(name: string): boolean {
  const lowered = name.toLowerCase();
  return lowered.endsWith(".agp") || lowered.endsWith(".assembly");
}

async function applyPendingJuiceboxAssembly(): Promise<void> {
  const assemblyFilename = pendingJuiceboxAssemblyFilename.value;
  if (!assemblyFilename) {
    return;
  }
  const fastaFilename = pendingJuiceboxAssemblyFastaFilename.value;
  if (!fastaFilename) {
    toast.message(
      "No original FASTA selected. Applying the .assembly layout in best-effort mode; contig-border issues may remain.",
      {
        style: {
          "background-color": "lightyellow",
          color: "black",
        },
      }
    );
  }
  const agpFilename = assemblyFilename.replace(/\.assembly$/i, ".agp");
  await props.networkManager.requestManager.applyJuiceboxAssembly(
    new ApplyJuiceboxAssemblyRequest({
      assemblyFilename,
      fastaFilename: fastaFilename || undefined,
    })
  );
  emit("agpLoaded", agpFilename);
  if (fastaFilename) {
    emit("fastaLinked", fastaFilename);
  }
  pendingJuiceboxAssemblyFilename.value = "";
  pendingJuiceboxAssemblyFastaFilename.value = "";
  openingJuiceboxAssemblyFile.value = false;
  openingJuiceboxAssemblyFastaFile.value = false;
  toast.success("Assembly layout applied");
}

function onJuiceboxAssemblySelected(filename: string): void {
  pendingJuiceboxAssemblyFilename.value = filename;
  openingJuiceboxAssemblyFile.value = false;
  juiceboxFastaPromptOpen.value = true;
}

function onJuiceboxAssemblyFastaSelected(filename: string): void {
  pendingJuiceboxAssemblyFastaFilename.value = filename;
  openingJuiceboxAssemblyFastaFile.value = false;
  void applyPendingJuiceboxAssembly().catch((error) => {
    reportFailure("Apply assembly", error);
  });
}

function isFastaFilename(name: string): boolean {
  const lowered = name.toLowerCase();
  return (
    lowered.endsWith(".fasta") ||
    lowered.endsWith(".fa") ||
    lowered.endsWith(".fna") ||
    lowered.endsWith(".fas") ||
    lowered.endsWith(".fasta.gz") ||
    lowered.endsWith(".fa.gz") ||
    lowered.endsWith(".fna.gz") ||
    lowered.endsWith(".fas.gz")
  );
}

function cancelFastaLinkWarning(): void {
  pendingFastaExport = undefined;
  pendingFastaFilename.value = null;
  fastaLinkReport.value = null;
  finishToolFastaLink(false);
}

function proceedFastaLinkWarning(): void {
  const filename = pendingFastaFilename.value;
  if (!filename) {
    cancelFastaLinkWarning();
    return;
  }
  linkFASTA(filename, true);
}

function linkFASTA(filename: string, allowMismatch = false) {
  fastaLinking.value = true;
  props.networkManager.requestManager
    .linkFASTA(new LinkFASTARequest({ fastaFilename: filename, allowMismatch }))
    .then((response) => {
      if (response.requiresConfirmation && !allowMismatch) {
        openingFile.value = false;
        openingFASTAFile.value = false;
        pendingFastaFilename.value = filename;
        fastaLinkReport.value = response;
        return;
      }
      pendingFastaFilename.value = null;
      fastaLinkReport.value = null;
      openingFile.value = false;
      openingFASTAFile.value = false;
      errorMessage.value = null;
      emit("fastaLinked", filename);
      response.warnings.forEach((warning) =>
        toast.message(warning, {
          style: {
            "background-color": "lightyellow",
            color: "black",
          },
        })
      );
      toast.message("Linked FASTA file " + filename);
      finishToolFastaLink(true);
      const pendingExport = pendingFastaExport;
      pendingFastaExport = undefined;
      if (
        pendingExport &&
        pendingExport.manager === props.mapManager &&
        !pendingExport.manager.isDisposed
      ) {
        pendingExport.resume();
      }
    })
    .catch((e) => {
      reportFailure("Link FASTA", e);
    })
    .finally(() => {
      fastaLinking.value = false;
    });
}

watch(
  () => binaryTileTransportEnabled.value,
  () => {
    props.mapManager?.reloadTiles();
  }
);

watch(() => props.mapManager, () => diagnosticsController?.abort());

const activeTrackRange = ref<string>();
function openTrackManagerFromEvent(event: Event): void {
  activeTrackRange.value = (event as CustomEvent<{ rangeTrackId?: string }>).detail?.rangeTrackId;
  trackManagerOpen.value = "tracks";
}

onMounted(() => {
  window.addEventListener("keydown", fileShortcut);
  window.addEventListener("hict:open-track-manager", openTrackManagerFromEvent);
  window.addEventListener("hict:layers-generate", generateLayerPlot);
  window.addEventListener("hict:regenerate-overlay", regenerateLayerPlot);
  window.addEventListener(LINK_FASTA_FOR_TOOL, linkFastaForTool);
  window.addEventListener("hict:link-fasta-for-export", linkFastaForExport);
  void refreshNativeProcessingStatus();
  void refreshConversionToolchainStatus();
  void refreshLauncherUpdateStatus();
});

onBeforeUnmount(() => {
  diagnosticsController?.abort();
  ++updateStatusGeneration;
  window.clearTimeout(updateStatusTimer);
  window.removeEventListener("keydown", fileShortcut);
  window.removeEventListener("hict:layers-generate", generateLayerPlot);
  window.removeEventListener("hict:regenerate-overlay", regenerateLayerPlot);
  window.removeEventListener(LINK_FASTA_FOR_TOOL, linkFastaForTool);
  window.removeEventListener("hict:link-fasta-for-export", linkFastaForExport);
  window.removeEventListener(
    "hict:open-track-manager",
    openTrackManagerFromEvent
  );
});

function onFASTAFileSelected() {
  openingFASTAFile.value = false;
}

function onAGPFileSelected() {
  openingAGPFile.value = false;
}

const assemblyExportBusy = ref(false);
const assemblyAgpExportOpen = ref(false);
type AssemblyRevision = typeof props.networkManager.requestManager.history.applied;
const assemblyAgpVersion = ref<AssemblyRevision>(null);
async function exportAssemblyFile(kind: "fasta" | "agp", useRenamedContigs = false, captured?: AssemblyRevision) {
  if (!props.mapManager || assemblyExportBusy.value) return;
  const api = props.networkManager.requestManager;
  if (kind === "fasta" && !api.hasLinkedFasta) {
    await offerFastaLink(
      props.mapManager,
      () => void exportAssemblyFile("fasta", useRenamedContigs, captured)
    );
    return;
  }
  const version = captured === undefined ? (api.history.applied ? { ...api.history.applied } : null) : captured;
  assemblyExportBusy.value = true;
  try {
    const basename = useRenamedContigs ? "assembly-components" : "assembly";
    const destination = await prepareFileSave(`${basename}.${kind}`, kind);
    if (!destination) return;
    await writeCoordinateFile(
      destination,
      api,
      kind === "fasta"
        ? new GetFastaForAssemblyRequest({ useRenamedContigs: useRenamedContigs || undefined })
        : new GetAGPForAssemblyRequest({ useRenamedContigs: useRenamedContigs || undefined }),
      version,
      kind === "fasta" ? "Assembly FASTA" : "Assembly AGP"
    );
  } catch (error) {
    reportFailure(`Export assembly ${kind.toUpperCase()}`, error);
  } finally {
    assemblyExportBusy.value = false;
  }
}
function onAssemblyFASTARequest() {
  void exportAssemblyFile("fasta");
}
function onAssemblyAGPRequest() {
  if (assemblyExportBusy.value) return;
  const version = props.networkManager.requestManager.history.applied;
  assemblyAgpVersion.value = version ? { ...version } : null;
  assemblyAgpExportOpen.value = true;
}
function exportAgpFromDialog(renamed: boolean) {
  if (!renamed) assemblyAgpExportOpen.value = false;
  void exportAssemblyFile("agp", renamed, assemblyAgpVersion.value);
}
function onSelectionFASTARequest() {
  void props.mapManager?.eventManager.onExportFASTAForSelectionClicked();
}
</script>

<style scoped>
.layer-file-submenu { position:relative; }
.layer-file-submenu > .dropdown-menu { left:100%; top:0; margin-left:2px; }

/* Narrow windows: keep the menus in one wrapping row instead of a tall column, so the map keeps its room. */
@media (max-width: 767.98px) {
  .navbar-bar .navbar-collapse {
    flex-basis: auto;
    flex-grow: 1;
  }
  .navbar-bar .navbar-nav {
    flex-direction: row;
    flex-wrap: wrap;
    margin-bottom: 0 !important;
  }
  .navbar-bar .nav-link {
    padding: 0.25rem 0.5rem;
  }
}

.file-chip {
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.navbar-bar {
  /* Navbar */

  /* Auto layout */
  display: flex;
  flex-direction: row;
  justify-content: center;
  align-items: center;
  padding: 8px 16px;

  /* width: 1440px; */
  width: 100%;
  height: 56px;

  background: var(--hict-ui-bg, #f8f9fa) !important;
  color: var(--hict-ui-fg, #1f2937);

  /* Shadows/02. Regular */
  box-shadow: 0px 8px 16px rgba(0, 0, 0, 0.15);

  /* Inside auto layout */
  flex: none;
  order: 0;
  flex-grow: 0;
}

@media (max-width: 700px) {
  .navbar-bar {
    height: auto;
    min-height: 56px;
  }
  .navbar-bar .container-fluid {
    flex-wrap: wrap;
  }
  .navbar-bar .navbar-collapse {
    flex-basis: 100%;
  }
  .navbar-bar .navbar-nav {
    flex-wrap: wrap;
  }
}

/* Let metadata use another row rather than push menus or Jobs outside the window. */
.navbar-bar {
  height: auto;
  min-height: 56px;
}
.navbar-bar .container-fluid {
  flex-wrap: nowrap;
  align-items: flex-start;
  gap: 8px;
}
#navbarSupportedContent {
  min-width: 0;
  flex: 1 1 0;
  flex-wrap: wrap;
  row-gap: 4px;
}
#navbarSupportedContent > .navbar-nav {
  min-width: 0;
  max-width: 100%;
  flex-wrap: wrap;
}
.navbar-bar .file-chips,
.source-details {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
  max-width: 100%;
  flex-wrap: wrap;
  justify-content: flex-end;
}
.navbar-bar :deep(.jobs-button) {
  flex-shrink: 0;
}
.file-chip-full,
.source-details-active,
.source-details-toggle {
  display: none;
}

@media (min-width: 1280px) {
  #navbarSupportedContent,
  #navbarSupportedContent > .navbar-nav,
  .navbar-bar .file-chips,
  .source-details {
    flex-wrap: nowrap;
  }
}

@media (max-width: 700px) {
  .navbar-bar {
    position: relative;
  }
  .navbar-bar .file-chips {
    flex-wrap: nowrap;
  }
  .source-details-toggle {
    display: inline-block;
  }
  .source-details {
    display: none;
    position: absolute;
    z-index: 1030;
    top: 100%;
    right: 0.5rem;
    width: min(25rem, calc(100% - 1rem));
    max-height: 50vh;
    overflow: auto;
    padding: 0.5rem;
    align-items: stretch;
    flex-direction: column;
    flex-wrap: nowrap;
    background: var(--hict-ui-bg, #f8f9fa);
    border: 1px solid var(--hict-ui-border, #b6c1cf);
    border-radius: 0.25rem;
  }
  .source-details--open {
    display: flex;
  }
  .source-details-active {
    display: block;
    margin: 0 0 0.25rem;
    font-size: 0.875rem;
  }
  .source-details .file-chip {
    max-width: none;
    text-align: start;
    white-space: normal;
    overflow-wrap: anywhere;
    flex-shrink: 0;
  }
  .file-chip-full {
    display: inline;
  }
  .file-chip-short {
    display: none;
  }
}

.navbar-bar :deep(.navbar-brand),
.navbar-bar :deep(.nav-link),
.navbar-bar :deep(.dropdown-item),
.navbar-bar :deep(.form-check-label),
.navbar-bar :deep(#set-gateway-btn),
.navbar-bar :deep(button),
.navbar-bar :deep(input) {
  color: var(--hict-ui-fg, #1f2937) !important;
  text-shadow: 0 0 1px var(--hict-ui-outline, rgba(255, 255, 255, 0.9));
}

.navbar-bar :deep(.dropdown-menu) {
  max-height: min(70vh, 32rem);
  overflow-y: auto;
  border-color: var(--hict-ui-border, rgba(15, 23, 38, 0.22));
}

.navbar-bar .nav-item > .dropdown-menu:not(.p-3) {
  min-width: min(290px, calc(100vw - 16px));
  max-width: calc(100vw - 16px);
  padding: 6px;
  border-radius: 10px;
  box-shadow: var(--hict-surface-shadow);
  font-size: 14px;
}

.navbar-bar .nav-item > .dropdown-menu:not(.p-3) .dropdown-item {
  border-radius: 6px;
  padding: 6px 12px;
  white-space: normal;
}

.navbar-bar
  .nav-item
  > .dropdown-menu:not(.p-3)
  .dropdown-item:is(.disabled, :disabled) {
  color: var(--hict-ui-muted, #64748b) !important;
}

.navbar-bar .nav-item > .dropdown-menu:not(.p-3) .dropdown-header {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.menu-shortcut-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.menu-shortcut {
  color: var(--hict-ui-muted, #64748b);
  font-size: 12px;
  white-space: nowrap;
}

.hict-navbar-brand {
  align-items: center;
  display: inline-flex;
  gap: 8px;
  min-height: 32px;
}

.hict-navbar-logo {
  border-radius: 6px;
  display: block;
  flex: 0 0 auto;
  height: 28px;
  object-fit: cover;
  width: 28px;
}

.file-chip {
  flex: 0 1 auto;
  min-width: 0;
  max-width: 22ch;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-chip--static {
  color: var(--hict-ui-fg, #1f2937);
  cursor: default;
  pointer-events: auto;
}

.file-chip--static:hover,
.file-chip--static:active {
  background: transparent;
  color: inherit;
}

.juicebox-fasta-modal {
  width: min(520px, 92vw);
}

#connection-settings-input-group {
  min-width: 22rem;
}

.about-backdrop,
.settings-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.35);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
}

.about-modal,
.settings-modal {
  background: var(--hict-surface-bg, #ffffff);
  color: var(--hict-surface-fg, #1f2937);
  border: 1px solid var(--hict-surface-border, rgba(15, 23, 38, 0.18));
  border-radius: 10px;
  width: min(840px, 90vw);
  max-height: 90vh;
  overflow: auto;
  box-shadow: var(--hict-surface-shadow, 0 24px 48px rgba(0, 0, 0, 0.2));
  padding: 20px 24px;
}

.about-header,
.settings-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.about-body,
.settings-body {
  margin-top: 12px;
}

.settings-footer {
  border-top: 1px solid var(--hict-surface-border, rgba(15, 23, 38, 0.14));
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
  padding-top: 14px;
}

.osd-settings-modal {
  width: min(560px, 92vw);
}

.about-tabs {
  display: flex;
  gap: 8px;
  margin-top: 14px;
  border-bottom: 1px solid var(--hict-surface-border, rgba(15, 23, 38, 0.18));
}

.about-tab {
  appearance: none;
  background: transparent;
  border: 0;
  color: var(--hict-surface-fg, #1f2937);
  cursor: pointer;
  font-weight: 600;
  padding: 8px 12px;
  position: relative;
}

.about-tab.active::after {
  background: #0d6efd;
  border-radius: 999px;
  bottom: -1px;
  content: "";
  height: 3px;
  left: 10px;
  position: absolute;
  right: 10px;
}

.about-authors {
  margin-bottom: 8px;
}

.about-note {
  color: var(--hict-surface-muted, #6b7280);
  margin-bottom: 12px;
}

.about-license {
  background: var(--hict-control-bg, #f8f9fa);
  border: 1px solid var(--hict-surface-border, rgba(15, 23, 38, 0.12));
  color: var(--hict-surface-fg, #1f2937);
  padding: 12px;
  border-radius: 6px;
  white-space: pre-wrap;
  font-size: 12px;
  margin-top: 12px;
}

.about-versions {
  margin-top: 12px;
  display: grid;
  gap: 4px;
}

.ask-authors {
  margin-top: 16px;
}

.ask-authors h3 {
  font-size: 15px;
  margin: 0 0 8px;
}

.ask-authors-grid {
  display: grid;
  gap: 10px;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
}

.ask-authors-grid article {
  background: var(--hict-control-bg, rgba(248, 249, 250, 0.88));
  border: 1px solid var(--hict-surface-border, rgba(15, 23, 38, 0.12));
  border-radius: 8px;
  display: grid;
  gap: 3px;
  padding: 10px 12px;
}

.ask-authors-title {
  font-weight: 700;
}

.ask-authors a {
  color: #0d6efd;
  overflow-wrap: anywhere;
  text-decoration: none;
}

.about-changelog {
  background: var(--hict-control-bg, #f8f9fa);
  border: 1px solid var(--hict-surface-border, rgba(15, 23, 38, 0.12));
  border-radius: 6px;
  color: var(--hict-surface-fg, #1f2937);
  font-family: inherit;
  font-size: 13px;
  line-height: 1.45;
  margin: 0;
  max-height: 62vh;
  overflow: auto;
  padding: 12px;
}

.about-changelog :deep(h1),
.about-changelog :deep(h2),
.about-changelog :deep(h3) {
  color: var(--hict-surface-fg, #1f2937);
  font-weight: 700;
  line-height: 1.25;
}

.about-changelog :deep(h1) {
  font-size: 19px;
  margin: 0 0 12px;
}

.about-changelog :deep(h2) {
  border-bottom: 1px solid var(--hict-surface-border, rgba(15, 23, 38, 0.12));
  font-size: 16px;
  margin: 16px 0 10px;
  padding-bottom: 6px;
}

.about-changelog :deep(h3) {
  font-size: 14px;
  margin: 12px 0 8px;
}

.about-changelog :deep(p) {
  margin: 0 0 10px;
}

.about-changelog :deep(ul),
.about-changelog :deep(ol) {
  margin: 0 0 10px;
  padding-left: 22px;
}

.about-changelog :deep(li) {
  margin-bottom: 5px;
}

.about-changelog :deep(code) {
  background: rgba(15, 23, 38, 0.08);
  border-radius: 4px;
  color: var(--hict-surface-fg, #1f2937);
  font-size: 0.92em;
  padding: 1px 4px;
}

.about-changelog :deep(a) {
  color: #0d6efd;
  font-weight: 600;
  text-decoration: none;
}

.about-changelog :deep(a:hover) {
  text-decoration: underline;
}

.attribution-panel {
  display: grid;
  gap: 18px;
}

.attribution-section h3 {
  font-size: 15px;
  margin: 0 0 8px;
}

.attribution-card {
  background: var(--hict-control-bg, rgba(248, 249, 250, 0.88));
  border: 1px solid var(--hict-surface-border, rgba(15, 23, 38, 0.12));
  border-radius: 8px;
  color: var(--hict-surface-fg, #1f2937);
  display: grid;
  font-size: 13px;
  gap: 3px;
  margin-bottom: 8px;
  padding: 10px 12px;
}

.attribution-title {
  font-weight: 700;
}

.attribution-links {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 10px;
  margin-top: 4px;
}

.attribution-links a {
  color: #0d6efd;
  font-weight: 600;
  text-decoration: none;
}

.attribution-links a:hover {
  text-decoration: underline;
}

.attribution-notes {
  margin: 0;
  padding-left: 18px;
}

.attribution-notes li {
  margin-bottom: 6px;
}

.native-processing-status {
  font-size: 12px;
  line-height: 1.25;
  margin-left: 0;
  margin-top: 2px;
  max-width: 260px;
  white-space: normal;
}

.resolution-limit-grid {
  display: grid;
  gap: 0.5rem;
  grid-template-columns: 1fr 1fr;
}

.resolution-list {
  display: grid;
  gap: 0.25rem;
  max-height: 18rem;
  overflow: auto;
}

.resolution-settings-modal {
  width: min(560px, 92vw);
}

.settings-description {
  color: #5d6775;
  font-size: 0.9rem;
  margin: 0 0 0.75rem;
}

.osd-field-row {
  align-items: center;
  display: flex;
  gap: 0.5rem;
  justify-content: space-between;
  margin-top: 0.35rem;
}

.osd-field-row .form-check-label {
  font-size: 0.86rem;
  white-space: nowrap;
}
</style>
