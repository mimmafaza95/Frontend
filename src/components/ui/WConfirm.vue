<script setup>
import { useConfirmStore } from "@/stores/confirm"

const confirm = useConfirmStore()
</script>

<template>
  <Teleport to="body">
    <div v-if="confirm.state.visible" class="fixed inset-0 z-[9999] flex items-center justify-center">
      <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" />
      <div class="relative bg-white dark:bg-[#181818] rounded-lg shadow-xl border border-gray-200 dark:border-[#2a2a2a] w-full max-w-xs mx-3 p-4">
        <h3 class="text-sm font-semibold text-gray-900 dark:text-white mb-2">{{ confirm.state.title }}</h3>
        <p class="text-xs text-gray-600 dark:text-gray-400 mb-4 line-clamp-2 break-all">{{ confirm.state.message }}</p>
        <div class="flex justify-end gap-2">
          <button @click="confirm.reject" class="px-3 py-1.5 text-[11px] font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-[#222] rounded-md">{{ confirm.state.rejectLabel }}</button>
          <button @click="confirm.accept" class="px-3 py-1.5 text-[11px] font-medium bg-primary text-white hover:bg-primary-hover rounded-md">{{ confirm.state.acceptLabel }}</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
