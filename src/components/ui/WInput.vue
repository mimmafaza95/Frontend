<script setup>
import { computed } from "vue"

const props = defineProps({
  modelValue: [String, Number],
  placeholder: String,
  type: { type: String, default: "text" },
  size: { type: String, default: "sm" },
  fluid: Boolean,
  disabled: Boolean,
})

const emit = defineEmits(["update:modelValue"])

const sizeClass = computed(() => ({
  sm: "px-2 py-1 text-[11px]",
  md: "px-3 py-2.5 text-sm",
  lg: "px-4 py-2 text-sm",
}[props.size] || "px-2 py-1 text-[11px]"))
</script>

<template>
  <input
    :type="type"
    :value="modelValue"
    :placeholder="placeholder"
    :disabled="disabled"
    :class="[
      'bg-white dark:bg-[#222] border border-gray-200 dark:border-[#333] text-gray-900 dark:text-gray-200 placeholder-gray-400 dark:placeholder-[#878787] rounded-lg outline-none focus:border-primary transition-colors',
      sizeClass,
      fluid ? 'w-full' : '',
      disabled ? 'opacity-50 cursor-not-allowed' : ''
    ]"
    @input="emit('update:modelValue', $event.target.value)"
  />
</template>
