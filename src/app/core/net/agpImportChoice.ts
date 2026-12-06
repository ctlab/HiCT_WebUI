import { shallowRef } from "vue";

export type MissingComponentsPolicy =
  | "APPEND_UNPLACED"
  | "EXCLUDE"
  | "SCAFFOLDED_ONLY";
type ImportScope = {
  omittedPieces: number;
  omittedBp: number;
  unscaffoldedPieces?: number;
  unscaffoldedBp?: number;
};
export const agpImportChoice = shallowRef<ImportScope | null>(null);
let resolveChoice:
  | ((value: MissingComponentsPolicy | null) => void)
  | undefined;

export function chooseMissingComponents(
  report: ImportScope
): Promise<MissingComponentsPolicy | null> {
  if (resolveChoice) throw new Error("Another AGP import is awaiting a choice");
  agpImportChoice.value = report;
  return new Promise((resolve) => {
    resolveChoice = resolve;
  });
}
export function completeAgpImportChoice(
  value: MissingComponentsPolicy | null
): void {
  const resolve = resolveChoice;
  resolveChoice = undefined;
  agpImportChoice.value = null;
  resolve?.(value);
}

export class AgpImportCancelledError extends Error {
  constructor() {
    super("AGP import cancelled; the assembly was not changed");
  }
}

export type AgpProblem = {
  severity: "WARNING" | "ERROR";
  kind: string;
  line: number;
  lineText: string;
  message: string;
};

export type AgpCheckReport = {
  sha256: string;
  rowsRead: number;
  objectCount: number;
  componentCount: number;
  warningCount: number;
  errorCount: number;
  problemLineCount: number;
  matchingComponents: number;
  matchingObjects: number;
  unknownNames: number;
  objectsAreMapContigs: boolean;
  objectNames: string[];
  finestResolutionBp: number;
  collapsedComponents: number;
  canApply: boolean;
  applyError: string | null;
  problems: AgpProblem[];
};

type AgpReviewDecision = "apply" | "replace" | "cancel";
export const agpCheckReport = shallowRef<AgpCheckReport | null>(null);
let resolveReview: ((decision: AgpReviewDecision) => void) | undefined;

export function reviewAgp(report: AgpCheckReport): Promise<AgpReviewDecision> {
  if (resolveReview) throw new Error("Another AGP check is awaiting a choice");
  agpCheckReport.value = report;
  return new Promise((resolve) => { resolveReview = resolve; });
}

export function completeAgpReview(decision: AgpReviewDecision): void {
  const resolve = resolveReview;
  resolveReview = undefined;
  agpCheckReport.value = null;
  resolve?.(decision);
}

export class AgpReviewCancelledError extends AgpImportCancelledError {
  constructor(readonly report: AgpCheckReport, readonly chooseAnotherFile: boolean) {
    super();
    const problem = report.problems.find((issue) => issue.severity === "ERROR");
    if (problem?.kind === "GAP_LENGTH") {
      this.message = `The gap length on line ${problem.line} must be a positive whole number.`;
    } else if (problem) {
      this.message = `Line ${problem.line}. ${problem.message}`;
    } else if (report.applyError) {
      this.message = report.applyError;
    }
  }
}
