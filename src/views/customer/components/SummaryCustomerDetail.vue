<script setup>
import { ref, computed, watch } from "vue";
import dayjs from "dayjs";
import ApiService from "@/service/ApiService";
import WikuIcon from "@/components/WikuIcon.vue";
import { toInisialName } from "@/service/Helper";

const props = defineProps({
  modelValue: Boolean,
  type: { type: String, default: "" },
  filterParams: { type: Object, default: () => ({}) },
});
const emit = defineEmits(["update:modelValue"]);

const open = computed({
  get: () => props.modelValue,
  set: (v) => emit("update:modelValue", v),
});

const loading = ref(false);
const list = ref([]);
const totalRows = ref(0);
const page = ref(1);
const pageSize = ref(10);
const search = ref("");
let searchTimer = null;

const typeParams = computed(() => {
  switch (props.type) {
    case "active": return { status: "1", isConnected: "true", isolir: "false" };
    case "isolir": return { status: "1", isolir: "true" };
    case "disconnect": return { status: "1", isConnected: "false", isolir: "false" };
    case "disable": return { status: "0" };
    default: return {};
  }
});

const title = computed(() => ({
  active: "Pelanggan Aktif",
  isolir: "Pelanggan Isolir",
  disconnect: "Pelanggan Tidak Terhubung",
  disable: "Pelanggan Tidak Aktif",
}[props.type] || "Detail Pelanggan"));

const totalPages = computed(() => Math.max(1, Math.ceil(totalRows.value / pageSize.value)));

watch(open, (v) => {
  if (v) { page.value = 1; search.value = ""; fetchData(); }
});
watch(search, () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => { page.value = 1; fetchData(); }, 400);
});

function fetchData() {
  loading.value = true;
  const params = { ...props.filterParams, ...typeParams.value, page: page.value, pageSize: pageSize.value };
  if (search.value) params.search = search.value;
  ApiService.query("isp/customer/list", { params })
    .then((res) => {
      if (res.data?.success) {
        list.value = res.data.data?.rows || [];
        totalRows.value = res.data.data?.count || 0;
      }
    })
    .catch(() => { list.value = []; totalRows.value = 0; })
    .finally(() => { loading.value = false; });
}

function goPage(p) {
  if (p < 1 || p > totalPages.value) return;
  page.value = p;
  fetchData();
}

function dueLabel(row) {
  const b = Number(row.billingDate) || 1;
  const d = Number(row.dueDateInterval) || 0;
  return dayjs().startOf("month").date(b).add(d, "day").format("DD MMM");
}
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="fixed inset-0 z-[9995] flex items-center justify-center p-3 sm:p-4">
      <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" />
      <div class="relative bg-white dark:bg-[#151515] rounded-xl shadow-xl w-full max-w-2xl max-h-[calc(100dvh-1.5rem)] sm:max-h-[90vh] flex flex-col">
        <div class="flex items-center justify-between px-5 py-3 border-b border-gray-100 dark:border-[#2a2a2a] shrink-0">
          <h2 class="text-sm font-bold text-gray-900 dark:text-white">{{ title }}</h2>
          <button @click="open = false" class="text-gray-400 hover:text-gray-600 dark:hover:text-zinc-300"><WikuIcon name="x" size="16" /></button>
        </div>

        <div class="px-5 py-2.5 flex items-center justify-between gap-3 border-b border-gray-100 dark:border-[#2a2a2a] shrink-0">
          <span class="text-[11px] text-gray-500 dark:text-[#878787]">Total: <b>{{ totalRows }}</b></span>
          <div class="flex items-center gap-1.5 bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded px-2 py-0.5 text-[11px] min-w-[180px]">
            <WikuIcon name="search" size="11" />
            <input v-model="search" placeholder="Cari pelanggan..." class="bg-transparent border-0 outline-none text-gray-700 dark:text-zinc-300 placeholder-gray-400 dark:placeholder-[#878787] w-full text-[11px]" />
          </div>
        </div>

        <div class="flex-1 overflow-auto">
          <table class="w-full border-collapse">
            <thead>
              <tr>
                <th class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-3 py-1.5 border-b border-gray-200 dark:border-[#262626] text-left">Nama</th>
                <th class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-3 py-1.5 border-b border-gray-200 dark:border-[#262626] text-left">Tagihan</th>
                <th class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-3 py-1.5 border-b border-gray-200 dark:border-[#262626] text-left">Jth Tempo</th>
              </tr>
            </thead>
            <tbody v-if="loading">
              <tr v-for="n in 5" :key="n">
                <td v-for="c in 3" :key="c" class="px-3 py-2 border-b border-gray-200 dark:border-[#262626]"><div class="h-3 bg-gray-200 dark:bg-[#333] rounded animate-pulse w-3/4" /></td>
              </tr>
            </tbody>
            <tbody v-else>
              <tr v-for="row in list" :key="row.id" class="hover:bg-gray-100/50 dark:hover:bg-white/[0.05]">
                <td class="px-3 py-1.5 border-b border-gray-200 dark:border-[#262626]">
                  <div class="flex items-center gap-2">
                    <img v-if="row.user?.imageProfile" :src="row.user.imageProfile" class="w-6 h-6 rounded-full object-cover shrink-0" />
                    <div v-else class="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-[9px] font-bold text-primary shrink-0">{{ toInisialName(row.user?.name || '?') }}</div>
                    <span class="text-[11px] font-medium text-gray-800 dark:text-zinc-200 truncate">{{ row.user?.name || '-' }}</span>
                    <span v-if="row.useRadius" class="inline-flex items-center gap-0.5 px-1 py-0 rounded text-[8px] font-bold bg-sky-100 text-sky-700 dark:bg-sky-500/10 dark:text-sky-400" title="User radius">
                      <WikuIcon name="cloud" size="9" /> Radius
                    </span>
                  </div>
                </td>
                <td class="px-3 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 border-b border-gray-200 dark:border-[#262626]">{{ row.billingDate || '-' }}</td>
                <td class="px-3 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 border-b border-gray-200 dark:border-[#262626]">{{ dueLabel(row) }}</td>
              </tr>
            </tbody>
          </table>
          <div v-if="!loading && list.length === 0" class="py-12 text-center text-xs text-gray-400 dark:text-[#878787]">Tidak ada data</div>
        </div>

        <div class="flex items-center justify-between px-5 py-3 border-t border-gray-100 dark:border-[#2a2a2a] shrink-0">
          <div class="flex items-center gap-1 text-[11px] text-gray-500 dark:text-[#878787]">
            <button @click="goPage(page - 1)" :disabled="page === 1" class="px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-[#222] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer border-0 bg-transparent">&lsaquo;</button>
            <span class="px-2">{{ page }} / {{ totalPages }}</span>
            <button @click="goPage(page + 1)" :disabled="page === totalPages" class="px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-[#222] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer border-0 bg-transparent">&rsaquo;</button>
          </div>
          <button @click="open = false" class="px-4 py-2 text-[11px] font-medium text-gray-600 dark:text-gray-400 bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded-lg hover:bg-gray-200 dark:hover:bg-[#2a2a2a] cursor-pointer">Tutup</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
