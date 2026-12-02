<script setup>
defineProps({ block: Object });
</script>

<template>
  <div class="bg-white dark:bg-[#151515] border border-gray-200 dark:border-[#262626] rounded-lg overflow-hidden">
    <div v-if="block?.data?.title" class="px-3.5 py-2 border-b border-gray-100 dark:border-[#262626]">
      <span class="text-xs font-medium text-gray-700 dark:text-zinc-300">{{ block.data.title }}</span>
    </div>
    <iframe
      :src="block?.data?.url"
      :height="block?.data?.height || 400"
      class="w-full border-0"
      sandbox="allow-scripts allow-same-origin"
      loading="lazy"
    />
  </div>
</template>
