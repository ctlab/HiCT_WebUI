<template>
  <div class="deferred-visualization" role="status">
    <template v-if="computing">
      Computing… (you can keep working)
      <button v-if="cancellable" type="button" class="btn btn-sm btn-link" @click="emit('cancel')">Cancel</button>
    </template>
    <template v-else>
      This takes a while to compute. Click Apply to start.
      <button type="button" class="btn btn-sm btn-primary" :disabled="disabled" @click="emit('apply')">Apply</button>
      <button type="button" class="btn btn-sm btn-link" @click="emit('revert')">Revert</button>
    </template>
  </div>
</template>

<script setup lang="ts">
defineProps<{ computing?: boolean; cancellable?: boolean; disabled?: boolean }>();
const emit = defineEmits<{ apply: []; revert: []; cancel: [] }>();
</script>

<style scoped>
.deferred-visualization {
  padding: .45rem .6rem;
  border: 1px solid #f4c64e;
  border-radius: .4rem;
  background: #fff6d9;
  color: #5c4300;
}
</style>
