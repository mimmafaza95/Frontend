<script setup>
import { computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import KeluhanTab from "./KeluhanTab.vue";
import WhatsappTab from "./WhatsappTab.vue";

const route = useRoute();
const router = useRouter();

const activeTab = computed(() => (route.name === "whatsapp_index" ? "whatsapp" : "keluhan"));

function setTab(t) {
  router.push(t === "whatsapp" ? "/whatsapp" : "/task/inbox");
}
</script>

<template>
  <div class="p-4 sm:p-4 space-y-3">
    <div class="flex items-center gap-2">
      <h1 class="text-sm font-semibold text-gray-800 dark:text-zinc-200">Kotak Masuk</h1>
      <div class="flex items-center gap-1 bg-gray-100 dark:bg-[#1e1e1e] border border-gray-200 dark:border-[#2a2a2a] rounded-lg p-0.5">
        <button
          @click="setTab('keluhan')"
          class="px-2.5 py-1 rounded text-xs transition-colors cursor-pointer"
          :class="activeTab === 'keluhan' ? 'bg-primary text-white' : 'text-gray-500 dark:text-zinc-400 hover:text-gray-700'"
        >
          Keluhan Pelanggan
        </button>
        <button
          @click="setTab('whatsapp')"
          class="px-2.5 py-1 rounded text-xs transition-colors cursor-pointer"
          :class="activeTab === 'whatsapp' ? 'bg-primary text-white' : 'text-gray-500 dark:text-zinc-400 hover:text-gray-700'"
        >
          WhatsApp
        </button>
      </div>
    </div>

    <KeluhanTab v-if="activeTab === 'keluhan'" />
    <WhatsappTab v-else />
  </div>
</template>
