<template>
  <span v-if="notice" class="track-search-notice" :class="[orientation, { 'manager-row': managerRow }]" :style="placement" :title="notice.detail">
    <i v-if="managerRow" class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i>
    <span>Assembly edited since this search<template v-if="notice.joinCount !== undefined">
      · {{ notice.joinCount }} {{ notice.joinCount === 1 ? "join" : "joins" }}</template><template v-if="managerRow && notice.joinCount !== undefined">. Hits next to a join are marked.</template><template v-else> · </template></span>
    <button type="button" :title="notice.detail" @pointerdown.stop @click.stop="searchOpen = true">
      Rerun search…
    </button>
  </span>
  <SequenceSearchModal v-if="searchOpen" :map-manager="mapManager" @dismissed="searchOpen = false" />
</template>

<script setup lang="ts">
import { defineAsyncComponent, ref, type CSSProperties } from "vue";
import type { ContactMapManager } from "@/app/core/mapmanagers/ContactMapManager";

defineProps<{
  mapManager?: ContactMapManager;
  notice?: { detail: string; joinCount?: number };
  orientation?: "horizontal" | "vertical";
  placement?: CSSProperties;
  managerRow?: boolean;
}>();
const searchOpen = ref(false);
const SequenceSearchModal = defineAsyncComponent(() => import("../upper_ribbon/SequenceSearchModal.vue"));
</script>

<style scoped>
.track-search-notice {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 0 3px;
  align-items: baseline;
  padding: 0 4px;
  border-radius: 3px;
  background: var(--bs-body-bg, white);
  color: var(--bs-body-color, #212529);
  font-size: 10px;
}
.track-search-notice.horizontal,
.track-search-notice.vertical {
  position: absolute;
  z-index: 10;
}
.track-search-notice.horizontal {
  left: 6px;
  max-width: calc(100% - 36px);
}
.track-search-notice.vertical {
  bottom: 6px;
  max-height: calc(100% - 32px);
  writing-mode: vertical-rl;
  transform: rotate(180deg);
}
.track-search-notice button {
  border: 0;
  background: none;
  padding: 0;
  color: var(--bs-link-color, #0d6efd);
  text-decoration: underline;
}
</style>
