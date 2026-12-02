<script setup>
import { ref, computed, onMounted } from "vue";
import ApiService from "@/service/ApiService";
import { diffForHumans } from "@/service/Helper";
import WikuIcon from "@/components/WikuIcon.vue";

const loading = ref(true);
const logs = ref([]);
const totalRows = ref(0);
const page = ref(1);
const pageSize = 10;

const totalPages = computed(() => Math.max(1, Math.ceil(totalRows.value / pageSize)));

const severityIcon = {
  success: "check-circle-2",
  error: "x-circle",
  danger: "x-circle",
  warning: "alert-triangle",
  info: "info",
};

const severityColor = {
  success: "text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10 dark:text-emerald-400",
  error: "text-rose-600 bg-rose-50 dark:bg-rose-500/10 dark:text-rose-400",
  danger: "text-rose-600 bg-rose-50 dark:bg-rose-500/10 dark:text-rose-400",
  warning: "text-amber-600 bg-amber-50 dark:bg-amber-500/10 dark:text-amber-400",
  info: "text-primary bg-primary/10",
};

function iconOf(item) {
  return severityIcon[item.severity] || item.icon || "info";
}

function colorOf(item) {
  return severityColor[item.severity] || severityColor.info;
}

function stripHtml(html) {
  return (html || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

function plainTitle(title) {
  return stripHtml(title);
}

async function fetchLogs() {
  loading.value = true;
  try {
    const res = await ApiService.query("isp/log_activity/list", { params: { page: page.value, pageSize } });
    if (res.data?.success && res.data.data) {
      logs.value = res.data.data.rows || [];
      totalRows.value = res.data.data.count || 0;
    }
  } catch {
    logs.value = [];
    totalRows.value = 0;
  } finally {
    loading.value = false;
  }
}

function goPage(p) {
  if (p < 1 || p > totalPages.value || p === page.value) return;
  page.value = p;
  fetchLogs();
}

onMounted(fetchLogs);
</script>

<template>
  <div>
    <div v-if="loading" class="pt-4">
      <div v-for="i in 6" :key="i" class="flex items-center gap-3 py-3">
        <div class="w-8 h-8 rounded-full bg-gray-100 dark:bg-[#222] animate-pulse flex-shrink-0" />
        <div class="flex-1 space-y-1.5">
          <div class="h-2.5 w-1/3 rounded bg-gray-100 dark:bg-[#222] animate-pulse" />
          <div class="h-2 w-3/5 rounded bg-gray-100 dark:bg-[#222] animate-pulse" />
        </div>
      </div>
    </div>

    <div v-else-if="logs.length > 0">
      <div class="relative pt-4 pl-1">
        <div class="absolute left-[17px] top-6 bottom-2 w-px bg-gray-200 dark:bg-[#2a2a2a]" />
        <div
          v-for="(item, i) in logs"
          :key="item.id || i"
          class="relative flex items-start gap-3 pb-5 last:pb-1"
        >
          <div class="relative z-10 w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center ring-4 ring-white dark:ring-[#111111]" :class="colorOf(item)">
            <WikuIcon :name="iconOf(item)" size="14" />
          </div>
          <div class="flex-1 min-w-0 pt-0.5">
            <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <p class="text-xs font-semibold text-gray-800 dark:text-[#d4d4d4] leading-snug">{{ plainTitle(item.title) }}</p>
              <span class="text-[10px] text-gray-400 dark:text-[#666] flex-shrink-0">{{ diffForHumans(item.createdAt) }}</span>
            </div>
            <p v-if="stripHtml(item.message)" class="mt-0.5 text-[11px] leading-relaxed text-gray-500 dark:text-[#8e8e8e] line-clamp-2">{{ stripHtml(item.message) }}</p>
          </div>
        </div>
      </div>

      <div v-if="totalPages > 1" class="flex flex-wrap items-center justify-between gap-2 mt-2 pt-3 border-t border-gray-100 dark:border-[#2a2a2a]">
        <span class="text-[11px] text-gray-400 dark:text-[#8e8e8e]">Halaman {{ page }} dari {{ totalPages }} · {{ totalRows }} aktivitas</span>
        <div class="flex items-center gap-1">
          <button class="px-2 py-1 rounded text-xs hover:bg-gray-100 dark:hover:bg-[#222] disabled:opacity-30 disabled:cursor-not-allowed bg-transparent border-0 cursor-pointer text-gray-600 dark:text-[#a3a3a3]" :disabled="page === 1" @click="goPage(page - 1)">&lsaquo;</button>
          <button
            v-for="p in totalPages"
            :key="p"
            class="px-2 py-1 rounded min-w-[24px] text-center text-xs border-0 cursor-pointer"
            :class="p === page ? 'bg-primary text-white' : 'text-gray-600 dark:text-[#a3a3a3] hover:bg-gray-100 dark:hover:bg-[#222]'"
            @click="goPage(p)"
          >{{ p }}</button>
          <button class="px-2 py-1 rounded text-xs hover:bg-gray-100 dark:hover:bg-[#222] disabled:opacity-30 disabled:cursor-not-allowed bg-transparent border-0 cursor-pointer text-gray-600 dark:text-[#a3a3a3]" :disabled="page === totalPages" @click="goPage(page + 1)">&rsaquo;</button>
        </div>
      </div>
    </div>

    <div v-else class="flex flex-col items-center justify-center py-20">
      <div class="w-16 h-16 rounded-2xl bg-gray-100 dark:bg-[#222] flex items-center justify-center mb-4">
        <WikuIcon name="history" size="26" class="text-gray-300 dark:text-[#555]" />
      </div>
      <p class="text-sm font-medium text-gray-500 dark:text-[#8e8e8e]">Tidak ada log aktivitas</p>
      <p class="text-[11px] text-gray-400 dark:text-[#666] mt-1">Aktivitas sistem akan tercatat di sini.</p>
    </div>
  </div>
</template>
