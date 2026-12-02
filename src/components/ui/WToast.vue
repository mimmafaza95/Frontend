<script setup>
import { useToastStore } from "@/stores/toast"
import WikuIcon from "@/components/WikuIcon.vue"

const toast = useToastStore()

const icons = {
  success: "check-circle",
  error: "alert-circle",
  info: "info",
  warn: "alert-triangle",
}

const colors = {
  success: "border-green-500/30 bg-green-50/80 dark:bg-green-950/80 backdrop-blur-md text-green-800 dark:text-green-200",
  error: "border-red-500/30 bg-red-50/80 dark:bg-red-950/80 backdrop-blur-md text-red-800 dark:text-red-200",
  info: "border-blue-500/30 bg-blue-50/80 dark:bg-blue-950/80 backdrop-blur-md text-blue-800 dark:text-blue-200",
  warn: "border-yellow-500/30 bg-yellow-50/80 dark:bg-yellow-950/80 backdrop-blur-md text-yellow-800 dark:text-yellow-200",
}
</script>

<template>
  <div class="fixed top-4 right-4 z-[9999] flex flex-col gap-2 max-w-sm">
    <div
      v-for="t in toast.toasts"
      :key="t.id"
      :class="[
        'flex items-start gap-2.5 px-3.5 py-2.5 rounded-lg border shadow-lg text-xs transition-all duration-300',
        colors[t.severity] || 'border-gray-200 bg-white text-gray-800'
      ]"
    >
      <WikuIcon :name="icons[t.severity]" size="16" class="mt-0.5 shrink-0" />
      <div class="flex-1 min-w-0">
        <p class="font-semibold text-current">{{ t.summary }}</p>
        <p v-if="t.detail" class="opacity-80 mt-0.5">{{ t.detail }}</p>
      </div>
      <button @click="toast.remove(t.id)" class="text-current/50 hover:text-current ml-1">&times;</button>
    </div>
  </div>
</template>
