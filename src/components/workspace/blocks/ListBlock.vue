<script setup>
import WikuIcon from "@/components/WikuIcon.vue";

defineProps({ block: Object });
</script>

<template>
  <div class="bg-white dark:bg-[#151515] border border-gray-200 dark:border-[#262626] rounded-lg overflow-hidden">
    <div v-if="block?.data?.title" class="px-3.5 py-2 border-b border-gray-100 dark:border-[#262626] flex items-center gap-1.5">
      <WikuIcon name="list" size="12" class="text-gray-400" />
      <span class="text-xs font-medium text-gray-700 dark:text-zinc-300">{{ block.data.title }}</span>
    </div>
    <div class="overflow-x-auto">
      <table class="w-full border-collapse" v-if="block?.data?.headers && block?.data?.rows">
        <thead>
          <tr class="border-0">
            <th v-for="h in block.data.headers" :key="h" class="text-gray-500 dark:text-[#878787] font-normal text-[10px] px-3 py-1.5 border-b border-r border-gray-100 dark:border-[#262626] last:border-r-0 text-left bg-gray-50 dark:bg-[#1a1a1a]">{{ h }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, ri) in block.data.rows" :key="ri" class="border-0 hover:bg-gray-50 dark:hover:bg-[#1a1a1a]">
            <td v-for="(cell, ci) in row" :key="ci" class="text-[11px] text-gray-700 dark:text-zinc-300 px-3 py-1.5 border-b border-r border-gray-100 dark:border-[#262626] last:border-r-0">{{ cell }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
