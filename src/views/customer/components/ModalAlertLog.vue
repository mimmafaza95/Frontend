<script setup>
import { ref, watch } from "vue";
import ApiService from "@/service/ApiService";
import { formatDate as fmtDate } from "@/service/Helper";
import WikuIcon from "@/components/WikuIcon.vue";

const props = defineProps({
  visible: { type: Boolean, default: false },
  mikrotikId: { type: [String, Number], default: null },
  statusFilter: { type: String, default: "triggered,sent" },
});
const emit = defineEmits(["update:visible"]);

const loading = ref(false);
const logs = ref([]);
const totalRecords = ref(0);
const page = ref(1);
const rows = ref(10);
const search = ref("");
let searchTimer = null;

function close() { emit("update:visible", false); }

async function loadLogs() {
  loading.value = true;
  try {
    const res = await ApiService.query("isp/member/dashboard/alert_logs", {
      params: {
        page: page.value,
        pageSize: rows.value,
        search: search.value || undefined,
        mikrotikId: props.mikrotikId,
        status: props.statusFilter,
      },
    });
    if (res.data?.success) {
      logs.value = res.data.data.rows || [];
      totalRecords.value = res.data.data.count || 0;
    }
  } catch {
    logs.value = [];
    totalRecords.value = 0;
  } finally {
    loading.value = false;
  }
}

function onSearch() {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => { page.value = 1; loadLogs(); }, 500);
}

const totalPages = () => Math.max(1, Math.ceil(totalRecords.value / rows.value));
function goPage(p) {
  if (p < 1 || p > totalPages()) return;
  page.value = p;
  loadLogs();
}

function formatDate(date) {
  return date ? fmtDate(date, "DD MMM YYYY HH:mm") : "-";
}

function severityClass(severity) {
  switch (severity) {
    case "critical": return "bg-red-100 text-red-700 dark:bg-red-500/10 dark:text-red-400";
    case "warning": return "bg-amber-100 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400";
    case "info": return "bg-blue-100 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400";
    default: return "bg-gray-100 text-gray-600 dark:bg-[#222] dark:text-[#a3a3a3]";
  }
}

function statusClass(status) {
  switch (status) {
    case "triggered": return "bg-red-100 text-red-700 dark:bg-red-500/10 dark:text-red-400";
    case "sent": return "bg-amber-100 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400";
    case "resolved": return "bg-green-100 text-green-700 dark:bg-green-500/10 dark:text-green-400";
    default: return "bg-gray-100 text-gray-600 dark:bg-[#222] dark:text-[#a3a3a3]";
  }
}

function statusLabel(status) {
  switch (status) {
    case "triggered": return "Terpicu";
    case "sent": return "Terkirim";
    case "resolved": return "Teratasi";
    default: return status;
  }
}

watch(() => props.visible, (v) => { if (v) { page.value = 1; loadLogs(); } });
</script>

<template>
  <Teleport to="body">
    <div v-if="visible" class="fixed inset-0 z-[9995] flex items-center justify-center p-3 sm:p-4">
      <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" />
      <div class="relative bg-white dark:bg-slate-900 rounded-xl shadow-xl w-full max-w-3xl max-h-[90vh] flex flex-col">
        <div class="flex items-center gap-2 px-5 py-3 border-b border-gray-100 dark:border-slate-800">
          <WikuIcon name="history" size="16" class="text-primary" />
          <span class="text-sm font-bold text-gray-900 dark:text-white">Riwayat Alert Notifikasi</span>
          <button @click="close" class="ml-auto text-gray-400 hover:text-gray-600 cursor-pointer border-0 bg-transparent">
            <WikuIcon name="x" size="16" />
          </button>
        </div>

        <div class="px-5 py-3">
          <input v-model="search" @input="onSearch" placeholder="Cari Nama/ID Pelanggan" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs outline-none focus:border-primary" />
        </div>

        <div class="flex-1 overflow-auto px-5">
          <table class="w-full border-collapse">
            <thead>
              <tr class="bg-gray-50 dark:bg-slate-800/50">
                <th class="text-left text-[10px] font-bold uppercase tracking-wide text-gray-400 px-3 py-2">Waktu</th>
                <th class="text-left text-[10px] font-bold uppercase tracking-wide text-gray-400 px-3 py-2">Pelanggan</th>
                <th class="text-left text-[10px] font-bold uppercase tracking-wide text-gray-400 px-3 py-2">Metrik</th>
                <th class="text-left text-[10px] font-bold uppercase tracking-wide text-gray-400 px-3 py-2">Nilai</th>
                <th class="text-left text-[10px] font-bold uppercase tracking-wide text-gray-400 px-3 py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="loading"><td colspan="5" class="px-3 py-6 text-center text-xs text-gray-400">Memuat...</td></tr>
              <tr v-else-if="logs.length === 0"><td colspan="5" class="px-3 py-6 text-center text-xs text-gray-400">Tidak ada data</td></tr>
              <tr v-for="log in logs" :key="log.id" class="border-t border-gray-100 dark:border-slate-800">
                <td class="px-3 py-2 text-xs text-gray-600 dark:text-[#a3a3a3]">{{ formatDate(log.triggeredAt) }}</td>
                <td class="px-3 py-2">
                  <div class="text-xs font-medium text-gray-900 dark:text-white">{{ log.member?.user?.name || '-' }}</div>
                  <div class="text-[10px] text-gray-400">{{ log.member?.customerCode }}</div>
                </td>
                <td class="px-3 py-2">
                  <span class="inline-flex items-center gap-1.5 text-xs">
                    <span class="px-1.5 py-0.5 rounded text-[9px] font-semibold" :class="severityClass(log.member_alert_config?.severity)">{{ log.member_alert_config?.severity }}</span>
                    <span class="text-gray-600 dark:text-[#a3a3a3]">{{ log.metric }}</span>
                  </span>
                </td>
                <td class="px-3 py-2 text-xs text-gray-700 dark:text-[#a3a3a3]">{{ log.metricValue }}</td>
                <td class="px-3 py-2">
                  <span class="px-1.5 py-0.5 rounded text-[9px] font-semibold" :class="statusClass(log.status)">{{ statusLabel(log.status) }}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="flex items-center justify-between px-5 py-3 border-t border-gray-100 dark:border-slate-800 text-[11px] text-gray-500">
          <span>Total {{ totalRecords }} data</span>
          <div class="flex items-center gap-1">
            <button @click="goPage(page - 1)" :disabled="page === 1" class="px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer border-0 bg-transparent">&lsaquo;</button>
            <span>Hal {{ page }} / {{ totalPages() }}</span>
            <button @click="goPage(page + 1)" :disabled="page >= totalPages()" class="px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer border-0 bg-transparent">&rsaquo;</button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
