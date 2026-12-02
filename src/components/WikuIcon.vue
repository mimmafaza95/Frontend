<script setup>
import { computed } from 'vue'
import * as icons from '@lucide/vue'

const props = defineProps({
  name: { type: String, required: true },
  size: { type: [Number, String], default: 16 },
  color: { type: String, default: undefined }
})

const isBootstrap = computed(() => props.name.startsWith('bi-'))

const iconComponent = computed(() => {
  if (isBootstrap.value) return null
  const pascal = props.name
    .split('-')
    .map(s => s.charAt(0).toUpperCase() + s.slice(1))
    .join('')
  return icons[pascal] || icons.HelpCircle
})
</script>

<template>
  <i v-if="isBootstrap" :class="'bi ' + name" :style="{ fontSize: Number(size) + 'px', color: color }" />
  <component v-else :is="iconComponent" :size="Number(size)" :color="color" />
</template>
