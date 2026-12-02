<script setup>
import { ref, watch } from "vue"

const props = defineProps({
  visible: Boolean,
  header: String,
  width: { type: String, default: "max-w-sm" },
  zIndexClass: { type: String, default: "z-[9995]" },
})

const emit = defineEmits(["update:visible"])

function close() {
  emit("update:visible", false)
}

watch(() => props.visible, (v) => {
  if (v) document.body.style.overflow = "hidden"
  else document.body.style.overflow = ""
})
</script>

<template>
  <Teleport to="body">
    <div v-if="visible" class="fixed inset-0 flex items-center justify-center p-3 sm:p-4" :class="zIndexClass">
      <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" />
      <div :class="['relative bg-white dark:bg-[#181818] rounded-lg shadow-xl border border-gray-200 dark:border-[#2a2a2a] w-full mx-3 max-h-[90vh] overflow-y-auto', width]">
        <div v-if="header" class="flex items-center justify-between px-3.5 py-2.5 border-b border-gray-100 dark:border-[#2a2a2a]">
          <h3 class="text-sm font-semibold text-gray-900 dark:text-white">{{ header }}</h3>
          <button @click="close" class="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">&times;</button>
        </div>
        <div class="px-3.5 py-3 text-xs text-gray-700 dark:text-gray-300">
          <slot />
        </div>
        <div v-if="$slots.footer" class="px-3.5 py-2.5 border-t border-gray-100 dark:border-[#2a2a2a]">
          <slot name="footer" />
        </div>
      </div>
    </div>
  </Teleport>
</template>
