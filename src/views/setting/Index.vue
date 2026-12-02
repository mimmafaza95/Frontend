<script setup>
import { computed } from "vue";
import { useRouter, useRoute } from "vue-router";
import { useAuthStore } from "@/store/auth";
import WikuIcon from "@/components/WikuIcon.vue";

const router = useRouter();
const route = useRoute();
const auth = useAuthStore();

const tabs = [
  { key: "/setting", label: "Profil", icon: "user" },
  { key: "/setting/payment", label: "Pembayaran", icon: "credit-card", permission: "setting_view" },
  { key: "/setting/security", label: "Reset Password", icon: "lock" },
  { key: "/setting/billing", label: "Konfigurasi Penagihan", icon: "receipt", permission: "setting_view" },
  { key: "/setting/landing", label: "Landing Page", icon: "globe", ispOnly: true },
];

const visibleTabs = computed(() =>
  tabs.filter((t) => {
    if (t.ispOnly && !auth.isIsp) return false;
    return !t.permission || auth.hasPermission(t.permission);
  })
);
</script>

<template>
  <div class="h-full flex flex-col">
    <div class="flex items-center gap-0.5 px-4 pt-2 border-b border-gray-200 dark:border-[#262626] flex-shrink-0 overflow-x-auto">
      <button
        v-for="t in visibleTabs"
        :key="t.key"
        @click="router.push(t.key)"
        class="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer border-0 bg-transparent"
        :class="route.path === t.key ? 'text-primary border-b-2 border-primary' : 'text-gray-500 dark:text-[#878787] hover:text-gray-700 dark:hover:text-zinc-300'"
      >
        <WikuIcon :name="t.icon" size="12" /> {{ t.label }}
      </button>
    </div>

    <div class="flex-1 min-h-0 overflow-y-auto">
      <router-view />
    </div>
  </div>
</template>
