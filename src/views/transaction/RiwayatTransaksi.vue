<script setup>
import { ref, computed, onMounted, onUnmounted } from "vue";
import { useRouter } from "vue-router";
import ApiService from "@/service/ApiService";
import { useToastStore } from "@/stores/toast";
import { useConfirmStore } from "@/stores/confirm";
import { useAuthStore } from "@/store/auth";
import { formatCurrency, formatDate } from "@/service/Helper";
import WikuIcon from "@/components/WikuIcon.vue";
import SendMessageCustomer from "@/views/customer/SendMessageCustomer.vue";
import ApprovePayment from "./ApprovePayment.vue";
import AddTransaction from "./AddTransaction.vue";
import MonthRangePicker from "./components/MonthRangePicker.vue";
import DateFilterPopover from "@/views/customer/components/DateFilterPopover.vue";

const toast = useToastStore();
const confirm = useConfirmStore();
const router = useRouter();
const auth = useAuthStore();

const canCreateInvoice = computed(() => auth.hasPermission("vendor_history_payment_create"));
const canEditInvoice = computed(() => auth.hasPermission("vendor_history_payment_update"));

// Invoice SUCCESS yang dikonfirmasi sistem (webhook gateway): tidak bisa diedit/dihapus
function isProtected(row) {
  return row?.status === "SUCCESS" && row?.approveBy === "system";
}

const loading = ref(false);
const list = ref([]);
const totalRows = ref(0);
const recapData = ref([]);
const selectedIds = ref([]);
const openMenuId = ref(null);
const selectedMember = ref(null);
const openSend = ref(false);
const openApproveModal = ref(false);
const approvePayment = ref(null);
const approveIds = ref([]);
const isMultipleApprove = ref(false);
const openAddModal = ref(false);
const openEditModal = ref(false);
const editRow = ref(null);

function openAdd() {
  openAddModal.value = true;
}

function openEdit(row) {
  closeMenu();
  editRow.value = row;
  openEditModal.value = true;
}

function currentMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

const params = ref({
  page: 1,
  pageSize: 20,
  search: "",
  status: "",
  paymentMethod: "",
  approveBy: "",
  regionId: "",
  billingDate: "",
  dueDate: "",
  suspendDate: "",
  sortKey: "id",
  sortOrder: "DESC",
  paymentType: "payment_subscription",
});

const period = ref([currentMonth()]);
const periodTouched = ref(false);

const statusOptions = [
  { label: "Semua Status", value: "" },
  { label: "Pending", value: "PENDING" },
  { label: "Berhasil", value: "SUCCESS" },
  { label: "Gagal", value: "FAILED" },
  { label: "Dibatalkan", value: "CANCEL" },
];

const paymentMethodOptions = ref([{ label: "Semua Metode", value: "" }]);
const approveByOptions = ref([{ label: "Semua", value: "" }]);
const regionOptions = ref([{ label: "Semua Wilayah", value: "" }]);

const allColumns = [
  { field: "name", header: "Nama" },
  { field: "invoiceId", header: "Invoice" },
  { field: "amount", header: "Subtotal" },
  { field: "adminFee", header: "Biaya Admin" },
  { field: "totalAmount", header: "Total Bayar" },
  { field: "status", header: "Status" },
  { field: "monthYear", header: "Periode" },
  { field: "member.billingDate", header: "Tagihan" },
  { field: "member.dueDateInterval", header: "Jth Tempo" },
  { field: "member.isolirInterval", header: "Tgl Isolir" },
  { field: "member.vendor_package.name", header: "Paket" },
  { field: "member.vendorRegion.name", header: "Wilayah" },
  { field: "member.isolir", header: "Isolir" },
  { field: "approveBy", header: "Update By" },
  { field: "approveDate", header: "Tgl Bayar" },
  { field: "description", header: "Keterangan" },
];
const defaultVisible = ["name", "invoiceId", "totalAmount", "monthYear", "status", "member.isolir"];
const visibleFields = ref([...defaultVisible]);
const showColumnPicker = ref(false);
const showFilterPopover = ref(false);
const columnPickerRef = ref(null);

const currencyFields = ["amount", "adminFee", "totalAmount", "uniqueCode"];

const visibleColumns = computed(() =>
  allColumns.filter((c) => visibleFields.value.includes(c.field))
);

function loadColumns() {
  const saved = localStorage.getItem("isp_transaction_columns");
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      const valid = parsed.filter((f) => allColumns.some((c) => c.field === f));
      if (valid.length > 0) visibleFields.value = valid;
    } catch {}
  }
}

function toggleColumn(field) {
  const idx = visibleFields.value.indexOf(field);
  if (idx > -1) {
    if (visibleFields.value.length <= 1) return;
    visibleFields.value.splice(idx, 1);
  } else {
    visibleFields.value.push(field);
  }
  localStorage.setItem("isp_transaction_columns", JSON.stringify(visibleFields.value));
}

const activeFilterCount = computed(() => {
  let c = 0;
  if (params.value.search) c++;
  if (params.value.status) c++;
  if (params.value.paymentMethod) c++;
  if (params.value.approveBy) c++;
  if (params.value.regionId) c++;
  if (params.value.billingDate) c++;
  if (params.value.dueDate) c++;
  if (params.value.suspendDate) c++;
  if (periodTouched.value) c++;
  return c;
});

function statusClass(status) {
  return status === "SUCCESS"
    ? "bg-green-100 dark:bg-green-500/10 text-green-700 dark:text-green-400 border-green-300 dark:border-green-700/50"
    : status === "PENDING"
    ? "bg-amber-100 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-300 dark:border-amber-700/50"
    : status === "FAILED"
    ? "bg-red-100 dark:bg-red-500/10 text-red-700 dark:text-red-400 border-red-300 dark:border-red-800"
    : "bg-gray-100 dark:bg-white/5 text-gray-500 dark:text-zinc-400 border-gray-300 dark:border-zinc-700";
}

function statusLabel(status) {
  return status === "SUCCESS" ? "Berhasil" : status === "PENDING" ? "Pending" : status === "FAILED" ? "Gagal" : "Batal";
}

function getCellValue(row, field) {
  if (field.includes(".")) {
    const parts = field.split(".");
    let val = row;
    for (const p of parts) {
      if (val == null) return "-";
      val = val[p];
    }
    return val ?? "-";
  }
  return row[field] ?? "-";
}

function monthLabel(row) {
  return row.monthYearView || row.monthYear || "-";
}

const totalAmountRecap = computed(() =>
  recapData.value.reduce((s, i) => s + Number(i.totalAmount || 0), 0)
);
const totalCountRecap = computed(() =>
  recapData.value.reduce((s, i) => s + Number(i.totalCount || 0), 0)
);
function getStatusRecap(status) {
  const found = recapData.value.find((i) => i.status === status);
  return found ? { amount: Number(found.totalAmount || 0), count: Number(found.totalCount || 0) } : { amount: 0, count: 0 };
}

const totalPages = computed(() => Math.max(1, Math.ceil(totalRows.value / params.value.pageSize)));
const selectableRows = computed(() => list.value.filter((r) => !isProtected(r)));
const allSelected = computed(() => selectableRows.value.length > 0 && selectableRows.value.every((r) => selectedIds.value.includes(r.id)));

async function fetchList() {
  loading.value = true;
  try {
    const p = {
      page: params.value.page,
      pageSize: params.value.pageSize,
      sortKey: params.value.sortKey,
      sortOrder: params.value.sortOrder,
      paymentType: params.value.paymentType,
    };
    if (params.value.search) p.search = params.value.search;
    if (params.value.status) p.status = params.value.status;
    if (params.value.paymentMethod) p.paymentMethod = params.value.paymentMethod;
    if (params.value.approveBy) p.approveBy = params.value.approveBy;
    if (params.value.regionId) p.regionId = params.value.regionId;
    if (params.value.billingDate) p.billingDate = params.value.billingDate;
    if (params.value.dueDate) p.dueDate = params.value.dueDate;
    if (params.value.suspendDate) p.suspendDate = params.value.suspendDate;
    if (period.value.length === 2) p.date = [period.value[0], period.value[1]];
    else if (period.value.length === 1) p.date = period.value[0];

    const res = await ApiService.query("isp/history_payment/list", { params: p });
    if (res.data.success) {
      list.value = res.data.data?.rows || [];
      totalRows.value = res.data.data?.count || 0;
      recapData.value = res.data.recap || [];
    } else {
      list.value = [];
      totalRows.value = 0;
      recapData.value = [];
    }
  } catch (e) {
    toast.error("Gagal", e.response?.data?.message || "Gagal mengambil data transaksi", 3000);
  } finally {
    loading.value = false;
  }
}

async function fetchOptions() {
  ApiService.query("isp/history_payment/payment_method_filter", {})
    .then((res) => {
      if (res.data.success) {
        paymentMethodOptions.value = [
          { label: "Semua Metode", value: "" },
          ...(res.data.data || []).map((i) => ({ label: i.accountName, value: i.id })),
        ];
      }
    })
    .catch(() => {});
  ApiService.query("isp/history_payment/user_list_filter", {})
    .then((res) => {
      if (res.data.success) {
        approveByOptions.value = [
          { label: "Semua", value: "" },
          { label: "System", value: "system" },
          { label: "Manual System", value: "manual_system" },
          ...(res.data.data || []).map((i) => ({ label: i.name, value: i.name })),
        ];
      }
    })
    .catch(() => {});
  ApiService.query("isp/region/list", {})
    .then((res) => {
      if (res.data.success) {
        const rows = res.data.data?.rows || res.data.data || [];
        regionOptions.value = [{ label: "Semua Wilayah", value: "" }, ...rows.map((i) => ({ label: i.name, value: i.id }))];
      }
    })
    .catch(() => {});
}

let searchTimer = null;
function onSearch() {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    params.value.page = 1;
    fetchList();
  }, 400);
}

function applyFilter() {
  params.value.page = 1;
  fetchList();
}

function resetFilter() {
  params.value.search = "";
  params.value.status = "";
  params.value.paymentMethod = "";
  params.value.approveBy = "";
  params.value.regionId = "";
  params.value.billingDate = "";
  params.value.dueDate = "";
  params.value.suspendDate = "";
  period.value = [currentMonth()];
  periodTouched.value = false;
  params.value.page = 1;
  fetchList();
}

function handleDateFilter(filter) {
  params.value.billingDate = "";
  params.value.dueDate = "";
  params.value.suspendDate = "";
  if (filter.type && filter.startDay) {
    let payload = filter.startDay.toString();
    if (filter.endDay && filter.startDay !== filter.endDay) payload = `${filter.startDay}_${filter.endDay}`;
    if (filter.type === "billingDate") params.value.billingDate = payload;
    else if (filter.type === "dueDate") params.value.dueDate = payload;
    else if (filter.type === "suspendDate") params.value.suspendDate = payload;
  }
  params.value.page = 1;
  fetchList();
}

function handleResetDateFilter() {
  params.value.billingDate = "";
  params.value.dueDate = "";
  params.value.suspendDate = "";
  params.value.page = 1;
  fetchList();
}

function onPeriodChange(val) {
  periodTouched.value = !!(val && val.length);
  if (val && val.length) localStorage.setItem("isp_transaction_period_filter", JSON.stringify(val));
  else localStorage.removeItem("isp_transaction_period_filter");
  params.value.page = 1;
  fetchList();
}

function goPage(p) {
  if (p >= 1 && p <= totalPages.value) {
    params.value.page = p;
    fetchList();
  }
}

function toggleSelect(id) {
  const row = list.value.find((r) => r.id === id);
  if (row && isProtected(row)) return;
  const idx = selectedIds.value.indexOf(id);
  if (idx > -1) selectedIds.value.splice(idx, 1);
  else selectedIds.value.push(id);
}

function toggleSelectAll() {
  selectedIds.value = allSelected.value ? [] : selectableRows.value.map((r) => r.id);
}

function toggleMenu(event, row) {
  event.stopPropagation();
  openMenuId.value = openMenuId.value === row.id ? null : row.id;
}
function closeMenu() {
  openMenuId.value = null;
}

function onSendMessage(row) {
  closeMenu();
  if (!row.member) {
    toast.warn("Perhatian", "Data pelanggan tidak tersedia", 3000);
    return;
  }
  selectedMember.value = row.member;
  openSend.value = true;
}

function openApprove(row) {
  closeMenu();
  isMultipleApprove.value = false;
  approvePayment.value = row;
  approveIds.value = [row.id];
  openApproveModal.value = true;
}

const selectedPendingIds = computed(() =>
  list.value.filter((r) => selectedIds.value.includes(r.id) && (r.status === "PENDING" || r.status === "PARTIAL")).map((r) => r.id)
);

const hasSelectedSuccess = computed(() =>
  list.value.some((r) => selectedIds.value.includes(r.id) && r.status === "SUCCESS")
);

function openBulkApprove() {
  if (hasSelectedSuccess.value) {
    toast.warn("Perhatian", "Tidak dapat menerima pembayaran: ada invoice yang sudah SUCCESS", 3000);
    return;
  }
  const pending = selectedPendingIds.value;
  if (pending.length === 0) {
    toast.warn("Perhatian", "Tidak ada invoice PENDING yang dipilih", 3000);
    return;
  }
  isMultipleApprove.value = true;
  approvePayment.value = null;
  approveIds.value = pending;
  openApproveModal.value = true;
}

function onApproved() {
  selectedIds.value = [];
  fetchList();
}

function changeSuspend(row) {
  closeMenu();
  const member = row.member;
  if (!member) return;
  const isolir = !member.isolir;
  const name = member.user?.name || member.name || "pelanggan";
  confirm.show({
    title: isolir ? "Isolir Pelanggan" : "Aktifkan Pelanggan",
    message: `Yakin ${isolir ? "isolir" : "aktifkan"} ${name}?`,
    acceptLabel: "Ya",
    onAccept: async () => {
      try {
        const res = await ApiService.put(`isp/member/change_suspend/${member.id}`, { isolir });
        if (res.data.success) {
          toast.success("Berhasil", res.data.message || "Status berhasil diubah", 3000);
          fetchList();
        } else {
          toast.error("Gagal", res.data.message || "Gagal mengubah status", 3000);
        }
      } catch (e) {
        toast.error("Gagal", e.response?.data?.message || e.message, 3000);
      }
    },
  });
}

function changeDisable(row) {
  closeMenu();
  const member = row.member;
  if (!member) return;
  const isDisabled = member.status === 1;
  const name = member.user?.name || member.name || "pelanggan";
  confirm.show({
    title: isDisabled ? "Disable Pelanggan" : "Enable Pelanggan",
    message: `Yakin ${isDisabled ? "disable" : "enable"} ${name}?`,
    acceptLabel: "Ya",
    onAccept: async () => {
      try {
        const res = await ApiService.put(`isp/member/change_disable/${member.id}`, { isDisabled });
        if (res.data.success) {
          toast.success("Berhasil", res.data.message || "Status berhasil diubah", 3000);
          fetchList();
        } else {
          toast.error("Gagal", res.data.message || "Gagal mengubah status", 3000);
        }
      } catch (e) {
        toast.error("Gagal", e.response?.data?.message || e.message, 3000);
      }
    },
  });
}

function printInvoice(row) {
  closeMenu();
  router.push({ name: "transaction_invoice", params: { invoiceId: row.invoiceId } });
}

function openPaymentPage(row) {
  if (!row.invoiceId) return;
  window.open(`${window.location.origin}/member_payment?code=${encodeURIComponent(row.invoiceId)}`, "_blank");
}

function deleteItem(row) {
  closeMenu();
  confirm.show({
    title: "Hapus Transaksi",
    message: `Hapus transaksi ${row.invoiceId}?`,
    acceptLabel: "Hapus",
    onAccept: async () => {
      try {
        const res = await ApiService.delete(`isp/history_payment/delete/${row.id}`);
        if (res.data.success) {
          toast.success("Berhasil", res.data.message || "Transaksi dihapus", 3000);
          fetchList();
        } else {
          toast.error("Gagal", res.data.message || "Gagal menghapus transaksi", 3000);
        }
      } catch (e) {
        toast.error("Gagal", e.response?.data?.message || e.message, 3000);
      }
    },
  });
}

function deleteBulk() {
  const count = selectedIds.value.length;
  if (!count) return;
  confirm.show({
    title: "Hapus Transaksi",
    message: `Hapus ${count} transaksi terpilih?`,
    acceptLabel: "Hapus",
    onAccept: async () => {
      try {
        const res = await ApiService.post("isp/history_payment/delete_multiple", { invoiceIds: selectedIds.value });
        if (res.data.success) {
          toast.success("Berhasil", res.data.message || "Transaksi dihapus", 3000);
          selectedIds.value = [];
          fetchList();
        } else {
          toast.error("Gagal", res.data.message || "Gagal menghapus transaksi", 3000);
        }
      } catch (e) {
        toast.error("Gagal", e.response?.data?.message || e.message, 3000);
      }
    },
  });
}

function onDocClick() {
  closeMenu();
  showColumnPicker.value = false;
  showFilterPopover.value = false;
}

onMounted(() => {
  try {
    const saved = localStorage.getItem("isp_transaction_period_filter");
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length) {
        period.value = parsed;
        periodTouched.value = true;
      }
    }
  } catch {}
  loadColumns();
  fetchList();
  fetchOptions();
  document.addEventListener("click", onDocClick);
});

onUnmounted(() => {
  clearTimeout(searchTimer);
  document.removeEventListener("click", onDocClick);
});
</script>

<template>
  <div class="h-full flex flex-col bg-white dark:bg-[#0c0c0c]">
    <!-- Header -->
    <div class="px-4 py-3 flex-shrink-0 border-b border-gray-200 dark:border-[#262626]">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 class="text-base font-bold text-gray-900 dark:text-white">Riwayat Transaksi</h1>
          <p class="text-xs text-gray-500 dark:text-[#878787] mt-0.5">{{ totalRows }} transaksi</p>
        </div>
      </div>

      <!-- Recap -->
      <div v-if="activeFilterCount > 0 && recapData.length > 0" class="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3">
        <div class="bg-gray-50 dark:bg-white/5 rounded-lg p-2 border border-gray-100 dark:border-[#262626]">
          <p class="text-[9px] text-gray-500 dark:text-[#878787] uppercase">Total</p>
          <p class="text-sm font-bold text-gray-900 dark:text-white">{{ totalCountRecap }} <span class="text-[9px] font-normal text-gray-400">item</span></p>
          <p class="text-[9px] text-gray-600 dark:text-zinc-400">{{ formatCurrency(totalAmountRecap) }}</p>
        </div>
        <div class="bg-emerald-50 dark:bg-emerald-500/10 rounded-lg p-2 border border-emerald-100 dark:border-emerald-500/20">
          <p class="text-[9px] text-emerald-600 dark:text-emerald-300 uppercase">Berhasil</p>
          <p class="text-sm font-bold text-emerald-700 dark:text-emerald-200">{{ getStatusRecap('SUCCESS').count }} <span class="text-[9px] font-normal text-emerald-400">item</span></p>
          <p class="text-[9px] text-emerald-600 dark:text-emerald-300">{{ formatCurrency(getStatusRecap('SUCCESS').amount) }}</p>
        </div>
        <div class="bg-amber-50 dark:bg-amber-500/10 rounded-lg p-2 border border-amber-100 dark:border-amber-500/20">
          <p class="text-[9px] text-amber-600 dark:text-amber-300 uppercase">Pending</p>
          <p class="text-sm font-bold text-amber-700 dark:text-amber-200">{{ getStatusRecap('PENDING').count }} <span class="text-[9px] font-normal text-amber-400">item</span></p>
          <p class="text-[9px] text-amber-600 dark:text-amber-300">{{ formatCurrency(getStatusRecap('PENDING').amount) }}</p>
        </div>
        <div class="bg-red-50 dark:bg-red-500/10 rounded-lg p-2 border border-red-100 dark:border-red-500/20">
          <p class="text-[9px] text-red-600 dark:text-red-300 uppercase">Gagal/Batal</p>
          <p class="text-sm font-bold text-red-700 dark:text-red-200">{{ getStatusRecap('FAILED').count + getStatusRecap('CANCEL').count }} <span class="text-[9px] font-normal text-red-400">item</span></p>
          <p class="text-[9px] text-red-600 dark:text-red-300">{{ formatCurrency(getStatusRecap('FAILED').amount + getStatusRecap('CANCEL').amount) }}</p>
        </div>
      </div>
    </div>

    <!-- Filter Bar -->
    <div class="flex flex-wrap items-center gap-2 px-4 py-2 border-b border-gray-200 dark:border-[#262626] flex-shrink-0">
      <!-- Filter popover -->
      <div class="relative">
        <button @click.stop="showFilterPopover = !showFilterPopover" class="flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-gray-600 dark:text-[#a3a3a3] bg-white dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded hover:bg-gray-50 dark:hover:bg-[#2a2a2a] cursor-pointer">
          <WikuIcon name="filter" size="11" /> Filter
          <span v-if="activeFilterCount > 0" class="px-1.5 py-0.5 rounded-full bg-primary text-white text-[9px] font-bold leading-none">{{ activeFilterCount }}</span>
        </button>
        <div v-if="showFilterPopover" @click.stop class="absolute left-0 top-full mt-1 z-50 w-72 max-w-[calc(100vw-2rem)] bg-white dark:bg-[#1a1a1a] border border-gray-200 dark:border-[#262626] rounded-lg shadow-lg p-3">
          <div class="flex items-center justify-between mb-3">
            <p class="text-[11px] font-semibold text-gray-800 dark:text-zinc-200">Filter Transaksi</p>
            <button v-if="activeFilterCount > 0" @click="resetFilter" class="flex items-center gap-1 text-[10px] text-gray-500 dark:text-[#878787] hover:text-gray-700 dark:hover:text-white cursor-pointer border-0 bg-transparent">
              <WikuIcon name="x" size="10" /> Reset
            </button>
          </div>
          <div class="space-y-3">
            <div>
              <label class="block text-[10px] font-medium text-gray-500 dark:text-[#878787] mb-1">Status</label>
              <WSelect v-model="params.status" :options="statusOptions" size="xs" class="w-full" @change="applyFilter" />
            </div>
            <div>
              <label class="block text-[10px] font-medium text-gray-500 dark:text-[#878787] mb-1">Akun Kas/Bank</label>
              <WSelect v-model="params.paymentMethod" :options="paymentMethodOptions" size="xs" class="w-full" @change="applyFilter" />
            </div>
            <div>
              <label class="block text-[10px] font-medium text-gray-500 dark:text-[#878787] mb-1">Diproses Oleh</label>
              <WSelect v-model="params.approveBy" :options="approveByOptions" size="xs" class="w-full" @change="applyFilter" />
            </div>
            <div>
              <label class="block text-[10px] font-medium text-gray-500 dark:text-[#878787] mb-1">Wilayah</label>
              <WSelect v-model="params.regionId" :options="regionOptions" size="xs" class="w-full" @change="applyFilter" />
            </div>
          </div>
        </div>
      </div>

      <!-- Filter Tagihan -->
      <DateFilterPopover
        :active-billing="params.billingDate"
        :active-due="params.dueDate"
        :active-suspend="params.suspendDate"
        @apply-filter="handleDateFilter"
        @reset-filter="handleResetDateFilter"
      />

      <!-- Periode -->
      <div class="flex items-center gap-1.5">
        <span class="hidden sm:inline text-[11px] text-gray-400 dark:text-[#878787]">Periode</span>
        <MonthRangePicker v-model="period" clearable @change="onPeriodChange" />
      </div>

      <div class="flex-1"></div>

      <!-- Buat Invoice -->
      <div v-if="canCreateInvoice" class="flex items-center">
        <button @click="openAdd" class="flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-white bg-primary hover:bg-primary-hover border border-transparent rounded whitespace-nowrap cursor-pointer" title="Buat Invoice Baru">
          <WikuIcon name="plus" size="11" /> Buat Invoice
        </button>
      </div>

      <!-- Search + Kolom -->
      <div class="flex items-center gap-2 w-full sm:w-auto">
        <div class="flex items-center gap-1.5 bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded px-2 py-0.5 text-[11px] flex-1 sm:w-56">
          <WikuIcon name="search" size="11" class="text-gray-400 dark:text-[#878787]" />
          <input v-model="params.search" @input="onSearch" placeholder="Cari invoice / nama..." class="bg-transparent border-none outline-none text-gray-700 dark:text-zinc-300 placeholder-gray-400 dark:placeholder-[#878787] w-full text-[11px]" />
        </div>
        <div class="relative" ref="columnPickerRef">
          <button @click.stop="showColumnPicker = !showColumnPicker" class="flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-gray-600 dark:text-[#a3a3a3] bg-white dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded hover:bg-gray-50 dark:hover:bg-[#2a2a2a] cursor-pointer whitespace-nowrap" title="Kustom Kolom">
            <WikuIcon name="list" size="11" /> Kolom
          </button>
          <div v-if="showColumnPicker" @click.stop class="absolute right-0 top-full mt-1 z-50 w-52 bg-white dark:bg-[#1a1a1a] border border-gray-200 dark:border-[#262626] rounded-lg shadow-lg p-1.5">
            <p class="text-[10px] font-semibold text-gray-400 uppercase tracking-wide px-1.5 py-1">Tampilkan Kolom</p>
            <div class="max-h-72 overflow-y-auto">
              <button v-for="c in allColumns" :key="c.field" @click="toggleColumn(c.field)" class="w-full flex items-center gap-2 px-1.5 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#222] rounded border-0 bg-transparent cursor-pointer text-left">
                <WikuIcon :name="visibleFields.includes(c.field) ? 'check-square' : 'square'" size="12" :class="visibleFields.includes(c.field) ? 'text-primary' : 'text-gray-300 dark:text-[#555]'" />
                {{ c.header }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Bulk bar -->
    <div v-if="selectedIds.length > 0" class="flex items-center gap-2 px-4 py-1.5 bg-primary/5 border-b border-gray-200 dark:border-[#262626] flex-shrink-0">
      <span class="text-[11px] font-medium text-primary">{{ selectedIds.length }} dipilih</span>
      <button
        :disabled="hasSelectedSuccess"
        :title="hasSelectedSuccess ? 'Tidak dapat menerima: ada invoice yang sudah SUCCESS' : 'Terima pembayaran terpilih'"
        @click="openBulkApprove"
        class="flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium border rounded disabled:opacity-40 disabled:cursor-not-allowed"
        :class="hasSelectedSuccess
          ? 'text-green-700/50 dark:text-green-400/50 bg-green-50/50 dark:bg-green-500/5 border-green-200/60 dark:border-green-800/60'
          : 'text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-500/10 border-green-200 dark:border-green-800 hover:bg-green-100 dark:hover:bg-green-500/20'"
      >
        <WikuIcon name="hand-coins" size="11" /> Terima
      </button>
      <button @click="deleteBulk" class="flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-800 rounded hover:bg-red-100 dark:hover:bg-red-500/20 cursor-pointer">
        <WikuIcon name="trash-2" size="11" /> Hapus
      </button>
    </div>

    <!-- Table -->
    <div class="flex-1 overflow-auto">
      <table class="w-full border-collapse min-w-[700px]">
        <thead>
          <tr class="bg-gray-50 dark:bg-[#151515]">
            <th class="w-8 px-2 py-1.5 border-b border-gray-200 dark:border-[#262626]">
              <input type="checkbox" class="w-3 h-3 cursor-pointer" :checked="allSelected" @change="toggleSelectAll" />
            </th>
            <th v-for="col in visibleColumns" :key="col.field" class="text-[11px] text-gray-400 dark:text-[#878787] font-medium px-2 py-1.5 text-left border-b border-gray-200 dark:border-[#262626] whitespace-nowrap">{{ col.header }}</th>
            <th class="w-10 px-2 py-1.5 border-b border-gray-200 dark:border-[#262626]"></th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="loading">
            <td :colspan="visibleColumns.length + 2" class="px-2 py-10 text-center text-[11px] text-gray-400">Memuat...</td>
          </tr>
          <tr v-else-if="list.length === 0">
            <td :colspan="visibleColumns.length + 2" class="px-2 py-16 text-center text-[11px] text-gray-400">
              <WikuIcon name="inbox" size="24" class="mx-auto mb-2 text-gray-300 dark:text-[#555]" />
              Tidak ada data transaksi
            </td>
          </tr>
          <tr v-for="row in list" :key="row.id" class="hover:bg-gray-50 dark:hover:bg-white/[0.02]" :class="{ 'bg-gray-50 dark:bg-white/[0.04]': selectedIds.includes(row.id) }">
            <td class="px-2 py-1.5 border-b border-gray-100 dark:border-[#262626]/50">
              <input type="checkbox" class="w-3 h-3 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40" :checked="selectedIds.includes(row.id)" :disabled="isProtected(row)" :title="isProtected(row) ? 'Invoice sistem tidak dapat dihapus' : ''" @change="toggleSelect(row.id)" />
            </td>
            <td v-for="col in visibleColumns" :key="col.field" class="px-2 py-1.5 border-b border-gray-100 dark:border-[#262626]/50 text-[11px] text-gray-700 dark:text-zinc-300 whitespace-nowrap">
              <template v-if="col.field === 'status'">
                <span class="inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-bold rounded border" :class="statusClass(row.status)">{{ statusLabel(row.status) }}</span>
              </template>
              <template v-else-if="col.field === 'member.isolir'">
                <span v-if="row.member?.isolir" class="inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-bold rounded border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400">ISOLIR</span>
                <span v-else class="text-gray-400 dark:text-[#878787]">-</span>
              </template>
              <template v-else-if="col.field === 'invoiceId'">
                <button @click.stop="openPaymentPage(row)" class="font-mono text-primary hover:underline cursor-pointer border-0 bg-transparent p-0 text-[11px]" title="Buka halaman pembayaran">
                  {{ row.invoiceId }}
                </button>
              </template>
              <template v-else-if="col.field === 'monthYear'">
                {{ monthLabel(row) }}
              </template>
              <template v-else-if="currencyFields.includes(col.field)">
                {{ formatCurrency(getCellValue(row, col.field)) }}
              </template>
              <template v-else-if="col.field === 'approveDate'">
                {{ row.approveDate ? formatDate(row.approveDate) : '-' }}
              </template>
              <template v-else>
                {{ getCellValue(row, col.field) }}
              </template>
            </td>
            <td class="px-2 py-1.5 border-b border-gray-100 dark:border-[#262626]/50 relative">
              <div class="flex items-center justify-end gap-1">
                <button v-if="row.status === 'PENDING' || row.status === 'PARTIAL'" @click="openApprove(row)" class="p-1 rounded hover:bg-green-100 dark:hover:bg-green-500/20 text-green-600 dark:text-green-400 cursor-pointer border-0 bg-transparent" title="Terima Pembayaran">
                  <WikuIcon name="hand-coins" size="14" />
                </button>
                <button @click="toggleMenu($event, row)" class="p-1 rounded hover:bg-gray-100 dark:hover:bg-[#222] text-gray-500 dark:text-zinc-400 cursor-pointer border-0 bg-transparent" title="Opsi">
                  <WikuIcon name="ellipsis-vertical" size="14" />
                </button>
              </div>
              <div v-if="openMenuId === row.id" @click.stop class="absolute right-0 top-full mt-1 z-50 w-52 bg-white dark:bg-[#1a1a1a] border border-gray-200 dark:border-[#262626] rounded-lg shadow-lg py-1 text-left">
                <button v-if="row.status === 'PENDING' || row.status === 'PARTIAL'" @click="openApprove(row)" class="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#222] border-0 bg-transparent cursor-pointer">
                  <WikuIcon name="hand-coins" size="12" class="text-green-500" /> Terima Pembayaran
                </button>
                <button v-if="canEditInvoice && !isProtected(row)" @click="openEdit(row)" class="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#222] border-0 bg-transparent cursor-pointer">
                  <WikuIcon name="pencil" size="12" class="text-gray-400" /> Edit Invoice
                </button>
                <button @click="onSendMessage(row)" class="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#222] border-0 bg-transparent cursor-pointer">
                  <WikuIcon name="message-circle" size="12" class="text-green-500" /> WhatsApp
                </button>
                <button @click="changeSuspend(row)" class="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#222] border-0 bg-transparent cursor-pointer">
                  <WikuIcon :name="row.member?.isolir ? 'check' : 'ban'" size="12" class="text-gray-400" />
                  {{ row.member?.isolir ? 'Aktifkan Pelanggan' : 'Isolir Pelanggan' }}
                </button>
                <button @click="changeDisable(row)" class="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#222] border-0 bg-transparent cursor-pointer">
                  <WikuIcon :name="row.member?.status === 1 ? 'x-circle' : 'check-circle'" size="12" class="text-gray-400" />
                  {{ row.member?.status === 1 ? 'Disable Pelanggan' : 'Enable Pelanggan' }}
                </button>
                <button @click="printInvoice(row)" class="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#222] border-0 bg-transparent cursor-pointer">
                  <WikuIcon name="receipt" size="12" class="text-gray-400" /> Cetak Invoice
                </button>
                <div class="border-t border-gray-100 dark:border-[#333] my-0.5"></div>
                <button v-if="!isProtected(row)" @click="deleteItem(row)" class="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 border-0 bg-transparent cursor-pointer">
                  <WikuIcon name="trash-2" size="12" /> Hapus
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Pagination -->
    <div v-if="!loading && list.length > 0" class="flex items-center justify-between px-4 py-2 border-t border-gray-200 dark:border-[#262626] text-[11px] text-gray-500 dark:text-[#878787] flex-shrink-0">
      <span>{{ totalRows }} transaksi</span>
      <div class="flex items-center gap-1">
        <button @click="goPage(params.page - 1)" :disabled="params.page === 1" class="px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-[#222] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer border-0 bg-transparent">&lsaquo;</button>
        <button v-for="p in totalPages" :key="p" @click="goPage(p)" :class="['px-2 py-1 rounded min-w-[24px] text-center cursor-pointer border-0', p === params.page ? 'bg-primary text-white' : 'bg-transparent text-gray-500 dark:text-[#878787] hover:bg-gray-100 dark:hover:bg-[#222]']">{{ p }}</button>
        <button @click="goPage(params.page + 1)" :disabled="params.page === totalPages" class="px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-[#222] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer border-0 bg-transparent">&rsaquo;</button>
      </div>
    </div>

    <SendMessageCustomer v-if="openSend" :member="selectedMember" @close="openSend = false; selectedMember = null" @sent="fetchList" />
    <ApprovePayment
      :visible="openApproveModal"
      :payment="approvePayment"
      :payment-ids="approveIds"
      :is-multiple="isMultipleApprove"
      @update:visible="openApproveModal = $event"
      @refresh="onApproved"
    />
    <AddTransaction :visible="openAddModal" mode="add" @update:visible="openAddModal = $event" @refresh="fetchList" />
    <AddTransaction :visible="openEditModal" mode="edit" :invoice="editRow" @update:visible="openEditModal = $event" @refresh="fetchList" />
  </div>
</template>
