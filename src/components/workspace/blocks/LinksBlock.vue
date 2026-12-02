<script setup>
import { useRouter } from "vue-router";
import WikuIcon from "@/components/WikuIcon.vue";

defineProps({ block: Object });
const router = useRouter();
</script>

<template>
  <div class="bg-white dark:bg-[#151515] border border-gray-200 dark:border-[#262626] rounded-lg p-3.5">
    <div class="flex items-center gap-1.5 mb-2.5">
      <span class="text-[10px] font-semibold text-gray-400 dark:text-zinc-500 uppercase tracking-wider">Shortcut</span>
    </div>
    <div class="flex flex-wrap gap-1.5">
      <button
        v-for="link in block?.data?.links || []"
        :key="link.label"
        @click="router.push(link.url)"
        class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer"
        :style="{ borderColor: (link.color || '#769cfb') + '40', color: link.color || '#769cfb', backgroundColor: (link.color || '#769cfb') + '08' }"
      >
        <WikuIcon :name="link.icon || 'link'" size="12" />
        {{ link.label }}
      </button>
    </div>
  </div>
</template>
