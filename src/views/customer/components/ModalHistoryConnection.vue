<script setup>
import { ref, computed, watch } from "vue";
import ApiService from "@/service/ApiService";
import AppIcon from "@/components/AppIcon.vue";

const props = defineProps({
  visible: { type: Boolean, default: false },
  member: { type: Object, default: null },
});
const emit = defineEmits(["update:visible"]);

const history = ref({
  page: 1,
  pageSize: 10,
  search: "",
  event: null,
  dateFrom: "",
  dateTo: "",
  data: [],
  totalRows: 0,
  loading: false,
});
let searchTimer = null;

const eventOptions = [
  { label: "Semua Status", value: null },
  { label: "Up (Terhubung)", value: "up" },
  { label: "Down (Terputus)", value: "down" },
];

const memberName = computed(
  () => props.member?.user?.name || props.member?.username || "Pelanggan",
);

function close() {
  emit("update:visible", false);
}

async function getData() {
  if (!props.member?.id) return;
  history.value.loading = true;
  try {
    const res = await ApiService.query(
      `isp/member/session_history/${props.member.id}`,
      {
        params: {
          page: history.value.page,
          pageSize: history.value.pageSize,
          search: history.value.search || undefined,
          event: history.value.event ?? "",
          dateFrom: history.value.dateFrom,
          dateTo: history.value.dateTo,
        },
      },
    );
    if (res.data?.success) {
      history.value.data = res.data.data.rows || [];
      history.value.totalRows = res.data.data.count || 0;
    }
  } catch {
    history.value.data = [];
    history.value.totalRows = 0;
  } finally {
    history.value.loading = false;
  }
}

function resetFilters() {
  history.value.page = 1;
  history.value.search = "";
  history.value.event = null;
  history.value.dateFrom = "";
  history.value.dateTo = "";
}

function onSearch() {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    history.value.page = 1;
    getData();
  }, 400);
}

function onFilterChange() {
  history.value.page = 1;
  getData();
}

function clearFilter() {
  resetFilters();
  getData();
}

const totalPages = () =>
  Math.max(1, Math.ceil(history.value.totalRows / history.value.pageSize));
function goPage(p) {
  if (p < 1 || p > totalPages()) return;
  history.value.page = p;
  getData();
}

function formatDuration(sec) {
  if (sec == null || sec === "") return "-";
  let total = Number(sec);
  if (isNaN(total)) return "-";
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  if (hours > 0) return `${hours}j ${minutes}m ${seconds}d`;
  if (minutes > 0) return `${minutes}m ${seconds}d`;
  return `${seconds}d`;
}

function formatDateTime(val) {
  if (!val) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date(val));
}

watch(
  () => props.visible,
  (val) => {
    if (val) {
      resetFilters();
      getData();
    }
  },
);
</script>

<template>
  <Teleport to="body">
    <div
      v-if="visible"
      class="fixed inset-0 z-[9995] flex items-center justify-center p-3 sm:p-4"
    >
      <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" />
      <div
        class="relative bg-white dark:bg-slate-900 rounded-xl shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col"
      >
        <!-- Header -->
        <div
          class="flex items-center gap-2 px-4 sm:px-5 py-3 border-b border-gray-100 dark:border-slate-800"
        >
          <AppIcon name="history" size="16" class="text-primary" />
          <span class="text-sm font-bold text-gray-900 dark:text-white truncate">
            Riwayat Koneksi: {{ memberName }}
          </span>
          <button
            @click="close"
            class="ml-auto text-gray-400 hover:text-gray-600 cursor-pointer border-0 bg-transparent"
          >
            <AppIcon name="x" size="16" />
          </button>
        </div>

        <!-- Filter -->
        <div class="px-4 sm:px-5 pt-3">
          <div
            class="rounded-lg bg-gray-50 dark:bg-slate-800/50 border border-gray-100 dark:border-slate-800 p-3"
          >
            <div
              class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 items-end"
            >
              <div class="flex flex-col gap-1.5 min-w-0">
                <label class="text-[10px] font-bold text-gray-500 uppercase"
                  >Status Koneksi</label
                >
                <WSelect
                  v-model="history.event"
                  :options="eventOptions"
                  placeholder="Semua Status"
                  size="sm"
                  class="w-full"
                  @change="onFilterChange"
                />
              </div>
              <div class="flex flex-col gap-1.5 min-w-0">
                <label class="text-[10px] font-bold text-gray-500 uppercase"
                  >Dari Tanggal</label
                >
                <WDatePicker
                  v-model="history.dateFrom"
                  placeholder="Pilih tanggal"
                  clearable
                  size="sm"
                  @update:modelValue="onFilterChange"
                />
              </div>
              <div class="flex flex-col gap-1.5 min-w-0">
                <label class="text-[10px] font-bold text-gray-500 uppercase"
                  >Sampai Tanggal</label
                >
                <WDatePicker
                  v-model="history.dateTo"
                  placeholder="Pilih tanggal"
                  clearable
                  size="sm"
                  @update:modelValue="onFilterChange"
                />
              </div>
              <div class="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-3 min-w-0">
                <label class="text-[10px] font-bold text-gray-500 uppercase"
                  >Pencarian</label
                >
                <div class="flex items-center gap-2">
                  <div class="relative flex-1 min-w-0">
                    <AppIcon
                      name="search"
                      size="13"
                      class="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
                    />
                    <input
                      v-model="history.search"
                      @input="onSearch"
                      placeholder="IP / MAC / interface / router"
                      class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-8 pr-3 py-2 text-xs outline-none focus:border-primary text-gray-700 dark:text-slate-300"
                    />
                  </div>
                  <button
                    @click="getData"
                    title="Muat ulang"
                    class="shrink-0 p-2 rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-500 hover:text-primary cursor-pointer transition-colors"
                  >
                    <AppIcon name="refresh-cw" size="13" />
                  </button>
                  <button
                    @click="clearFilter"
                    title="Reset filter"
                    class="shrink-0 p-2 rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-500 hover:text-primary cursor-pointer transition-colors"
                  >
                    <AppIcon name="filter-x" size="13" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Tabel -->
        <div class="flex-1 overflow-auto px-4 sm:px-5 py-3">
          <div class="overflow-x-auto">
            <table class="w-full border-collapse min-w-[640px]">
              <thead>
                <tr class="bg-gray-50 dark:bg-slate-800/50">
                  <th
                    class="text-left text-[10px] font-bold uppercase tracking-wide text-gray-400 px-3 py-2"
                  >
                    Waktu
                  </th>
                  <th
                    class="text-left text-[10px] font-bold uppercase tracking-wide text-gray-400 px-3 py-2"
                  >
                    Status
                  </th>
                  <th
                    class="text-left text-[10px] font-bold uppercase tracking-wide text-gray-400 px-3 py-2"
                  >
                    Durasi
                  </th>
                  <th
                    class="text-left text-[10px] font-bold uppercase tracking-wide text-gray-400 px-3 py-2"
                  >
                    IP Address
                  </th>
                  <th
                    class="text-left text-[10px] font-bold uppercase tracking-wide text-gray-400 px-3 py-2"
                  >
                    MAC Address
                  </th>
                  <th
                    class="text-left text-[10px] font-bold uppercase tracking-wide text-gray-400 px-3 py-2"
                  >
                    Interface
                  </th>
                  <th
                    class="text-left text-[10px] font-bold uppercase tracking-wide text-gray-400 px-3 py-2"
                  >
                    Router
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="history.loading">
                  <td
                    colspan="7"
                    class="px-3 py-6 text-center text-xs text-gray-400"
                  >
                    Memuat...
                  </td>
                </tr>
                <tr v-else-if="history.data.length === 0">
                  <td colspan="7" class="px-3 py-6 text-center text-xs text-gray-400">
                    Belum ada riwayat koneksi. Riwayat mulai tercatat setelah
                    script on-up/on-down terpasang di profile paket pelanggan ini.
                  </td>
                </tr>
                <tr
                  v-for="row in history.data"
                  :key="row.id"
                  class="border-t border-gray-100 dark:border-slate-800"
                >
                  <td class="px-3 py-2 text-xs text-gray-600 dark:text-[#a3a3a3]">
                    {{ formatDateTime(row.createdAt) }}
                  </td>
                  <td class="px-3 py-2">
                    <span
                      v-if="row.event === 'up'"
                      class="inline-flex items-center gap-1 px-1.5 py-0.5 border border-green-300 dark:border-green-700/50 bg-green-100 dark:bg-green-500/10 rounded text-[9px] font-bold text-green-700 dark:text-green-400"
                    >
                      <AppIcon name="arrow-up" size="10" /> Up
                    </span>
                    <span
                      v-else
                      class="inline-flex items-center gap-1 px-1.5 py-0.5 border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-500/10 rounded text-[9px] font-bold text-red-600 dark:text-red-400"
                    >
                      <AppIcon name="arrow-down" size="10" /> Down
                    </span>
                  </td>
                  <td class="px-3 py-2 text-xs text-gray-700 dark:text-[#a3a3a3]">
                    {{ formatDuration(row.durationSec) }}
                  </td>
                  <td
                    class="px-3 py-2 text-xs font-mono text-gray-700 dark:text-[#a3a3a3]"
                  >
                    {{ row.ipAddress || "-" }}
                  </td>
                  <td
                    class="px-3 py-2 text-xs font-mono text-gray-700 dark:text-[#a3a3a3]"
                  >
                    {{ row.macAddress || "-" }}
                  </td>
                  <td class="px-3 py-2 text-xs text-gray-700 dark:text-[#a3a3a3]">
                    {{ row.interface || "-" }}
                  </td>
                  <td class="px-3 py-2 text-xs text-gray-700 dark:text-[#a3a3a3]">
                    {{ row.routerIdentity || "-" }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Footer pagination -->
        <div
          class="flex items-center justify-between px-4 sm:px-5 py-3 border-t border-gray-100 dark:border-slate-800 text-[11px] text-gray-500"
        >
          <span>Total {{ history.totalRows }} data</span>
          <div class="flex items-center gap-1">
            <button
              @click="goPage(history.page - 1)"
              :disabled="history.page === 1"
              class="px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer border-0 bg-transparent"
            >
              &lsaquo;
            </button>
            <span>Hal {{ history.page }} / {{ totalPages() }}</span>
            <button
              @click="goPage(history.page + 1)"
              :disabled="history.page >= totalPages()"
              class="px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer border-0 bg-transparent"
            >
              &rsaquo;
            </button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
