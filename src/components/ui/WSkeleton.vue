<script setup>
const props = defineProps({
  width: { type: String, default: "100%" },
  height: { type: String, default: "16px" },
  rounded: { type: String, default: "rounded-md" },
})
</script>

<template>
  <div :class="['animate-pulse bg-gray-200 dark:bg-[#333]', rounded]" :style="{ width, height }" />
</template>
