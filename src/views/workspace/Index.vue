<script setup>
import { ref, computed, onMounted } from "vue";
import { useRouter } from "vue-router";
import WikuIcon from "@/components/WikuIcon.vue";
import { useCustomPagesStore } from "@/store/modules/customPages";
import { useToastStore } from "@/stores/toast";

const router = useRouter();
const store = useCustomPagesStore();
const toast = useToastStore();

const showCreate = ref(false);
const newName = ref("");
const newIcon = ref("layout-grid");
const newColor = ref("#769cfb");

const allPages = computed(() => store.getAll());

const iconOptions = [
  "file-text", "layout-grid", "activity", "bar-chart", "trending-up", "pie-chart",
  "users", "user-plus", "user-check", "user-cog", "building-2", "home", "warehouse",
  "map-pin", "map", "globe", "navigation", "compass",
  "server", "router", "wifi", "signal", "radio", "cable",
  "hard-drive", "monitor", "smartphone", "zap", "power", "cpu",
  "package", "archive", "layers", "git-branch", "box",
  "circle", "square", "diamond", "triangle", "hexagon",
  "flag", "star", "heart", "shield", "shield-check",
  "bell", "clock", "calendar", "watch", "alarm-clock",
  "credit-card", "dollar-sign", "receipt", "calculator", "percent",
  "book-open", "clipboard-list", "list-checks", "columns", "table",
  "search", "eye", "lock", "key", "settings", "cog", "wrench", "tool",
  "pencil", "palette", "brush", "trash-2",
  "folder", "folder-open", "database", "cloud", "download", "upload",
  "link", "send", "mail", "message-circle", "message-square",
  "phone", "headphones", "video", "image", "camera",
  "check-circle", "x-circle", "plus-circle", "help-circle", "info",
  "alert-triangle", "alert-circle", "target", "crosshair",
  "arrow-up-down", "arrow-left-right", "maximize", "minimize",
  "sun", "moon", "thermometer", "gauge",
  "trophy", "award", "badge-check", "gift", "coffee",
  "panel-left", "panel-right", "sidebar", "columns-2", "grid-2x2",
];

const colorOptions = ["#769cfb", "#22c55e", "#f59e0b", "#ef4444", "#a855f7", "#06b6d4", "#ec4899", "#84cc16"];

function openPage(slug) {
  router.push(`/workspace/${slug}`);
}

function createPage() {
  const name = newName.value.trim();
  if (!name) return;
  const page = store.create({ name, icon: newIcon.value, color: newColor.value });
  if (!page) {
    toast.error("Gagal", "Nama halaman sudah digunakan");
    return;
  }
  showCreate.value = false;
  newName.value = "";
  toast.success("Berhasil", `Halaman "${name}" berhasil dibuat`);
  router.push(`/workspace/${page.slug}`);
}
</script>

<template>
  <div class="h-full flex flex-col">
    <div class="h-10 flex items-center justify-between px-4 border-b border-gray-200 dark:border-[#262626] flex-shrink-0">
      <div class="flex items-center gap-2">
        <div class="flex items-center gap-1.5 text-[10px] text-gray-500 dark:text-[#878787]">
          <WikuIcon name="layout-grid" size="13" color="#a855f7" />
          <span class="font-semibold text-gray-700 dark:text-zinc-300">Workspace</span>
        </div>
      </div>
      <div class="flex overflow-hidden rounded bg-primary text-white cursor-pointer">
        <span @click="showCreate = true" class="px-2.5 py-1 text-[11px] font-medium border-r border-primary-dark flex items-center gap-1 hover:bg-primary-hover transition-colors">
          <WikuIcon name="plus" size="11" /> Buat Halaman
        </span>
        <span @click="showCreate = true" class="px-1.5 py-1 hover:bg-primary-hover transition-colors"><WikuIcon name="chevron-down" size="11" /></span>
      </div>
    </div>

    <div class="flex-1 overflow-auto p-4">
      <div v-if="allPages.length === 0" class="flex items-center justify-center py-20 text-[11px] text-gray-400 dark:text-[#878787]">
        <div class="text-center">
          <WikuIcon name="layout-grid" size="40" class="mx-auto mb-3 text-gray-300 dark:text-[#555]" />
          <p class="text-sm font-medium text-gray-600 dark:text-zinc-400 mb-1">Belum ada halaman workspace</p>
          <p class="text-[11px] mb-4">Buat halaman kustom sesuai kebutuhan ISP Anda</p>
          <button @click="showCreate = true" class="px-3 py-1.5 rounded-lg text-xs font-medium bg-primary text-white hover:bg-primary-hover transition-colors cursor-pointer border-0">
            Buat Halaman Pertama
          </button>
        </div>
      </div>

      <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        <button
          v-for="page in allPages" :key="page.slug"
          @click="openPage(page.slug)"
          class="bg-white dark:bg-[#151515] border border-gray-200 dark:border-[#262626] rounded-lg p-4 text-left hover:shadow-md dark:hover:shadow-[#111] transition-all cursor-pointer group"
        >
          <div class="flex items-center gap-2.5 mb-3">
            <div class="w-9 h-9 rounded-lg flex items-center justify-center text-white text-sm" :style="{ backgroundColor: page.color }">
              <WikuIcon :name="page.icon || 'file-text'" size="15" />
            </div>
            <div class="min-w-0">
              <p class="text-xs font-semibold text-gray-900 dark:text-white truncate">{{ page.name }}</p>
              <p class="text-[10px] text-gray-400 dark:text-zinc-500">{{ page.blocks?.length || 0 }} blok</p>
            </div>
          </div>
          <div class="flex gap-1 flex-wrap">
            <span v-for="block in (page.blocks || []).slice(0, 3)" :key="block.id" class="px-1.5 py-0.5 rounded text-[9px] font-medium bg-gray-100 dark:bg-[#222] text-gray-500 dark:text-zinc-400 capitalize">{{ block.type }}</span>
            <span v-if="(page.blocks || []).length > 3" class="px-1.5 py-0.5 rounded text-[9px] font-medium bg-gray-100 dark:bg-[#222] text-gray-400">+{{ page.blocks.length - 3 }}</span>
          </div>
        </button>
      </div>
    </div>

    <!-- Create Page Dialog -->
    <Teleport to="body">
      <div v-if="showCreate" class="fixed inset-0 z-[9995] flex items-start justify-center pt-[20vh]">
        <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" />
        <div class="relative bg-white dark:bg-[#181818] rounded-lg shadow-xl border border-gray-200 dark:border-[#2a2a2a] w-full max-w-sm mx-3">
          <div class="flex items-center justify-between px-3.5 py-2.5 border-b border-gray-100 dark:border-[#2a2a2a]">
            <h3 class="text-sm font-semibold text-gray-900 dark:text-white">Buat Halaman Baru</h3>
            <button @click="showCreate = false" class="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 cursor-pointer border-0 bg-transparent p-1">&times;</button>
          </div>
          <div class="px-3.5 py-3 space-y-3">
            <div class="space-y-1">
              <label class="text-xs font-medium text-gray-700 dark:text-zinc-300">Nama Halaman</label>
              <input v-model="newName" @keyup.enter="createPage" placeholder="Contoh: Monitoring Jaringan" class="w-full px-2.5 py-1.5 text-xs border border-gray-300 dark:border-[#444] rounded-lg bg-white dark:bg-[#222] text-gray-900 dark:text-zinc-200 placeholder-gray-400 dark:placeholder-[#666] focus:outline-none focus:ring-1 focus:ring-primary" />
            </div>
            <div class="space-y-1">
              <label class="text-xs font-medium text-gray-700 dark:text-zinc-300">Ikon</label>
              <div class="flex gap-1 flex-wrap max-h-36 overflow-y-auto">
                <button v-for="ico in iconOptions" :key="ico" @click="newIcon = ico" class="w-7 h-7 rounded flex items-center justify-center transition-colors cursor-pointer border" :class="newIcon === ico ? 'bg-primary text-white border-primary' : 'bg-gray-50 dark:bg-[#222] text-gray-500 dark:text-zinc-400 border-gray-200 dark:border-[#444] hover:border-primary'">
                  <WikuIcon :name="ico" size="12" />
                </button>
              </div>
            </div>
            <div class="space-y-1">
              <label class="text-xs font-medium text-gray-700 dark:text-zinc-300">Warna</label>
              <div class="flex gap-1.5 flex-wrap">
                <button v-for="col in colorOptions" :key="col" @click="newColor = col" class="w-6 h-6 rounded-full transition-transform border-2" :class="newColor === col ? 'scale-125 border-white shadow-md' : 'border-transparent'" :style="{ backgroundColor: col }"></button>
              </div>
            </div>
          </div>
          <div class="flex justify-end gap-2 px-3.5 py-2.5 border-t border-gray-100 dark:border-[#2a2a2a]">
            <button @click="showCreate = false" class="px-3 py-1.5 rounded-lg text-xs font-medium text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">Batal</button>
            <button @click="createPage" :disabled="!newName.trim()" class="px-4 py-1.5 rounded-lg text-xs font-medium text-white bg-primary hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer border-0">Buat</button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
