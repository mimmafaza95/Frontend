<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from "vue";
import { useRouter, useRoute } from "vue-router";
import AppIcon from "@/components/AppIcon.vue";
import { useToastStore } from "@/stores/toast";
import { useConfirmStore } from "@/stores/confirm";
import ApiService from "@/service/ApiService";
import AddCustomer from "./AddCustomer.vue";
import AddMassal from "./AddMassal.vue";
import EditCustomer from "./EditCustomer.vue";
import DeleteCustomer from "./DeleteCustomer.vue";
import DetailCustomer from "./DetailCustomer.vue";
import ExportCustomer from "./ExportCustomer.vue";
import SendMessageCustomer from "./SendMessageCustomer.vue";
import RemoteRouterCustomer from "./RemoteRouterCustomer.vue";
import DateFilterPopover from "./components/DateFilterPopover.vue";
import SummaryCustomerDetail from "./components/SummaryCustomerDetail.vue";
import ImportExcelCustomer from "./components/ImportExcelCustomer.vue";
import AddMitra from "@/views/mitra/AddMitra.vue";
import EditMitra from "@/views/mitra/EditMitra.vue";
import DeleteMitra from "@/views/mitra/DeleteMitra.vue";
import MitraExport from "@/views/mitra/MitraExport.vue";
import ImpersonateMitra from "@/views/mitra/ImpersonateMitra.vue";
import { useMikrotikStore } from "@/store/modules/mikrotik";
import { usePackageStore } from "@/store/modules/package";
import { useRegionStore } from "@/store/modules/region";
import { useCustomerFormStore } from "@/store/modules/customerForm";
import socket from "@/service/Socket.js";
import ModalHistoryConnection from "./components/ModalHistoryConnection.vue";

const props = defineProps({
  scope: { type: String, default: "customer" },
});
const isMitra = computed(() => props.scope === "mitra");

const router = useRouter();
const route = useRoute();
const toast = useToastStore();
const confirm = useConfirmStore();
const mikrotikStore = useMikrotikStore();
const packageStore = usePackageStore();
const regionStore = useRegionStore();
const formStore = useCustomerFormStore();

const searchQuery = ref("");
let searchTimer = null;

function onSearchInput() {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => fetchCustomers(1), 400);
}

onUnmounted(() => clearTimeout(searchTimer));
const loading = ref(false);
const list = ref([]);
const totalRows = ref(0);
const currentPage = ref(1);
const pageSize = 15;
const openCreate = ref(false);
const openMassal = ref(false);
const openEdit = ref(false);
const openDelete = ref(false);
const openDetail = ref(false);
const openExport = ref(false);
const openImport = ref(false);
const openMitraImport = ref(false);
const openSend = ref(false);
const openMitraCreate = ref(false);
const mitraInitialData = ref(null);
const openMitraEdit = ref(false);
const openMitraDelete = ref(false);
const openMitraMassal = ref(false);
const openMitraExport = ref(false);
const openMitraImpersonate = ref(false);
const selectedMitra = ref(null);

function onMitraEdit(row) { closeMenu(); selectedMitra.value = row; openMitraEdit.value = true; }
function onMitraDelete(row) { closeMenu(); selectedMitra.value = row; openMitraDelete.value = true; }
function onMitraImpersonate(row) { closeMenu(); selectedMitra.value = row; openMitraImpersonate.value = true; }

function onMitraSuspend(row) {
  closeMenu();
  confirm.show({
    title: "Suspend Mitra",
    message: `Yakin suspend ${row.name}? Mitra tidak akan bisa login.`,
    acceptLabel: "Ya",
    onAccept: async () => {
      try {
        const res = await ApiService.put(`isp/mitra/change_suspend/${row.id}`, { suspend: true });
        if (res.data.success) {
          toast.success("Berhasil", res.data.message || "Mitra berhasil disuspend", 3000);
          fetchCustomers(currentPage.value);
        } else {
          toast.error("Gagal", res.data.message || "Gagal menyuspend mitra", 3000);
        }
      } catch (e) {
        toast.error("Gagal", e.response?.data?.message || e.message, 3000);
      }
    },
  });
}

function onMitraAktivasi(row) {
  closeMenu();
  confirm.show({
    title: "Aktivasi Mitra",
    message: `Yakin aktivasi ${row.name}?`,
    acceptLabel: "Ya",
    onAccept: async () => {
      try {
        const res = await ApiService.put(`isp/mitra/change_suspend/${row.id}`, { suspend: false });
        if (res.data.success) {
          toast.success("Berhasil", res.data.message || "Mitra berhasil diaktivasi", 3000);
          fetchCustomers(currentPage.value);
        } else {
          toast.error("Gagal", res.data.message || "Gagal mengaktivasi mitra", 3000);
        }
      } catch (e) {
        toast.error("Gagal", e.response?.data?.message || e.message, 3000);
      }
    },
  });
}

function onMitraIsolir(row) {
  closeMenu();
  const isolir = !row.isolir;
  confirm.show({
    title: isolir ? "Isolir Mitra" : "Aktifkan Mitra",
    message: `Yakin ${isolir ? "isolir" : "aktifkan"} ${row.name}?`,
    acceptLabel: "Ya",
    onAccept: async () => {
      try {
        const res = await ApiService.put(`isp/mitra/change_isolir/${row.id}`, { isolir });
        if (res.data.success) {
          toast.success("Berhasil", res.data.message || "Status berhasil diubah", 3000);
          fetchCustomers(currentPage.value);
        } else {
          toast.error("Gagal", res.data.message || "Gagal mengubah status", 3000);
        }
      } catch (e) {
        toast.error("Gagal", e.response?.data?.message || e.message, 3000);
      }
    },
  });
}
const openRemote = ref(false);
const selectedCustomer = ref(null);
const openMenuId = ref(null);
const openHistoryDialog = ref(false);
const historyMember = ref(null);
const selectedIds = ref([]);
const sortKey = ref("createdAt");
const sortOrder = ref("DESC");
const showFilter = ref(false);
const filterRef = ref(null);
const mikrotikFilter = ref("");
const filterService = ref("");
const selectFilter = ref("");
const mitraStatus = ref("");
const mitraStatusOptions = [
  { name: "Semua", value: "" },
  { name: "Aktif", value: "1" },
  { name: "Isolir", value: "isolir" },
  { name: "Suspend", value: "suspend" },
];
const filterVendorPackageId = ref("");
const filterRegionId = ref("");
const filterBillingDate = ref("");
const filterDueDate = ref("");
const filterSuspendDate = ref("");
const filterIsolir = [
  { name: "Semua", code: "" },
  { name: "Aktif", code: "false" },
  { name: "Isolir", code: "true" },
  { name: "Disable", code: "disable" },
];
const serviceOptions = [
  { name: "Semua", value: "" },
  { name: "Hotspot", value: "hotspot" },
  { name: "PPPoE", value: "ppoe" },
  { name: "Static", value: "static" },
];
const mikrotikList = computed(() => mikrotikStore.list || []);
const allPaket = computed(() => packageStore.list || []);
const regionOptions = computed(() => regionStore.list || []);
const showColumnPicker = ref(false);
const columnPickerRef = ref(null);

function toggleFilter(e) {
  e.stopPropagation();
  showFilter.value = !showFilter.value;
}
function onDocMouseDown(e) {
  if (!showFilter.value) return;
  if (filterRef.value?.contains(e.target)) return;
  if (e.target.closest?.("[data-wselect-menu]")) return;
  showFilter.value = false;
}
function toggleMulti(arr, id) {
  const i = arr.indexOf(id);
  if (i > -1) arr.splice(i, 1); else arr.push(id);
}
function resetFilter() {
  mikrotikFilter.value = "";
  filterService.value = "";
  selectFilter.value = "";
  filterVendorPackageId.value = "";
  filterRegionId.value = "";
  fetchCustomers(1);
}
function resetMitraFilter() {
  mitraStatus.value = "";
  mikrotikFilter.value = "";
  filterService.value = "";
  filterVendorPackageId.value = "";
  filterRegionId.value = "";
  fetchCustomers(1);
}
function handleDateFilter(f) {
  filterBillingDate.value = "";
  filterDueDate.value = "";
  filterSuspendDate.value = "";
  if (f.type && f.startDay) {
    let payload = String(f.startDay);
    if (f.endDay && f.startDay !== f.endDay) payload = `${f.startDay}_${f.endDay}`;
    if (f.type === "billingDate") filterBillingDate.value = payload;
    else if (f.type === "dueDate") filterDueDate.value = payload;
    else if (f.type === "suspendDate") filterSuspendDate.value = payload;
  }
  fetchCustomers(1);
}
function handleResetDateFilter() {
  filterBillingDate.value = "";
  filterDueDate.value = "";
  filterSuspendDate.value = "";
  fetchCustomers(1);
}

function toggleColumnPicker(e) {
  e.stopPropagation();
  showColumnPicker.value = !showColumnPicker.value;
  if (showColumnPicker.value) {
    setTimeout(() => document.addEventListener("click", closeColumnPicker), 0);
  }
}

function closeColumnPicker() {
  showColumnPicker.value = false;
  document.removeEventListener("click", closeColumnPicker);
}

onUnmounted(() => document.removeEventListener("click", closeColumnPicker));
onUnmounted(() => document.removeEventListener("click", closeMenu));
onUnmounted(() => document.removeEventListener("mousedown", onDocMouseDown, true));

const summary = ref({ totalMember: 0, countActiveMember: 0, countIsolir: 0, countDisconnect: 0, countDisable: 0 });
const openSummary = ref(false);
const summaryType = ref("");

function openSummaryDetail(type) {
  if (isMitra.value) {
    mitraStatus.value = type === "active" ? "1" : type === "disable" ? "0" : "";
    currentPage.value = 1;
    fetchCustomers(1);
    return;
  }
  summaryType.value = type;
  openSummary.value = true;
}

const customerColumns = [
  { field: "user.name", header: "Pelanggan", width: "w-[140px]" },
  { field: "customerCode", header: "ID", width: "w-[110px]" },
  { field: "user.email", header: "Email", width: "w-[160px]" },
  { field: "whatsappNo", header: "Telepon", width: "w-[120px]" },
  { field: "username", header: "Username", width: "w-[120px]" },
  { field: "password", header: "Password", width: "w-[100px]" },
  { field: "memberType", header: "Service", width: "w-[80px]" },
  { field: "vendor_package.name", header: "Paket", width: "w-[120px]" },
  { field: "price", header: "Harga", width: "w-[80px]" },
  { field: "billingDate", header: "Tagihan", width: "w-[70px]" },
  { field: "status", header: "Status", width: "w-[80px]" },
  { field: "address", header: "Alamat", width: "w-[160px]" },
  { field: "createdAt", header: "Tgl Dibuat", width: "w-[140px]" },
];

const mitraColumns = [
  { field: "name", header: "Nama", width: "w-[160px]" },
  { field: "email", header: "Email", width: "w-[180px]" },
  { field: "vendorCode", header: "Kode", width: "w-[120px]" },
  { field: "whatsappNo", header: "Telepon", width: "w-[120px]" },
  { field: "username", header: "Username", width: "w-[120px]" },
  { field: "password", header: "Password", width: "w-[100px]" },
  { field: "memberCount", header: "Pelanggan", width: "w-[90px]" },
  { field: "memberType", header: "Service", width: "w-[80px]" },
  { field: "vendorPackageName", header: "Paket", width: "w-[120px]" },
  { field: "price", header: "Harga", width: "w-[80px]" },
  { field: "billingDate", header: "Tagihan", width: "w-[70px]" },
  { field: "status", header: "Status", width: "w-[90px]" },
  { field: "odpName", header: "ODP", width: "w-[130px]" },
  { field: "taxName", header: "Pajak", width: "w-[120px]" },
  { field: "discountName", header: "Diskon", width: "w-[120px]" },
  { field: "address", header: "Alamat", width: "w-[200px]" },
  { field: "timeZone", header: "Zona Waktu", width: "w-[110px]" },
  { field: "routerName", header: "Server", width: "w-[130px]" },
  { field: "createdAt", header: "Tgl Dibuat", width: "w-[130px]" },
];

const customerDefaultVisible = ["user.name", "whatsappNo", "username", "memberType", "vendor_package.name", "status"];
const mitraDefaultVisible = ["name", "email", "vendorCode", "whatsappNo", "memberCount", "status"];

const allColumns = computed(() => (isMitra.value ? mitraColumns : customerColumns));
const defaultVisibleFields = computed(() => (isMitra.value ? mitraDefaultVisible : customerDefaultVisible));
const visibleFields = ref([...customerDefaultVisible]);

function columnStorageKey() {
  return isMitra.value ? "isp_mitra_columns" : "isp_customer_columns";
}
function loadColumns() {
  visibleFields.value = [...defaultVisibleFields.value];
  const saved = localStorage.getItem(columnStorageKey());
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      const valid = parsed.filter((f) => allColumns.value.some((c) => c.field === f));
      if (valid.length > 0) visibleFields.value = valid;
    } catch {}
  }
  // Migrasi kolom mitra v2: tampilkan kolom baru sekali untuk pilihan lama
  if (isMitra.value) {
    const ver = Number(localStorage.getItem("isp_mitra_columns_ver") || 1);
    if (ver < 2) {
      ["username", "password", "odpName", "taxName", "discountName"].forEach((f) => {
        if (allColumns.value.some((c) => c.field === f) && !visibleFields.value.includes(f)) {
          visibleFields.value.push(f);
        }
      });
      localStorage.setItem("isp_mitra_columns", JSON.stringify(visibleFields.value));
      localStorage.setItem("isp_mitra_columns_ver", "2");
    }
  }
}

function onMikrotikRefreshed() {
  fetchCustomers(currentPage.value);
}

function openHistory(data) {
  historyMember.value = data;
  openHistoryDialog.value = true;
}

// Refresh tabel saat backend menerima event up/down (webhook script MikroTik).
// Di-throttle 1 detik agar banyak event berturut-turut tidak membanjiri API.
let statusRefreshTimer = null;
function onMemberStatusUpdate() {
  if (statusRefreshTimer) return;
  statusRefreshTimer = setTimeout(() => {
    statusRefreshTimer = null;
    fetchCustomers(currentPage.value);
  }, 1000);
}

function handleAddFromTask() {
  if (route.query.action !== "add_from_task") return;
  const raw = localStorage.getItem("pending_registration_data");
  if (!raw) return;
  try {
    const data = JSON.parse(raw);
    const isMitraData = data.scope === "mitra";

    if (isMitraData) {
      mitraInitialData.value = data;
      openMitraCreate.value = true;
      return;
    }

    if (isMitra.value) return;

    const form = formStore.data;
    form.name = data.name || "";
    form.whatsappNo = data.whatsappNo || "";
    form.email = data.email || "";
    form.address = data.address || "";
    form.memberType = data.memberType || "ppoe";
    form.customerType = data.customerType || "perorangan";
    form.nik = data.nik || "";
    form.registeredDate = data.registeredDate || "";
    form.installationDate = data.installationDate || "";
    form.salesId = data.salesId || "";
    form.vendorRegionId = data.vendorRegionId ? Number(data.vendorRegionId) : "";
    form.vendorPackageId = data.vendorPackageId ? Number(data.vendorPackageId) : "";
    form.mikrotikId = data.vendorMikrotikId ? Number(data.vendorMikrotikId) : "";
    form.price = data.packagePrice != null ? Number(data.packagePrice) : (data.price || "");
    form.useRadius = !!data.useRadius;
    form.latitude = data.latitude ?? "";
    form.longitude = data.longitude ?? "";
    if (data.housePhoto?.fileUrl) form.imageHome = data.housePhoto.fileUrl;
    if (Array.isArray(data.documents)) {
      form.documentList = data.documents.map((doc) => ({
        file: null,
        image: doc.fileUrl || doc.filePath || "",
        previewDocumentType: doc.fileType?.includes("image")
          ? "image"
          : doc.fileType?.includes("pdf")
          ? "pdf"
          : "excel",
        fileName: doc.fileName,
        fileSize: doc.fileSize,
      }));
    }
    openCreate.value = true;
  } catch (e) {
    console.error("Gagal memuat data pendaftaran:", e);
  } finally {
    localStorage.removeItem("pending_registration_data");
    window.history.replaceState({}, document.title, window.location.pathname);
  }
}

onMounted(async () => {
  loadColumns();
  fetchCustomers();
  await Promise.all([
    mikrotikStore.fetchMikrotik(),
    packageStore.fetchList({ pageSize: 200 }),
    regionStore.fetchList(),
  ]).catch(() => {});
  handleAddFromTask();
  document.addEventListener("click", closeMenu);
  document.addEventListener("mousedown", onDocMouseDown, true);
  window.addEventListener("isp:mikrotik-refreshed", onMikrotikRefreshed);
  socket.on("member:status:update", onMemberStatusUpdate);
});

onUnmounted(() => {
  window.removeEventListener("isp:mikrotik-refreshed", onMikrotikRefreshed);
  socket.off("member:status:update", onMemberStatusUpdate);
  if (statusRefreshTimer) {
    clearTimeout(statusRefreshTimer);
    statusRefreshTimer = null;
  }
});

watch(isMitra, () => {
  currentPage.value = 1;
  loadColumns();
  fetchCustomers(1);
});

const visibleColumns = computed(() =>
  allColumns.value.filter(c => visibleFields.value.includes(c.field))
);

function toggleColumn(field) {
  const idx = visibleFields.value.indexOf(field);
  if (idx > -1) {
    if (visibleFields.value.length <= 1) return;
    visibleFields.value.splice(idx, 1);
  } else {
    visibleFields.value.push(field);
  }
  localStorage.setItem(columnStorageKey(), JSON.stringify(visibleFields.value));
}

async function fetchCustomers(page = 1) {
  loading.value = true;
  currentPage.value = page;
  try {
    if (isMitra.value) {
      const params = { page, pageSize };
      if (searchQuery.value) params.search = searchQuery.value;
      if (mitraStatus.value === "suspend") params.suspend = "true";
      else if (mitraStatus.value === "isolir") params.isolir = "true";
      else if (mitraStatus.value) params.status = mitraStatus.value;
      if (filterService.value) params.memberType = filterService.value;
      if (mikrotikFilter.value) params.mikrotikId = mikrotikFilter.value;
      if (filterVendorPackageId.value) params.vendorPackageId = filterVendorPackageId.value;
      if (filterRegionId.value) params.vendorRegionId = filterRegionId.value;
      if (filterBillingDate.value) params.billingDate = filterBillingDate.value;
      const res = await ApiService.query("isp/mitra/list", { params });
      if (res.data.success) {
        list.value = res.data.data.rows || [];
        totalRows.value = res.data.data.count || 0;
        summary.value = {
          totalMember: res.data.data.count || 0,
          countActiveMember: res.data.countActive || 0,
          countIsolir: 0,
          countDisconnect: 0,
          countDisable: res.data.countInactive || 0,
        };
      }
      return;
    }
    const params = { page, pageSize, sortKey: sortKey.value, sortOrder: sortOrder.value };
    if (searchQuery.value) params.search = searchQuery.value;
    if (filterService.value) params.memberType = filterService.value;
    if (mikrotikFilter.value) params.mikrotikId = mikrotikFilter.value;
    if (selectFilter.value) params.isolir = selectFilter.value;
    if (filterVendorPackageId.value) params.vendorPackageId = filterVendorPackageId.value;
    if (filterRegionId.value) params.vendorRegionId = filterRegionId.value;
    if (filterBillingDate.value) params.billingDate = filterBillingDate.value;
    if (filterDueDate.value) params.dueDate = filterDueDate.value;
    if (filterSuspendDate.value) params.suspendDate = filterSuspendDate.value;

    const res = await ApiService.query("isp/customer/list", { params });
    if (res.data.success) {
      list.value = res.data.data.rows || [];
      totalRows.value = res.data.data.count || 0;
      summary.value = {
        totalMember: res.data.totalMember || 0,
        countActiveMember: res.data.countActiveMember || 0,
        countIsolir: res.data.countIsolir || 0,
        countDisconnect: res.data.countDisconnect || 0,
        countDisable: res.data.countDisable || 0,
      };
    }
  } catch {
    toast.error("Gagal", "Gagal mengambil data pelanggan", 3000);
  } finally {
    loading.value = false;
  }
}

const totalPages = computed(() => Math.max(1, Math.ceil(totalRows.value / pageSize)));

const exportParams = computed(() => {
  const p = {};
  if (searchQuery.value) p.search = searchQuery.value;
  if (filterService.value) p.memberType = filterService.value;
  if (mikrotikFilter.value) p.mikrotikId = mikrotikFilter.value;
  if (selectFilter.value) p.isolir = selectFilter.value;
  if (filterVendorPackageId.value) p.vendorPackageId = filterVendorPackageId.value;
  if (filterRegionId.value) p.vendorRegionId = filterRegionId.value;
  if (filterBillingDate.value) p.billingDate = filterBillingDate.value;
  if (filterDueDate.value) p.dueDate = filterDueDate.value;
  if (filterSuspendDate.value) p.suspendDate = filterSuspendDate.value;
  return p;
});

const summaryFilterParams = computed(() => {
  const { search, ...rest } = exportParams.value;
  return rest;
});

const mitraExportParams = computed(() => {
  const p = {};
  if (searchQuery.value) p.search = searchQuery.value;
  if (mitraStatus.value === "suspend") p.suspend = "true";
  else if (mitraStatus.value === "isolir") p.isolir = "true";
  else if (mitraStatus.value) p.status = mitraStatus.value;
  if (filterService.value) p.memberType = filterService.value;
  if (mikrotikFilter.value) p.mikrotikId = mikrotikFilter.value;
  if (filterVendorPackageId.value) p.vendorPackageId = filterVendorPackageId.value;
  if (filterRegionId.value) p.vendorRegionId = filterRegionId.value;
  if (filterBillingDate.value) p.billingDate = filterBillingDate.value;
  return p;
});

function goPage(p) {
  if (p >= 1 && p <= totalPages.value) fetchCustomers(p);
}

function onSort(field) {
  if (sortKey.value === field) {
    sortOrder.value = sortOrder.value === "ASC" ? "DESC" : "ASC";
  } else {
    sortKey.value = field;
    sortOrder.value = "ASC";
  }
  fetchCustomers(1);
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

function formatDate(val) {
  if (!val) return "-";
  const d = new Date(val);
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

function formatPrice(val) {
  if (!val && val !== 0) return "-";
  return new Intl.NumberFormat("id-ID").format(val);
}

function statusLabel(row) {
  if (row.status === 0) return { text: "DISABLE", cls: "text-gray-400 dark:text-zinc-500 border-gray-300 dark:border-zinc-700 bg-gray-100 dark:bg-transparent" };
  if (row.isolir) return { text: "ISOLIR", cls: "text-red-600 dark:text-red-400 border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-500/10" };
  return { text: "AKTIF", cls: "text-green-700 dark:text-green-400 border-green-300 dark:border-green-700 bg-green-100 dark:bg-green-500/10" };
}

function onAddNew() {
  openCreate.value = true;
}

function onEdit(row) {
  closeMenu();
  selectedCustomer.value = row;
  openEdit.value = true;
}

function onDelete(row) {
  closeMenu();
  selectedCustomer.value = row;
  openDelete.value = true;
}

function onDetail(row) {
  closeMenu();
  if (row?.customerCode) {
    router.push(
      isMitra.value
        ? { name: "mitra_detail", params: { customerCode: row.customerCode } }
        : { name: "customer_detail", params: { customerCode: row.customerCode } },
    );
    return;
  }
  selectedCustomer.value = row;
  openDetail.value = true;
}

function onSendMessage(row) {
  closeMenu();
  selectedCustomer.value = row;
  openSend.value = true;
}

function canRemote(row) {
  const isHotspot = String(row.memberType || "").toLowerCase() === "hotspot";
  return !isHotspot;
}

function onRemote(row) {
  if (!canRemote(row)) return;
  closeMenu();
  selectedCustomer.value = row;
  openRemote.value = true;
}

function onDetailEdit(detail) {
  openDetail.value = false;
  if (isMitra.value) {
    selectedMitra.value = detail;
    openMitraEdit.value = true;
  } else {
    selectedCustomer.value = detail;
    openEdit.value = true;
  }
}

function toggleMenu(e, row) {
  e.stopPropagation();
  openMenuId.value = openMenuId.value === row.id ? null : row.id;
}

function closeMenu() {
  openMenuId.value = null;
}

function changeSuspend(row) {
  closeMenu();
  const isolir = !row.isolir;
  const name = row.user?.name || row.name || "pelanggan";
  confirm.show({
    title: isolir ? "Isolir Pelanggan" : "Aktifkan Pelanggan",
    message: `Yakin ${isolir ? "isolir" : "aktifkan"} ${name}?`,
    acceptLabel: "Ya",
    onAccept: async () => {
      try {
        const res = await ApiService.put(`isp/member/change_suspend/${row.id}`, { isolir });
        if (res.data.success) {
          toast.success("Berhasil", res.data.message || "Status berhasil diubah", 3000);
          fetchCustomers(currentPage.value);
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
  const isDisabled = row.status === 1;
  const name = row.user?.name || row.name || "pelanggan";
  confirm.show({
    title: isDisabled ? "Disable Pelanggan" : "Enable Pelanggan",
    message: `Yakin ${isDisabled ? "disable" : "enable"} ${name}?`,
    acceptLabel: "Ya",
    onAccept: async () => {
      try {
        const res = await ApiService.put(`isp/member/change_disable/${row.id}`, { isDisabled });
        if (res.data.success) {
          toast.success("Berhasil", res.data.message || "Status berhasil diubah", 3000);
          fetchCustomers(currentPage.value);
        } else {
          toast.error("Gagal", res.data.message || "Gagal mengubah status", 3000);
        }
      } catch (e) {
        toast.error("Gagal", e.response?.data?.message || e.message, 3000);
      }
    },
  });
}

const allSelected = computed(() => list.value.length > 0 && selectedIds.value.length === list.value.length);
const someSelected = computed(() => selectedIds.value.length > 0 && !allSelected.value);

function isSelected(row) {
  return selectedIds.value.includes(row.id);
}

function toggleSelect(row) {
  const idx = selectedIds.value.indexOf(row.id);
  if (idx > -1) selectedIds.value.splice(idx, 1);
  else selectedIds.value.push(row.id);
}

function onSelectAllToggle() {
  if (allSelected.value) selectedIds.value = [];
  else selectedIds.value = list.value.map((r) => r.id);
}

function clearSelection() {
  selectedIds.value = [];
}

function bulkSuspend(isolir) {
  if (!selectedIds.value.length) return;
  confirm.show({
    title: isolir ? "Isolir Massal" : "Aktifkan Massal",
    message: `Yakin ${isolir ? "isolir" : "aktifkan"} ${selectedIds.value.length} pelanggan?`,
    acceptLabel: "Ya",
    onAccept: async () => {
      try {
        const res = await ApiService.post("isp/member/bulk_suspend", { ids: selectedIds.value, isolir });
        if (res.data.success) {
          toast.success("Berhasil", res.data.message || "Status berhasil diubah", 3000);
          clearSelection();
          fetchCustomers(currentPage.value);
        } else {
          toast.error("Gagal", res.data.message || "Gagal mengubah status", 3000);
        }
      } catch (e) {
        toast.error("Gagal", e.response?.data?.message || e.message, 3000);
      }
    },
  });
}

function bulkDisable(isDisabled) {
  if (!selectedIds.value.length) return;
  confirm.show({
    title: isDisabled ? "Disable Massal" : "Enable Massal",
    message: `Yakin ${isDisabled ? "disable" : "enable"} ${selectedIds.value.length} pelanggan?`,
    acceptLabel: "Ya",
    onAccept: async () => {
      try {
        const res = await ApiService.post("isp/member/bulk_disable", { ids: selectedIds.value, isDisabled });
        if (res.data.success) {
          toast.success("Berhasil", res.data.message || "Status berhasil diubah", 3000);
          clearSelection();
          fetchCustomers(currentPage.value);
        } else {
          toast.error("Gagal", res.data.message || "Gagal mengubah status", 3000);
        }
      } catch (e) {
        toast.error("Gagal", e.response?.data?.message || e.message, 3000);
      }
    },
  });
}

function bulkDelete() {
  if (!selectedIds.value.length) return;
  confirm.show({
    title: "Hapus Massal",
    message: `Yakin hapus ${selectedIds.value.length} pelanggan? Tindakan ini tidak dapat dibatalkan.`,
    acceptLabel: "Ya",
    onAccept: async () => {
      try {
        const res = await ApiService.post("isp/member/bulk_delete", { ids: selectedIds.value });
        if (res.data.success) {
          toast.success("Berhasil", res.data.message || "Pelanggan berhasil dihapus", 3000);
          clearSelection();
          fetchCustomers(currentPage.value);
        } else {
          toast.error("Gagal", res.data.message || "Gagal menghapus pelanggan", 3000);
        }
      } catch (e) {
        toast.error("Gagal", e.response?.data?.message || e.message, 3000);
      }
    },
  });
}
</script>

<template>
  <div class="h-full flex flex-col">
    <!-- Summary Cards -->
    <div class="grid grid-cols-2 gap-2 px-4 pt-3 pb-2 flex-shrink-0" :class="isMitra ? 'sm:grid-cols-3' : 'sm:grid-cols-5'">
      <div class="bg-white dark:bg-[#1a1a1a] border border-gray-200 dark:border-[#262626] rounded px-3 py-2 flex flex-col justify-between">
        <div>
          <div class="text-[10px] text-gray-400 dark:text-[#878787] uppercase tracking-wide">Total</div>
          <div class="text-lg font-bold text-gray-800 dark:text-zinc-200">{{ summary.totalMember }}</div>
        </div>
        <div class="mt-1.5 pt-1.5 border-t border-gray-100 dark:border-[#262626] text-[10px] font-medium text-gray-500 dark:text-[#878787]">Semua {{ isMitra ? 'mitra' : 'pelanggan' }}</div>
      </div>
      <div class="bg-white dark:bg-[#1a1a1a] border border-gray-200 dark:border-[#262626] rounded px-3 py-2 flex flex-col justify-between">
        <div>
          <div class="text-[10px] text-gray-400 dark:text-[#878787] uppercase tracking-wide">Aktif</div>
          <div class="text-lg font-bold text-green-600">{{ summary.countActiveMember }}</div>
        </div>
        <div class="mt-1.5 pt-1.5 border-t border-gray-100 dark:border-[#262626] text-[10px] font-medium text-gray-500 dark:text-[#878787]">{{ isMitra ? 'Mitra aktif' : 'Pelanggan terhubung' }}</div>
      </div>
      <div v-if="!isMitra" class="bg-white dark:bg-[#1a1a1a] border border-gray-200 dark:border-[#262626] rounded px-3 py-2 flex flex-col justify-between">
        <div>
          <div class="text-[10px] text-gray-400 dark:text-[#878787] uppercase tracking-wide">Isolir</div>
          <div class="text-lg font-bold text-red-500">{{ summary.countIsolir }}</div>
        </div>
        <button @click="openSummaryDetail('isolir')" class="mt-1.5 pt-1.5 border-t border-gray-100 dark:border-[#262626] flex items-center gap-1 text-[10px] font-medium text-red-500 hover:underline cursor-pointer border-x-0 border-b-0 bg-transparent p-0 text-left">
          Lihat detail <AppIcon name="arrow-right" size="10" />
        </button>
      </div>
      <div v-if="!isMitra" class="bg-white dark:bg-[#1a1a1a] border border-gray-200 dark:border-[#262626] rounded px-3 py-2 flex flex-col justify-between">
        <div>
          <div class="text-[10px] text-gray-400 dark:text-[#878787] uppercase tracking-wide">Disconnect</div>
          <div class="text-lg font-bold text-amber-500">{{ summary.countDisconnect }}</div>
        </div>
        <button @click="openSummaryDetail('disconnect')" class="mt-1.5 pt-1.5 border-t border-gray-100 dark:border-[#262626] flex items-center gap-1 text-[10px] font-medium text-amber-500 hover:underline cursor-pointer border-x-0 border-b-0 bg-transparent p-0 text-left">
          Lihat detail <AppIcon name="arrow-right" size="10" />
        </button>
      </div>
      <div class="bg-white dark:bg-[#1a1a1a] border border-gray-200 dark:border-[#262626] rounded px-3 py-2 flex flex-col justify-between">
        <div>
          <div class="text-[10px] text-gray-400 dark:text-[#878787] uppercase tracking-wide">{{ isMitra ? 'Nonaktif' : 'Disable' }}</div>
          <div class="text-lg font-bold text-gray-400">{{ summary.countDisable }}</div>
        </div>
        <button @click="openSummaryDetail('disable')" class="mt-1.5 pt-1.5 border-t border-gray-100 dark:border-[#262626] flex items-center gap-1 text-[10px] font-medium text-gray-500 dark:text-zinc-400 hover:underline cursor-pointer border-x-0 border-b-0 bg-transparent p-0 text-left">
          Lihat detail <AppIcon name="arrow-right" size="10" />
        </button>
      </div>
    </div>

    <SummaryCustomerDetail v-model="openSummary" :type="summaryType" :filter-params="summaryFilterParams" />

    <!-- Toolbar -->
    <div class="h-10 flex items-center justify-between px-4 border-b border-gray-200 dark:border-[#262626] flex-shrink-0">
      <div class="flex items-center gap-2">
        <div class="flex items-center gap-1.5 bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded px-2 py-0.5 text-[11px] min-w-[160px]">
          <AppIcon name="search" size="11" />
          <input v-model="searchQuery" @input="onSearchInput" :placeholder="isMitra ? 'Cari mitra...' : 'Cari nama, username, telepon...'" class="bg-transparent border-0 outline-none text-gray-700 dark:text-zinc-300 placeholder-gray-400 dark:placeholder-[#878787] w-full text-[11px]" />
        </div>
        <DateFilterPopover
          :active-billing="filterBillingDate"
          :active-due="filterDueDate"
          :active-suspend="filterSuspendDate"
          @apply-filter="handleDateFilter"
          @reset-filter="handleResetDateFilter"
        />
        <div class="relative" ref="filterRef">
          <button @click="toggleFilter" class="flex items-center gap-1 px-2 py-0.5 text-[11px] bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded hover:bg-gray-200 dark:hover:bg-[#2a2a2a] cursor-pointer">
            <AppIcon name="filter" size="11" /> Filter
          </button>
          <div v-if="showFilter" class="absolute left-0 top-full mt-1 z-50 w-72 bg-white dark:bg-[#1a1a1a] border border-gray-200 dark:border-[#262626] rounded-lg shadow-lg p-4 space-y-3">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold text-gray-700 dark:text-zinc-200">Filter {{ isMitra ? 'Mitra' : 'Pelanggan' }}</span>
              <button @click="isMitra ? resetMitraFilter() : resetFilter()" class="flex items-center gap-1 text-[11px] text-gray-500 dark:text-[#878787] hover:text-primary cursor-pointer border-0 bg-transparent">
                <AppIcon name="refresh-cw" size="11" /> Reset
              </button>
            </div>
            <div v-if="isMitra" class="space-y-0.5">
              <label class="text-[10px] font-bold text-gray-500 uppercase">Status</label>
              <WSelect v-model="mitraStatus" :options="mitraStatusOptions" option-label="name" option-value="value" placeholder="Semua Status" size="sm" class="w-full" @change="fetchCustomers(1)" />
            </div>
            <div class="space-y-0.5">
              <label class="text-[10px] font-bold text-gray-500 uppercase">Mikrotik / Server</label>
              <WSelect v-model="mikrotikFilter" :options="mikrotikList" option-label="name" option-value="id" placeholder="Semua Server" clearable size="sm" class="w-full" @change="fetchCustomers(1)" />
            </div>
            <div class="space-y-0.5">
              <label class="text-[10px] font-bold text-gray-500 uppercase">Layanan</label>
              <WSelect v-model="filterService" :options="serviceOptions" option-label="name" option-value="value" placeholder="Semua Layanan" size="sm" class="w-full" @change="fetchCustomers(1)" />
            </div>
            <div v-if="!isMitra" class="space-y-0.5">
              <label class="text-[10px] font-bold text-gray-500 uppercase">Status Koneksi</label>
              <WSelect v-model="selectFilter" :options="filterIsolir" option-label="name" option-value="code" placeholder="Semua Status" size="sm" class="w-full" @change="fetchCustomers(1)" />
            </div>
            <div class="space-y-0.5">
              <label class="text-[10px] font-bold text-gray-500 uppercase">Paket</label>
              <WSelect v-model="filterVendorPackageId" :options="allPaket" option-label="name" option-value="id" placeholder="Semua Paket" clearable size="sm" class="w-full" @change="fetchCustomers(1)" />
            </div>
            <div class="space-y-0.5">
              <label class="text-[10px] font-bold text-gray-500 uppercase">Wilayah</label>
              <WSelect v-model="filterRegionId" :options="regionOptions" option-label="name" option-value="id" placeholder="Semua Wilayah" clearable size="sm" class="w-full" @change="fetchCustomers(1)" />
            </div>
          </div>
        </div>
      </div>
      <div class="flex items-center gap-2 text-gray-500 dark:text-[#878787]">
        <div class="relative" ref="columnPickerRef">
          <button @click="toggleColumnPicker" class="flex items-center gap-1 px-2 py-0.5 text-[11px] bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded hover:bg-gray-200 dark:hover:bg-[#2a2a2a] cursor-pointer">
            <AppIcon name="columns" size="11" />
            Kolom
          </button>
          <div v-if="showColumnPicker" @click.stop class="absolute right-0 top-full mt-1 z-50 w-48 bg-white dark:bg-[#1a1a1a] border border-gray-200 dark:border-[#262626] rounded shadow-lg py-1 max-h-64 overflow-y-auto">
            <div v-for="col in allColumns" :key="col.field" @click="toggleColumn(col.field)" class="flex items-center gap-2 px-3 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#222] cursor-pointer">
              <span class="w-3.5 h-3.5 border border-gray-400 dark:border-zinc-600 rounded" :class="{ 'bg-primary border-primary': visibleFields.includes(col.field) }">
                <AppIcon v-if="visibleFields.includes(col.field)" name="check" size="10" class="text-white" />
              </span>
              {{ col.header }}
            </div>
          </div>
        </div>
        <button @click="isMitra ? (openMitraExport = true) : (openExport = true)" class="flex items-center gap-1 px-2 py-0.5 text-[11px] bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded hover:bg-gray-200 dark:hover:bg-[#2a2a2a] cursor-pointer">
          <AppIcon name="download" size="11" />
          Export
        </button>
        <button @click="isMitra ? (openMitraMassal = true) : (openMassal = true)" class="flex items-center gap-1 px-2 py-0.5 text-[11px] bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded hover:bg-gray-200 dark:hover:bg-[#2a2a2a] cursor-pointer">
          <AppIcon name="list-plus" size="11" />
          Massal
        </button>
        <button @click="isMitra ? (openMitraImport = true) : (openImport = true)" class="flex items-center gap-1 px-2 py-0.5 text-[11px] bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded hover:bg-gray-200 dark:hover:bg-[#2a2a2a] cursor-pointer">
          <AppIcon name="file-spreadsheet" size="11" />
          Import Excel
        </button>
        <div class="flex overflow-hidden rounded bg-primary text-white cursor-pointer">
          <span @click="isMitra ? (openMitraCreate = true) : onAddNew()" class="px-2.5 py-1 text-[11px] font-medium border-r border-primary-dark flex items-center gap-1 hover:bg-primary-hover transition-colors">+ {{ isMitra ? 'Mitra' : 'Pelanggan' }}</span>
          <span class="px-1.5 py-1 hover:bg-primary-hover transition-colors"><AppIcon name="chevron-down" size="11" /></span>
        </div>
      </div>
    </div>

    <!-- Bulk Actions -->
    <div v-if="selectedIds.length && !isMitra" class="flex items-center gap-2 px-4 py-1.5 border-b border-gray-200 dark:border-[#262626] bg-primary/5 flex-shrink-0">
      <span class="text-[11px] font-medium text-gray-600 dark:text-zinc-300">{{ selectedIds.length }} dipilih</span>
      <button @click="bulkSuspend(true)" class="flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-800 rounded hover:bg-red-100 dark:hover:bg-red-500/20 cursor-pointer">
        <AppIcon name="ban" size="11" /> Isolir
      </button>
      <button @click="bulkSuspend(false)" class="flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-green-700 dark:text-green-400 bg-green-50 dark:bg-green-500/10 border border-green-200 dark:border-green-800 rounded hover:bg-green-100 dark:hover:bg-green-500/20 cursor-pointer">
        <AppIcon name="check" size="11" /> Aktifkan
      </button>
      <button @click="bulkDisable(true)" class="flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-gray-600 dark:text-zinc-300 bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded hover:bg-gray-200 dark:hover:bg-[#2a2a2a] cursor-pointer">
        <AppIcon name="x-circle" size="11" /> Disable
      </button>
      <button @click="bulkDisable(false)" class="flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-800 rounded hover:bg-blue-100 dark:hover:bg-blue-500/20 cursor-pointer">
        <AppIcon name="check-circle" size="11" /> Enable
      </button>
      <button @click="bulkDelete()" class="flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-800 rounded hover:bg-red-100 dark:hover:bg-red-500/20 cursor-pointer">
        <AppIcon name="trash-2" size="11" /> Hapus
      </button>
      <button @click="clearSelection()" class="ml-auto text-[11px] text-gray-500 dark:text-[#878787] hover:text-gray-700 dark:hover:text-zinc-300 cursor-pointer border-0 bg-transparent">Batal Pilih</button>
    </div>

    <!-- Table -->
    <div class="flex-1 overflow-auto">
      <table class="w-full border-collapse">
        <thead>
          <tr class="border-0 sticky top-0 z-10">
            <th class="w-8 bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-2 py-1.5 border-r border-b border-gray-200 dark:border-[#262626] text-center">
              <input type="checkbox" :checked="allSelected" :indeterminate="someSelected" @change="onSelectAllToggle" class="w-3 h-3 rounded border-gray-400 dark:border-zinc-600 cursor-pointer align-middle" />
            </th>
            <th v-for="col in visibleColumns" :key="col.field"
              @click="onSort(col.field)"
              class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-2 py-1.5 border-r border-b border-gray-200 dark:border-[#262626] text-left cursor-pointer hover:bg-gray-100 dark:hover:bg-[#1f1f1f] select-none"
              :class="col.width">
              <div class="flex items-center gap-1">
                <span class="truncate">{{ col.header }}</span>
                <span v-if="sortKey === col.field" class="text-primary">
                  <AppIcon :name="sortOrder === 'ASC' ? 'arrow-up' : 'arrow-down'" size="10" />
                </span>
              </div>
            </th>
            <th class="w-20 bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-2 py-1.5 border-b border-gray-200 dark:border-[#262626] text-center">Aksi</th>
          </tr>
        </thead>
        <tbody v-if="loading">
          <tr v-for="n in 5" :key="n" class="border-0">
            <td class="px-2 py-2 border-r border-b border-gray-200 dark:border-[#262626] text-center">
              <div class="h-3 w-3 bg-gray-200 dark:bg-[#333] rounded animate-pulse mx-auto" />
            </td>
            <td v-for="c in visibleColumns.length" :key="c" class="px-2 py-2 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0">
              <div class="h-3 bg-gray-200 dark:bg-[#333] rounded animate-pulse" style="width:80%" />
            </td>
            <td class="px-2 py-2 border-b border-gray-200 dark:border-[#262626]">
              <div class="h-3 w-12 bg-gray-200 dark:bg-[#333] rounded animate-pulse mx-auto" />
            </td>
          </tr>
        </tbody>
        <tbody v-else>
          <tr v-for="row in list" :key="row.id" class="border-0 hover:bg-white/[0.05] group">
            <td class="px-2 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 border-r border-b border-gray-200 dark:border-[#262626] text-center">
              <input type="checkbox" :checked="isSelected(row)" @change="toggleSelect(row)" class="w-3 h-3 rounded border-gray-400 dark:border-zinc-600 cursor-pointer align-middle" />
            </td>
            <td v-for="col in visibleColumns" :key="col.field"
              class="px-2 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 border-r border-b border-gray-200 dark:border-[#262626]"
              :class="{ 'font-mono': col.field === 'username' || col.field === 'password' }">

              <!-- Mitra -->
              <template v-if="col.field === 'name'">
                <div class="flex items-center gap-2 cursor-pointer" @click="onDetail(row)">
                  <img v-if="row.vendorLogo" :src="row.vendorLogo" :alt="row.name || ''" class="w-6 h-6 rounded-full object-cover shrink-0" />
                  <div v-else class="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-[9px] font-bold text-primary shrink-0">
                    {{ (row.name || '?').charAt(0).toUpperCase() }}
                  </div>
                  <span class="truncate max-w-[120px] text-primary hover:underline font-medium">{{ row.name || '-' }}</span>
                </div>
              </template>

              <!-- Pelanggan -->
              <template v-else-if="col.field === 'user.name'">
                <div class="flex items-center gap-2 cursor-pointer" @click="onDetail(row)">
                  <img v-if="row.user?.imageProfile" :src="row.user.imageProfile" :alt="row.user?.name || ''" class="w-6 h-6 rounded-full object-cover shrink-0" />
                  <div v-else class="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-[9px] font-bold text-primary shrink-0">
                    {{ (row.user?.name || '?').charAt(0).toUpperCase() }}
                  </div>
                  <span class="truncate max-w-[120px] text-primary hover:underline">{{ row.user?.name || '-' }}</span>
                  <button
                    @click.stop="openHistory(row)"
                    v-tooltip.top="'Riwayat Koneksi'"
                    class="flex-shrink-0 p-1 rounded text-gray-400 hover:text-primary hover:bg-primary/10 cursor-pointer border-0 bg-transparent transition-colors"
                  >
                    <AppIcon name="history" size="12" />
                  </button>
                </div>
              </template>

              <!-- Status -->
              <template v-else-if="col.field === 'status'">
                <template v-if="isMitra">
                  <span v-if="Number(row.status) === 0" class="inline-flex items-center gap-1 px-1.5 py-0.5 border border-gray-300 dark:border-zinc-700 bg-gray-100 dark:bg-transparent rounded text-[9px] font-bold text-gray-500 dark:text-zinc-400">
                    <span class="w-1.5 h-1.5 rounded-full bg-gray-400" /> SUSPEND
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
                <template v-else>
                  <span v-if="Number(row.status) === 0" class="inline-flex items-center gap-1 px-1.5 py-0.5 border border-gray-300 dark:border-zinc-700 bg-gray-100 dark:bg-transparent rounded text-[9px] font-bold text-gray-500 dark:text-zinc-400">
                    <span class="w-1.5 h-1.5 rounded-full bg-gray-400" /> DISABLE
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
              </template>

              <!-- Service -->
              <template v-else-if="col.field === 'memberType'">
                <span class="capitalize">{{ row.memberType || '-' }}</span>
              </template>

              <!-- Price -->
              <template v-else-if="col.field === 'price'">
                <span>{{ formatPrice(row.price) }}</span>
              </template>

              <!-- Date -->
              <template v-else-if="col.field === 'createdAt'">
                <span>{{ formatDate(row.createdAt) }}</span>
              </template>

              <!-- ODP (nama · port) -->
              <template v-else-if="col.field === 'odpName'">
                <template v-if="row.odpName || row.odpPort">
                  <span class="truncate block">{{ row.odpName || '-' }}<span v-if="row.odpPort" class="text-gray-400"> · P{{ row.odpPort }}</span></span>
                </template>
                <template v-else>-</template>
              </template>

              <!-- Default -->
              <template v-else>
                <span class="truncate block">{{ getCellValue(row, col.field) }}</span>
              </template>
            </td>
            <td class="px-2 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 border-b border-gray-200 dark:border-[#262626] text-center">
              <div class="relative flex items-center justify-center gap-1">
                <template v-if="isMitra">
                  <button @click="onMitraImpersonate(row)" class="p-1 rounded hover:bg-primary/10 text-primary cursor-pointer border-0 bg-transparent" title="Login Sebagai">
                    <AppIcon name="user-cog" size="14" />
                  </button>
                  <button @click="toggleMenu($event, row)" class="p-1 rounded hover:bg-gray-100 dark:hover:bg-[#222] text-gray-500 dark:text-zinc-400 cursor-pointer border-0 bg-transparent" title="Opsi">
                    <AppIcon name="ellipsis-vertical" size="14" />
                  </button>
                  <div v-if="openMenuId === row.id" @click.stop class="absolute right-0 top-full mt-1 z-50 w-44 bg-white dark:bg-[#1a1a1a] border border-gray-200 dark:border-[#262626] rounded-lg shadow-lg py-1 text-left">
                    <button v-if="Number(row.status) === 1" @click="onMitraSuspend(row)" class="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#222] border-0 bg-transparent cursor-pointer">
                      <AppIcon name="pause-circle" size="12" class="text-amber-500" />
                      Suspend
                    </button>
                    <button v-else @click="onMitraAktivasi(row)" class="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#222] border-0 bg-transparent cursor-pointer">
                      <AppIcon name="play-circle" size="12" class="text-green-500" />
                      Aktivasi
                    </button>
                    <button v-if="row.isolir" @click="onMitraIsolir(row)" class="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#222] border-0 bg-transparent cursor-pointer">
                      <AppIcon name="wifi" size="12" class="text-green-500" />
                      Aktifkan
                    </button>
                    <button v-else @click="onMitraIsolir(row)" class="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#222] border-0 bg-transparent cursor-pointer">
                      <AppIcon name="wifi-off" size="12" class="text-red-500" />
                      Isolir
                    </button>
                    <button @click="onDetail(row)" class="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#222] border-0 bg-transparent cursor-pointer">
                      <AppIcon name="eye" size="12" class="text-gray-400" />
                      Detail
                    </button>
                    <button @click="onMitraEdit(row)" class="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#222] border-0 bg-transparent cursor-pointer">
                      <AppIcon name="pencil" size="12" class="text-gray-400" />
                      Edit
                    </button>
                    <button @click="onMitraDelete(row)" class="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 border-0 bg-transparent cursor-pointer">
                      <AppIcon name="trash-2" size="12" />
                      Hapus
                    </button>
                  </div>
                </template>
                <template v-else>
                <button v-if="canRemote(row)" @click="onRemote(row)" class="p-1 rounded hover:bg-blue-100 dark:hover:bg-blue-900/30 text-blue-600 dark:text-blue-400 cursor-pointer border-0 bg-transparent" title="Remote Router">
                  <AppIcon name="monitor" size="14" />
                </button>
                <button @click="toggleMenu($event, row)" class="p-1 rounded hover:bg-gray-100 dark:hover:bg-[#222] text-gray-500 dark:text-zinc-400 cursor-pointer border-0 bg-transparent" title="Opsi">
                  <AppIcon name="ellipsis-vertical" size="14" />
                </button>
                <div v-if="openMenuId === row.id" @click.stop class="absolute right-0 top-full mt-1 z-50 w-40 bg-white dark:bg-[#1a1a1a] border border-gray-200 dark:border-[#262626] rounded-lg shadow-lg py-1 text-left">
                  <button @click="changeSuspend(row)" class="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#222] border-0 bg-transparent cursor-pointer">
                    <AppIcon :name="row.isolir ? 'check' : 'ban'" size="12" class="text-gray-400" />
                    {{ row.isolir ? 'Aktifkan' : 'Isolir' }}
                  </button>
                  <button @click="changeDisable(row)" class="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#222] border-0 bg-transparent cursor-pointer">
                    <AppIcon :name="row.status === 1 ? 'x-circle' : 'check-circle'" size="12" class="text-gray-400" />
                    {{ row.status === 1 ? 'Disable' : 'Enable' }}
                  </button>
                  <button @click="onDetail(row)" class="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#222] border-0 bg-transparent cursor-pointer">
                    <AppIcon name="eye" size="12" class="text-gray-400" />
                    Detail
                  </button>
                  <button v-if="canRemote(row)" @click="onRemote(row)" class="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#222] border-0 bg-transparent cursor-pointer">
                    <AppIcon name="monitor" size="12" class="text-blue-500" />
                    Remote Router
                  </button>
                  <button @click="onSendMessage(row)" class="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#222] border-0 bg-transparent cursor-pointer">
                    <AppIcon name="send" size="12" class="text-green-500" />
                    Kirim Pesan
                  </button>
                  <button @click="onEdit(row)" class="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#222] border-0 bg-transparent cursor-pointer">
                    <AppIcon name="pencil" size="12" class="text-gray-400" />
                    Edit
                  </button>
                  <button @click="onDelete(row)" class="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 border-0 bg-transparent cursor-pointer">
                    <AppIcon name="trash-2" size="12" />
                    Hapus
                  </button>
                </div>
                </template>
              </div>
            </td>
          </tr>
        </tbody>
      </table>

      <div v-if="!loading && list.length === 0" class="flex items-center justify-center py-16 text-[11px] text-gray-400 dark:text-[#878787]">
        <div class="text-center">
          <AppIcon :name="isMitra ? 'building-2' : 'user-x'" size="24" class="mx-auto mb-2 text-gray-300 dark:text-[#555]" />
          <p>Tidak ada {{ isMitra ? 'mitra' : 'pelanggan' }}</p>
        </div>
      </div>

      <!-- Pagination -->
      <div v-if="!loading && list.length > 0" class="flex items-center justify-between px-4 py-2 border-t border-gray-200 dark:border-[#262626] text-[11px] text-gray-500 dark:text-[#878787]">
        <span>{{ totalRows }} {{ isMitra ? 'mitra' : 'pelanggan' }}</span>
        <div class="flex items-center gap-1">
          <button @click="goPage(currentPage - 1)" :disabled="currentPage === 1" class="px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-[#222] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer border-0 bg-transparent">&lsaquo;</button>
          <button v-for="p in totalPages" :key="p" @click="goPage(p)" :class="['px-2 py-1 rounded min-w-[24px] text-center cursor-pointer border-0', p === currentPage ? 'bg-primary text-white' : 'bg-transparent text-gray-500 dark:text-[#878787] hover:bg-gray-100 dark:hover:bg-[#222]']">{{ p }}</button>
          <button @click="goPage(currentPage + 1)" :disabled="currentPage === totalPages" class="px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-[#222] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer border-0 bg-transparent">&rsaquo;</button>
        </div>
      </div>
    </div>
    <AddCustomer v-if="openCreate" @close="openCreate = false" @saved="fetchCustomers" />
    <AddMassal v-if="openMassal || openMitraMassal" :scope="isMitra ? 'mitra' : 'customer'" @close="openMassal = false; openMitraMassal = false" @saved="fetchCustomers" />
    <EditCustomer v-if="openEdit" :customer="selectedCustomer" @close="openEdit = false; selectedCustomer = null" @saved="fetchCustomers" />
    <DeleteCustomer v-if="openDelete" :member-id="selectedCustomer?.id" :member-name="selectedCustomer?.user?.name || selectedCustomer?.name" @close="openDelete = false; selectedCustomer = null" @saved="fetchCustomers" />
    <DetailCustomer v-if="openDetail" :scope="isMitra ? 'mitra' : 'customer'" :member-id="selectedCustomer?.id" :member-name="selectedCustomer?.user?.name || selectedCustomer?.name" @close="openDetail = false; selectedCustomer = null" @edit="onDetailEdit" />
    <ExportCustomer v-if="openExport" :filter-params="exportParams" @close="openExport = false" />
    <ImportExcelCustomer v-model="openImport" @saved="fetchCustomers" />
    <ImportExcelCustomer v-model="openMitraImport" scope="mitra" @saved="fetchCustomers" />
    <SendMessageCustomer v-if="openSend" :member="selectedCustomer" @close="openSend = false; selectedCustomer = null" @sent="fetchCustomers" />
    <RemoteRouterCustomer v-if="openRemote" :member="selectedCustomer" @close="openRemote = false; selectedCustomer = null" />
    <AddMitra v-if="openMitraCreate" :initial-data="mitraInitialData" @close="openMitraCreate = false; mitraInitialData = null" @saved="fetchCustomers" />
    <EditMitra v-if="openMitraEdit" :mitra="selectedMitra" @close="openMitraEdit = false; selectedMitra = null" @saved="fetchCustomers" />
    <DeleteMitra v-if="openMitraDelete" :mitra-id="selectedMitra?.id" :mitra-name="selectedMitra?.name" @close="openMitraDelete = false; selectedMitra = null" @saved="fetchCustomers" />
    <ImpersonateMitra v-if="openMitraImpersonate" :mitra="selectedMitra" @close="openMitraImpersonate = false; selectedMitra = null" />
    <MitraExport v-if="openMitraExport" :filter-params="mitraExportParams" @close="openMitraExport = false" />
    <ModalHistoryConnection v-model:visible="openHistoryDialog" :member="historyMember" />
  </div>
</template>
