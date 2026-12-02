<script setup>
const props = defineProps({
  severity: { type: String, default: "primary" },
  variant: { type: String, default: "solid" },
  size: { type: String, default: "sm" },
  disabled: Boolean,
  loading: Boolean,
  rounded: Boolean,
})

const base = "inline-flex items-center justify-center gap-1.5 font-medium transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed border select-none"

const sizeMap = {
  sm: "px-2.5 py-1 text-[11px]",
  md: "px-3 py-1.5 text-xs",
  lg: "px-4 py-2 text-sm",
}

const severityMap = {
    primary: "bg-primary text-white hover:bg-primary-hover active:bg-primary-active border-transparent",
  secondary: "bg-gray-100 dark:bg-[#222] text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-[#333] border-gray-200 dark:border-[#333]",
  success: "bg-green-500 text-white hover:bg-green-600 border-transparent",
  danger: "text-red-500 hover:bg-red-500/10 dark:hover:bg-red-500/20 border-transparent",
  warning: "bg-yellow-500 text-white hover:bg-yellow-600 border-transparent",
  info: "bg-blue-500 text-white hover:bg-blue-600 border-transparent",
}

const textMap = {
  primary: "",
  secondary: "",
  success: "",
  danger: "!hover:bg-red-500/10",
  warning: "",
  info: "",
}
</script>

<template>
  <button
    :disabled="disabled || loading"
    :class="[
      base,
      sizeMap[size] || sizeMap.sm,
      variant === 'solid' ? severityMap[severity] : 'bg-transparent hover:bg-gray-100 dark:hover:bg-[#222] text-gray-700 dark:text-gray-300 border-transparent',
      rounded ? 'rounded-full' : 'rounded-md',
      severity === 'danger' && 'hover:bg-red-500/10 dark:hover:bg-red-500/20',
    ]"
  >
    <span v-if="loading" class="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin" />
    <slot />
  </button>
</template>
