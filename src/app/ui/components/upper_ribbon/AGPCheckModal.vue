<template>
  <div v-if="check">
    <div class="modal-backdrop show agp-check-backdrop"></div>
    <div class="modal show agp-check-shell" ref="dialog" role="dialog" aria-modal="true" aria-labelledby="agp-check-title">
      <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
        <div class="modal-content agp-check">
          <header class="modal-header agp-header">
            <div>
              <h5 id="agp-check-title">Check AGP</h5>
              <p class="agp-detail">
                {{ number(check.rowsRead) }} rows read · {{ counted(check.objectCount, "object") }} ·
                {{ counted(check.componentCount, "component") }} · {{ counted(check.warningCount, "warning") }} ·
                {{ counted(check.errorCount, "error") }}
              </p>
            </div>
            <button type="button" class="btn-close" aria-label="Close" @click="completeAgpReview('cancel')"></button>
          </header>
          <div class="modal-body agp-body">
            <p v-if="check.objectsAreMapContigs" class="agp-path-warning">
              This AGP describes how {{ objectNames }} were built from {{ number(check.componentCount) }} smaller pieces.
              Your map already contains {{ objectNames }}.
            </p>
            <section v-if="groups.length">
              <h6 class="agp-body-title">Problems found</h6>
              <ul class="agp-problems">
                <li v-for="group in groups" :key="group.key">
                  <template v-if="group.issues.length === 1">
                    <strong :class="group.color">Line {{ group.issues[0].line }}</strong>
                    <code>{{ group.issues[0].lineText }}</code>
                    <span>{{ group.issues[0].message }}</span>
                  </template>
                  <details v-else>
                    <summary :class="group.color">Lines {{ linesLabel(group.issues) }}</summary>
                    <ul class="agp-problem-details">
                      <li v-for="(issue, index) in group.issues" :key="`${issue.line}-${index}`">
                        <strong>Line {{ issue.line }}</strong><code>{{ issue.lineText }}</code><span>{{ issue.message }}</span>
                      </li>
                    </ul>
                  </details>
                  <template v-if="group.issues.length > 1">
                    <code>{{ group.issues[0].lineText }}</code>
                    <span>{{ group.issues[0].message }}</span>
                  </template>
                </li>
              </ul>
            </section>
            <h6 class="agp-body-title">How the AGP matches the map</h6>
            <dl class="agp-matches">
              <div><dt>Components that are map contigs</dt><dd>{{ matched(check.matchingComponents, check.componentCount) }}</dd></div>
              <div><dt>Objects that are map contigs</dt><dd>{{ matched(check.matchingObjects, check.objectCount) }}</dd></div>
              <div><dt>Unknown names</dt><dd>{{ number(check.unknownNames) }}</dd></div>
            </dl>
            <p v-if="check.objectsAreMapContigs" class="agp-detail mt-2 mb-0" id="agp-split-reason">
              <template v-if="check.collapsedComponents">
                {{ counted(check.collapsedComponents, "piece") }} would have no length after rounding to
                {{ number(check.finestResolutionBp) }} bp. A finer resolution is required to represent every piece.
              </template>
              <template v-else>
                Splitting this layout is unavailable. You can keep the map as it is or choose an AGP whose components are map contigs.
              </template>
            </p>
            <p v-else-if="!check.canApply && check.applyError" class="agp-detail mt-2 mb-0">{{ check.applyError }}</p>
          </div>
          <footer v-if="check.objectsAreMapContigs" class="modal-footer agp-footer">
            <button type="button" class="btn btn-outline-primary btn-sm" @click="completeAgpReview('replace')">Choose another file…</button>
            <button type="button" class="btn btn-outline-secondary btn-sm" @click="completeAgpReview('cancel')">Keep the map as it is</button>
            <button type="button" class="btn btn-primary btn-sm" disabled aria-describedby="agp-split-reason">Split the map's contigs at these pieces</button>
          </footer>
          <footer v-else class="modal-footer agp-footer">
            <button type="button" class="btn btn-outline-secondary btn-sm" @click="completeAgpReview('cancel')">Cancel</button>
            <button type="button" class="btn btn-outline-primary btn-sm" @click="completeAgpReview('replace')">Choose another file…</button>
            <button v-if="check.canApply" type="button" class="btn btn-primary btn-sm" @click="completeAgpReview('apply')">
              {{ check.problemLineCount ? `Apply, skipping the ${counted(check.problemLineCount, "problem line")}` : "Apply" }}
            </button>
          </footer>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { agpCheckReport as check, completeAgpReview, type AgpProblem } from "@/app/core/net/agpImportChoice";
import { useModalFocus } from "@/app/ui/modalFocus";
import { useEscDismissableDialog } from "@/app/ui/escapeDialogRegistry";

const dialog = ref<HTMLElement | null>(null);
useModalFocus(dialog, () => !!check.value);
useEscDismissableDialog({ priority: 1093, isOpen: () => !!check.value, requestClose: () => completeAgpReview("cancel") });

const groups = computed(() => {
  const byKind = new Map<string, AgpProblem[]>();
  for (const issue of check.value?.problems ?? []) {
    const key = `${issue.severity}:${issue.kind}`;
    const group = byKind.get(key);
    if (group) group.push(issue);
    else byKind.set(key, [issue]);
  }
  return Array.from(byKind, ([key, issues]) => ({
    key, issues, color: issues[0].severity === "ERROR" ? "text-danger" : "text-warning-emphasis",
  }));
});
const objectNames = computed(() => {
  const names = check.value?.objectNames ?? [];
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
});
const format = new Intl.NumberFormat("en-US");
const number = (value: number): string => format.format(value);
const counted = (value: number, field: string): string => `${number(value)} ${field}${value === 1 ? "" : "s"}`;
const matched = (value: number, total: number): string => `${number(value)} of ${number(total)}`;
function linesLabel(issues: AgpProblem[]): string {
  const lines = Array.from(new Set(issues.map((issue) => issue.line)));
  return lines.length > 8 ? `${lines.slice(0, 8).join(", ")}, …` : lines.join(", ");
}
</script>

<style scoped>
.agp-check-backdrop { z-index: 1092; }
.agp-check-shell { display: block; z-index: 1093; }
.agp-check-shell .modal-dialog { max-width: min(610px, calc(100% - 1rem)); }
.agp-check { border: 1px solid var(--hict-ui-border); border-radius: var(--hict-radius-md); }
.agp-header, .agp-body, .agp-footer { padding: 14px 16px; }
.agp-header { align-items: flex-start; }
.agp-header h5 { margin: 0; font-size: 20px; font-weight: 600; }
.agp-header p { margin: 4px 0 0; }
.agp-footer { gap: 8px; background: #f9fafb; }
.agp-footer > * { margin: 0; }
.agp-detail { color: var(--hict-ui-muted); font-size: 13px; }
.agp-body-title { margin: 0 0 8px; font-size: 15px; font-weight: 650; }
.agp-problems { margin: 0 0 16px; padding: 0; list-style: none; border: 1px solid var(--hict-ui-border); border-radius: var(--hict-radius-sm); }
.agp-problems > li { display: grid; gap: 3px; padding: 9px 12px; font-size: 14px; }
.agp-problems > li + li { border-top: 1px solid var(--hict-ui-border); }
.agp-problems summary { font-weight: 600; }
.agp-problems code { color: #344054; font-size: 12px; white-space: normal; overflow-wrap: anywhere; }
.agp-problem-details { padding: 4px 0 4px 14px; }
.agp-problem-details li { display: grid; padding: 4px 0; }
.agp-matches { margin: 0; }
.agp-matches div { display: flex; justify-content: space-between; gap: 12px; padding: 5px 0; font-size: 14px; }
.agp-matches dt { font-weight: 400; }
.agp-matches dd { font-weight: 600; margin: 0; }
.agp-path-warning { margin: 0 0 12px; padding: 10px 12px; border: 1px solid #fedf89; border-radius: var(--hict-radius-sm); background: #fffaeb; color: #854a0e; }
</style>
