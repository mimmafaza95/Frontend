<script setup>
import { ref } from "vue";
import WikuIcon from "@/components/WikuIcon.vue";
import TeamManagement from "./components/TeamManagement.vue";
import ContentSettings from "./components/ContentSettings.vue";
import GalleryManagement from "./components/GalleryManagement.vue";

const sections = [
  { key: "content", label: "Konten Teks", icon: "type" },
  { key: "tim", label: "Tim", icon: "users" },
  { key: "galeri", label: "Galeri", icon: "image" },
  { key: "menu", label: "Menu Navigasi", icon: "menu", disabled: true },
];

const active = ref("content");
</script>

<template>
  <div class="p-4">
    <div class="mb-4">
      <h1 class="text-base font-semibold text-gray-900 dark:text-white">Pengaturan Landing Page</h1>
      <p class="text-[11px] text-gray-500 dark:text-[#878787] mt-0.5">
        Kelola konten yang tampil di halaman depan (landing page) {{ "" }}
        <span class="font-medium">hanya untuk akun ISP</span>.
      </p>
    </div>

    <div class="flex flex-col sm:flex-row gap-4">
      <aside class="sm:w-48 flex-shrink-0">
        <nav class="flex sm:flex-col gap-1 overflow-x-auto sm:overflow-visible pb-1 sm:pb-0">
          <button
            v-for="s in sections"
            :key="s.key"
            :disabled="s.disabled"
            @click="!s.disabled && (active = s.key)"
            class="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer border-0 text-left"
            :class="
              s.disabled
                ? 'text-gray-400 dark:text-[#555] bg-transparent cursor-not-allowed'
                : active === s.key
                  ? 'bg-primary/10 text-primary'
                  : 'text-gray-600 dark:text-[#878787] hover:bg-gray-100 dark:hover:bg-[#222] bg-transparent'
            "
          >
            <WikuIcon :name="s.icon" size="13" />
            <span>{{ s.label }}</span>
            <span
              v-if="s.disabled"
              class="ml-auto text-[9px] font-semibold bg-gray-100 dark:bg-[#222] text-gray-400 dark:text-[#666] px-1.5 py-0.5 rounded"
            >
              Segera
            </span>
          </button>
        </nav>
      </aside>

      <div class="flex-1 min-w-0">
        <ContentSettings v-if="active === 'content'" />
        <TeamManagement v-else-if="active === 'tim'" />
        <GalleryManagement v-else-if="active === 'galeri'" />
        <div v-else class="border border-dashed border-gray-300 dark:border-[#333] rounded-xl p-10 text-center text-gray-400 dark:text-[#555] text-xs">
          Pengaturan ini akan segera tersedia.
        </div>
      </div>
    </div>
  </div>
</template>
