<script setup>
import { useRouter, useRoute } from "vue-router";
import WikuIcon from "@/components/WikuIcon.vue";

const router = useRouter();
const route = useRoute();

const tabs = [
  { key: "/customer", label: "Pelanggan", icon: "users" },
  { key: "/customer/dashboard", label: "Dashboard", icon: "layout-dashboard" },
  { key: "/customer/config", label: "Konfigurasi Monitoring", icon: "bell" },
  { key: "/customer/register-form-config", label: "Form Pendaftaran", icon: "file-text" },
];
</script>

<template>
  <div class="h-full flex flex-col">
    <div class="flex items-center gap-0.5 px-4 pt-2 border-b border-gray-200 dark:border-[#262626] flex-shrink-0 overflow-x-auto">
      <button
        v-for="t in tabs"
        :key="t.key"
        @click="router.push(t.key)"
        class="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer border-0 bg-transparent"
        :class="route.path === t.key ? 'text-primary border-b-2 border-primary' : 'text-gray-500 dark:text-[#878787] hover:text-gray-700 dark:hover:text-zinc-300'"
      >
        <WikuIcon :name="t.icon" size="12" /> {{ t.label }}
      </button>
    </div>

    <div class="flex-1 min-h-0">
      <router-view />
    </div>
  </div>
</template>
