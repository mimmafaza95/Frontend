<script setup>
import { computed } from "vue";

const props = defineProps({ block: Object });
const emit = defineEmits(["update"]);

const content = computed({
  get: () => props.block?.data?.content || "",
  set: (v) => emit("update", { data: { ...props.block.data, content: v } }),
});
</script>

<template>
  <div class="bg-white dark:bg-[#151515] border border-gray-200 dark:border-[#262626] rounded-lg p-3.5">
    <div class="flex items-center gap-1.5 mb-2">
      <span class="text-[10px] font-semibold text-gray-400 dark:text-zinc-500 uppercase tracking-wider">Catatan</span>
    </div>
    <textarea v-model="content" rows="5" placeholder="Tulis catatan di sini..." class="w-full text-xs bg-transparent border-0 outline-none resize-none text-gray-700 dark:text-zinc-300 placeholder-gray-400 dark:placeholder-[#666]" />
  </div>
</template>
