<template>
  {{ citation.text }}<template v-if="citation.url">
    <a :href="citation.url" target="_blank" rel="noopener" @click="openDoi">
      {{ citation.url }}
    </a>
  </template>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { toast } from "vue-sonner";

const props = defineProps<{ value: string }>();
const citation = computed(() => {
  const match = /\s+(?:https:\/\/doi\.org\/|doi:\s*)(10\.\d{4,9}\/[A-Za-z0-9._/-]+?)\.?$/i.exec(props.value);
  return match
    ? { text: `${props.value.slice(0, match.index)} `, url: `https://doi.org/${match[1]}` }
    : { text: props.value };
});

function openDoi(event: MouseEvent): void {
  const url = citation.value.url;
  if (!url) return;
  const desktop = window as Window & {
    hictDesktop?: { openCitation?: (url: string) => Promise<unknown> };
    __TAURI__?: { core?: { invoke?: (command: string, data: { url: string }) => Promise<unknown> } };
  };
  const electron = desktop.hictDesktop?.openCitation;
  const invoke = desktop.__TAURI__?.core?.invoke;
  if (!electron && !invoke) return;
  event.preventDefault();
  void (electron ? electron(url) : invoke!("plugin:opener|open_url", { url }))
    .catch(() => toast.error("Could not open the citation in your browser."));
}
</script>
