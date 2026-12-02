export type VisualizationGesture = "pointer" | "keyboard" | "text";

/** Keep local controls responsive while committing only completed interactions. */
export function visualizationInteraction<S>(
  snapshot: () => S,
  restore: (snapshot: S) => void,
  apply: () => void,
  trackKeyboard?: (pending: Promise<void>) => void,
) {
  let gesture: { kind: VisualizationGesture; original: S; changed: boolean } | undefined;
  let idle: ReturnType<typeof setTimeout> | undefined;
  let keyboardDone: (() => void) | undefined;

  function clearIdle() {
    if (idle !== undefined) clearTimeout(idle);
    idle = undefined;
  }

  function finishKeyboard() {
    keyboardDone?.();
    keyboardDone = undefined;
  }

  function start(kind: VisualizationGesture) {
    if (gesture?.kind === "pointer" && kind !== "pointer") return;
    clearIdle();
    if (kind !== "keyboard") finishKeyboard();
    if (gesture) gesture.kind = kind;
    else gesture = { kind, original: snapshot(), changed: false };
  }

  function change() {
    if (gesture) gesture.changed = true;
    else apply();
  }

  function commit(kind: VisualizationGesture) {
    if (gesture?.kind !== kind) return;
    const changed = gesture.changed;
    clearIdle();
    gesture = undefined;
    try {
      if (changed) apply();
    } finally {
      finishKeyboard();
    }
  }

  function end(kind: VisualizationGesture) {
    if (gesture?.kind !== kind) return;
    if (kind === "keyboard") {
      clearIdle();
      if (trackKeyboard && !keyboardDone)
        trackKeyboard(new Promise<void>(resolve => { keyboardDone = resolve; }));
      idle = setTimeout(() => commit(kind), 400);
    } else commit(kind);
  }

  function cancel(kind?: VisualizationGesture) {
    if (!gesture || (kind && gesture.kind !== kind)) return;
    const original = gesture.original;
    clearIdle();
    gesture = undefined;
    restore(original);
    finishKeyboard();
  }

  return { start, change, end, cancel, get active() { return gesture?.kind; } };
}
