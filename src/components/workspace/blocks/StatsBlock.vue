<script setup>
import WikuIcon from "@/components/WikuIcon.vue";

defineProps({ block: Object });
</script>

<template>
  <div v-if="block?.data" class="flex items-center gap-3 bg-white dark:bg-[#151515] border border-gray-200 dark:border-[#262626] rounded-lg p-3.5">
    <div class="w-9 h-9 rounded-lg flex items-center justify-center shrink-0" :style="{ backgroundColor: (block.data.color || '#769cfb') + '20', color: block.data.color || '#769cfb' }">
      <WikuIcon :name="block.data.icon || 'bar-chart'" size="16" />
    </div>
    <div>
      <p class="text-lg font-bold text-gray-900 dark:text-white">{{ block.data.value }}</p>
      <p class="text-[10px] text-gray-500 dark:text-zinc-400">{{ block.data.title }}</p>
    </div>
  </div>
</template>
