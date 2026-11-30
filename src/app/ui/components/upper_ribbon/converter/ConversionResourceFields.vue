<template>
  <div class="row g-2 mb-3">
    <div class="col-md-4">
      <label class="form-label" :for="`${idPrefix}-threads`">Threads</label>
      <input :id="`${idPrefix}-threads`" v-model.number="threads" type="number"
        class="form-control" min="1" max="2147483647" step="1" placeholder="Automatic" />
    </div>
    <div class="col-md-8">
      <label class="form-label" :for="`${idPrefix}-memory`">Memory limit for this conversion</label>
      <div class="input-group">
        <input :id="`${idPrefix}-memory`" v-model.number="memoryGiB" type="number"
          class="form-control" min="0.25" step="0.25"
          :placeholder="defaultMemoryBytes ? String(defaultMemoryBytes / 2 ** 30) : 'Launcher preset'" />
        <span class="input-group-text">GiB</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ConversionResourceInput } from "./conversionResources";

defineProps<{ idPrefix: string; defaultMemoryBytes?: number }>();
const threads = defineModel<ConversionResourceInput>("threads", { required: true });
const memoryGiB = defineModel<ConversionResourceInput>("memoryGib", { required: true });
</script>
