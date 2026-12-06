<template>
  <div class="input-group">
    <input
      :id="inputId"
      class="form-control"
      type="text"
      readonly
      :aria-label="label"
      :aria-describedby="describedBy"
      :value="filename || emptyText"
    />
    <button
      ref="browseButton"
      type="button"
      class="btn btn-outline-secondary"
      :disabled="disabled"
      @click="$emit('browse')"
    >
      Browse…
    </button>
    <slot />
    <button
      v-if="filename"
      type="button"
      class="btn btn-outline-secondary"
      :aria-label="`Remove ${label}`"
      title="Don't use this file"
      :disabled="disabled"
      @click="removeFile"
    >
      <span aria-hidden="true">×</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";

defineProps<{
  label: string;
  emptyText: string;
  disabled?: boolean;
  inputId?: string;
  describedBy?: string;
}>();
defineEmits<{ browse: [] }>();
const filename = defineModel<string>({ required: true });
const browseButton = ref<HTMLButtonElement | null>(null);

function removeFile(): void {
  filename.value = "";
  browseButton.value?.focus();
}
</script>
