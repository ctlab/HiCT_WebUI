export type VisualizationGesture = "pointer" | "keyboard" | "text";

/** Keep local controls responsive while committing only completed interactions. */
export function visualizationInteraction<S>(
  snapshot: () => S,
  restore: (snapshot: S) => void,
  apply: () => void,
) {
  let gesture: { kind: VisualizationGesture; original: S; changed: boolean } | undefined;
  let idle: ReturnType<typeof setTimeout> | undefined;

  function clearIdle() {
    if (idle !== undefined) clearTimeout(idle);
    idle = undefined;
  }

  function start(kind: VisualizationGesture) {
    clearIdle();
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
    if (changed) apply();
  }

  function end(kind: VisualizationGesture) {
    if (gesture?.kind !== kind) return;
    if (kind === "keyboard") {
      clearIdle();
      idle = setTimeout(() => commit(kind), 400);
    } else commit(kind);
  }

  function cancel(kind?: VisualizationGesture) {
    if (!gesture || (kind && gesture.kind !== kind)) return;
    const original = gesture.original;
    clearIdle();
    gesture = undefined;
    restore(original);
  }

  return { start, change, end, cancel, get active() { return gesture?.kind; } };
}
