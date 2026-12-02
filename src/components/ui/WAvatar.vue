<script setup>
const props = defineProps({
  label: { type: String, default: "?" },
  size: { type: String, default: "sm" },
  shape: { type: String, default: "circle" },
})

const sizeMap = {
  sm: "w-6 h-6 text-[9px]",
  md: "w-8 h-8 text-xs",
  lg: "w-10 h-10 text-sm",
}
</script>

<template>
  <div
    :class="[
      'flex items-center justify-center font-semibold bg-primary text-white flex-shrink-0',
      sizeMap[size] || sizeMap.sm,
      shape === 'circle' ? 'rounded-full' : 'rounded-lg'
    ]"
  >
    {{ label?.charAt(0)?.toUpperCase() || "?" }}
  </div>
</template>
