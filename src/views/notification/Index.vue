<script setup>
import { computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import WikuIcon from "@/components/WikuIcon.vue";

const route = useRoute();
const router = useRouter();

const tabs = [
  { name: "Notifikasi", routeName: "notification_list", icon: "bell" },
  { name: "Log Aktivitas", routeName: "notification_activity", icon: "history" },
];

const activeTab = computed(() =>
  tabs.some((t) => t.routeName === route.name) ? route.name : "notification_list"
);
</script>

<template>
  <div class="px-4 py-4">
    <div class="flex items-center gap-2 mb-1">
      <h1 class="text-base sm:text-lg font-semibold text-gray-900 dark:text-[#d4d4d4]">Notifikasi</h1>
    </div>
    <p class="text-[11px] sm:text-xs text-gray-400 dark:text-[#8e8e8e] mb-3">Pantau pemberitahuan dan aktivitas sistem Anda.</p>

    <div class="flex items-center gap-4 border-b border-gray-200 dark:border-[#2a2a2a] mb-2">
      <button
        v-for="tab in tabs"
        :key="tab.routeName"
        class="relative flex items-center gap-1.5 pb-2.5 text-xs font-medium transition-colors cursor-pointer bg-transparent border-0 px-0"
        :class="activeTab === tab.routeName ? 'text-primary' : 'text-gray-400 dark:text-[#8e8e8e] hover:text-gray-600 dark:hover:text-[#d4d4d4]'"
        @click="router.push({ name: tab.routeName })"
      >
        <WikuIcon :name="tab.icon" size="13" />
        <span>{{ tab.name }}</span>
        <span v-if="activeTab === tab.routeName" class="absolute left-0 right-0 -bottom-px h-0.5 bg-primary rounded-full" />
      </button>
    </div>

    <router-view v-slot="{ Component }">
      <component :is="Component" />
    </router-view>
  </div>
</template>
