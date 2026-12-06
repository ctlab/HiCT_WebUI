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
  <div ref="rootElement" class="wizard-root">
    <div class="modal-backdrop fade show"></div>
    <div
      class="modal fade show wizard-shell"
      style="display: block"
      tabindex="-1"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wizard-title"
    >
      <div
        class="modal-dialog wizard-dialog modal-dialog-centered modal-dialog-scrollable hict-heavy-dialog"
      >
        <div class="modal-content wizard-content">
          <div class="modal-header">
            <div>
              <h5 id="wizard-title" class="modal-title">
                {{ runState.completed ? "Map opened" : "Open with options" }}
              </h5>
              <small class="text-muted">
                {{ runState.completed
                  ? runState.savedConversion
                    ? "The converted map was saved. Review any steps that need attention."
                    : "Opened with the files that worked."
                  : "Choose a map and, if you have them, a FASTA and a layout." }}
              </small>
            </div>
            <button
              type="button"
              class="btn-close"
              aria-label="Close dialog"
              :disabled="runState.running"
              @click="dismissWizard"
            ></button>
          </div>
          <div v-if="runState.completed" class="modal-body">
            <ul class="wizard-outcomes">
              <li v-for="outcome in outcomes" :key="outcome.id" :data-outcome="outcome.id" :data-status="outcome.status">
                <i v-if="outcome.status === 'succeeded'" class="bi bi-check-circle-fill text-success" aria-label="Succeeded"></i>
                <i v-else-if="outcome.status === 'failed'" class="bi bi-x-circle-fill text-danger" aria-label="Failed"></i>
                <i v-else-if="outcome.status === 'skipped'" class="bi bi-dash-circle text-muted" aria-label="Skipped"></i>
                <span v-else class="spinner-border spinner-border-sm text-primary" role="status" aria-label="Working"></span>
                <div>
                  <strong>{{ outcome.id.startsWith("track-") && outcome.filename ? shortFilename(outcome.filename) : outcome.label }}</strong>
                  <p v-if="outcome.status === 'failed'">{{ outcome.message }}</p>
                  <p v-else-if="outcome.status === 'skipped'" class="text-muted small">
                    {{ outcome.id.startsWith("track-skipped-") ? outcome.message : "Skipped" }}
                  </p>
                  <p v-else-if="outcome.message || (outcome.filename && !outcome.id.startsWith('track-'))" class="text-muted small">
                    {{ outcome.message || shortFilename(outcome.filename) }}
                  </p>
                  <div v-if="outcome.status === 'failed'" class="wizard-outcome-actions">
                    <button v-if="outcomeActions.has(outcome.id)" type="button" class="btn btn-sm btn-outline-primary"
                      :disabled="runState.running" @click="retryOutcome(outcome)">Retry</button>
                    <button v-if="outcome.selector" type="button" class="btn btn-sm btn-outline-primary"
                      :disabled="runState.running" @click="chooseOutcomeFile(outcome)">Choose another file…</button>
                    <button type="button" class="btn btn-sm btn-outline-secondary"
                      :disabled="runState.running" @click="outcome.status = 'skipped'">Skip</button>
                  </div>
                </div>
              </li>
            </ul>
          </div>
          <div v-else class="modal-body wizard-body">
            <nav class="wizard-steps" aria-label="Opening steps">
              <button
                v-for="(step, index) in visibleSteps"
                :key="step.id"
                type="button"
                class="wizard-step-button"
                :class="{
                  active: currentStepIndex === index,
                  completed: isStepComplete(step.id),
                  running:
                    runState.running && runState.currentStepId === step.id,
                }"
                :aria-current="currentStepIndex === index ? 'step' : undefined"
                :disabled="runState.running"
                @click="currentStepIndex = index"
              >
                {{ index + 1 }} {{ step.label }}
              </button>
              <button
                type="button"
                class="wizard-step-button wizard-advanced-shortcut"
                :disabled="runState.running"
                @click="openAdvancedStep"
              >
                Advanced: display mode · conversion · tracks · visualization
              </button>
            </nav>

            <section class="wizard-main" ref="wizardMain">
              <template v-if="currentStep?.id === 'sources'">
                <div class="wizard-section">
                  <div class="wizard-map-fields">
                    <div class="wizard-map-field">
                      <label for="wizard-primary-map" class="form-label mb-0"
                        >Contact map</label
                      >
                      <div class="input-group">
                        <input
                          id="wizard-primary-map"
                          aria-describedby="wizard-primary-map-help"
                          class="form-control"
                          type="text"
                          readonly
                          :value="
                            primarySource.filename || matrixSelectorPlaceholder
                          "
                        />
                        <button
                          class="btn btn-outline-secondary"
                          @click="openSelector('primary-matrix')"
                        >
                          Browse…
                        </button>
                      </div>
                      <small id="wizard-primary-map-help" class="text-muted">
                        .hict.hdf5, .mcool, .cool or .hic. Other formats are
                        converted first.
                      </small>
                      <div
                        v-if="primarySource.resolving"
                        class="alert alert-light border py-2 mb-0 d-flex align-items-center gap-2"
                      >
                        <div
                          class="spinner-border spinner-border-sm text-primary flex-shrink-0"
                          role="status"
                          aria-hidden="true"
                        ></div>
                        <div class="text-truncate">
                          Checking
                          <strong>{{ primarySource.filename }}</strong>
                        </div>
                      </div>
                      <div
                        v-else-if="primarySource.resolution"
                        class="alert alert-light border py-2 mb-0"
                      >
                        <fieldset v-if="primarySource.resolution.action === 'REUSE_CONVERTED'" class="wizard-conversion-choice">
                          <label><input v-model="primarySource.forceConversion" name="primary-conversion" type="radio" :value="false">
                            {{ convertedMapReuseLabel(primarySource.resolution) }}</label>
                          <label><input v-model="primarySource.forceConversion" name="primary-conversion" type="radio" :value="true"> Convert again</label>
                        </fieldset>
                        <small class="d-block">
                          Action:
                          <strong>{{
                            humanizeMatrixAction(
                              primarySource.resolution.action
                            )
                          }}</strong>
                        </small>
                        <small class="d-block"
                          >Resolved target:
                          {{ primarySource.resolution.resolvedFilename }}</small
                        >
                        <small
                          v-for="warning in primarySource.resolution.warnings"
                          :key="`primary-warning-${warning}`"
                          class="d-block text-warning"
                        >
                          {{ warning }}
                        </small>
                      </div>
                    </div>

                    <div class="wizard-map-field">
                      <label for="wizard-secondary-map" class="form-label mb-0"
                        >Second map (optional)</label
                      >
                      <div class="input-group">
                        <input
                          id="wizard-secondary-map"
                          aria-describedby="wizard-secondary-map-help"
                          class="form-control"
                          type="text"
                          readonly
                          :value="secondarySource.filename || 'None'"
                        />
                        <button
                          class="btn btn-outline-secondary"
                          @click="openSelector('secondary-matrix')"
                        >
                          Browse…
                        </button>
                        <button
                          v-if="secondarySource.filename"
                          type="button"
                          class="btn btn-outline-secondary"
                          @click="clearSecondMap"
                        >
                          Clear
                        </button>
                      </div>
                      <small id="wizard-secondary-map-help" class="text-muted">
                        Shown on the lower triangle by default, for comparison.
                      </small>
                      <div
                        v-if="secondarySource.resolving"
                        class="alert alert-light border py-2 mb-0 d-flex align-items-center gap-2"
                      >
                        <div
                          class="spinner-border spinner-border-sm text-primary flex-shrink-0"
                          role="status"
                          aria-hidden="true"
                        ></div>
                        <div class="text-truncate">
                          Checking
                          <strong>{{ secondarySource.filename }}</strong>
                        </div>
                      </div>
                      <div
                        v-else-if="secondarySource.resolution"
                        class="alert alert-light border py-2 mb-0"
                      >
                        <small class="d-block">
                          Action:
                          <strong>{{
                            humanizeMatrixAction(
                              secondarySource.resolution.action
                            )
                          }}</strong>
                        </small>
                        <small class="d-block"
                          >Resolved target:
                          {{
                            secondarySource.resolution.resolvedFilename
                          }}</small
                        >
                        <small
                          v-for="warning in secondarySource.resolution.warnings"
                          :key="`secondary-warning-${warning}`"
                          class="d-block text-warning"
                        >
                          {{ warning }}
                        </small>
                      </div>
                    </div>
                  </div>
                  <div
                    v-if="requiresSecondarySource"
                    class="alert alert-info mt-3 mb-0"
                  >
                    Overlay and split sessions keep one assembly source
                    authoritative and propagate that layout to the other source
                    by matching contig names. Choose the authoritative source on
                    the Assembly File step.
                  </div>
                  <div
                    v-if="selectedHicToolchainNote"
                    class="alert alert-info mt-3 mb-0"
                  >
                    <div class="fw-semibold mb-1">
                      .hic processing with hictk
                    </div>
                    <div
                      v-for="(line, index) in selectedHicToolchainNote"
                      :key="`hictk-source-${index}-${line}`"
                    >
                      {{ line }}
                    </div>
                    <div class="mt-1">
                      Project:
                      <a
                        :href="hictkProjectUrl"
                        target="_blank"
                        rel="noopener noreferrer"
                        >hictk</a
                      >
                    </div>
                    <div><DoiCitation :value="hictkCitation" /></div>
                  </div>
                  <div
                    v-if="hictkLoadSources.length > 0"
                    class="alert alert-info mt-3 mb-0"
                  >
                    <div class="fw-semibold mb-1">
                      Additional text matrix formats
                    </div>
                    <div>
                      HiCT can load Hi-C Pro .matrix, COO TSV/CSV,
                      BEDPE/bedGraph2, pairs, and validPairs files through hictk
                      before importing them into .hict.hdf5.
                    </div>
                  </div>
                </div>
                <AdvancedSection dialog-id="open-wizard">
                  <div class="wizard-section">
                    <h6>View mode</h6>
                    <div class="row g-3">
                      <div
                        class="col-md-4"
                        v-for="mode in viewModeCards"
                        :key="mode.id"
                      >
                        <button
                          type="button"
                          class="wizard-choice-card"
                          :class="{ selected: viewMode === mode.id }"
                          @click="viewMode = mode.id"
                        >
                          <strong>{{ mode.label }}</strong>
                          <small>{{ mode.description }}</small>
                        </button>
                      </div>
                    </div>
                  </div>
                </AdvancedSection>
              </template>
              <template v-else-if="currentStep?.id === 'fasta'">
                <div class="wizard-section">
                  <h6>FASTA files</h6>
                  <div
                    v-if="selectedHicSourceCount > 0"
                    class="alert alert-warning mb-3"
                  >
                    {{ hicAssemblyAndFastaWarning }}
                  </div>
                  <div class="wizard-source-grid">
                    <div class="wizard-card">
                      <div class="wizard-card-header">
                        <strong>Primary FASTA</strong>
                      </div>
                      <div class="wizard-card-body">
                        <div class="input-group">
                          <input
                            class="form-control"
                            type="text"
                            readonly
                            :value="
                              primaryFasta ||
                              'Optional FASTA for primary source'
                            "
                          />
                          <button
                            class="btn btn-outline-secondary"
                            @click="openSelector('primary-fasta')"
                          >
                            Browse…
                          </button>
                        </div>
                      </div>
                    </div>
                    <div v-if="requiresSecondarySource" class="wizard-card">
                      <div class="wizard-card-header">
                        <strong>Secondary FASTA</strong>
                      </div>
                      <div class="wizard-card-body">
                        <div class="input-group">
                          <input
                            class="form-control"
                            type="text"
                            readonly
                            :value="
                              secondaryFasta ||
                              'Optional FASTA for secondary source'
                            "
                          />
                          <button
                            class="btn btn-outline-secondary"
                            @click="openSelector('secondary-fasta')"
                          >
                            Browse…
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <div class="wizard-section">
                  <h6>Assembly file</h6>
                  <div class="wizard-source-grid">
                    <div class="wizard-card">
                      <div class="wizard-card-header">
                        <strong>Primary assembly</strong>
                      </div>
                      <div class="wizard-card-body">
                        <div class="input-group">
                          <input
                            class="form-control"
                            type="text"
                            readonly
                            :value="
                              primaryAgp ||
                              'Optional .agp or .assembly file for the primary source'
                            "
                          />
                          <button
                            class="btn btn-outline-secondary"
                            @click="openSelector('primary-agp')"
                          >
                            Browse…
                          </button>
                          <button
                            v-if="
                              primaryAgp?.toLowerCase().endsWith('.assembly')
                            "
                            class="btn btn-outline-primary"
                            @click="convertAssemblySelectionToAgp('primary')"
                          >
                            Convert to AGP
                          </button>
                        </div>
                        <small class="text-muted d-block mt-2">
                          HiCT applies the assembly layout after opening the map.
                        </small>
                        <div
                          v-if="selectedHicSourceCount > 0"
                          class="alert alert-warning mt-3 mb-0"
                        >
                          {{ hicAssemblyAndFastaWarning }}
                        </div>
                      </div>
                    </div>
                    <div v-if="requiresSecondarySource" class="wizard-card">
                      <div class="wizard-card-header">
                        <strong>Secondary assembly</strong>
                      </div>
                      <div class="wizard-card-body">
                        <div class="input-group">
                          <input
                            class="form-control"
                            type="text"
                            readonly
                            :value="
                              secondaryAgp ||
                              'Optional .agp or .assembly file for the secondary source'
                            "
                          />
                          <button
                            class="btn btn-outline-secondary"
                            @click="openSelector('secondary-agp')"
                          >
                            Browse…
                          </button>
                          <button
                            v-if="
                              secondaryAgp?.toLowerCase().endsWith('.assembly')
                            "
                            class="btn btn-outline-primary"
                            @click="convertAssemblySelectionToAgp('secondary')"
                          >
                            Convert to AGP
                          </button>
                        </div>
                        <div
                          v-if="selectedHicSourceCount > 0"
                          class="alert alert-warning mt-3 mb-0"
                        >
                          {{ hicAssemblyAndFastaWarning }}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div v-if="requiresSecondarySource" class="wizard-card mt-3">
                    <div class="wizard-card-header">
                      <strong>Overlay assembly source</strong>
                    </div>
                    <div class="wizard-card-body">
                      <div class="row g-3">
                        <div class="col-md-6">
                          <button
                            type="button"
                            class="wizard-choice-card"
                            :class="{
                              selected: overlayAssemblySource === 'PRIMARY',
                            }"
                            @click="overlayAssemblySource = 'PRIMARY'"
                          >
                            <strong>Primary controls overlay</strong>
                            <small>
                              Primary AGP/current layout is propagated to
                              secondary; hidden contigs stay hidden in both
                              layers.
                            </small>
                          </button>
                        </div>
                        <div class="col-md-6">
                          <button
                            type="button"
                            class="wizard-choice-card"
                            :class="{
                              selected: overlayAssemblySource === 'SECONDARY',
                            }"
                            @click="overlayAssemblySource = 'SECONDARY'"
                          >
                            <strong>Secondary controls overlay</strong>
                            <small>
                              Secondary AGP/current layout is propagated to
                              primary when the dotplot or companion source is
                              already scaffolded.
                            </small>
                          </button>
                        </div>
                      </div>
                      <small class="text-muted d-block mt-2">
                        For correctly coupled overlays, apply only the AGP for
                        the selected authoritative source. A non-authoritative
                        AGP is kept as metadata and is not loaded into the
                        active map state.
                      </small>
                    </div>
                  </div>
                </div>
              </template>
              <template v-else>
                <div class="wizard-section">
                  <h6 class="d-flex align-items-center gap-2">
                    <div
                      v-if="runState.running"
                      class="spinner-border spinner-border-sm text-primary"
                      role="status"
                      aria-hidden="true"
                    ></div>
                    <span>Review &amp; open</span>
                  </h6>
                  <div class="alert alert-light border">
                    <div>
                      <strong>View Mode:</strong> {{ currentViewModeLabel }}
                    </div>
                    <div>
                      <strong>Primary source:</strong>
                      {{ primarySource.filename || "not selected" }}
                    </div>
                    <div v-if="requiresSecondarySource">
                      <strong>Secondary source:</strong>
                      {{ secondarySource.filename || "not selected" }}
                    </div>
                    <div>
                      <strong>Tracks:</strong> {{ selectedTracks.length }}
                    </div>
                    <div>
                      <strong>FASTA:</strong>
                      {{ primaryFasta || "not selected" }}
                    </div>
                    <div>
                      <strong>Primary assembly:</strong>
                      {{ primaryAgp || "not selected" }}
                    </div>
                    <div v-if="requiresSecondarySource">
                      <strong>Secondary assembly:</strong>
                      {{ secondaryAgp || "not selected" }}
                    </div>
                    <div v-if="requiresSecondarySource">
                      <strong>Overlay assembly source:</strong>
                      {{ overlayAssemblySource }}
                    </div>
                  </div>
                  <div v-for="skipped in skippedTracks" :key="skipped.filename" class="alert alert-warning py-2">
                    <strong>{{ shortFilename(skipped.filename) }}</strong><br>{{ skipped.message }}
                  </div>
                  <div v-if="runState.running" class="alert alert-info">
                    <div
                      class="d-flex justify-content-between align-items-center"
                    >
                      <strong>{{ currentRunStepLabel }}</strong>
                      <span>{{ runState.currentMessage }}</span>
                    </div>
                    <div v-if="runState.currentConversion" class="mt-2">
                      <small class="d-block">
                        {{ runState.currentConversion.sourceFilename }} →
                        {{ runState.currentConversion.outputFilename }}
                      </small>
                      <div class="progress mt-1" style="height: 8px">
                        <div
                          class="progress-bar progress-bar-striped progress-bar-animated"
                          role="progressbar"
                          :style="{
                            width: `${Math.round(
                              runState.currentConversion.overallProgress * 100
                            )}%`,
                          }"
                        ></div>
                      </div>
                      <small v-if="runState.currentConversion.status === 'running' && currentConversionResources"
                        class="d-block mt-1 text-muted" title="Memory reserved by running conversion tasks">
                        {{ currentConversionResources }}
                      </small>
                      <details
                        v-if="conversionLogVisibleLineCount > 0"
                        class="wizard-conversion-log mt-2"
                        :open="conversionLogExpanded"
                        @toggle="onConversionLogToggle"
                      >
                        <summary>
                          Conversion log
                          <span class="text-muted fw-normal">
                            ({{ conversionLogVisibleLineCount }} line{{
                              conversionLogVisibleLineCount === 1 ? "" : "s"
                            }}
                            <span v-if="conversionLogTruncated"
                              >, tail only</span
                            >)
                          </span>
                        </summary>
                        <pre v-if="conversionLogExpanded">{{
                          conversionLogText
                        }}</pre>
                      </details>
                    </div>
                  </div>
                  <ul
                    v-if="wizardBlockingIssues.length"
                    class="alert alert-warning wizard-blocking-issues"
                    tabindex="-1"
                  >
                    <li v-for="issue in wizardBlockingIssues" :key="issue">
                      {{ issue }}
                    </li>
                  </ul>
                  <div v-if="runState.error" class="alert alert-danger">
                    {{ runState.error }}
                  </div>
                </div>
                <div class="wizard-section">
                  <h6>Notes and warnings</h6>
                  <div class="wizard-check-list">
                    <div
                      v-for="item in wizardCheckItems"
                      :key="item.id"
                      class="alert wizard-check"
                      :class="
                        item.kind === 'pass'
                          ? 'alert-success'
                          : item.kind === 'warning'
                          ? 'alert-warning'
                          : 'alert-danger'
                      "
                    >
                      <div class="d-flex align-items-start gap-2">
                        <div
                          v-if="item.kind === 'pending'"
                          class="spinner-border spinner-border-sm mt-1"
                          role="status"
                        ></div>
                        <div class="flex-grow-1">
                          <strong>{{ item.title }}</strong>
                          <div>{{ item.message }}</div>
                          <div
                            v-if="item.fixable"
                            class="btn-group btn-group-sm mt-2"
                          >
                            <button
                              type="button"
                              class="btn"
                              :class="
                                fixableIssuePolicy[item.id] !== 'discard'
                                  ? 'btn-primary'
                                  : 'btn-outline-primary'
                              "
                              @click="fixableIssuePolicy[item.id] = 'ignore'"
                            >
                              Ignore
                            </button>
                            <button
                              type="button"
                              class="btn"
                              :class="
                                fixableIssuePolicy[item.id] === 'discard'
                                  ? 'btn-warning'
                                  : 'btn-outline-warning'
                              "
                              @click="fixableIssuePolicy[item.id] = 'discard'"
                            >
                              Discard
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <AdvancedSection dialog-id="open-wizard">
                  <SequenceGapSettings
                    :request-manager="props.networkManager.requestManager"
                  />
                  <div class="wizard-section">
                    <h6>Conversion</h6>
                    <div class="wizard-card mb-3">
                      <div class="wizard-card-body">
                        <ConversionResourceFields id-prefix="wizard-conversion" v-model:threads="conversionThreads"
                          v-model:memory-gib="conversionMemoryGiB" />
                        <div v-if="primarySource.resolution?.action !== 'REUSE_CONVERTED'" class="form-check">
                          <input
                            id="primary-force-conversion"
                            v-model="primarySource.forceConversion"
                            class="form-check-input"
                            type="checkbox"
                          />
                          <label
                            class="form-check-label"
                            for="primary-force-conversion"
                          >
                            Force primary conversion even when cached output is
                            current
                          </label>
                        </div>
                        <div
                          v-if="requiresSecondarySource"
                          class="form-check mt-2"
                        >
                          <input
                            id="secondary-force-conversion"
                            v-model="secondarySource.forceConversion"
                            class="form-check-input"
                            type="checkbox"
                          />
                          <label
                            class="form-check-label"
                            for="secondary-force-conversion"
                          >
                            Force secondary conversion even when cached output
                            is current
                          </label>
                        </div>
                        <div class="form-check mt-2">
                          <input
                            id="drop-caches-before-run"
                            v-model="dropCachesBeforeRun"
                            class="form-check-input"
                            type="checkbox"
                          />
                          <label
                            class="form-check-label"
                            for="drop-caches-before-run"
                          >
                            Drop all precomputed caches before running the
                            wizard
                          </label>
                        </div>
                        <div
                          v-if="hasSelectedCoolerSource"
                          class="form-check form-switch mt-3"
                        >
                          <input
                            id="build-resolution-pyramid"
                            v-model="buildResolutionPyramid"
                            class="form-check-input"
                            type="checkbox"
                          />
                          <label
                            class="form-check-label"
                            for="build-resolution-pyramid"
                          >
                            Build optimized resolution pyramid with hictk
                          </label>
                          <div class="form-text">
                            Enabled by default. HiCT will zoomify converted
                            Cooler inputs before import so sparse or
                            single-resolution files open with a complete set of
                            map resolutions.
                          </div>
                        </div>
                        <div
                          v-if="hasSelectedCoolerSource"
                          class="form-check form-switch mt-3"
                        >
                          <input
                            id="balance-input-coolers"
                            v-model="balanceInputCoolers"
                            class="form-check-input"
                            type="checkbox"
                          />
                          <label
                            class="form-check-label"
                            for="balance-input-coolers"
                          >
                            Balance Coolers without weights with hictk
                          </label>
                          <div class="form-text">
                            HiCT keeps existing Cooler weights and fills missing
                            levels with hictk ICE balancing.
                          </div>
                        </div>
                        <div
                          v-if="
                            toolchainStatus &&
                            !toolchainStatus.hicConversionAvailable
                          "
                          class="alert alert-warning mt-3 mb-0"
                        >
                          {{ toolchainStatus.summary }}
                        </div>
                        <div
                          v-if="selectedHicToolchainNote"
                          class="alert alert-info mt-3 mb-0"
                        >
                          <div class="fw-semibold mb-1">
                            .hic processing with hictk
                          </div>
                          <div
                            v-for="(line, index) in selectedHicToolchainNote"
                            :key="`conversion-hictk-${index}-${line}`"
                          >
                            {{ line }}
                          </div>
                          <div class="mt-1">
                            Project:
                            <a
                              :href="hictkProjectUrl"
                              target="_blank"
                              rel="noopener noreferrer"
                              >hictk</a
                            >
                          </div>
                          <div><DoiCitation :value="hictkCitation" /></div>
                        </div>
                        <div
                          v-for="source in conversionSidecarSources"
                          :key="`sidecar-${source.role}`"
                          class="wizard-sidecar-card mt-3"
                        >
                          <div class="fw-semibold mb-2">
                            {{
                              source.role === "primary"
                                ? "Primary"
                                : "Secondary"
                            }}
                            {{ source.formatLabel }} options
                          </div>
                          <div v-if="source.needsBinTable" class="mb-2">
                            <label class="form-label">BED3+ bin table</label>
                            <div class="input-group">
                              <input
                                class="form-control"
                                type="text"
                                readonly
                                :value="
                                  source.draft.binTableFilename ||
                                  'Auto-detect same-stem .bed when possible'
                                "
                              />
                              <button
                                class="btn btn-outline-secondary"
                                @click="
                                  openSelector(
                                    source.role === 'primary'
                                      ? 'primary-bin-table'
                                      : 'secondary-bin-table'
                                  )
                                "
                              >
                                Browse…
                              </button>
                              <button
                                class="btn btn-outline-danger"
                                :disabled="!source.draft.binTableFilename"
                                @click="source.draft.binTableFilename = ''"
                              >
                                Clear
                              </button>
                            </div>
                            <small class="text-muted">
                              Hi-C Pro .matrix requires the matching bin BED.
                              Generic COO can auto-generate a synthetic 1 bp bin
                              table for plain text or .gz input.
                            </small>
                          </div>
                          <div
                            v-if="source.needsChromSizes || source.isPairs"
                            class="row g-2"
                          >
                            <div v-if="source.needsChromSizes" class="col-md-8">
                              <label class="form-label">Chrom sizes</label>
                              <div class="input-group">
                                <input
                                  class="form-control"
                                  type="text"
                                  readonly
                                  :value="
                                    source.draft.chromSizesFilename ||
                                    'Select .chrom.sizes file'
                                  "
                                />
                                <button
                                  class="btn btn-outline-secondary"
                                  @click="
                                    openSelector(
                                      source.role === 'primary'
                                        ? 'primary-chrom-sizes'
                                        : 'secondary-chrom-sizes'
                                    )
                                  "
                                >
                                  Browse…
                                </button>
                                <button
                                  class="btn btn-outline-danger"
                                  :disabled="!source.draft.chromSizesFilename"
                                  @click="source.draft.chromSizesFilename = ''"
                                >
                                  Clear
                                </button>
                              </div>
                            </div>
                            <div class="col-md-4">
                              <label class="form-label">Bin size</label>
                              <input
                                v-model.number="source.draft.binSize"
                                class="form-control"
                                type="number"
                                min="1"
                                step="1"
                                :placeholder="
                                  source.isPairs ? '1000' : 'required'
                                "
                              />
                            </div>
                            <small class="text-muted" v-if="source.isPairs"
                              >4DN pairs use chromosome lengths from the header.
                              The default bin size is 1,000 bp.</small
                            >
                            <small v-else class="text-muted">
                              BEDPE/bedGraph2 and validPairs inputs need
                              chromosome lengths plus a target bin size.
                            </small>
                          </div>
                          <div
                            v-if="source.supportsFloatCounts"
                            class="form-check mt-2"
                          >
                            <input
                              :id="`${source.role}-count-as-float`"
                              v-model="source.draft.countAsFloat"
                              class="form-check-input"
                              type="checkbox"
                            />
                            <label
                              class="form-check-label"
                              :for="`${source.role}-count-as-float`"
                            >
                              Counts are floating-point values
                            </label>
                          </div>
                        </div>
                      </div>
                    </div>
                    <ul class="list-group">
                      <li class="list-group-item">
                        Primary:
                        <strong>{{
                          describeConversionPlan(primarySource)
                        }}</strong>
                      </li>
                      <li
                        v-if="requiresSecondarySource"
                        class="list-group-item"
                      >
                        Secondary:
                        <strong>{{
                          describeConversionPlan(secondarySource)
                        }}</strong>
                      </li>
                    </ul>
                  </div>
                  <div class="wizard-section">
                    <div
                      class="d-flex justify-content-between align-items-center mb-2"
                    >
                      <h6 class="mb-0">1D tracks</h6>
                      <button
                        class="btn btn-outline-primary btn-sm"
                        @click="openSelector('track')"
                      >
                        Add tracks…
                      </button>
                    </div>
                    <div v-for="skipped in skippedTracks" :key="skipped.filename" class="alert alert-warning py-2">
                      <strong>{{ shortFilename(skipped.filename) }}</strong><br>{{ skipped.message }}
                    </div>
                    <div
                      v-if="selectedTracks.length === 0"
                      class="alert alert-light border"
                    >
                      No tracks selected. This step is optional.
                    </div>
                    <div v-else class="wizard-track-list">
                      <div
                        v-for="track in selectedTracks"
                        :key="track.filename"
                        class="wizard-track-item"
                      >
                        <div
                          class="d-flex justify-content-between align-items-start gap-3"
                        >
                          <div>
                            <strong>{{
                              track.displayName ||
                              track.filename.split("/").pop()
                            }}</strong>
                            <code class="d-block">{{ track.filename }}</code>
                            <small
                              v-if="track.compatibility"
                              class="d-block text-muted"
                            >
                              {{ track.compatibility.message }}
                            </small>
                            <small
                              v-if="track.precomputeProbe"
                              class="d-block text-muted"
                            >
                              Precompute cache:
                              {{
                                track.precomputeProbe.cacheCurrent
                                  ? "current"
                                  : track.precomputeProbe.cacheAvailable
                                  ? "stale"
                                  : "missing"
                              }}
                            </small>
                          </div>
                          <button
                            class="btn btn-outline-danger btn-sm"
                            @click="removeTrack(track.filename)"
                          >
                            Remove
                          </button>
                        </div>
                        <div class="row g-2 mt-2">
                          <div class="col-md-6">
                            <label class="form-label">Display name</label>
                            <input
                              v-model="track.displayName"
                              class="form-control form-control-sm"
                              type="text"
                              placeholder="Optional"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div class="wizard-section">
                    <h6>Track preparation</h6>
                    <div class="form-check">
                      <input
                        id="enable-track-precompute"
                        v-model="precomputeTracks"
                        class="form-check-input"
                        type="checkbox"
                      />
                      <label
                        class="form-check-label"
                        for="enable-track-precompute"
                      >
                        Precompute selected tracks after opening
                      </label>
                    </div>
                    <div class="form-check mt-2" v-if="precomputeTracks">
                      <input
                        id="force-track-precompute"
                        v-model="forceTrackPrecompute"
                        class="form-check-input"
                        type="checkbox"
                      />
                      <label
                        class="form-check-label"
                        for="force-track-precompute"
                      >
                        Force track precompute and overwrite existing sidecars
                      </label>
                    </div>
                    <div
                      v-if="runState.trackPrecomputeStatus"
                      class="alert alert-light border mt-3"
                    >
                      <div
                        v-for="item in runState.trackPrecomputeStatus.tracks"
                        :key="item.trackId"
                        class="wizard-precompute-row"
                      >
                        <div class="d-flex justify-content-between">
                          <small>{{ item.trackName }}</small>
                          <small
                            >{{ item.status }}
                            {{ Math.round(item.progress * 100) }}%</small
                          >
                        </div>
                        <div class="progress" style="height: 6px">
                          <div
                            class="progress-bar"
                            role="progressbar"
                            :style="{
                              width: `${Math.round(item.progress * 100)}%`,
                            }"
                          ></div>
                        </div>
                        <small
                          v-if="item.currentTask"
                          class="text-muted d-block"
                          >{{ item.currentTask }}</small
                        >
                        <small v-if="item.error" class="text-danger d-block">{{
                          item.error
                        }}</small>
                      </div>
                    </div>
                  </div>
                  <div class="wizard-section">
                    <h6>Visualization</h6>
                    <div class="wizard-source-grid">
                      <div class="wizard-card">
                        <div class="wizard-card-header">
                          <strong>Primary preset</strong>
                        </div>
                        <div class="wizard-card-body">
                          <label class="form-label">Preset</label>
                          <select
                            v-model="primarySource.presetId"
                            class="form-select"
                          >
                            <option
                              v-for="preset in availablePresets"
                              :key="preset.id"
                              :value="preset.id"
                            >
                              {{ preset.label }}
                            </option>
                          </select>
                          <div
                            v-if="primaryPreset"
                            class="wizard-preset-preview mt-2"
                          >
                            <small class="text-muted d-block"
                              >Background:
                              {{ primaryPreset.preset.backgroundColor }}</small
                            >
                            <small class="text-muted d-block">
                              Signal view:
                              {{
                                primaryPreset.preset.options.signalDisplayMode
                              }}
                            </small>
                            <small class="text-muted d-block">
                              Thresholds:
                              {{
                                primaryPreset.preset.signalThresholds
                                  ?.lowerSignalBound ?? 0
                              }}
                              →
                              {{
                                primaryPreset.preset.signalThresholds
                                  ?.upperSignalBound ?? 1
                              }}
                            </small>
                          </div>
                        </div>
                      </div>

                      <div v-if="requiresSecondarySource" class="wizard-card">
                        <div class="wizard-card-header">
                          <strong>Secondary preset</strong>
                        </div>
                        <div class="wizard-card-body">
                          <label class="form-label">Preset</label>
                          <select
                            v-model="secondarySource.presetId"
                            class="form-select"
                          >
                            <option
                              v-for="preset in availablePresets"
                              :key="preset.id"
                              :value="preset.id"
                            >
                              {{ preset.label }}
                            </option>
                          </select>
                          <div
                            v-if="secondaryPreset"
                            class="wizard-preset-preview mt-2"
                          >
                            <small class="text-muted d-block"
                              >Background:
                              {{
                                secondaryPreset.preset.backgroundColor
                              }}</small
                            >
                            <small class="text-muted d-block">
                              Signal view:
                              {{
                                secondaryPreset.preset.options.signalDisplayMode
                              }}
                            </small>
                            <small class="text-muted d-block">
                              Thresholds:
                              {{
                                secondaryPreset.preset.signalThresholds
                                  ?.lowerSignalBound ?? 0
                              }}
                              →
                              {{
                                secondaryPreset.preset.signalThresholds
                                  ?.upperSignalBound ?? 1
                              }}
                            </small>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div
                      v-if="usesExpectedPreset"
                      class="alert alert-info mt-3 mb-0"
                    >
                      Expected and O/E are computed independently inside each
                      scaffold. If the opened assembly has no scaffolds yet,
                      each contig is treated as its own scaffold for
                      expected-value estimation.
                    </div>
                    <div
                      v-if="requiresSecondarySource"
                      class="wizard-card mt-3"
                    >
                      <div class="wizard-card-header">
                        <strong>Blending mode</strong>
                      </div>
                      <div class="wizard-card-body">
                        <div class="row g-3">
                          <div class="col-md-6">
                            <label class="form-label">Pixel blend mode</label>
                            <select v-model="blendMode" class="form-select">
                              <option
                                v-for="mode in BLEND_MODES"
                                :key="mode"
                                :value="mode"
                              >
                                {{ mode }}
                              </option>
                            </select>
                          </div>
                          <div class="col-md-3">
                            <label class="form-label"
                              >Top opacity (secondary)</label
                            >
                            <input
                              v-model.number="topOpacity"
                              class="form-control"
                              type="number"
                              min="0"
                              max="1"
                              step="0.05"
                            />
                          </div>
                          <div class="col-md-3">
                            <label class="form-label"
                              >Bottom opacity (primary)</label
                            >
                            <input
                              v-model.number="bottomOpacity"
                              class="form-control"
                              type="number"
                              min="0"
                              max="1"
                              step="0.05"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </AdvancedSection>
              </template>
            </section>
          </div>
          <div v-if="runState.completed" class="modal-footer hict-modal-footer">
            <button type="button" class="btn btn-primary btn-sm" :disabled="runState.running" @click="dismissWizard">Done</button>
          </div>
          <div v-else class="modal-footer hict-modal-footer">
            <span class="wizard-step-status me-auto" role="status">
              Step {{ currentStepIndex + 1 }} of {{ visibleSteps.length }}
            </span>
            <button
              class="btn btn-outline-secondary"
              :disabled="runState.running"
              @click="emit('dismissed')"
            >
              Cancel
            </button>
            <button
              v-if="currentStepIndex > 0"
              class="btn btn-outline-secondary"
              :disabled="runState.running"
              @click="goBack"
            >
              Back
            </button>
            <button
              v-if="currentStep?.id !== 'finish'"
              class="btn btn-primary"
              :disabled="runState.running || !canAdvanceFromCurrentStep"
              @click="goNext"
            >
              Next
            </button>
            <button
              v-else
              class="btn btn-primary"
              :disabled="runState.running"
              @click="runWizard"
            >
              Open map
            </button>
          </div>
        </div>
      </div>
    </div>

    <UniversalFileSelector
      v-if="selectorState.kind !== null"
      :network-manager="networkManager"
      :title="selectorState.title"
      :file-type="selectorState.fileType"
      :note="selectorState.note"
      :file-name-predicate="selectorState.predicate"
      :multi-select="selectorState.kind === 'track' && recoveryOutcomeId === null"
      @selected="onSelectorPicked"
      @selected-many="onSelectorPickedMany"
      @dismissed="closeSelector"
    />
  </div>
</template>

<script setup lang="ts">
import AdvancedSection from "@/app/ui/components/common/AdvancedSection.vue";
import ConversionResourceFields from "./converter/ConversionResourceFields.vue";
import {
  conversionMemoryBytes,
  conversionResourceError,
  formatConversionResources,
  type ConversionResourceInput,
} from "./converter/conversionResources";
import { askForConfirmation } from "@/app/ui/confirmAction";
import { reportFailure } from "@/app/ui/reportFailure";
import { waitForConversionJob } from "@/app/core/net/api/waitForConversionJob";
import { useModalFocus } from "@/app/ui/modalFocus";
import SequenceGapSettings from "./SequenceGapSettings.vue";
import { useUiSettingsStore } from "@/app/stores/uiSettingsStore";
import { SequenceAnalysisRequest } from "@/app/core/net/api/SequenceAnalysisRequest";
import type { ContactMapManager } from "@/app/core/mapmanagers/ContactMapManager";
import type { AssemblyInfo } from "@/app/core/domain/AssemblyInfo";
import type { NetworkManager } from "@/app/core/net/NetworkManager";
import {
  type ConversionJobResponse,
  type ConversionToolchainStatusResponse,
  type MatrixSourceResolutionResponse,
  type TrackCompatibilityReportResponse,
  type TrackPrecomputeCacheProbeResponse,
  type TracksPrecomputeStatusResponse,
} from "@/app/core/net/api/response";
import {
  LinkFASTARequest,
  LoadAGPRequest,
  StartConversionJobRequest,
} from "@/app/core/net/api/request";
import {
  mergeVisualizationPresets,
  type VisualizationPresetRecord,
} from "@/app/core/visualization/presetCatalog";
import {
  buildWizardRenderPipelineConfig,
  type WizardBlendMode,
  type WizardViewMode,
} from "@/app/core/visualization/renderPipelineWizard";
import { useMatrixViewStore } from "@/app/stores/matrixViewStore";
import { useSessionStore } from "@/app/stores/sessionStore";
import { useStyleStore } from "@/app/stores/styleStore";
import { useVisualizationOptionsStore } from "@/app/stores/visualizationOptionsStore";
import { ColorTranslator } from "colortranslator";
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  toRaw,
  reactive,
  ref,
  watch,
} from "vue";
import { toast } from "vue-sonner";
import { hictkCitation } from "@/app/core/attribution";
import DoiCitation from "@/app/ui/components/common/DoiCitation.vue";
import type { WizardPrefill } from "./wizardPrefill";
import { extractErrorMessage } from "@/app/core/net/api/errorMessage";
import { useEscDismissableDialog } from "@/app/ui/escapeDialogRegistry";
import { trackFileType } from "../tracks/trackFiles";
import UniversalFileSelector from "./UniversalFileSelector.vue";

type WizardStepId =
  | "view-mode"
  | "sources"
  | "visualization"
  | "tracks"
  | "fasta"
  | "agp"
  | "conversion"
  | "track-precompute"
  | "notes"
  | "finish";

type SourceRole = "primary" | "secondary";
type OverlayAssemblySource = "PRIMARY" | "SECONDARY";

type SourceDraft = {
  filename: string;
  resolution: MatrixSourceResolutionResponse | null;
  forceConversion: boolean;
  presetId: string;
  resolving: boolean;
  resolveRequestId: number;
  binTableFilename: string;
  chromSizesFilename: string;
  binSize: number | null;
  countAsFloat: boolean;
};

type SelectedTrack = {
  filename: string;
  displayName: string;
  compatibility: TrackCompatibilityReportResponse | null;
  precomputeProbe: TrackPrecomputeCacheProbeResponse | null;
};

type WizardCheckItem = {
  id: string;
  kind: "pending" | "pass" | "warning" | "error";
  title: string;
  message: string;
  fixable?: boolean;
};

type SelectorKind =
  | "primary-matrix"
  | "secondary-matrix"
  | "track"
  | "primary-fasta"
  | "secondary-fasta"
  | "primary-agp"
  | "secondary-agp"
  | "primary-bin-table"
  | "secondary-bin-table"
  | "primary-chrom-sizes"
  | "secondary-chrom-sizes";

type WizardOutcome = {
  id: string;
  label: string;
  filename: string;
  status: "running" | "succeeded" | "failed" | "skipped";
  message: string;
  selector?: SelectorKind;
};

type WizardAction = (filename: string) => Promise<string | void>;

const BLEND_MODES: WizardBlendMode[] = [
  "OVER",
  "ADD",
  "SUBTRACT",
  "MULTIPLY",
  "SCREEN",
  "DIFFERENCE",
  "LIGHTEN",
  "DARKEN",
  "XOR",
];
const MAX_CONVERSION_LOG_LINES = 1_000;
const CONVERSION_LOG_RENDER_DEBOUNCE_MS = 150;

const emit = defineEmits<{
  (e: "dismissed"): void;
  (e: "primary-fasta-linked", filename: string): void;
  (e: "agp-loaded", filename: string): void;
}>();

const rootElement = ref<HTMLElement | null>(null);
useModalFocus(rootElement);

const props = defineProps<{
  networkManager: NetworkManager;
  mapManager?: ContactMapManager;
  openPrimaryDataset: (
    filename: string,
    fastaFilename?: string,
    options?: { applyDefaultPreset?: boolean }
  ) => Promise<void>;
  /** Files chosen before the wizard opens, for example from a downloaded example. */
  prefill?: WizardPrefill;
}>();

useEscDismissableDialog({
  priority: 1070,
  isOpen: () => true,
  canClose: () => !runState.running,
  requestClose: dismissWizard,
});

const sessionStore = useSessionStore();
const visualizationOptionsStore = useVisualizationOptionsStore();
const styleStore = useStyleStore();
const matrixViewStore = useMatrixViewStore();

const steps: Array<{ id: WizardStepId; label: string }> = [
  { id: "view-mode", label: "View mode" },
  { id: "sources", label: "Sources selection" },
  { id: "conversion", label: "Map files conversion" },
  { id: "agp", label: "Assembly file" },
  { id: "fasta", label: "FASTA file" },
  { id: "tracks", label: "1D tracks" },
  { id: "visualization", label: "Visualization" },
  { id: "notes", label: "Notes and warnings" },
  { id: "track-precompute", label: "Track precomputing" },
  { id: "finish", label: "Final checks" },
];

const viewModeCards: Array<{
  id: WizardViewMode;
  label: string;
  description: string;
}> = [
  {
    id: "single",
    label: "Single map",
    description: "Open one matrix source and use one full-map preset.",
  },
  {
    id: "overlay",
    label: "Two maps overlaid",
    description:
      "Open primary and secondary sources and blend full-map colors per pixel.",
  },
  {
    id: "split",
    label: "Upper/lower triangular",
    description:
      "Open two sources and render primary on the upper triangle and secondary on the lower triangle.",
  },
];

const viewMode = ref<WizardViewMode>("single");
const currentStepIndex = ref(0);
const primarySource = reactive<SourceDraft>({
  filename: "",
  resolution: null,
  forceConversion: false,
  presetId: "",
  resolving: false,
  resolveRequestId: 0,
  binTableFilename: "",
  chromSizesFilename: "",
  binSize: null,
  countAsFloat: false,
});
const secondarySource = reactive<SourceDraft>({
  filename: "",
  resolution: null,
  forceConversion: false,
  presetId: "",
  resolving: false,
  resolveRequestId: 0,
  binTableFilename: "",
  chromSizesFilename: "",
  binSize: null,
  countAsFloat: false,
});
const primaryFasta = ref("");
const secondaryFasta = ref("");
const primaryAgp = ref("");
const secondaryAgp = ref("");
const overlayAssemblySource = ref<OverlayAssemblySource>("PRIMARY");
const selectedTracks = ref<SelectedTrack[]>([]);
const skippedTracks = ref<{ filename: string; message: string }[]>([]);
const outcomes = ref<WizardOutcome[]>([]);
const outcomeActions = new Map<string, WizardAction>();
const recoveryOutcomeId = ref<string | null>(null);
let disposed = false;
const fixableIssuePolicy = reactive<Record<string, "ignore" | "discard">>({});
const precomputeTracks = ref(true);
const forceTrackPrecompute = ref(false);
const dropCachesBeforeRun = ref(false);
const buildResolutionPyramid = ref(true);
const conversionThreads = ref<ConversionResourceInput>("");
const conversionMemoryGiB = ref<ConversionResourceInput>("");
const balanceInputCoolers = ref(true);
const blendMode = ref<WizardBlendMode>("OVER");
const topOpacity = ref(0.5);
const bottomOpacity = ref(1.0);
const toolchainStatus = ref<ConversionToolchainStatusResponse | null>(null);

const selectorState = reactive<{
  kind: SelectorKind | null;
  title: string;
  fileType: string;
  note: string;
  predicate: ((name: string) => boolean) | undefined;
}>({
  kind: null,
  title: "",
  fileType: "",
  note: "",
  predicate: undefined,
});

const runState = reactive<{
  running: boolean;
  completed: boolean;
  savedConversion: boolean;
  error: string;
  currentStepId: WizardStepId;
  currentMessage: string;
  currentConversion: ConversionJobResponse | null;
  trackPrecomputeStatus: TracksPrecomputeStatusResponse | null;
}>({
  running: false,
  completed: false,
  savedConversion: false,
  error: "",
  currentStepId: "finish",
  currentMessage: "",
  currentConversion: null,
  trackPrecomputeStatus: null,
});
const currentConversionResources = computed(() => formatConversionResources(runState.currentConversion?.resources));

const conversionLogExpanded = ref(false);
const conversionLogText = ref("");
const conversionLogVisibleLineCount = ref(0);
const conversionLogTruncated = ref(false);
let conversionLogRenderTimer: number | null = null;

const currentConversionLogs = (): string[] =>
  runState.currentConversion?.logs ?? [];

const hasConversionLogTruncationNotice = (logs: string[]): boolean =>
  logs[0]?.startsWith("... omitted ") ?? false;

const updateConversionLogMetadata = (): void => {
  const logs = currentConversionLogs();
  const hasNotice = hasConversionLogTruncationNotice(logs);
  conversionLogVisibleLineCount.value = hasNotice
    ? logs.length
    : Math.min(logs.length, MAX_CONVERSION_LOG_LINES);
  conversionLogTruncated.value =
    logs.length > MAX_CONVERSION_LOG_LINES || hasNotice;
};

const renderConversionLogText = (): void => {
  updateConversionLogMetadata();
  if (!conversionLogExpanded.value) {
    conversionLogText.value = "";
    return;
  }
  const logs = currentConversionLogs();
  const hasNotice = hasConversionLogTruncationNotice(logs);
  const visibleLogs =
    logs.length > MAX_CONVERSION_LOG_LINES && !hasNotice
      ? logs.slice(logs.length - MAX_CONVERSION_LOG_LINES)
      : logs;
  conversionLogText.value = visibleLogs.join("\n");
};

const scheduleConversionLogRender = (immediate = false): void => {
  if (conversionLogRenderTimer !== null) {
    if (!immediate) {
      return;
    }
    window.clearTimeout(conversionLogRenderTimer);
    conversionLogRenderTimer = null;
  }
  if (immediate) {
    renderConversionLogText();
    return;
  }
  conversionLogRenderTimer = window.setTimeout(() => {
    conversionLogRenderTimer = null;
    renderConversionLogText();
  }, CONVERSION_LOG_RENDER_DEBOUNCE_MS);
};

const onConversionLogToggle = (event: Event): void => {
  conversionLogExpanded.value = (
    event.currentTarget as HTMLDetailsElement
  ).open;
  scheduleConversionLogRender(true);
};

watch(
  () => runState.currentConversion?.logs,
  () => {
    if (conversionLogExpanded.value) {
      scheduleConversionLogRender();
    } else {
      updateConversionLogMetadata();
      conversionLogText.value = "";
    }
  },
  { immediate: true }
);

const visibleSteps = [
  { id: "sources", label: "Map" },
  { id: "fasta", label: "Sequence & layout" },
  { id: "finish", label: "Review & open" },
] as const;
const wizardMain = ref<HTMLElement>();
const currentStep = computed(() => visibleSteps[currentStepIndex.value]);
const requiresSecondarySource = computed(() => viewMode.value !== "single");

const availablePresets = computed(() =>
  mergeVisualizationPresets(sessionStore.savedVisualizationPresets)
    .filter((preset) => preset.action === undefined)
    .map((preset) => ({
      id: `${preset.origin}:${preset.option_id}`,
      label: preset.renderPipeline
        ? `${preset.name} (source style)`
        : preset.origin === "session"
        ? `${preset.name} (session)`
        : preset.name,
      preset,
    }))
);

const presetById = (id: string): VisualizationPresetRecord | null => {
  const hit = availablePresets.value.find((preset) => preset.id === id);
  return hit?.preset ?? null;
};

const primaryPreset = computed(() => {
  const preset = presetById(primarySource.presetId);
  return preset ? { id: primarySource.presetId, preset } : null;
});

const secondaryPreset = computed(() => {
  const preset = presetById(secondarySource.presetId);
  return preset ? { id: secondarySource.presetId, preset } : null;
});

const currentViewModeLabel = computed(
  () =>
    viewModeCards.find((mode) => mode.id === viewMode.value)?.label ??
    viewMode.value
);

const currentRunStepLabel = computed(
  () =>
    steps.find((step) => step.id === runState.currentStepId)?.label ??
    (runState.currentStepId === "conversion"
      ? "Map Files Conversion"
      : "Running")
);

const findPresetIdByName = (name: string): string =>
  availablePresets.value.find((preset) => preset.preset.name === name)?.id ??
  availablePresets.value[0]?.id ??
  "";

const findOptionalPresetIdByName = (name: string): string =>
  availablePresets.value.find((preset) => preset.preset.name === name)?.id ??
  "";

const findSecondaryOverlayPresetId = (): string =>
  findOptionalPresetIdByName("Dotplot overlay black") ||
  findOptionalPresetIdByName("Dotplot black") ||
  availablePresets.value[0]?.id ||
  "";

const usesExpectedPreset = computed(
  () =>
    primaryPreset.value?.preset.options.signalDisplayMode !== "OBSERVED" ||
    (requiresSecondarySource.value &&
      secondaryPreset.value?.preset.options.signalDisplayMode !== "OBSERVED")
);

const selectedHicSourceCount = computed(
  () =>
    [primarySource, secondarySource]
      .filter((source, index) => index === 0 || requiresSecondarySource.value)
      .filter((source) => source.filename.toLowerCase().endsWith(".hic")).length
);

const matrixSelectorFileTypes =
  ".hict.hdf5, .hic, .cool, .mcool, .matrix, .coo, .tsv, .csv, .bg2, .bedgraph2, .bedpe, .pairs, .validPairs";
const matrixSelectorPlaceholder = `Select ${matrixSelectorFileTypes}`;

const hictkLoadSources = computed(() =>
  [primarySource, secondarySource]
    .filter((source, index) => index === 0 || requiresSecondarySource.value)
    .filter((source) => isHictkLoadFilename(source.filename))
);

const hictkConversionSourceCount = computed(
  () =>
    [primarySource, secondarySource]
      .filter((source, index) => index === 0 || requiresSecondarySource.value)
      .filter((source) => {
        const lowered = source.filename.toLowerCase();
        return (
          (lowered.endsWith(".hic") || isHictkLoadFilename(lowered)) &&
          !isResolvedDirectly(source)
        );
      }).length
);

const conversionSidecarSources = computed(() =>
  [
    { role: "primary" as const, draft: primarySource },
    { role: "secondary" as const, draft: secondarySource },
  ]
    .filter((entry, index) => index === 0 || requiresSecondarySource.value)
    .map((entry) => ({
      ...entry,
      formatLabel: hictkLoadFormatLabel(entry.draft.filename),
      isPairs: isPairsFilename(entry.draft.filename),
      needsBinTable:
        isHicProMatrixFilename(entry.draft.filename) ||
        isCooFilename(entry.draft.filename),
      needsChromSizes:
        isBg2Filename(entry.draft.filename) ||
        isValidPairsFilename(entry.draft.filename),
      supportsFloatCounts:
        isCooFilename(entry.draft.filename) ||
        isHicProMatrixFilename(entry.draft.filename) ||
        isBg2Filename(entry.draft.filename),
    }))
    .filter(
      (entry) =>
        entry.isPairs ||
        entry.needsBinTable ||
        entry.needsChromSizes ||
        entry.supportsFloatCounts
    )
);

const hictkProjectUrl = "https://github.com/paulsengroup/hictk";
const selectedHicToolchainVariant = computed(() => {
  const command = toolchainStatus.value?.hictkCommand ?? "";
  const lowered = command.toLowerCase();
  if (lowered.includes("avx512")) {
    return "AVX-512";
  }
  if (lowered.includes("avx2")) {
    return "AVX2";
  }
  if (lowered.includes("generic")) {
    return "generic";
  }
  return "default";
});

const selectedHicToolchainAvailabilityText = computed(() => {
  const status = toolchainStatus.value;
  if (!status) {
    return "hictk status is still loading";
  }
  if (status.hictkAvailable) {
    return status.source.toLowerCase().includes("bundled")
      ? `hictk is available in this build via bundled variant: ${selectedHicToolchainVariant.value}`
      : `hictk is available in this build via external executable`;
  }
  return "hictk is not currently available in this build";
});

const selectedHicToolchainCommandText = computed(() => {
  const status = toolchainStatus.value;
  if (!status) {
    return "";
  }
  return status.hictkCommand
    ? `Selected executable: ${status.hictkCommand}`
    : "Selected executable: unavailable";
});

const selectedHicToolchainNote = computed(() => {
  if (selectedHicSourceCount.value === 0) {
    return null;
  }
  const lines = ["HiCT processes .hic files with hictk."];
  lines.push(selectedHicToolchainAvailabilityText.value);
  if (selectedHicToolchainCommandText.value) {
    lines.push(selectedHicToolchainCommandText.value);
  }
  return lines;
});

const hicAssemblyAndFastaWarning = computed(
  () =>
    "Link the matching FASTA for sequence export. HiCT applies the assembly layout after opening the converted map."
);

const canRunWizard = computed(() => wizardBlockingIssues.value.length === 0);
const wizardBlockingIssues = computed(() => {
  const issues: string[] = [];
  const resourceError = conversionResourceError(conversionThreads.value, conversionMemoryGiB.value);
  if (resourceError) issues.push(resourceError);
  if (
    primarySource.resolving ||
    (requiresSecondarySource.value && secondarySource.resolving)
  ) {
    issues.push("Wait for HiCT to check the map files.");
  }
  if (!primarySource.filename) {
    issues.push("Select the primary matrix source.");
  }
  if (!primaryPreset.value) {
    issues.push("Select a visualization preset for the primary source.");
  }
  if (requiresSecondarySource.value && !secondarySource.filename) {
    issues.push("Select the secondary matrix source.");
  }
  if (requiresSecondarySource.value && !secondaryPreset.value) {
    issues.push("Select a visualization preset for the secondary source.");
  }
  const sourcesNeedingToolchain = [primarySource, secondarySource]
    .filter((source, index) => index === 0 || requiresSecondarySource.value)
    .filter((source) => {
      const lowered = source.filename.toLowerCase();
      return (
        (lowered.endsWith(".hic") || isHictkLoadFilename(lowered)) &&
        !isResolvedDirectly(source)
      );
    });
  if (
    sourcesNeedingToolchain.length > 0 &&
    toolchainStatus.value &&
    !toolchainStatus.value.hicConversionAvailable
  ) {
    issues.push(
      "Bundled/external hictk toolchain is required for this conversion but is currently unavailable."
    );
  }
  conversionSidecarSources.value.forEach((source) => {
    if (
      source.isPairs &&
      typeof source.draft.binSize === "number" &&
      (!Number.isSafeInteger(source.draft.binSize) || source.draft.binSize < 1)
    ) {
      issues.push("Enter a positive whole number for the pairs bin size.");
    }
    if (
      source.needsChromSizes &&
      (!source.draft.chromSizesFilename ||
        !source.draft.binSize ||
        source.draft.binSize <= 0)
    ) {
      issues.push(
        `${source.role === "primary" ? "Primary" : "Secondary"} ${
          source.formatLabel
        } conversion requires chrom sizes and a positive bin size.`
      );
    }
  });
  if (viewMode.value !== "single" && usesExpectedPreset.value) {
    issues.push(
      "Expected and O/E presets are currently supported only in single-map mode. Use Observed presets for overlay and upper/lower rendering."
    );
  }
  return issues;
});

const wizardNotes = computed(() => {
  const notes = [...wizardBlockingIssues.value];
  for (const source of [primarySource, secondarySource]) {
    if (!source.filename) {
      continue;
    }
    source.resolution?.warnings.forEach((warning) => notes.push(warning));
  }
  selectedTracks.value.forEach((track) => {
    if (
      track.compatibility?.status === "warning" ||
      track.compatibility?.status === "error"
    ) {
      notes.push(`${track.filename}: ${track.compatibility.message}`);
    }
    if (track.precomputeProbe && !track.precomputeProbe.cacheCurrent) {
      notes.push(`${track.filename}: 1D precompute cache is missing or stale.`);
    }
  });
  if (viewMode.value === "split") {
    notes.push(
      "Selection FASTA export will use primary source coordinates on the horizontal axis and secondary source coordinates on the vertical axis."
    );
  }
  if (requiresSecondarySource.value) {
    notes.push(
      `${overlayAssemblySource.value} is the authoritative assembly source. Its layout and hidden-contig state will be propagated to the other source for coupled overlay rendering.`
    );
  }
  if (requiresSecondarySource.value && secondaryAgp.value) {
    notes.push(
      overlayAssemblySource.value === "SECONDARY"
        ? "Secondary AGP is selected as the authoritative overlay assembly input."
        : "Secondary AGP is not authoritative in this run and will not replace the synchronized primary-driven overlay assembly."
    );
  }
  if (selectedHicSourceCount.value > 0) {
    notes.push(hicAssemblyAndFastaWarning.value);
  }
  if (primaryAgp.value && secondaryAgp.value) {
    notes.push(
      `Both AGPs are selected. Only the ${overlayAssemblySource.value.toLowerCase()} AGP is applied as the coupled overlay assembly; the other AGP is ignored for this wizard run.`
    );
  }
  if (usesExpectedPreset.value) {
    notes.push(
      "Expected and O/E are computed inside each scaffold. If the assembly has no scaffolds yet, each contig is treated as its own scaffold."
    );
  }
  return Array.from(new Set(notes));
});

const wizardCheckItems = computed<WizardCheckItem[]>(() => {
  const items: WizardCheckItem[] = [];
  if (primarySource.filename) {
    items.push({
      id: "primary-source",
      kind: "pass",
      title: "Primary source",
      message: describeConversionPlan(primarySource),
    });
  } else {
    items.push({
      id: "primary-source",
      kind: "error",
      title: "Primary source",
      message: "Primary matrix source is required.",
    });
  }
  if (requiresSecondarySource.value) {
    items.push(
      secondarySource.filename
        ? {
            id: "secondary-source",
            kind: "pass",
            title: "Secondary source",
            message: describeConversionPlan(secondarySource),
          }
        : {
            id: "secondary-source",
            kind: "error",
            title: "Secondary source",
            message: "Secondary matrix source is required for this view mode.",
          }
    );
  }
  if (primaryAgp.value) {
    const isAuthoritative =
      !requiresSecondarySource.value ||
      overlayAssemblySource.value === "PRIMARY";
    items.push({
      id: "primary-assembly",
      kind: isAuthoritative ? "pass" : "warning",
      title: "Primary assembly",
      message: !isAuthoritative
        ? "Primary AGP is not authoritative in this run and will not replace the secondary-driven overlay assembly."
        : "The assembly layout will be applied after the primary map opens.",
    });
  }
  if (secondaryAgp.value && requiresSecondarySource.value) {
    const isAuthoritative = overlayAssemblySource.value === "SECONDARY";
    items.push({
      id: "secondary-assembly",
      kind: isAuthoritative ? "pass" : "warning",
      title: "Secondary assembly",
      message: !isAuthoritative
        ? "Secondary AGP is not authoritative in this run and will not replace the primary-driven overlay assembly."
        : "The assembly layout will be applied after the secondary map opens.",
    });
  }
  if (selectedTracks.value.length === 0) {
    items.push({
      id: "tracks",
      kind: "pass",
      title: "1D tracks",
      message: "No tracks selected. This optional step will be skipped.",
    });
  } else {
    for (const track of selectedTracks.value) {
      const status = track.compatibility?.status ?? "ok";
      items.push({
        id: `track-${track.filename}`,
        kind:
          status === "error"
            ? "warning"
            : status === "warning"
            ? "warning"
            : "pass",
        title: `Track: ${track.displayName || track.filename}`,
        message:
          track.compatibility?.message ??
          "Track will be opened and precomputed.",
        fixable: status === "error" || status === "warning",
      });
    }
  }
  if (primaryFasta.value) {
    items.push({
      id: "primary-fasta",
      kind: "pass",
      title: "Primary FASTA",
      message: "FASTA will be linked to the primary source.",
    });
  }
  if (requiresSecondarySource.value && secondaryFasta.value) {
    items.push({
      id: "secondary-fasta",
      kind: "pass",
      title: "Secondary FASTA",
      message: "FASTA will be linked to the secondary source.",
    });
  }
  if (
    [primarySource, secondarySource].some(
      (source, index) =>
        source.filename.toLowerCase().endsWith(".hic") &&
        (index === 0 || requiresSecondarySource.value)
    )
  ) {
    items.push({
      id: "hic-conversion-guidance",
      kind: "warning",
      title: ".hic conversion guidance",
      message: hicAssemblyAndFastaWarning.value,
    });
  }
  if (toolchainStatus.value && !toolchainStatus.value.hicConversionAvailable) {
    const hasHicConversion = [primarySource, secondarySource]
      .filter((source, index) => index === 0 || requiresSecondarySource.value)
      .some((source) => {
        const lowered = source.filename.toLowerCase();
        return (
          (lowered.endsWith(".hic") || isHictkLoadFilename(lowered)) &&
          !isResolvedDirectly(source)
        );
      });
    if (hasHicConversion) {
      items.push({
        id: "hictk",
        kind: "error",
        title: "hictk conversion",
        message: toolchainStatus.value.summary,
      });
    }
  }
  return items;
});

const canAdvanceFromCurrentStep = computed(
  () => currentStep.value?.id !== "sources" || isStepComplete("sources")
);

const isOpenableAssemblyFilename = (name: string): boolean => {
  const lowered = name.toLowerCase();
  return (
    lowered.endsWith(".hict.hdf5") ||
    lowered.endsWith(".hic") ||
    lowered.endsWith(".cool") ||
    lowered.endsWith(".mcool") ||
    isHictkLoadFilename(lowered)
  );
};

const isCoolerFilename = (name: string): boolean => {
  const lowered = name.toLowerCase();
  return lowered.endsWith(".cool") || lowered.endsWith(".mcool");
};

const hasSelectedCoolerSource = computed(
  () =>
    isCoolerFilename(primarySource.filename) ||
    (requiresSecondarySource.value &&
      isCoolerFilename(secondarySource.filename))
);

const stripCompressionSuffix = (name: string): string =>
  name.replace(/\.(gz|bgz|xz|zst|zstd|bz2|lz4|lzo)$/i, "");

const isHicProMatrixFilename = (name: string): boolean =>
  stripCompressionSuffix(name.toLowerCase()).endsWith(".matrix");

const isCooFilename = (name: string): boolean => {
  const lowered = stripCompressionSuffix(name.toLowerCase());
  return (
    lowered.endsWith(".coo") ||
    lowered.endsWith(".coo.tsv") ||
    lowered.endsWith(".coo.csv") ||
    lowered.endsWith(".tsv") ||
    lowered.endsWith(".csv")
  );
};

const isBg2Filename = (name: string): boolean => {
  const lowered = stripCompressionSuffix(name.toLowerCase());
  return (
    lowered.endsWith(".bg2") ||
    lowered.endsWith(".bedgraph2") ||
    lowered.endsWith(".bedpe")
  );
};

const isPairsFilename = (name: string): boolean =>
  stripCompressionSuffix(name.toLowerCase()).endsWith(".pairs");

const isValidPairsFilename = (name: string): boolean =>
  stripCompressionSuffix(name.toLowerCase()).endsWith(".validpairs");

const isHictkLoadFilename = (name: string): boolean =>
  isHicProMatrixFilename(name) ||
  isCooFilename(name) ||
  isBg2Filename(name) ||
  isPairsFilename(name) ||
  isValidPairsFilename(name);

const hictkLoadFormatLabel = (name: string): string => {
  if (isHicProMatrixFilename(name)) {
    return "Hi-C Pro .matrix";
  }
  if (isCooFilename(name)) {
    return "COO";
  }
  if (isBg2Filename(name)) {
    return "BEDPE/bedGraph2";
  }
  if (isPairsFilename(name)) {
    return "pairs";
  }
  if (isValidPairsFilename(name)) {
    return "validPairs";
  }
  return "matrix";
};

const isBinTableFilename = (name: string): boolean =>
  name.toLowerCase().endsWith(".bed");

const isChromSizesFilename = (name: string): boolean => {
  const lowered = name.toLowerCase();
  return (
    lowered.endsWith(".chrom.sizes") ||
    lowered.endsWith(".chromsizes") ||
    lowered.endsWith(".chrom_sizes.txt")
  );
};

const isTrackFilename = (name: string): boolean => Boolean(trackFileType(name));
const isBedpeTrack = (name: string): boolean => stripCompressionSuffix(name).toLowerCase().endsWith(".bedpe");
const shortFilename = (path: string): string => path.replaceAll("\\", "/").split("/").pop() || path;

function unsupportedTrackMessage(filename: string): string {
  return isBedpeTrack(filename)
    ? "BEDPE loops aren't supported yet; this file will be skipped"
    : "HiCT can't open this file as a 1D track; it will be skipped";
}

function convertedMapReuseLabel(resolution: MatrixSourceResolutionResponse): string {
  const modified = resolution.outputFingerprint?.modifiedAtMs;
  if (!modified) return "Use the converted map";
  const time = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium", timeStyle: "short",
  }).format(modified);
  return `Use the converted map from ${time}`;
}

const isFastaFilename = (name: string): boolean => {
  const lowered = name.toLowerCase();
  return [
    ".fasta",
    ".fa",
    ".fna",
    ".fas",
    ".fasta.gz",
    ".fa.gz",
    ".fna.gz",
    ".fas.gz",
  ].some((suffix) => lowered.endsWith(suffix));
};

const isAssemblyLayoutFilename = (name: string): boolean => {
  const lowered = name.toLowerCase();
  return lowered.endsWith(".agp") || lowered.endsWith(".assembly");
};

const isResolvedDirectly = (source: SourceDraft): boolean =>
  source.resolution?.action === "OPEN_DIRECT";

const canConvertSource = (source: SourceDraft): boolean =>
  Boolean(source.resolution?.conversionDirection);

const humanizeMatrixAction = (action: string): string => {
  switch (action) {
    case "OPEN_DIRECT":
      return "Open directly";
    case "REUSE_CONVERTED":
      return "Reuse converted .hict.hdf5";
    case "CONVERSION_REQUIRED":
      return "Convert before opening";
    case "UNSUPPORTED":
      return "Unsupported";
    default:
      return action;
  }
};

const isStepComplete = (stepId: WizardStepId): boolean => {
  switch (stepId) {
    case "sources":
      return (
        primarySource.filename.length > 0 &&
        (!requiresSecondarySource.value || secondarySource.filename.length > 0)
      );
    case "visualization":
      return (
        Boolean(primaryPreset.value) &&
        (!requiresSecondarySource.value || Boolean(secondaryPreset.value))
      );
    case "tracks":
      return selectedTracks.value.length > 0;
    case "finish":
      return runState.completed && !runState.error;
    default:
      return false;
  }
};

const openSelector = (kind: SelectorKind): void => {
  selectorState.kind = kind;
  if (kind === "primary-matrix") {
    selectorState.title = "Select primary matrix source";
    selectorState.fileType = matrixSelectorFileTypes;
    selectorState.note =
      "Current conversions will be reused when the original file fingerprint matches the cached record.";
    selectorState.predicate = isOpenableAssemblyFilename;
    return;
  }
  if (kind === "secondary-matrix") {
    selectorState.title = "Select secondary matrix source";
    selectorState.fileType = matrixSelectorFileTypes;
    selectorState.note =
      "Secondary sources may be padded if matrix sizes differ from the primary source.";
    selectorState.predicate = isOpenableAssemblyFilename;
    return;
  }
  if (kind === "track") {
    selectorState.title = "Select 1D track files";
    selectorState.fileType = ".bed, .bedGraph, .vcf, .gff, .gtf, .bw, .bigwig, .bam";
    selectorState.note =
      "Track caches are fingerprinted and can be reused when unchanged.";
    selectorState.predicate = (filename) => isTrackFilename(filename) ||
      (recoveryOutcomeId.value === null && isBedpeTrack(filename));
    return;
  }
  if (kind === "primary-fasta" || kind === "secondary-fasta") {
    selectorState.title =
      kind === "primary-fasta"
        ? "Select primary FASTA"
        : "Select secondary FASTA";
    selectorState.fileType = ".fasta, .fa, .fna, .fas";
    selectorState.note =
      "FASTA linkage is optional but required for FASTA export.";
    selectorState.predicate = isFastaFilename;
    return;
  }
  if (kind === "primary-bin-table" || kind === "secondary-bin-table") {
    selectorState.title =
      kind === "primary-bin-table"
        ? "Select primary BED bin table"
        : "Select secondary BED bin table";
    selectorState.fileType = ".bed";
    selectorState.note =
      "BED3+ bin table used by hictk load for Hi-C Pro .matrix or generic COO input.";
    selectorState.predicate = isBinTableFilename;
    return;
  }
  if (kind === "primary-chrom-sizes" || kind === "secondary-chrom-sizes") {
    selectorState.title =
      kind === "primary-chrom-sizes"
        ? "Select primary chrom sizes"
        : "Select secondary chrom sizes";
    selectorState.fileType = ".chrom.sizes";
    selectorState.note =
      "Chromosome sizes used by hictk load for BEDPE/bedGraph2 or validPairs input.";
    selectorState.predicate = isChromSizesFilename;
    return;
  }
  selectorState.title =
    kind === "primary-agp"
      ? "Select primary assembly file"
      : "Select secondary assembly file";
  selectorState.fileType = ".agp, .assembly";
  selectorState.note = "HiCT applies the assembly layout after opening the map.";
  selectorState.predicate = isAssemblyLayoutFilename;
};

const closeSelector = (): void => {
  recoveryOutcomeId.value = null;
  selectorState.kind = null;
  selectorState.title = "";
  selectorState.fileType = "";
  selectorState.note = "";
  selectorState.predicate = undefined;
};

function clearSecondMap(): void {
  secondarySource.resolveRequestId++;
  secondarySource.filename = "";
  secondarySource.resolution = null;
  secondarySource.resolving = false;
  viewMode.value = "single";
}

const resolveMatrixSource = async (
  filename: string,
  role: SourceRole
): Promise<void> => {
  const source = role === "primary" ? primarySource : secondarySource;
  const requestId = ++source.resolveRequestId;
  if (source.filename !== filename) source.forceConversion = false;
  source.filename = filename;
  source.resolution = null;
  source.resolving = true;
  try {
    const response =
      await props.networkManager.requestManager.resolveMatrixSource(filename, {
        buildResolutionPyramid: buildResolutionPyramid.value,
        balanceInputCoolers: balanceInputCoolers.value,
      });
    if (source.resolveRequestId !== requestId) {
      return;
    }
    source.resolution = response;
  } finally {
    if (source.resolveRequestId === requestId) {
      source.resolving = false;
    }
  }
};

watch([buildResolutionPyramid, balanceInputCoolers], () => {
  for (const role of ["primary", "secondary"] as const) {
    const draft = role === "primary" ? primarySource : secondarySource;
    if (!isCoolerFilename(draft.filename)) continue;
    void resolveMatrixSource(draft.filename, role).catch((error) =>
      reportFailure("Check converted map", error)
    );
  }
});

const addTrack = async (filename: string): Promise<void> => {
  if (selectedTracks.value.some((track) => track.filename === filename)) {
    return;
  }
  if (!isTrackFilename(filename)) {
    if (!skippedTracks.value.some((file) => file.filename === filename)) {
      skippedTracks.value.push({ filename, message: unsupportedTrackMessage(filename) });
    }
    return;
  }
  const entry: SelectedTrack = {
    filename,
    displayName: filename.split("/").pop() ?? filename,
    compatibility: null,
    precomputeProbe: null,
  };
  selectedTracks.value = [...selectedTracks.value, entry];
  const [compatibility, precomputeProbe] = await Promise.all([
    props.networkManager.requestManager
      .probeTrackCompatibility(filename)
      .catch(() => null),
    props.networkManager.requestManager
      .probeTrackPrecomputeCache(filename)
      .catch(() => null),
  ]);
  if (disposed) return;
  // Removing a track while a probe is pending must not add it again.
  const selected = selectedTracks.value.find(
    (track) => track.filename === filename
  );
  if (selected && toRaw(selected) === entry) {
    selected.compatibility = compatibility;
    selected.precomputeProbe = precomputeProbe;
  }
};

const addTracks = async (filenames: string[]): Promise<void> => {
  for (const filename of filenames) {
    await addTrack(filename);
  }
};

const removeTrack = (filename: string): void => {
  selectedTracks.value = selectedTracks.value.filter(
    (track) => track.filename !== filename
  );
};

const onSelectorPicked = async (filename: string): Promise<void> => {
  const kind = selectorState.kind;
  const recovery = outcomes.value.find((outcome) => outcome.id === recoveryOutcomeId.value);
  closeSelector();
  if (!kind || !filename) {
    return;
  }
  if (recovery) {
    recovery.filename = filename;
    await retryOutcome(recovery);
    return;
  }
  try {
    switch (kind) {
      case "primary-matrix":
        await resolveMatrixSource(filename, "primary");
        break;
      case "secondary-matrix":
        if (viewMode.value === "single") viewMode.value = "split";
        await resolveMatrixSource(filename, "secondary");
        break;
      case "track":
        await addTrack(filename);
        break;
      case "primary-fasta":
        primaryFasta.value = filename;
        break;
      case "secondary-fasta":
        secondaryFasta.value = filename;
        break;
      case "primary-agp":
        primaryAgp.value = filename;
        break;
      case "secondary-agp":
        secondaryAgp.value = filename;
        break;
      case "primary-bin-table":
        primarySource.binTableFilename = filename;
        break;
      case "secondary-bin-table":
        secondarySource.binTableFilename = filename;
        break;
      case "primary-chrom-sizes":
        primarySource.chromSizesFilename = filename;
        break;
      case "secondary-chrom-sizes":
        secondarySource.chromSizesFilename = filename;
        break;
    }
  } catch (error) {
    toast.error(String(error ?? "Failed to process selected file"));
  }
};

const onSelectorPickedMany = async (filenames: string[]): Promise<void> => {
  const kind = selectorState.kind;
  closeSelector();
  if (kind !== "track") {
    return;
  }
  try {
    await addTracks(filenames);
  } catch (error: unknown) {
    toast.error(extractErrorMessage(error));
  }
};

const convertAssemblySelectionToAgp = async (
  source: "primary" | "secondary"
): Promise<void> => {
  const filename = source === "primary" ? primaryAgp.value : secondaryAgp.value;
  if (!filename.toLowerCase().endsWith(".assembly")) {
    return;
  }
  const outputFilename = filename.replace(/\.assembly$/i, ".agp");
  const confirm = await askForConfirmation({
    title: "Convert the .assembly file to AGP?",
    body: `HiCT reads layouts as AGP. ${filename} will be converted to ${outputFilename} next to it. The original file is unchanged.`,
    tone: "info",
    icon: "bi-arrow-left-right",
    confirmLabel: "Convert and apply",
    rememberKey: "hict.ui.confirm.convertAssembly",
  });
  if (confirm !== "confirm") return;
  let result;
  try {
    result = await props.networkManager.requestManager.convertAssemblyToAgp({
      filename,
      outputFilename,
      overwrite: true,
    });
  } catch (error) {
    reportFailure("Convert assembly to AGP", error);
    return;
  }
  if (source === "primary") {
    primaryAgp.value = result.outputFilename;
  } else {
    secondaryAgp.value = result.outputFilename;
  }
  toast.success(`Created ${result.outputFilename}`);
};

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => window.setTimeout(resolve, ms));

const waitForNextPaint = async (): Promise<void> => {
  await nextTick();
  await new Promise<void>((resolve) => {
    window.requestAnimationFrame(() => resolve());
  });
};

const describeConversionPlan = (source: SourceDraft): string => {
  if (!source.filename || !source.resolution) {
    return "no file selected";
  }
  if (
    (source.forceConversion && canConvertSource(source)) ||
    source.resolution.action === "CONVERSION_REQUIRED"
  ) {
    return `convert to ${
      source.resolution.expectedOutputFilename ??
      source.resolution.resolvedFilename
    }`;
  }
  if (source.resolution.action === "REUSE_CONVERTED") {
    return `reuse ${source.resolution.resolvedFilename}`;
  }
  return `open ${source.resolution.resolvedFilename}`;
};

function recordOutcome(id: string, label: string, filename: string, message = "", status: WizardOutcome["status"] = "succeeded"): void {
  outcomes.value.push({ id, label, filename, status, message });
}

async function settleOptionalOutcome(outcome: WizardOutcome, action: WizardAction): Promise<void> {
  outcome.status = "running";
  outcome.message = "";
  try {
    outcome.message = await action(outcome.filename) || "";
    outcome.status = "succeeded";
  } catch (error) {
    const reason = extractErrorMessage(error);
    outcome.message = outcome.label === "AGP"
      ? `${shortFilename(outcome.filename)} could not be applied. ${reason}`
      : reason;
    outcome.status = "failed";
  }
}

async function runOptional(
  id: string, label: string, filename: string, step: WizardStepId, action: WizardAction, selector?: SelectorKind
): Promise<void> {
  const outcome = reactive<WizardOutcome>({ id, label, filename, status: "running", message: "", selector });
  outcomes.value.push(outcome);
  outcomeActions.set(id, action);
  runState.currentStepId = step;
  runState.currentMessage = filename ? shortFilename(filename) : label;
  await settleOptionalOutcome(outcome, action);
}

async function retryOutcome(outcome: WizardOutcome): Promise<void> {
  const action = outcomeActions.get(outcome.id);
  if (!action || runState.running) return;
  runState.running = true;
  try {
    await settleOptionalOutcome(outcome, action);
  } finally {
    runState.running = false;
  }
}

function chooseOutcomeFile(outcome: WizardOutcome): void {
  if (!outcome.selector || runState.running) return;
  recoveryOutcomeId.value = outcome.id;
  openSelector(outcome.selector);
}

const ensureOpenedFilename = async (source: SourceDraft): Promise<string> => {
  if (!source.filename) {
    throw new Error("Matrix file is not selected");
  }
  if (!source.resolution) {
    await resolveMatrixSource(
      source.filename,
      source === primarySource ? "primary" : "secondary"
    );
  }
  const resolution = source.resolution;
  if (!resolution) {
    throw new Error(`Failed to resolve source ${source.filename}`);
  }
  const primary = source === primarySource;
  const conversionId = primary ? "primary-conversion" : "secondary-conversion";
  const conversionLabel = primary ? "Conversion" : "Secondary conversion";
  if (resolution.action === "OPEN_DIRECT") {
    return resolution.resolvedFilename;
  }
  if (resolution.action === "REUSE_CONVERTED" && !source.forceConversion) {
    runState.savedConversion = true;
    recordOutcome(conversionId, conversionLabel, resolution.resolvedFilename,
      `Reused the converted map · ${shortFilename(resolution.resolvedFilename)}`);
    return resolution.resolvedFilename;
  }
  runState.currentStepId = "conversion";
  runState.currentMessage = `Converting ${source.filename}`;
  const balancesWeights = balanceInputCoolers.value && (
    isCoolerFilename(source.filename) ||
    source.filename.toLowerCase().endsWith(".hic") ||
    isHictkLoadFilename(source.filename)
  );
  let weightFailure = false;
  let weightToolUnavailable = false;
  const started = await props.networkManager.requestManager.startConversionJob(
    new StartConversionJobRequest({
      filename: source.filename,
      direction: resolution.conversionDirection ?? undefined,
      overwrite: true,
      binTableFilename: source.binTableFilename || undefined,
      chromSizesFilename: source.chromSizesFilename || undefined,
      binSize: typeof source.binSize === "number" ? source.binSize : undefined,
      countAsFloat: source.countAsFloat || undefined,
      parallelism: conversionThreads.value || undefined,
      memoryLimitBytes: conversionMemoryBytes(conversionMemoryGiB.value),
      buildResolutionPyramid: buildResolutionPyramid.value,
      balanceInputCoolers: balanceInputCoolers.value,
    })
  );
  const finishedJob = await waitForConversionJob(
    props.networkManager.requestManager,
    started.jobId,
    (job) => {
      runState.currentConversion = job;
      runState.currentMessage = job.currentStageLabel || job.status;
      weightFailure ||= balancesWeights && job.logs.some(line =>
        line.includes("hictk balance failed for resolution") || line.includes("ICE produced no usable weights"));
      weightToolUnavailable ||= balancesWeights && job.logs.some(line =>
        line.includes("hictk Cooler import preparation is enabled but hictk is unavailable"));
    }
  );
  runState.savedConversion = true;
  recordOutcome(conversionId, conversionLabel, finishedJob.outputFilename);
  if (balancesWeights) {
    const weightMessage = weightToolUnavailable
      ? "hictk was unavailable. The map was saved with any existing weights. Resolutions without weights show raw contacts."
      : weightFailure
        ? "Some resolutions could not be balanced. The map was saved, and those resolutions show raw contacts."
        : "";
    recordOutcome(`${conversionId}-weights`, "Weights", "", weightMessage,
      weightMessage ? "failed" : "succeeded");
  }
  return finishedJob.outputFilename;
};

const waitForTrackPrecompute = async (trackIds: string[]): Promise<void> => {
  const included = new Set(trackIds);
  for (;;) {
    const status = await props.networkManager.requestManager.getTracksPrecomputeStatus();
    runState.trackPrecomputeStatus = status;
    const tracks = status.tracks.filter(track => included.has(track.trackId));
    const running = tracks.filter(track => ["queued", "running", "cancelling"].includes(track.status));
    runState.currentMessage = `Running jobs: ${running.length}`;
    if (!running.length) {
      const failed = tracks.filter(track => track.status === "failed" || track.status === "cancelled");
      if (failed.length) throw new Error(failed.map(track =>
        `${track.trackName}: ${track.error || "Track preparation did not finish."}`).join(" "));
      return;
    }
    await sleep(750);
  }
};

const applyWizardPresentationState = (): void => {
  matrixViewStore.setPresentationMode(viewMode.value);
  matrixViewStore.setLayersSwapped(false);
  if (viewMode.value === "split") {
    matrixViewStore.setSelectionFastaSources("PRIMARY", "SECONDARY");
  } else {
    matrixViewStore.setSelectionFastaSources("PRIMARY", "PRIMARY");
  }
};

const applyAssemblyInfoToMap = (assemblyInfo: AssemblyInfo): void => {
  const mapManager = props.networkManager.mapManager;
  mapManager?.contigDimensionHolder.updateContigData(
    assemblyInfo.contigDescriptors
  );
  mapManager?.scaffoldHolder.updateScaffoldData(
    assemblyInfo.scaffoldDescriptors
  );
  mapManager?.getLayersManager().reapplyAxisScopes();
  mapManager?.reloadVisuals();
  mapManager?.refreshOverviewMinimap();
  mapManager?.scheduleWorkspaceLayoutRefresh();
  void mapManager?.linearTrackManager.clearCachesAndRender();
};

const setAuthoritativeAssemblySource = async (
  source: OverlayAssemblySource
): Promise<void> => {
  const result =
    await props.networkManager.requestManager.setAssemblyInfoSource(source);
  applyAssemblyInfoToMap(result.assemblyInfo);
};

const refreshSecondaryResolutionModelFromBackend = async (
  mapManager: ContactMapManager
): Promise<void> => {
  if (!requiresSecondarySource.value) {
    return;
  }
  const secondaryStatus =
    await props.networkManager.requestManager.getSecondarySourceStatus();
  if (!secondaryStatus.attached || !secondaryStatus.compatibility) {
    mapManager.viewAndLayersManager.setSecondaryResolutionModel(undefined);
    return;
  }
  mapManager.viewAndLayersManager.setSecondaryResolutionModel(
    secondaryStatus.compatibility
  );
};

const goBack = (): void => {
  currentStepIndex.value = Math.max(0, currentStepIndex.value - 1);
};

const goNext = (): void => {
  currentStepIndex.value = Math.min(
    visibleSteps.length - 1,
    currentStepIndex.value + 1
  );
};

const openAdvancedStep = async (): Promise<void> => {
  if (currentStep.value.id === "fasta") {
    goNext();
    await nextTick();
  }
  const advanced = wizardMain.value?.querySelector<HTMLDetailsElement>(
    'details[data-advanced-id="open-wizard"]'
  );
  if (!advanced) return;
  advanced.open = true;
  advanced.querySelector("summary")?.focus();
};

function dismissWizard(): void {
  emit("dismissed");
  if (!runState.completed) return;
  const manager = props.networkManager.mapManager;
  requestAnimationFrame(() => {
    manager?.scheduleWorkspaceLayoutRefresh();
    void manager?.stabilizeInitialViewport({ fit: false });
  });
}

const runWizard = async (): Promise<void> => {
  if (runState.running) return;
  if (!canRunWizard.value) {
    const issue = wizardMain.value?.querySelector<HTMLElement>(
      ".wizard-blocking-issues"
    );
    issue?.focus();
    const invalid =
      wizardMain.value?.querySelector<HTMLInputElement>("input:invalid");
    const section = invalid?.closest("details");
    if (section) section.open = true;
    invalid?.focus();
    return;
  }
  runState.running = true;
  runState.completed = false;
  runState.savedConversion = false;
  outcomes.value = [];
  outcomeActions.clear();
  runState.error = "";
  runState.currentMessage = "";
  runState.currentConversion = null;
  runState.trackPrecomputeStatus = null;
  runState.currentStepId = "finish";
  runState.currentMessage = "Final checks";
  currentStepIndex.value = visibleSteps.findIndex(
    (step) => step.id === "finish"
  );
  await waitForNextPaint();
  try {
    if (dropCachesBeforeRun.value) {
      runState.currentStepId = "conversion";
      runState.currentMessage = "Dropping cache metadata";
      await props.networkManager.requestManager.dropAllCaches();
    }

    const primaryOpenedFilename = await ensureOpenedFilename(primarySource);
    const secondaryOpenedFilename =
      requiresSecondarySource.value && secondarySource.filename
        ? await ensureOpenedFilename(secondarySource)
        : null;

    runState.currentStepId = "finish";
    runState.currentMessage = `Opening ${primaryOpenedFilename}`;
    await props.networkManager.requestManager.sendRequest(
      new SequenceAnalysisRequest("/sequence/settings", {
        gapLengthBp: useUiSettingsStore().sequenceGapLengthBp,
      })
    );
    await props.openPrimaryDataset(
      primaryOpenedFilename,
      undefined,
      {
        applyDefaultPreset: false,
      }
    );
    if (!outcomes.value.length) recordOutcome("map", "Map", primaryOpenedFilename);
    await nextTick();

    const mapManager =
      props.mapManager ?? props.networkManager.mapManager ?? undefined;
    if (!mapManager) {
      throw new Error(
        "Primary dataset was opened, but the map manager is not ready"
      );
    }

    if (requiresSecondarySource.value && secondaryOpenedFilename) {
      runState.currentStepId = "sources";
      runState.currentMessage = `Attaching ${secondaryOpenedFilename}`;
      let secondaryStatus =
        await props.networkManager.requestManager.openSecondarySource(
          secondaryOpenedFilename,
          false
        );
      if (secondaryStatus.requiresConfirmation) {
        secondaryStatus =
          await props.networkManager.requestManager.openSecondarySource(
            secondaryOpenedFilename,
            true
          );
      }
      mapManager.viewAndLayersManager.setSecondaryResolutionModel(
        secondaryStatus.compatibility
      );
      secondaryStatus.warnings.forEach((warning) =>
        toast.message(warning, {
          style: {
            "background-color": "lightyellow",
            color: "black",
          },
        })
      );
    } else {
      await props.networkManager.requestManager
        .closeSecondarySource()
        .catch(() => undefined);
      mapManager.viewAndLayersManager.setSecondaryResolutionModel(undefined);
    }

    const primaryPresetRecord = primaryPreset.value?.preset;
    const secondaryPresetRecord = secondaryPreset.value?.preset;
    if (!primaryPresetRecord) {
      throw new Error("Primary preset is not selected");
    }
    const backgroundColor = new ColorTranslator(
      primaryPresetRecord.backgroundColor,
      { legacyCSS: true }
    );
    styleStore.setMapBackground(backgroundColor);
    const primaryOptions =
      mapManager.visualizationManager.resolveOpeningVisualizationOptions(
        primaryPresetRecord.options
      );
    visualizationOptionsStore.setVisualizationOptions(primaryOptions);
    applyWizardPresentationState();
    await nextTick();
    await mapManager.visualizationManager.sendVisualizationOptionsToServer({
      skipAutoThresholdRefresh: true,
    });

    if (
      viewMode.value === "single" &&
      primaryOptions.signalDisplayMode !== "OBSERVED"
    ) {
      await props.networkManager.requestManager.resetRenderPipelineConfig();
    } else {
      const pipelineConfig = buildWizardRenderPipelineConfig({
        viewMode: viewMode.value,
        primaryOptions,
        secondaryOptions: secondaryPresetRecord?.options,
        blendMode: blendMode.value,
        topOpacity: topOpacity.value,
        bottomOpacity: bottomOpacity.value,
      });
      await props.networkManager.requestManager.setRenderPipelineConfig(
        pipelineConfig
      );
    }
    const requests = props.networkManager.requestManager;
    for (const source of ["PRIMARY", "SECONDARY"] as const) {
      const primary = source === "PRIMARY";
      const selected = primary ? primaryFasta.value : secondaryFasta.value;
      if (!selected || (!primary && !requiresSecondarySource.value)) continue;
      const id = primary ? "primary-fasta" : "secondary-fasta";
      await runOptional(id, primary ? "FASTA" : "Secondary FASTA", selected, "fasta",
        async (filename) => {
          const response = await requests.linkFASTA(new LinkFASTARequest({
            fastaFilename: filename,
            allowMismatch: true,
            source,
          }));
          if (!response.linked) throw new Error(response.warnings[0] || "The FASTA could not be linked.");
          if (primary) emit("primary-fasta-linked", filename);
          return response.warnings[0];
        }, id);
    }

    const assemblySource = requiresSecondarySource.value ? overlayAssemblySource.value : "PRIMARY";
    if (requiresSecondarySource.value) {
      runState.currentStepId = "agp";
      runState.currentMessage = `Synchronizing ${assemblySource.toLowerCase()} assembly source`;
      await setAuthoritativeAssemblySource(assemblySource);
      await refreshSecondaryResolutionModelFromBackend(mapManager);
    }
    const authoritativeAgp = assemblySource === "PRIMARY" ? primaryAgp.value : secondaryAgp.value;
    if (authoritativeAgp) {
      const id = assemblySource === "PRIMARY" ? "primary-agp" : "secondary-agp";
      await runOptional(id, "AGP", authoritativeAgp, "agp", async (filename) => {
        await requests.loadAGP(new LoadAGPRequest({ agpFilename: filename, source: assemblySource }));
        emit("agp-loaded", filename);
        await refreshSecondaryResolutionModelFromBackend(mapManager);
      }, id);
    }

    runState.currentStepId = "finish";
    runState.currentMessage = "Preparing initial view";
    applyWizardPresentationState();
    await nextTick();
    await mapManager.visualizationManager.applyOpeningViewportQuantileThreshold();
    await mapManager.reloadTilesFromBackend();

    const openedTrackIds: string[] = [];
    for (const [index, track] of selectedTracks.value.entries()) {
      await runOptional(`track-file-${index}`, track.displayName, track.filename, "tracks",
        async (filename) => {
          const opened = await requests.openTrack(filename,
            filename === track.filename ? track.displayName || undefined : undefined);
          openedTrackIds.push(opened.trackId);
          await mapManager.linearTrackManager.refreshTrackList().catch(() => undefined);
          return opened.importWarnings[0] || opened.damageWarning;
        }, "track");
    }
    for (const [index, skipped] of skippedTracks.value.entries()) {
      recordOutcome(`track-skipped-${index}`, "", skipped.filename, skipped.message, "skipped");
    }
    // The summary lists the files first, then the optional preparation steps.
    const weightRows = outcomes.value.filter(row => row.id.endsWith("-weights"));
    outcomes.value = outcomes.value.filter(row => !row.id.endsWith("-weights")).concat(weightRows);

    if (precomputeTracks.value && openedTrackIds.length > 0) {
      await runOptional("track-precompute", "1D track preparation", "", "track-precompute", async () => {
        const scheduled = [];
        const failures = [];
        for (const trackId of openedTrackIds) {
          try {
            runState.trackPrecomputeStatus = await requests.startTracksPrecompute(trackId, forceTrackPrecompute.value);
            scheduled.push(trackId);
          } catch (error) {
            failures.push(extractErrorMessage(error));
          }
        }
        if (scheduled.length) {
          try {
            await waitForTrackPrecompute(scheduled);
          } catch (error) {
            failures.push(extractErrorMessage(error));
          }
        }
        if (failures.length) throw new Error(failures.join(" "));
      });
    }

    runState.currentStepId = "finish";
    runState.currentMessage = "Rendering map";
    await nextTick();
    await mapManager.stabilizeInitialViewport({ fit: true });

    runState.currentMessage = "Done";
    runState.completed = true;
  } catch (error) {
    runState.error = extractErrorMessage(error, "Wizard failed");
    runState.completed = false;
    toast.error(runState.error);
  } finally {
    runState.running = false;
  }
};

onMounted(() => {
  const prefill = props.prefill;
  if (prefill?.fasta) primaryFasta.value = prefill.fasta;
  if (prefill?.agp) primaryAgp.value = prefill.agp;
  for (const track of new Set(prefill?.tracks ?? [])) void addTrack(track);
  if (prefill?.matrix) {
    void resolveMatrixSource(prefill.matrix, "primary").catch((error) =>
      toast.error(String(error ?? "Failed to process the example's map"))
    );
  }
  primarySource.presetId = findPresetIdByName("Mosquitoes Demo");
  secondarySource.presetId = findSecondaryOverlayPresetId();
  props.networkManager.requestManager
    .getConversionToolchainStatus()
    .then((status) => {
      toolchainStatus.value = status;
    })
    .catch(() => {
      toolchainStatus.value = null;
    });
});

onBeforeUnmount(() => {
  disposed = true;
  if (conversionLogRenderTimer !== null) {
    window.clearTimeout(conversionLogRenderTimer);
    conversionLogRenderTimer = null;
  }
});
</script>

<style scoped>
.wizard-dialog {
  --bs-modal-width: 760px;
}

.wizard-step-status {
  color: #667085;
  font-size: 13px;
}

.wizard-conversion-choice {
  margin: 0;
}

.wizard-conversion-choice label {
  display: block;
  padding: 4px 0;
  font-size: 14px;
}

.wizard-outcomes {
  margin: 0;
  padding: 0;
  list-style: none;
}

.wizard-outcomes li {
  display: grid;
  grid-template-columns: 20px minmax(0, 1fr);
  align-items: start;
  gap: 8px;
  border-top: 1px solid var(--bs-border-color);
  padding: 9px 0;
  font-size: 14px;
  overflow-wrap: anywhere;
}

.wizard-outcomes li:last-child {
  padding-bottom: 0;
}

.wizard-outcomes i {
  font-size: 16px;
}

.wizard-outcomes p {
  margin: 2px 0 0;
}

.wizard-outcome-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}

.wizard-map-fields,
.wizard-map-field {
  display: grid;
  gap: 14px;
}

.wizard-map-field {
  gap: 4px;
}

.wizard-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-height: 0;
}

.wizard-steps {
  flex: none;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.wizard-step-button {
  font-size: 12.5px;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid #d0d5dd;
  background: transparent;
  color: #475467;
}

.wizard-advanced-shortcut {
  border-style: dashed;
}

.wizard-step-button.completed:not(.active) {
  border-color: var(--hict-success);
}

.wizard-step-button.running {
  border-color: var(--hict-warning);
}

.wizard-step-button.active {
  border-color: var(--hict-primary);
  background: var(--hict-primary-soft);
  color: #1849a9;
  font-weight: 650;
}

.wizard-step-button:focus-visible {
  outline: none;
  box-shadow: var(--hict-focus-ring);
}

.wizard-main {
  flex: 1 1 auto;
  min-width: 0;
  overflow: auto;
}

.wizard-section h6 {
  margin-bottom: 14px;
}

.wizard-choice-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  width: 100%;
  min-height: 132px;
  border: 1px solid rgba(15, 23, 38, 0.12);
  border-radius: 14px;
  padding: 16px;
  background: rgba(248, 250, 252, 0.95);
  text-align: left;
}

.wizard-choice-card.selected {
  border-color: rgba(37, 99, 235, 0.35);
  background: rgba(219, 234, 254, 0.92);
}

.wizard-source-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 16px;
}

.wizard-card {
  border: 1px solid rgba(15, 23, 38, 0.12);
  border-radius: 14px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.96);
}

.wizard-card-header {
  padding: 12px 16px;
  border-bottom: 1px solid rgba(15, 23, 38, 0.08);
  background: rgba(248, 250, 252, 0.92);
}

.wizard-card-body {
  padding: 16px;
}

.wizard-preset-preview {
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(248, 250, 252, 0.92);
}

.wizard-track-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.wizard-track-item {
  border: 1px solid rgba(15, 23, 38, 0.1);
  border-radius: 12px;
  padding: 14px;
  background: rgba(255, 255, 255, 0.96);
}

.wizard-precompute-row + .wizard-precompute-row {
  margin-top: 12px;
}

.wizard-conversion-log summary {
  cursor: pointer;
  font-weight: 600;
  user-select: none;
}

.wizard-conversion-log pre {
  max-height: 220px;
  overflow: auto;
  margin: 8px 0 0;
  padding: 10px 12px;
  border-radius: 8px;
  background: #0f172a;
  color: #e5e7eb;
  font-size: 0.82rem;
  line-height: 1.35;
  white-space: pre-wrap;
}
</style>
