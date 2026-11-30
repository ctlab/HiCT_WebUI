<template>
  <section ref="root" class="hict-layers" aria-label="Layers">
    <div class="hict-layers-head">
      <b>Layers</b><span class="count">{{ visibleCount }} of {{ stack.layers.length }} shown</span>
      <button class="add" type="button" aria-label="Add" :aria-expanded="addOpen"
        title="Add a map or a dotplot result as a layer" @click="toggleAdd">
        <i class="bi bi-plus-lg"></i> Add <i class="bi bi-caret-down-fill"></i>
      </button>
      <div v-if="addOpen" class="dropdown-menu show layer-menu">
        <button class="dropdown-item" @click="chooseFile('contact')">Contact map (.hict.hdf5, .mcool, .cool)…</button>
        <button class="dropdown-item" @click="chooseFile('processed')">From processed data…</button>
        <hr class="dropdown-divider">
        <h6 class="dropdown-header">Dotplot results for this map</h6>
        <button v-for="item in results" :key="item.id" class="dropdown-item"
          @click="addResult(item.id)">
          {{ item.name || item.settingsSummary }}
          <span v-if="item.layerId" class="small text-muted ms-2">in layers</span>
        </button>
        <button class="dropdown-item" @click="chooseFile('dotplot')">Open dotplot file…</button>
        <hr class="dropdown-divider">
        <button class="dropdown-item" @click="compare">Comparison of two Hi-C layers…</button>
        <hr class="dropdown-divider">
        <button class="dropdown-item" @click="generate('dotplot')">Generate a dotplot…</button>
        <button class="dropdown-item" @click="generate('moddotplot')">Generate a ModDotPlot…</button>
      </div>
    </div>
    <div ref="list" class="hict-layer-list" role="listbox" tabindex="0"
      aria-label="Layer stack, top layer first" :style="{ maxHeight: `${height}px` }"
      @keydown.delete="deleteFromList">
      <div class="hict-layer group" role="presentation">
        <button class="eye" type="button" :aria-expanded="bordersExpanded" aria-label="Borders & labels"
          @click="emit('toggleBorders')"><i :class="`bi bi-chevron-${bordersExpanded ? 'down' : 'right'}`"></i></button>
        <button class="eye" type="button" :class="{ off: !bordersVisible }"
          :title="`${bordersVisible ? 'Hide' : 'Show'} borders and labels (Alt+0)`" @click="emit('toggleBorderVisibility')">
          <i :class="`bi bi-eye${bordersVisible ? '' : '-slash'}`"></i>
        </button>
        <span class="thumb group-thumb"><i class="bi bi-bounding-box"></i></span>
        <span class="nm"><b>Borders &amp; labels</b><span>Contig and scaffold borders, names · always on top</span></span>
        <span></span>
      </div>
      <slot v-if="bordersExpanded" name="borders" />
      <div v-if="opening" class="hict-layer" role="status">
        <i class="bi bi-grip-vertical grip"></i><span></span>
        <span class="thumb group-thumb"><span class="spinner-border spinner-border-sm text-primary"></span></span>
        <span class="nm"><b>{{ opening }}</b><span>Opening… checking that it matches the assembly</span></span>
        <button class="x" title="Cancel" @click="cancelOpening"><i class="bi bi-x-lg"></i></button>
      </div>
      <div v-for="(layer, index) of stack.layers" :key="layer.id" class="hict-layer"
        role="option" :aria-selected="stack.selectedId === layer.id"
        :class="{ sel: stack.selectedId === layer.id, 'layer-hidden': !layer.visible, err: layer.error,
          dragging: dragging === layer.id, 'drop-target': dropTarget === layer.id && dragging !== layer.id }"
        @click="select(layer.id)" @dblclick="properties(layer)"
        @contextmenu.prevent="openActions(layer, $event)" @dragover.prevent="dropTarget = layer.id"
        @drop.prevent="drop(layer.id)">
        <i class="bi bi-grip-vertical grip" title="Drag to reorder" draggable="true"
          @dragstart="startDrag(layer.id, $event)" @dragend="clearDrag"></i>
        <button class="eye" type="button" :class="{ off: !layer.visible }" :disabled="!!layer.error"
          :aria-label="`${layer.visible ? 'Hide' : 'Show'} ${layer.displayName}`"
          :title="`${layer.visible ? 'Hide' : 'Show'} ${layer.displayName} (Alt+${index + 1})`"
          @click.stop="show(layer)">
          <i :class="`bi bi-eye${layer.visible ? '' : '-slash'}`"></i>
        </button>
        <span class="thumb" :style="{ background: thumbnail(layer) }">
          <i v-if="layer.error" class="bi bi-exclamation-octagon text-danger"></i>
          <span v-else-if="layer.half !== 'FULL'" class="pl">{{ layer.half === 'UPPER' ? '◥' : '◣' }}</span>
        </span>
        <span class="nm">
          <input v-if="renaming === layer.id" ref="renameInputs" v-model="newName" aria-label="Name"
            maxlength="256" @click.stop @blur="finishRename" @keydown.enter.prevent="finishRename"
            @keydown.esc.stop="renaming = null" />
          <b v-else :title="sourceTitle(layer)" @click.stop="nameClick(layer)">{{ layer.displayName }}
            <i v-if="layer.assembly" class="bi bi-pin-angle-fill anchor"
               title="Assembly layer: edits are made in this map and followed by the others"></i>
          </b>
          <span v-if="layer.error">{{ layer.error }} <button class="details" @click.stop="properties(layer)">Details</button></span>
          <span v-else>{{ subline(layer) }}</span>
        </span>
        <button class="x" type="button" :disabled="layer.assembly"
          aria-label="Remove layer (the file is kept)"
          :title="layer.assembly ? assemblyTooltip : 'Remove layer (the file is kept)'" @click.stop="remove(layer)">
          <i class="bi bi-x-lg"></i>
        </button>
      </div>
    </div>
    <div class="resize-layers" role="separator" aria-orientation="horizontal"
      title="Resize layer list" @pointerdown.prevent="startResize"></div>
    <div v-if="visibleCount > 4" class="layer-performance text-muted">More than four visible layers may slow down panning.</div>
    <div class="hict-layers-tools" role="toolbar" aria-label="Layer actions">
      <button title="Add layer…" @click="toggleAdd"><i class="bi bi-plus-square"></i></button>
      <button title="Duplicate settings to a new view of the same file" :disabled="!stack.selected" @click="duplicate">
        <i class="bi bi-files"></i>
      </button>
      <button title="Move layer up (Alt+Shift+↑)" aria-label="Move layer up" :disabled="selectedIndex <= 0" @click="move(-1)">
        <i class="bi bi-arrow-up"></i>
      </button>
      <button title="Move layer down (Alt+Shift+↓)" aria-label="Move layer down" :disabled="selectedIndex < 0 || selectedIndex >= stack.layers.length - 1"
        @click="move(1)"><i class="bi bi-arrow-down"></i></button>
      <button title="Compare with another Hi-C layer…" @click="compare"><i class="bi bi-intersect"></i></button>
      <span class="sp"></span>
      <button title="Layer properties… (double-click a layer)" :disabled="!stack.selected"
        @click="stack.selected && properties(stack.selected)"><i class="bi bi-sliders"></i></button>
      <button title="Remove layer" :disabled="!stack.selected || stack.selected.assembly"
        @click="removeSelected"><i class="bi bi-trash3"></i></button>
    </div>
    <div v-if="contextActions" class="dropdown-menu show layer-context"
      :style="{ left: contextActions.x + 'px', top: contextActions.y + 'px' }" @click="contextActions = undefined">
      <button class="dropdown-item" @click="stack.selected && properties(stack.selected)">Layer properties…</button>
      <button class="dropdown-item" @click="move(-1)">Move layer up</button>
      <button class="dropdown-item" @click="move(1)">Move layer down</button>
      <button class="dropdown-item" @click="duplicate">Duplicate settings</button>
      <button class="dropdown-item" :disabled="stack.selected?.assembly" @click="removeSelected">Remove layer</button>
    </div>
  </section>
  <UniversalFileSelector v-if="picker" :network-manager="manager.networkManager"
    :title="picker === 'dotplot' ? 'Open dotplot file…' : picker === 'processed' ? 'From processed data…' : 'Contact map (.hict.hdf5, .mcool, .cool)…'"
    :initial-directory="picker === 'processed' ? 'processed' : undefined"
    :file-name-predicate="acceptFile" @selected="picked" @dismissed="picker = null" />
  <CoolerConverter v-if="convertFile" :network-manager="manager.networkManager" :initial-cooler-filename="convertFile"
    @dismissed="convertFile = null" @open-map="converted" />
  <LayerProperties v-if="editor" :key="editor.id" :layer="editor" :assembly-name="stack.assembly?.displayName"
    @preview="preview" @cancel="cancelProperties" @save="saveProperties" @remove="removeFromProperties" />
  <CompareLayers v-if="comparisonOpen" :api="api" @close="comparisonOpen = false" @added="comparisonAdded" />
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { toast } from "vue-sonner";
import { ColorTranslator } from "colortranslator";
import VisualizationOptions from "@/app/core/visualization/VisualizationOptions";
import SimpleLinearGradient from "@/app/core/visualization/colormap/SimpleLinearGradient";
import type { ContactMapManager } from "@/app/core/mapmanagers/ContactMapManager";
import type { DotplotResult, SourceLayerResponse } from "@/app/core/net/api/RequestManager";
import { useLayersStore, type DataLayer } from "@/app/stores/layersStore";
import { reportFailure } from "@/app/ui/reportFailure";
import UniversalFileSelector from "../upper_ribbon/UniversalFileSelector.vue";
import CoolerConverter from "../upper_ribbon/CoolerConverter.vue";
import LayerProperties from "./LayerProperties.vue";
import CompareLayers from "./CompareLayers.vue";
import { layerKind, layerPlacement, layerSwatch } from "./layerLabels";
import { applyDotplotResult } from "@/app/core/sequence/dotplotResults";

const props = defineProps<{ manager: ContactMapManager; bordersExpanded: boolean; bordersVisible: boolean }>();
const emit = defineEmits<{ (e: "toggleBorders"): void; (e: "toggleBorderVisibility"): void; (e: "select"): void }>();
const stack = useLayersStore();
const api = computed(() => props.manager.networkManager.requestManager);
const root = ref<HTMLElement>();
const list = ref<HTMLElement>();
const addOpen = ref(false);
const results = ref<DotplotResult[]>([]);
const picker = ref<"contact" | "processed" | "dotplot" | null>(null);
const convertFile = ref<string | null>(null);
const opening = ref("");
let openingToken = 0;
const dragging = ref<string>();
const dropTarget = ref<string>();
const renaming = ref<string | null>(null);
const renameInputs = ref<HTMLInputElement[]>([]);
const newName = ref("");
const editor = ref<DataLayer>();
const comparisonOpen = ref(false);
const contextActions = ref<{x: number; y: number}>();
const assemblyTooltip = "The assembly layer cannot be removed. Make another map the assembly layer first, or close the map.";
const visibleCount = computed(() => stack.layers.filter(layer => layer.visible && !layer.error).length);
const selectedIndex = computed(() => stack.layers.findIndex(layer => layer.id === stack.selectedId));
const height = ref(236);
try { height.value = Math.max(88, Math.min(560, Number(localStorage.getItem("hict.ui.layers.height")) || 236)); } catch {}

watch(() => stack.layers.length, (count) => {
  if (count) stack.enabled = true;
}, { immediate: true });

function openPanel() { list.value?.focus(); }
defineExpose({ openPanel, toggleAdd: () => toggleAdd() });

async function toggleAdd() {
  addOpen.value = !addOpen.value;
  if (!addOpen.value) return;
  try {
    results.value = await api.value.listDotplotResults();
  } catch { results.value = []; }
}
function chooseFile(kind: typeof picker.value) { picker.value = kind; addOpen.value = false; }
function acceptFile(name: string) {
  const path = name.toLowerCase();
  if (picker.value === "processed") return path.endsWith(".hict.hdf5");
  return picker.value === "dotplot" ? path.endsWith(".hict.hdf5") : /\.(hict\.hdf5|mcool|cool)$/.test(path);
}
function picked(path: string) {
  picker.value = null;
  if (/\.m?cool$/i.test(path)) convertFile.value = path;
  else void attach(path);
}
function converted(path: string) { convertFile.value = null; void attach(path); }
function generate(kind: string) {
  addOpen.value = false;
  window.dispatchEvent(new CustomEvent("hict:layers-generate", { detail: kind }));
}
function compare() {
  addOpen.value = false;
  comparisonOpen.value = true;
}
async function comparisonAdded(id: string) {
  comparisonOpen.value = false;
  await props.manager.viewAndLayersManager.refreshRegisteredLayers();
  select(id);
}
async function addResult(id: string) {
  addOpen.value = false;
  try { await applyDotplotResult(props.manager, await api.value.showDotplotResult(id, true)); }
  catch (error) { reportFailure("Add dotplot layer", error); }
}
function select(id: string) {
  stack.select(id);
  emit("select");
  void props.manager.viewAndLayersManager.selectDataLayer(id).catch(error => reportFailure("Select layer", error));
}
function show(layer: DataLayer) { stack.update(layer.id, { visible: !layer.visible }); }
function cancelOpening() { openingToken++; opening.value = ""; }

async function attach(path: string, previous?: DataLayer, index = Math.max(0, selectedIndex.value)) {
  if (opening.value) return;
  const token = ++openingToken;
  const prior = stack.layers.map(layer => layer.id);
  opening.value = previous?.displayName ?? path.split(/[\\/]/).at(-1) ?? path;
  try {
    const { source } = await api.value.manageSources({
      path: "/sources/attach",
      options: { path, half: previous?.half ?? "LOWER", displayName: previous?.displayName },
    });
    if (!source) throw new Error("The layer could not be opened.");
    if (openingToken !== token) {
      await api.value.manageSources({ path: "/sources/detach", options: { id: source.id } });
      return;
    }
    await props.manager.viewAndLayersManager.refreshRegisteredLayers();
    if (previous) stack.update(source.id, previous);
    if (prior.length === 1 && source.kind === "HIC" && stack.assembly?.half === "FULL") {
      const id = stack.assembly.id;
      await api.value.manageSources({ path: "/sources/update", options: { id, half: "UPPER" } });
      stack.update(id, { half: "UPPER" });
    }
    prior.splice(index, 0, source.id);
    stack.reorder(prior);
    if (!previous && source.kind === "MODDOTPLOT" && source.compatibility?.sharedReference !== false) {
      const palette = new SimpleLinearGradient(new ColorTranslator("#44015400"), new ColorTranslator("#fde725"),
        80, 100, 1, undefined, undefined, "viridis");
      try {
        await props.manager.viewAndLayersManager.setLayerVisualization(source.id,
          new VisualizationOptions(0, 0, false, false, false, palette));
      } catch (error) { reportFailure("Apply layer palette", error); }
    }
    select(source.id);
    if (!previous && source.kind === "HIC" && source.compatibility?.sharedReference !== false) void fitNewContactLayer(source.id);
    return source;
  } catch (error) { reportFailure("Add layer", error); }
  finally { if (token === openingToken) opening.value = ""; }
}

async function fitNewContactLayer(id: string) {
  const manager = props.manager.viewAndLayersManager;
  const map = props.manager.getMap();
  await new Promise<void>(resolve => {
    const finish = () => {
      window.clearTimeout(timeout);
      map.un("rendercomplete", finish);
      resolve();
    };
    const timeout = window.setTimeout(finish, 3000);
    map.on("rendercomplete", finish);
    map.render();
  });
  if (!stack.layers.some(layer => layer.id === id)) return;
  const range = manager.getLayerVisibleSignalRange(id);
  if (!range || range.max <= range.min) return;
  const previous = stack.visualization[id];
  if (!previous) return;
  const palette = new SimpleLinearGradient(new ColorTranslator("#ffffff00"), new ColorTranslator("#2563eb"),
    range.min, range.max);
  try {
    await manager.setLayerVisualization(id,
      new VisualizationOptions(previous.preLogBase, previous.postLogBase, previous.applyCoolerWeights,
        previous.resolutionScaling, previous.resolutionLinearScaling, palette));
  } catch (error) { console.warn("Could not fit layer levels", error); }
}

async function duplicate() {
  const layer = stack.selected;
  if (!layer?.path) return;
  const options = stack.visualization[layer.id];
  const added = await attach(layer.path, layer);
  if (added && options) await props.manager.viewAndLayersManager.setLayerVisualization(added.id, options);
}
function move(delta: number) {
  const ids = stack.layers.map(layer => layer.id);
  const index = selectedIndex.value;
  const target = index + delta;
  if (index < 0 || target < 0 || target >= ids.length) return;
  [ids[index], ids[target]] = [ids[target], ids[index]];
  stack.reorder(ids);
}
function startDrag(id: string, event: DragEvent) {
  dragging.value = id;
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", id);
  }
}
function clearDrag() { dragging.value = undefined; dropTarget.value = undefined; }
function drop(target: string) {
  const id = dragging.value;
  clearDrag();
  if (!id || id === target) return;
  const ids = stack.layers.map(layer => layer.id);
  const index = ids.indexOf(target);
  ids.splice(ids.indexOf(id), 1);
  ids.splice(index, 0, id);
  stack.reorder(ids);
}
function openActions(layer: DataLayer, event: MouseEvent) {
  stack.select(layer.id);
  contextActions.value = { x: Math.min(event.clientX, window.innerWidth - 215), y: Math.min(event.clientY, window.innerHeight - 200) };
}
async function nameClick(layer: DataLayer) {
  if (stack.selectedId !== layer.id) { select(layer.id); return; }
  renaming.value = layer.id;
  newName.value = layer.displayName;
  await nextTick();
  renameInputs.value[0]?.select();
}
async function finishRename() {
  const id = renaming.value, displayName = newName.value.trim();
  renaming.value = null;
  if (!id || !displayName) return;
  try {
    await api.value.manageSources({ path: "/sources/update", options: { id, displayName } });
    await props.manager.viewAndLayersManager.refreshRegisteredLayers();
  } catch (error) { reportFailure("Rename layer", error); }
}
function properties(layer: DataLayer) { editor.value = { ...layer }; }
function preview(value: DataLayer) { stack.update(value.id, value); }
function cancelProperties() {
  if (editor.value) stack.update(editor.value.id, editor.value);
  editor.value = undefined;
}
async function saveProperties(value: DataLayer, assembly: boolean) {
  try {
    await api.value.manageSources({ path: "/sources/update", options: {
      id: value.id, displayName: value.displayName, half: value.half,
    }});
    if (assembly && !value.assembly) {
      await api.value.manageSources({ path: "/sources/set_assembly", options: { id: value.id } });
      window.dispatchEvent(new Event("hict:layers-assembly-changed"));
    }
    await props.manager.viewAndLayersManager.refreshRegisteredLayers();
    editor.value = undefined;
  } catch (error) { reportFailure("Layer properties", error); }
}
function removeFromProperties() {
  const layer = editor.value;
  cancelProperties();
  if (layer) void remove(layer);
}
function removeSelected() { if (stack.selected) void remove(stack.selected); }
function deleteFromList(event: KeyboardEvent) {
  if ((event.target as HTMLElement).matches("input,textarea,select,[contenteditable]")) return;
  event.preventDefault();
  removeSelected();
}
async function remove(layer: DataLayer) {
  if (layer.assembly) return;
  const index = stack.layers.findIndex(row => row.id === layer.id);
  const options = stack.visualization[layer.id];
  try {
    const response = await api.value.manageSources({ path: "/sources/detach", options: { id: layer.id } });
    if (response.sources) stack.setSources(response.sources);
    toast.info(`Removed “${layer.displayName}”. The file is kept.`, {
      duration: 10000, action: { label: "Undo", onClick: async () => {
        if (layer.path) {
          const added = await attach(layer.path, layer, index);
          if (added && options) await props.manager.viewAndLayersManager.setLayerVisualization(added.id, options);
        } else if (layer.comparison) {
          const { source } = await api.value.manageSources({ path: "/sources/attach_comparison", options: layer.comparison });
          if (!source) return;
          const ids = stack.layers.map(row => row.id);
          await props.manager.viewAndLayersManager.refreshRegisteredLayers();
          stack.update(source.id, layer);
          ids.splice(index, 0, source.id);
          stack.reorder(ids);
          select(source.id);
        }
      }},
    });
  } catch (error) { reportFailure("Remove layer", error); }
}
function subline(layer: DataLayer) {
  if (!layer.visible) return "Hidden · no tiles are loaded";
  return [layerKind(layer), layer.capabilities?.approximation ? "Estimated" : null,
    layer.assembly ? "assembly" : null, layerPlacement(layer.half),
    layer.opacity === 1 ? null : `${Math.round(layer.opacity * 100)}%`, stack.visualization[layer.id] && !layer.assembly ? "own colours" : null]
    .filter(Boolean).join(" · ");
}
function sourceTitle(layer: DataLayer) {
  const approximation = layer.capabilities?.approximation;
  return approximation
    ? `${layer.displayName}\n${approximation.description}\nMethod: ${approximation.method}`
    : layer.displayName;
}
function thumbnail(layer: SourceLayerResponse) {
  const color = layerSwatch(layer);
  if (layer.half === "UPPER") return `linear-gradient(135deg,${color} 50%,#fff 50%)`;
  if (layer.half === "LOWER") return `linear-gradient(135deg,#fff 50%,${color} 50%)`;
  return color;
}
function startResize(event: PointerEvent) {
  const element = event.currentTarget as HTMLElement;
  const start = event.clientY, initial = list.value?.clientHeight || height.value;
  element.setPointerCapture(event.pointerId);
  const move = (pointer: PointerEvent) => {
    height.value = Math.min(560, Math.max(88, initial + pointer.clientY - start));
  };
  const end = () => {
    element.removeEventListener("pointermove", move);
    try { localStorage.setItem("hict.ui.layers.height", String(height.value)); } catch {}
  };
  element.addEventListener("pointermove", move);
  element.addEventListener("lostpointercapture", end, { once: true });
}
function keyboard(event: KeyboardEvent) {
  const target = event.target as HTMLElement;
  if (!event.altKey || target?.matches("input,textarea,select,[contenteditable]")) return;
  if (/^Digit[0-9]$/.test(event.code)) {
    const index = Number(event.code.at(-1));
    const layer = stack.layers[index - 1];
    if (index === 0) emit("toggleBorderVisibility");
    else if (layer && !layer.error) show(layer);
    else return;
  } else if (event.code === "ArrowUp" || event.code === "ArrowDown") {
    const delta = event.code === "ArrowUp" ? -1 : 1;
    if (event.shiftKey) move(delta);
    else {
      const layer = stack.layers[selectedIndex.value + delta];
      if (layer) select(layer.id);
    }
  } else return;
  event.preventDefault();
}
function outside(event: PointerEvent) {
  if (root.value && !root.value.contains(event.target as Node)) addOpen.value = false;
  if (!(event.target as HTMLElement)?.closest(".layer-context")) contextActions.value = undefined;
}
function addFromFileMenu(event: Event) {
  const action = (event as CustomEvent<string>).detail;
  if (action === "contact" || action === "processed" || action === "dotplot") chooseFile(action);
  else if (action === "comparison") compare();
  else if (action === "generate-dotplot") generate("dotplot");
  else if (action === "generate-moddotplot") generate("moddotplot");
  else if (action) addResult(action);
}
onMounted(() => {
  window.addEventListener("keydown", keyboard);
  window.addEventListener("hict:file-add-layer", addFromFileMenu);
  window.addEventListener("pointerdown", outside);
});
onUnmounted(() => {
  window.removeEventListener("keydown", keyboard);
  window.removeEventListener("hict:file-add-layer", addFromFileMenu);
  window.removeEventListener("pointerdown", outside);
});
</script>

<style scoped>
.hict-layers{border-bottom:1px solid #d0d5dd;background:#fcfcfd;display:flex;flex-direction:column}
.hict-layers-head{display:flex;align-items:center;gap:8px;padding:9px 12px 6px}
.hict-layers-head b{font-size:13px;color:#344054}
.hict-layers-head .count{font-size:12px;color:#667085}
.hict-layers-head .add{margin-left:auto;border:1px solid var(--hict-primary);color:var(--hict-primary);background:#fff;border-radius:6px;font-size:12.5px;padding:2px 9px;display:inline-flex;gap:4px;align-items:center}
.hict-layer-list{display:flex;flex-direction:column;max-height:236px;overflow:auto;padding:0 6px}
.hict-layer{display:grid;grid-template-columns:14px 24px 30px 1fr 22px;align-items:center;gap:6px;height:44px;padding:0 6px;border-radius:6px;border:1px solid transparent;font-size:13px;color:#1d2939}
.hict-layer + .hict-layer{margin-top:2px}
.hict-layer .grip{color:#98a2b3;font-size:12px;cursor:grab}
.hict-layer .eye{border:0;background:none;color:#344054;font-size:15px;padding:0;width:24px;height:24px;border-radius:4px}
.hict-layer .eye.off{color:#98a2b3}
.hict-layer .thumb{width:30px;height:30px;border-radius:4px;border:1px solid #d0d5dd;position:relative;overflow:hidden;background:#fff}
.hict-layer .thumb .pl{position:absolute;right:1px;bottom:1px;font-size:9px;line-height:1;background:#fff;border-radius:2px;padding:1px;color:#344054}
.hict-layer .nm{min-width:0;display:flex;flex-direction:column;line-height:1.2}
.hict-layer .nm b{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hict-layer .nm span{font-size:11.5px;color:#667085;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hict-layer .x{border:0;background:none;color:#667085;font-size:13px;width:22px;height:22px;border-radius:4px;padding:0}
.hict-layer .x[disabled]{color:#d0d5dd}
.hict-layer:hover{background:#f2f4f7}
.hict-layer.sel{background:var(--hict-primary-soft);border-color:#b2ccff}
.hict-layer.layer-hidden .nm b,.hict-layer.layer-hidden .thumb{opacity:.45}
.hict-layer .anchor{color:var(--hict-primary);font-size:11px;margin-left:3px}
.hict-layer.group .nm b{font-weight:600;color:#344054}
.hict-layers-tools{display:flex;gap:2px;padding:5px 8px 7px;border-top:1px solid #eaecf0;margin-top:4px}
.hict-layers-tools button{border:0;background:none;width:30px;height:26px;border-radius:5px;color:#344054;font-size:14px}
.hict-layers-tools button:hover{background:#eaecf0}
.hict-layers-tools button[disabled]{color:#d0d5dd}
.hict-layers-tools .sp{flex:1}
.hict-layers-head { position: relative; }
.layer-menu { top: 100%; right: 8px; z-index: 20; }
.layer-context { position: fixed; z-index: 1040; }
.hict-layer { flex: 0 0 44px; cursor: pointer; }
.hict-layer .thumb.group-thumb { display:grid; place-items:center; color:#475467; }
.hict-layer.err .nm span { color: #b42318; }
.hict-layer.dragging { opacity: .65; }
.hict-layer.drop-target { border-top-color: var(--hict-primary); }
.resize-layers { height: 5px; min-height:5px; cursor: row-resize; touch-action: none; }
.resize-layers:hover { background: #d0d5dd; }
.layer-performance { padding: 3px 12px; font-size: 12px; }
.details { color: inherit; padding: 0; background: none; border: 0; text-decoration: underline; }
.nm input { max-width: 100%; font-size: 12px; }
</style>
