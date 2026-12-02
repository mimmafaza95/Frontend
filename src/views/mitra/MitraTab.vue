<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from "vue";
import WikuIcon from "@/components/WikuIcon.vue";
import { formatDate } from "@/service/Helper";
import { useMitraStore } from "@/store/modules/mitra";
import AddMitra from "./AddMitra.vue";
import EditMitra from "./EditMitra.vue";
import DeleteMitra from "./DeleteMitra.vue";
import MitraMassal from "./MitraMassal.vue";
import DetailCustomer from "@/views/customer/DetailCustomer.vue";

const mitraStore = useMitraStore();

const search = ref("");
const statusFilter = ref("");
const currentPage = ref(1);
const pageSize = 10;
let searchTimer = null;

const openCreate = ref(false);
const openEdit = ref(false);
const openDelete = ref(false);
const openMassal = ref(false);
const selectedMitra = ref(null);
const openDetail = ref(false);

const showColumnPicker = ref(false);
const columnPickerRef = ref(null);

const allColumns = [
  { field: "name", header: "Nama", width: "w-[160px]" },
  { field: "email", header: "Email", width: "w-[180px]" },
  { field: "vendorCode", header: "Kode", width: "w-[120px]" },
  { field: "whatsappNo", header: "Telepon", width: "w-[120px]" },
  { field: "username", header: "Username", width: "w-[120px]" },
  { field: "password", header: "Password", width: "w-[100px]" },
  { field: "memberCount", header: "Pelanggan", width: "w-[90px]" },
  { field: "status", header: "Status", width: "w-[90px]" },
  { field: "odpName", header: "ODP", width: "w-[130px]" },
  { field: "taxName", header: "Pajak", width: "w-[120px]" },
  { field: "discountName", header: "Diskon", width: "w-[120px]" },
  { field: "address", header: "Alamat", width: "w-[200px]" },
  { field: "timeZone", header: "Zona Waktu", width: "w-[110px]" },
  { field: "createdAt", header: "Tgl Dibuat", width: "w-[130px]" },
];
const defaultVisibleFields = ["name", "email", "vendorCode", "whatsappNo", "memberCount", "status"];
const visibleFields = ref([...defaultVisibleFields]);

// Versi daftar kolom — naikkan saat menambah kolom baru agar kolom baru
// otomatis tampil sekali untuk user yang sudah punya pilihan tersimpan.
const COLUMN_VERSION = 2;
const NEW_V2_FIELDS = ["username", "password", "odpName", "taxName", "discountName"];

const statusOptions = [
  { label: "Aktif", value: "1" },
  { label: "Nonaktif", value: "0" },
];

onMounted(() => {
  const saved = localStorage.getItem("isp_mitra_columns");
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      const valid = parsed.filter((f) => allColumns.some((c) => c.field === f));
      if (valid.length > 0) visibleFields.value = valid;
    } catch {}
  }
  // Migrasi: tampilkan kolom baru (v2) sekali untuk pilihan tersimpan lama
  const savedVer = Number(localStorage.getItem("isp_mitra_columns_ver") || 1);
  if (savedVer < COLUMN_VERSION) {
    NEW_V2_FIELDS.forEach((f) => {
      if (allColumns.some((c) => c.field === f) && !visibleFields.value.includes(f)) {
        visibleFields.value.push(f);
      }
    });
    localStorage.setItem("isp_mitra_columns", JSON.stringify(visibleFields.value));
    localStorage.setItem("isp_mitra_columns_ver", String(COLUMN_VERSION));
  }
  fetchData();
  document.addEventListener("click", closeColumnPicker);
});

onUnmounted(() => clearTimeout(searchTimer));

const list = computed(() => mitraStore.list);
const loading = computed(() => mitraStore.loading);
const totalRows = computed(() => mitraStore.totalRows);
const totalPages = computed(() => Math.max(1, Math.ceil(totalRows.value / pageSize)));
const visibleColumns = computed(() => allColumns.filter((c) => visibleFields.value.includes(c.field)));

watch(search, () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => { currentPage.value = 1; fetchData(); }, 400);
});

watch(statusFilter, () => { currentPage.value = 1; fetchData(); });

function fetchData() {
  mitraStore.fetchMitra({
    page: currentPage.value,
    pageSize,
    search: search.value || undefined,
    status: statusFilter.value !== "" ? statusFilter.value : undefined,
  });
}

function refresh() { fetchData(); }

function goPage(p) {
  if (p < 1 || p > totalPages.value) return;
  currentPage.value = p;
  fetchData();
}

function onAddNew() { openCreate.value = true; }
function onEdit(row) { selectedMitra.value = row; openEdit.value = true; }
function onDelete(row) { selectedMitra.value = row; openDelete.value = true; }
function onDetail(row) { selectedMitra.value = row; openDetail.value = true; }
function onDetailEdit(detail) {
  openDetail.value = false;
  if (detail) selectedMitra.value = detail;
  openEdit.value = true;
}

function toggleColumnPicker(e) {
  e.stopPropagation();
  showColumnPicker.value = !showColumnPicker.value;
  if (showColumnPicker.value) setTimeout(() => document.addEventListener("click", closeColumnPicker), 0);
}
function closeColumnPicker() {
  showColumnPicker.value = false;
  document.removeEventListener("click", closeColumnPicker);
}
function toggleColumn(field) {
  const idx = visibleFields.value.indexOf(field);
  if (idx > -1) {
    if (visibleFields.value.length <= 1) return;
    visibleFields.value.splice(idx, 1);
  } else {
    visibleFields.value.push(field);
  }
  localStorage.setItem("isp_mitra_columns", JSON.stringify(visibleFields.value));
}

function cellText(row, field) {
  if (field === "createdAt") return row.createdAt ? formatDate(row.createdAt, "DD MMM YYYY") : "-";
  if (field === "memberCount") return row.memberCount ?? 0;
  return row[field] || "-";
}
</script>

<template>
  <div class="h-full flex flex-col">
    <div class="h-10 flex items-center justify-between px-4 border-b border-gray-200 dark:border-[#262626] flex-shrink-0">
      <div class="flex items-center gap-3 text-gray-500 dark:text-[#878787]">
        <div class="flex items-center gap-1.5 bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded px-2 py-0.5 text-[11px] min-w-[180px]">
          <WikuIcon name="search" size="11" />
          <input v-model="search" placeholder="Cari mitra..." class="bg-transparent border-0 outline-none text-gray-700 dark:text-zinc-300 placeholder-gray-400 dark:placeholder-[#878787] w-full text-[11px]" />
        </div>
        <WSelect v-model="statusFilter" :options="statusOptions" placeholder="Status" size="xs" clearable class="w-28" />
      </div>
      <div class="flex items-center gap-2">
        <div class="relative" ref="columnPickerRef">
          <button @click="toggleColumnPicker" class="flex items-center gap-1 px-2 py-0.5 text-[11px] bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded hover:bg-gray-200 dark:hover:bg-[#2a2a2a] cursor-pointer">
            <WikuIcon name="columns" size="11" /> Kolom
          </button>
          <div v-if="showColumnPicker" @click="showColumnPicker = false" class="fixed inset-0 z-20" />
          <div v-if="showColumnPicker" class="absolute right-0 top-full mt-1 w-48 bg-white dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded-lg shadow-lg z-30 py-1 max-h-72 overflow-y-auto">
            <label v-for="col in allColumns" :key="col.field" class="flex items-center gap-2 px-3 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#2a2a2a] cursor-pointer">
              <input type="checkbox" :checked="visibleFields.includes(col.field)" @change="toggleColumn(col.field)" class="rounded border-gray-300 dark:border-[#555]" />
              {{ col.header }}
            </label>
          </div>
        </div>
        <button @click="openMassal = true" class="flex items-center gap-1 px-2 py-0.5 text-[11px] bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded hover:bg-gray-200 dark:hover:bg-[#2a2a2a] cursor-pointer">
          <WikuIcon name="layers" size="11" /> Massal
        </button>
        <button @click="onAddNew" class="flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-white bg-primary rounded hover:bg-primary-hover transition-colors cursor-pointer border-0">
          <WikuIcon name="plus" size="11" /> Mitra
        </button>
      </div>
    </div>

    <div class="flex-1 overflow-auto">
      <table class="w-full border-collapse">
        <thead>
          <tr class="border-0">
            <th v-for="col in visibleColumns" :key="col.field" :class="col.width" class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-2 py-1.5 border-r border-b border-gray-200 dark:border-[#262626] text-left">{{ col.header }}</th>
            <th class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-2 py-1.5 border-b border-gray-200 dark:border-[#262626] text-left w-10"></th>
          </tr>
        </thead>
        <tbody v-if="loading">
          <tr v-for="n in 5" :key="n" class="border-0">
            <td v-for="col in visibleColumns" :key="col.field" class="px-2 py-2 border-r border-b border-gray-200 dark:border-[#262626]">
              <div class="h-3 bg-gray-200 dark:bg-[#333] rounded animate-pulse" :style="{ width: '70%' }" />
            </td>
            <td class="px-2 py-2 border-b border-gray-200 dark:border-[#262626]" />
          </tr>
        </tbody>
        <tbody v-else>
          <tr v-for="row in list" :key="row.id" class="border-0 hover:bg-gray-100/50 dark:hover:bg-white/[0.05] group">
            <td v-for="col in visibleColumns" :key="col.field" class="px-2 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 border-r border-b border-gray-200 dark:border-[#262626]"
              :class="{ 'font-mono': col.field === 'username' || col.field === 'password' }">
              <template v-if="col.field === 'name'">
                <button @click="onDetail(row)" class="text-primary hover:underline font-medium text-left cursor-pointer border-0 bg-transparent">{{ row.name }}</button>
              </template>
              <template v-else-if="col.field === 'status'">
                <span v-if="Number(row.status) === 0" class="inline-flex items-center gap-1 px-1.5 py-0.5 border border-gray-300 dark:border-zinc-700 bg-gray-100 dark:bg-transparent rounded text-[9px] font-bold text-gray-500 dark:text-zinc-400">
                  <span class="w-1.5 h-1.5 rounded-full bg-gray-400 dark:bg-zinc-400" /> NONAKTIF
                </span>
                <span v-else-if="row.isolir" class="inline-flex items-center gap-1 px-1.5 py-0.5 border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-500/10 rounded text-[9px] font-bold text-red-600 dark:text-red-400">
                  <span class="w-1.5 h-1.5 rounded-full bg-red-500" /> ISOLIR
                </span>
                <span v-else-if="!row.isConnected" class="inline-flex items-center gap-1 px-1.5 py-0.5 border border-gray-300 dark:border-zinc-700 bg-gray-100 dark:bg-transparent rounded text-[9px] font-bold text-gray-500 dark:text-zinc-400">
                  <span class="w-1.5 h-1.5 rounded-full bg-gray-400" /> DISCONNECT
                </span>
                <span v-else class="inline-flex items-center gap-1 px-1.5 py-0.5 border border-green-300 dark:border-green-700/50 bg-green-100 dark:bg-green-500/10 rounded text-[9px] font-bold text-green-700 dark:text-green-400">
                  <span class="w-1.5 h-1.5 rounded-full bg-green-500" /> AKTIF
                </span>
              </template>
              <template v-else-if="col.field === 'odpName'">
                <template v-if="row.odpName || row.odpPort">
                  {{ row.odpName || '-' }}<span v-if="row.odpPort" class="text-gray-400"> · P{{ row.odpPort }}</span>
                </template>
                <template v-else>-</template>
              </template>
              <template v-else>{{ cellText(row, col.field) }}</template>
            </td>
            <td class="px-2 py-1.5 text-[11px] border-b border-gray-200 dark:border-[#262626]">
              <div class="flex items-center gap-1">
                <button @click="onEdit(row)" class="p-1 rounded hover:bg-primary/10 text-primary cursor-pointer border-0 bg-transparent" title="Edit">
                  <WikuIcon name="pencil" size="13" />
                </button>
                <button @click="onDelete(row)" class="p-1 rounded hover:bg-red-100 dark:hover:bg-red-900/30 text-red-500 dark:text-red-400 cursor-pointer border-0 bg-transparent" title="Hapus">
                  <WikuIcon name="trash-2" size="13" />
                </button>
                <button @click="onDetail(row)" class="p-1 rounded text-gray-400 dark:text-[#878787] hover:text-gray-700 dark:hover:text-zinc-300 cursor-pointer border-0 bg-transparent" title="Detail">
                  <WikuIcon name="chevron-right" size="13" />
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>

      <div v-if="!loading && list.length === 0" class="flex items-center justify-center py-16 text-[11px] text-gray-400 dark:text-[#878787]">
        <div class="text-center">
          <WikuIcon name="building-2" size="24" class="mx-auto mb-2 text-gray-300 dark:text-[#555]" />
          <p>{{ (search || statusFilter) ? 'Mitra tidak ditemukan' : 'Belum ada data mitra' }}</p>
        </div>
      </div>

      <div v-if="!loading && totalRows > 0" class="flex items-center justify-between px-4 py-2 border-t border-gray-200 dark:border-[#262626] text-[11px] text-gray-500 dark:text-[#878787]">
        <span>{{ totalRows }} mitra</span>
        <div class="flex items-center gap-1">
          <button @click="goPage(currentPage - 1)" :disabled="currentPage === 1" class="px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-[#222] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer border-0 bg-transparent">&lsaquo;</button>
          <button v-for="p in totalPages" :key="p" @click="goPage(p)" :class="['px-2 py-1 rounded min-w-[24px] text-center cursor-pointer border-0', p === currentPage ? 'bg-primary text-white' : 'bg-transparent text-gray-500 dark:text-[#878787] hover:bg-gray-100 dark:hover:bg-[#222]']">{{ p }}</button>
          <button @click="goPage(currentPage + 1)" :disabled="currentPage === totalPages" class="px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-[#222] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer border-0 bg-transparent">&rsaquo;</button>
        </div>
      </div>
    </div>

    <AddMitra v-if="openCreate" @close="openCreate = false" @saved="refresh" />
    <EditMitra v-if="openEdit" :mitra="selectedMitra" @close="openEdit = false; selectedMitra = null" @saved="refresh" />
    <DeleteMitra v-if="openDelete" :mitra-id="selectedMitra?.id" :mitra-name="selectedMitra?.name" @close="openDelete = false; selectedMitra = null" @saved="refresh" />
    <MitraMassal v-if="openMassal" @close="openMassal = false" @saved="refresh" />
    <DetailCustomer v-if="openDetail" scope="mitra" :member-id="selectedMitra?.id" :member-name="selectedMitra?.name" @close="openDetail = false; selectedMitra = null" @edit="onDetailEdit" />
  </div>
</template>
