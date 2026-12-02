<script setup>
const props = defineProps({
  value: String,
  severity: { type: String, default: "secondary" },
})

const colors = {
  success: "bg-green-500/10 text-green-400 border-green-500/30",
  danger: "bg-red-500/10 text-red-400 border-red-500/30",
  info: "bg-blue-500/10 text-blue-400 border-blue-500/30",
  warn: "bg-yellow-500/10 text-yellow-400 border-yellow-500/30",
  secondary: "bg-gray-100 dark:bg-[#222] text-gray-600 dark:text-gray-400 border-gray-200 dark:border-[#333]",
}
</script>

<template>
  <span :class="['inline-flex items-center px-1.5 py-0.5 text-[10px] font-medium rounded border', colors[severity] || colors.secondary]">
    {{ value }}
  </span>
</template>
