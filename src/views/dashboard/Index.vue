<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from "vue";
import { useRouter } from "vue-router";
import { useDashboardStore } from "@/store/modules/dashboard";
import { useAuthStore } from "@/store/auth";
import { useToastStore } from "@/stores/toast";
import { useConfirmStore } from "@/stores/confirm";
import ApiService from "@/service/ApiService";
import { formatCurrency, formatDate } from "@/service/Helper";
import DashboardHeader from "./components/DashboardHeader.vue";
import MetricWidget from "./components/MetricWidget.vue";
import FinancialMonthCard from "./components/FinancialMonthCard.vue";
import CustomWidgetCard from "./components/CustomWidgetCard.vue";
import CustomWidgetBuilder from "./components/CustomWidgetBuilder.vue";
import RevenueChart from "./components/RevenueChart.vue";
import PackageChart from "./components/PackageChart.vue";
import RecentTransactions from "./components/RecentTransactions.vue";
import TopMitra from "./components/TopMitra.vue";
import PendingWithdrawCard from "./components/PendingWithdrawCard.vue";
import AppIcon from "@/components/AppIcon.vue";

const dash = useDashboardStore();
const auth = useAuthStore();
const router = useRouter();
const toast = useToastStore();
const confirm = useConfirmStore();
const loading = ref(true);
const showAddDialog = ref(false);

const isFullAdmin = computed(() => auth.isFullAdmin);
const isMitra = computed(() => auth.isMitra);
const pendingWithdraw = ref({ count: 0, total: 0, latest: [], mitraBalance: 0, mitraCount: 0 });
const mitraBalance = ref({ balance: 0, pending: 0 });

async function loadMitraBalance() {
  if (!isMitra.value) return;
  try {
    const res = await ApiService.query("isp/withdraw/balance");
    if (res.data.success) mitraBalance.value = res.data.data;
  } catch {
    // diamkan
  }
}

async function loadPendingWithdraw() {
  if (!isFullAdmin.value) return;
  try {
    const res = await ApiService.query("isp/withdraw/pending_summary");
    if (res.data.success) pendingWithdraw.value = res.data.data;
  } catch {
    // diamkan
  }
}

// State for custom widgets
const widgets = ref([]);
const customWidgetsData = ref([]);
const showBuilder = ref(false);
const editingCustomWidget = ref(null);
const deletingCustomId = ref(null);
const dragIndex = ref(null);
const dragOverIndex = ref(null);
const gridRef = ref(null);
const resizing = ref(null);

// Selected widget template for catalog
const selectedTemplate = ref(null);
const formTitle = ref("");

// Layout widget dashboard disimpan di server (tabel user_dashboard_widgets, per akun)
let layoutSaveTimer = null;
function saveLayout() {
  clearTimeout(layoutSaveTimer);
  layoutSaveTimer = setTimeout(async () => {
    try {
      await ApiService.put("isp/dashboard_widgets/layout", { widgets: widgets.value });
    } catch (e) {
      console.warn("Gagal menyimpan layout dashboard:", e);
    }
  }, 600);
}
async function loadLayout() {
  try {
    const res = await ApiService.query("isp/dashboard_widgets/layout");
    widgets.value = res.data?.data?.layout || [];
  } catch {
    widgets.value = [];
  }
}
const DISMISSED_KEY = "isp_custom_dismissed";

function getDismissed() {
  try {
    return JSON.parse(localStorage.getItem(DISMISSED_KEY)) || [];
  } catch (e) {
    return [];
  }
}

function setDismissed(ids) {
  localStorage.setItem(DISMISSED_KEY, JSON.stringify(ids));
}

// Auto-save layout setiap perubahan (debounce, tanpa tombol simpan)
watch(widgets, () => saveLayout(), { deep: true });

const widgetTemplates = [
  { type: "income-month", label: "Pendapatan Bulan Ini", defaultTitle: "Pendapatan Bulan Ini", defaultCols: 3, icon: "wallet", category: "Metrik", iconColor: " text-emerald-500 dark:text-emerald-400" },
  { type: "receivable-month", label: "Piutang Bulan Ini", defaultTitle: "Piutang Bulan Ini", defaultCols: 3, icon: "file-text", category: "Metrik", iconColor: " text-amber-500 dark:text-amber-400" },
  { type: "revenue-card", label: "Total Pendapatan", defaultTitle: "Total Pendapatan", defaultCols: 3, icon: "wallet", category: "Metrik", iconColor: " text-violet-550 dark:text-violet-400" },
  { type: "members-card", label: "Total Pelanggan", defaultTitle: "Total Pelanggan", defaultCols: 3, icon: "users", category: "Metrik", iconColor: " text-blue-500 dark:text-blue-400" },
  { type: "mitra-card", label: "Total Mitra", defaultTitle: "Total Mitra", defaultCols: 3, icon: "building-2", category: "Metrik", iconColor: " text-indigo-500 dark:text-indigo-400" },
  { type: "package-chart", label: "Distribusi Paket", defaultTitle: "Distribusi Paket", defaultCols: 6, icon: "pie-chart", category: "Grafik", iconColor: " text-pink-500 dark:text-pink-400" },
  { type: "transactions-table", label: "Transaksi Terbaru", defaultTitle: "Transaksi Terbaru", defaultCols: 6, icon: "receipt", category: "Tabel", iconColor: " text-slate-500 dark:text-[#8e8e8e]" },
];

// ---- Hak akses data keuangan di dashboard (slug: report_view) ----
const FINANCE_WIDGET_TYPES = [
  "income-month",
  "receivable-month",
  "revenue-card",
  "balance-card",
  "revenue-chart",
  "transactions-table",
];
const FINANCE_MODEL_KEYS = ["history_payment", "collector_collection", "catatan", "financial_summary"];
const canViewFinance = computed(() => auth.hasPermission("report_view"));
const visibleTemplates = computed(() =>
  widgetTemplates.filter((t) => canViewFinance.value || !FINANCE_WIDGET_TYPES.includes(t.type)),
);
function isWidgetVisible(w) {
  if (FINANCE_WIDGET_TYPES.includes(w.type)) return canViewFinance.value;
  if (w.type === "custom") {
    const def = w.customWidgetId ? customWidgetById(w.customWidgetId) : null;
    if (!def) return false;
    return canViewFinance.value || !FINANCE_MODEL_KEYS.includes(def.sourceModel);
  }
  return true;
}
const visibleWidgets = computed(() => widgets.value.filter(isWidgetVisible));
function originalIndex(w) {
  return widgets.value.indexOf(w);
}

// Custom widget server-backed (alur platform /vendor/custom_widget/*)
async function fetchCustomWidgets() {
  try {
    const res = await ApiService.query("isp/custom_widget/all_data");
    if (res.data.success) syncCustomWidgets(res.data.data || []);
  } catch (e) {
    console.warn("Custom widgets failed:", e);
  }
}

function syncCustomWidgets(serverWidgets) {
  customWidgetsData.value = serverWidgets;
  const serverIds = serverWidgets.map((w) => w.id);
  let changed = false;

  // Widget kustom hanya muncul bila ditambahkan manual dari Katalog —
  // tidak disuntikkan otomatis ke layout (termasuk untuk sub-akun).
  for (const existing of widgets.value.filter((w) => w.type === "custom")) {
    const sw = serverWidgets.find((s) => s.id === existing.customWidgetId);
    if (sw && existing.title !== sw.name) {
      existing.title = sw.name;
      changed = true;
    }
  }

  if (canViewFinance.value) {
    const before = widgets.value.length;
    widgets.value = widgets.value.filter((w) => w.type !== "custom" || serverIds.includes(w.customWidgetId));
    if (widgets.value.length !== before) changed = true;
  }

  if (changed) saveLayout();
}

function customWidgetById(id) {
  return customWidgetsData.value.find((w) => w.id === id) || null;
}

const availableCustomWidgets = computed(() => {
  const inGrid = widgets.value.filter((w) => w.type === "custom").map((w) => w.customWidgetId);
  return customWidgetsData.value.filter((w) => !inGrid.includes(w.id));
});

function addCustomWidgetToGrid(sw) {
  setDismissed(getDismissed().filter((id) => id !== sw.id));
  widgets.value.push({
    id: "custom-" + sw.id,
    type: "custom",
    customWidgetId: sw.id,
    title: sw.name,
    cols: sw.colSpan === 3 ? 12 : sw.colSpan === 2 ? 6 : 3,
  });
}

async function deleteCustomWidget(sw) {
  confirm.show({
    title: "Hapus Widget",
    message: `Apakah Anda yakin ingin menghapus widget "${sw.name}"?`,
    acceptLabel: "Hapus",
    onAccept: async () => {
      try {
        deletingCustomId.value = sw.id;
        const res = await ApiService.delete(`isp/custom_widget/delete/${sw.id}`);
        if (res.data.success) {
          toast.success("Berhasil", "Widget berhasil dihapus");
          handleCustomWidgetDeleted(sw.id);
        } else {
          toast.error("Gagal", res.data.message || "Gagal menghapus widget");
        }
      } catch (e) {
        toast.error("Error", "Terjadi kesalahan saat menghapus widget");
      } finally {
        deletingCustomId.value = null;
      }
    },
  });
}

function openCustomBuilder(widget = null) {
  editingCustomWidget.value = widget;
  showBuilder.value = true;
}

function closeCustomBuilder() {
  showBuilder.value = false;
  editingCustomWidget.value = null;
}

async function handleCustomWidgetSaved(savedWidget) {
  if (savedWidget?.id) {
    setDismissed(getDismissed().filter((id) => id !== savedWidget.id));
  }
  closeCustomBuilder();
  await fetchCustomWidgets();
}

function handleCustomWidgetDeleted(widgetId) {
  customWidgetsData.value = customWidgetsData.value.filter((w) => w.id !== widgetId);
  widgets.value = widgets.value.filter((w) => w.customWidgetId !== widgetId);
  saveLayout();
}

onMounted(async () => {
  // Load layout widget dari server (per akun; sub-akun baru = snapshot akun induk)
  await loadLayout();

  // Load analytics data
  loading.value = true;
  try {
    await Promise.all([dash.fetchAnalytics(), dash.fetchBalance(), fetchCustomWidgets()]);
  } catch (error) {
    console.warn("API analytics failed, using local mock data:", error);
  } finally {
    loading.value = false;
  }

  await loadPendingWithdraw();
  await loadMitraBalance();
});

async function refreshData() {
  loading.value = true;
  try {
    await Promise.all([dash.fetchAnalytics(), dash.fetchBalance(), fetchCustomWidgets()]);
  } catch (error) {
    console.warn("Refresh failed, keeping current data:", error);
  } finally {
    loading.value = false;
  }
}

// Drag & drop reorder (HTML5)
function onDragStart(idx, e) {
  dragIndex.value = idx;
  e.dataTransfer.effectAllowed = "move";
  e.dataTransfer.setData("text/plain", String(idx));
}

function onDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = "move";
}

function onDragEnter(idx) {
  dragOverIndex.value = idx;
}

function onDragLeave(idx, e) {
  const el = e.currentTarget;
  if (e.relatedTarget && el.contains(e.relatedTarget)) return;
  if (dragOverIndex.value === idx) dragOverIndex.value = null;
}

function onDrop(idx) {
  if (dragIndex.value != null && dragIndex.value !== idx) {
    const arr = widgets.value;
    const [item] = arr.splice(dragIndex.value, 1);
    arr.splice(idx, 0, item);
  }
  resetDrag();
}

function resetDrag() {
  dragIndex.value = null;
  dragOverIndex.value = null;
}

// Resize controls
const sizeSteps = [3, 4, 6, 8, 9, 12];

// Resize dengan menyeret ujung kanan / kiri card
function startResize(idx, e, sourceEl, direction = "right") {
  const wrap = (sourceEl || e.currentTarget)?.closest?.("[data-widget-wrap]");
  if (!wrap) return;
  const clientX = e.clientX ?? e.touches?.[0]?.clientX ?? 0;
  resizing.value = {
    idx,
    startIdx: idx,
    direction,
    startX: clientX,
    startWidth: wrap.getBoundingClientRect().width,
    startCols: widgets.value[idx]?.cols || 3,
    widget: widgets.value[idx],
  };
  window.addEventListener("mousemove", onResizeMove);
  window.addEventListener("mouseup", stopResize);
  window.addEventListener("touchmove", onTouchResizeMove, { passive: false });
  window.addEventListener("touchend", stopResize);
}

function computeColsFromWidth(startWidth, startX, clientX, direction = "right") {
  const grid = gridRef.value;
  if (!grid) return null;
  const style = getComputedStyle(grid);
  const gap = parseFloat(style.columnGap) || 24;
  const gridWidth = grid.getBoundingClientRect().width;
  const colWidth = (gridWidth - gap * 11) / 12;
  const delta = direction === "left" ? startX - clientX : clientX - startX;
  const rawCols = (startWidth + delta + gap) / (colWidth + gap);
  return sizeSteps.reduce((best, s) => (Math.abs(s - rawCols) < Math.abs(best - rawCols) ? s : best), sizeSteps[0]);
}

function onResizeMove(e) {
  const r = resizing.value;
  if (!r) return;
  let cols = computeColsFromWidth(r.startWidth, r.startX, e.clientX, r.direction);
  const w = r.widget;
  if (!w || !cols) return;

  if (r.direction === "left") {
    if (r.startIdx === 0 && cols > r.startCols) cols = r.startCols;
    w.cols = cols;
    const gainSteps = cols > r.startCols ? Math.floor((cols - r.startCols) / 3) : 0;
    const target = Math.max(0, r.startIdx - gainSteps);
    const arr = widgets.value;
    const cur = arr.indexOf(w);
    if (cur !== -1 && cur !== target) {
      arr.splice(cur, 1);
      arr.splice(target, 0, w);
    }
  } else if (w.cols !== cols) {
    w.cols = cols;
  }
}

function onTouchResizeMove(e) {
  if (!resizing.value || !e.touches.length) return;
  e.preventDefault();
  onResizeMove({ clientX: e.touches[0].clientX });
}

function stopResize() {
  resizing.value = null;
  window.removeEventListener("mousemove", onResizeMove);
  window.removeEventListener("mouseup", stopResize);
  window.removeEventListener("touchmove", onTouchResizeMove);
  window.removeEventListener("touchend", stopResize);
}

// Reordering controls
function moveLeft(index) {
  if (index > 0) {
    const temp = widgets.value[index];
    widgets.value[index] = widgets.value[index - 1];
    widgets.value[index - 1] = temp;
  }
}
function moveRight(index) {
  if (index < widgets.value.length - 1) {
    const temp = widgets.value[index];
    widgets.value[index] = widgets.value[index + 1];
    widgets.value[index + 1] = temp;
  }
}

// Keluarkan widget dari dashboard (custom = dismiss, tidak hapus dari server)
function removeWidget(widget) {
  if (widget.type === "custom") {
    const dismissed = getDismissed();
    if (!dismissed.includes(widget.customWidgetId)) {
      setDismissed([...dismissed, widget.customWidgetId]);
    }
  }
  widgets.value = widgets.value.filter((w) => w.id !== widget.id);
}

function customIconName(dc) {
  try {
    const cfg = typeof dc === "string" ? JSON.parse(dc) : dc || {};
    const raw = cfg.icon || "bar-chart-3";
    return raw.startsWith("bi ") ? "bar-chart-3" : raw;
  } catch (e) {
    return "bar-chart-3";
  }
}

// Catalog functions
function openAddDialog() {
  selectedTemplate.value = null;
  formTitle.value = "";
  showAddDialog.value = true;
}

function selectTemplate(tmpl) {
  selectedTemplate.value = tmpl;
  formTitle.value = tmpl.defaultTitle;
}

function addNewWidget() {
  if (!selectedTemplate.value) return;

  widgets.value.push({
    id: "widget-" + Date.now(),
    type: selectedTemplate.value.type,
    title: formTitle.value || selectedTemplate.value.label,
    cols: selectedTemplate.value.defaultCols || 3,
  });
  showAddDialog.value = false;
}

onUnmounted(() => stopResize());
</script>

<template>
  <div class="max-w-7xl mx-auto px-5 py-5 space-y-6">
    <!-- Header -->
    <DashboardHeader
      :loading="loading"
      @refresh="refreshData"
      @add-widget="openAddDialog"
    />

    <!-- Saldo Mitra -->
    <div
      v-if="isMitra"
      class="rounded-xl bg-gradient-to-br from-primary to-navy px-4 py-3 text-white flex items-center justify-between gap-3 flex-wrap"
    >
      <div class="flex items-center gap-3 min-w-0">
        <div class="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center flex-shrink-0">
          <AppIcon name="wallet" size="16" color="white" />
        </div>
        <div class="min-w-0">
          <p class="text-[10px] text-white/70">Saldo Tersedia</p>
          <p class="text-lg font-black leading-tight">{{ formatCurrency(mitraBalance.balance) }}</p>
        </div>
      </div>
      <div class="flex items-center gap-4">
        <div class="text-right">
          <p class="text-[10px] text-white/60">Tertunda</p>
          <p class="text-xs font-semibold">{{ formatCurrency(mitraBalance.pending) }}</p>
        </div>
        <button
          class="inline-flex items-center gap-1.5 bg-white text-primary px-3.5 py-2 rounded-lg text-xs font-bold hover:bg-white/90 transition-colors cursor-pointer border-none flex-shrink-0"
          @click="router.push({ name: 'setting_withdrawal' })"
        >
          <AppIcon name="arrow-up-right" size="14" />
          Tarik Dana
        </button>
      </div>
    </div>

    <!-- Pending Withdrawal Requests (ISP) — 1/3 lebar, di dalam workspace grid -->
    <div v-if="isFullAdmin && widgets.length === 0" class="max-w-md">
      <PendingWithdrawCard :summary="pendingWithdraw" />
    </div>

    <!-- Empty State Workspace -->
    <div
      v-if="widgets.length === 0"
      class="flex flex-col items-center justify-center border-2 border-dashed border-gray-200 dark:border-[#2a2a2a] rounded-lg py-20 px-6 bg-white dark:bg-[#151515] transition-all duration-300 text-center shadow-sm select-none"
    >
      <div class="relative mb-6">
        <div class="w-16 h-16 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
          <AppIcon name="layout" size="32" />
        </div>
        <div class="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-primary flex items-center justify-center text-white border-2 border-white dark:border-[#151515] text-xs font-bold shadow-sm">
          +
        </div>
      </div>
      <h3 class="text-lg font-black text-gray-950 dark:text-white tracking-tight">Workspace Dashboard Kosong</h3>
      <p class="text-xs text-gray-500 dark:text-[#8e8e8e] mt-2 max-w-sm leading-relaxed">
        Dashboard ini sepenuhnya kosong dan siap dikustomisasi. Tambahkan widget kartu metrik, grafik, atau tabel analisis data untuk memulai.
      </p>

      <button
        class="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-primary rounded-lg hover:bg-primary/90 transition-all cursor-pointer border-none mt-4"
        @click="openAddDialog"
      >
        <AppIcon name="plus" size="14" />
        Tambah Widget Pertama
      </button>
    </div>

    <!-- Active Grid Workspace -->
    <div
      v-else
      ref="gridRef"
      class="grid grid-cols-12 gap-6 transition-all duration-300 rounded-lg p-1"
      @dragover="onDragOver"
    >
      <!-- Request Penarikan Dana (ISP) — slot statis 1/3 lebar, bukan widget -->
      <div v-if="isFullAdmin" class="col-span-12 lg:col-span-4 h-fit">
        <PendingWithdrawCard :summary="pendingWithdraw" />
      </div>

      <div
        v-for="widget in visibleWidgets"
        :key="widget.id"
        data-widget-wrap
        :class="[
          'transition-all duration-300 relative group min-h-[120px]',
          widget.cols === 3 ? 'col-span-12 md:col-span-6 lg:col-span-3' :
          widget.cols === 4 ? 'col-span-12 md:col-span-6 lg:col-span-4' :
          widget.cols === 6 ? 'col-span-12 lg:col-span-6' :
          widget.cols === 8 ? 'col-span-12 lg:col-span-8' :
          widget.cols === 9 ? 'col-span-12 lg:col-span-9' :
          'col-span-12'
        ]"
        @dragenter="onDragEnter(originalIndex(widget))"
        @dragleave="onDragLeave(originalIndex(widget), $event)"
        @drop="onDrop(originalIndex(widget))"
      >
        <!-- Component Content Wrapper -->
        <div
          class="h-full relative transition-all duration-200 rounded-lg"
          :class="{
            'opacity-40': dragIndex === originalIndex(widget),
            'ring-2 ring-primary/50': dragOverIndex === originalIndex(widget) && dragIndex !== originalIndex(widget),
          }"
        >
          <!-- Dynamic Components -->
          <FinancialMonthCard v-if="widget.type === 'income-month'" mode="income" :loading="loading" @remove="removeWidget(widget)" />
          <FinancialMonthCard v-else-if="widget.type === 'receivable-month'" mode="receivable" :loading="loading" @remove="removeWidget(widget)" />
          <MetricWidget v-else-if="widget.type === 'revenue-card'" type="revenue" :loading="loading" :title="widget.title" @remove="removeWidget(widget)" />
          <MetricWidget v-else-if="widget.type === 'members-card'" type="members" :loading="loading" :title="widget.title" @remove="removeWidget(widget)" />
          <MetricWidget v-else-if="widget.type === 'mitra-card'" type="mitra" :loading="loading" :title="widget.title" @remove="removeWidget(widget)" />
          <MetricWidget v-else-if="widget.type === 'balance-card'" type="balance" :loading="loading" :title="widget.title" @remove="removeWidget(widget)" />

          <RevenueChart v-else-if="widget.type === 'revenue-chart'" :title="widget.title" @remove="removeWidget(widget)" />
          <PackageChart v-else-if="widget.type === 'package-chart'" :title="widget.title" @remove="removeWidget(widget)" />
          <RecentTransactions v-else-if="widget.type === 'transactions-table'" :title="widget.title" @remove="removeWidget(widget)" />
          <TopMitra v-else-if="widget.type === 'top-mitra-list'" :title="widget.title" @remove="removeWidget(widget)" />

          <CustomWidgetCard
            v-else-if="widget.type === 'custom' && customWidgetById(widget.customWidgetId)"
            :widget="customWidgetById(widget.customWidgetId)"
            @edit="openCustomBuilder"
            @deleted="handleCustomWidgetDeleted"
          />

          <!-- Controls: geser posisi (tombol drag) -->
          <div
            class="absolute top-2 right-2 z-20 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity duration-150"
          >
            <span
              class="cursor-grab active:cursor-grabbing text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1.5 sm:p-1 inline-flex items-center justify-center bg-white/95 dark:bg-[#151515]/95 border border-gray-200 dark:border-[#2a2a2a] rounded-lg shadow-sm touch-none select-none"
              title="Seret untuk geser posisi"
              draggable="true"
              @dragstart="onDragStart(originalIndex(widget), $event)"
              @dragend="resetDrag"
            >
              <AppIcon name="grip-vertical" size="13" />
            </span>
          </div>

          <!-- Resize handle kiri: seret ujung kiri untuk ubah lebar + geser posisi -->
          <div
            class="absolute bottom-0 left-0 z-20 w-6 h-6 sm:w-5 sm:h-5 cursor-ew-resize flex items-end justify-end p-1.5 sm:p-1 text-gray-300 dark:text-[#444] hover:text-gray-600 dark:hover:text-gray-200 active:text-gray-700 transition-colors touch-none"
            title="Seret untuk ubah lebar dari kiri"
            @mousedown.stop.prevent="startResize(originalIndex(widget), $event, $event.currentTarget, 'left')"
            @touchstart.stop.prevent="startResize(originalIndex(widget), $event, $event.currentTarget, 'left')"
          >
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none" class="pointer-events-none">
              <path d="M1 1v8H9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
              <path d="M1 5h4V1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
            </svg>
          </div>

          <!-- Resize handle: seret ujung kanan-bawah untuk ubah lebar (selalu terlihat halus) -->
          <div
            class="absolute bottom-0 right-0 z-20 w-6 h-6 sm:w-5 sm:h-5 cursor-ew-resize flex items-end justify-end p-1.5 sm:p-1 text-gray-300 dark:text-[#444] hover:text-gray-600 dark:hover:text-gray-200 active:text-gray-700 transition-colors touch-none"
            title="Seret untuk ubah lebar"
            @mousedown.stop.prevent="startResize(originalIndex(widget), $event)"
            @touchstart.stop.prevent="startResize(originalIndex(widget), $event, $event.currentTarget)"
          >
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none" class="pointer-events-none">
              <path d="M9 1v8H1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
              <path d="M9 5v4H5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
            </svg>
          </div>
        </div>
      </div>
    </div>

    <!-- Catalog Widget Dialog -->
    <Teleport to="body">
      <div v-if="showAddDialog" class="fixed inset-0 z-[9995] flex items-start justify-center pt-[10vh]" @click.self="showAddDialog = false">
        <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" />
        <div class="relative bg-white dark:bg-[#151515] rounded-xl shadow-2xl w-full max-w-2xl mx-4 max-h-[80vh] overflow-y-auto border border-gray-100 dark:border-[#2a2a2a]">
          <div class="flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-[#2a2a2a]">
            <h2 class="text-sm font-bold text-gray-900 dark:text-white">Katalog Widget Baru</h2>
            <button class="w-7 h-7 rounded-lg flex items-center justify-center text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#222] transition-all" @click="showAddDialog = false">
              <AppIcon name="x" size="14" />
            </button>
          </div>
          <div class="p-4 space-y-4">
            <!-- Step 1: Select Template -->
            <div>
              <label class="text-[10px] font-bold text-gray-400 dark:text-[#8e8e8e] uppercase tracking-wider block mb-2">
                Pilih Template Widget
              </label>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto p-0.5">
                <div
                  v-for="tmpl in visibleTemplates"
                  :key="tmpl.type"
                  class="p-2.5 border rounded-xl cursor-pointer transition-all duration-300 flex flex-col"
                  :class="[
                    selectedTemplate?.type === tmpl.type 
                      ? 'border-primary bg-primary/5 dark:bg-primary/5 ring-2 ring-primary/20' 
                      : 'bg-transparent border-gray-200 dark:border-[#2a2a2a] hover:bg-gray-50 dark:hover:bg-[#222]/40 hover:border-gray-300 dark:hover:border-[#333]'
                  ]"
                >
                  <div class="flex items-center gap-2.5 flex-1 min-w-0" @click="selectTemplate(tmpl)">
                    <div class="w-8 h-8 flex items-center justify-center border border-gray-200 rounded-lg bg-transparent">
                      <AppIcon :name="tmpl.icon" size="18" :class="tmpl.iconColor" />
                    </div>
                    <div class="min-w-0">
                      <h4 class="text-xs font-bold text-gray-900 dark:text-white truncate">{{ tmpl.label }}</h4>
                      <span class="text-[9px] text-gray-400 dark:text-[#8e8e8e] font-medium block mt-0.5">
                        {{ tmpl.category }} &bull; {{ Math.round((tmpl.defaultCols / 12) * 100) }}%
                      </span>
                    </div>
                  </div>
                  <div v-if="widgets.some(w => w.type === tmpl.type)" class="flex justify-end mt-2 pt-1.5 border-t border-gray-100 dark:border-[#2a2a2a]">
                    <button
                      class="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold text-red-500 dark:text-red-400 rounded-md hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors cursor-pointer bg-transparent border-none"
                      @click.stop="widgets = widgets.filter(w => w.type !== tmpl.type)"
                    >
                      <AppIcon name="trash-2" size="11" />
                      Hapus
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <!-- Step 2: Customize Widget -->
            <div v-if="selectedTemplate" class="border-t border-gray-100 dark:border-[#2a2a2a] pt-3 space-y-3">
              <!-- Title Input -->
              <div>
                <label for="widget-title-input" class="text-[10px] font-bold text-gray-400 dark:text-[#8e8e8e] uppercase tracking-wider block mb-1.5">
                  Judul Widget
                </label>
                <input
                  id="widget-title-input"
                  v-model="formTitle"
                  class="w-full px-3 py-1.5 text-xs font-bold bg-white dark:bg-[#1a1a1a] border border-gray-200 dark:border-[#2a2a2a] rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/30 text-gray-900 dark:text-white placeholder-gray-400"
                  placeholder="Masukkan judul kustom widget..."
                />
                <p class="text-[10px] text-gray-400 dark:text-[#8e8e8e] mt-1.5">
                  Lebar widget bisa diatur setelah ditambahkan — seret ujung kanan card.
                </p>
              </div>
            </div>

            <!-- Widget Kustom Server -->
            <div class="border-t border-gray-100 dark:border-[#2a2a2a] pt-3">
              <div class="flex items-center justify-between mb-2 gap-2 flex-wrap">
                <label class="text-[10px] font-bold text-gray-400 dark:text-[#8e8e8e] uppercase tracking-wider">
                  Widget Kustom
                </label>
                <button
                  class="text-[11px] font-bold text-primary hover:underline flex items-center gap-1 cursor-pointer bg-transparent border-none"
                  @click="showAddDialog = false; openCustomBuilder()"
                >
                  <AppIcon name="plus" size="12" />
                  Buat Widget Kustom
                </button>
              </div>
              <div v-if="availableCustomWidgets.length" class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div
                  v-for="sw in availableCustomWidgets"
                  :key="sw.id"
                  class="p-2.5 border border-gray-200 dark:border-[#2a2a2a] rounded-xl hover:border-primary hover:bg-primary/5 transition-all flex flex-col"
                >
                  <div
                    class="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0"
                    @click="addCustomWidgetToGrid(sw); showAddDialog = false"
                  >
                    <div class="w-8 h-8 flex items-center justify-center border border-gray-200 dark:border-[#333] rounded-lg flex-shrink-0">
                      <AppIcon :name="customIconName(sw.displayConfig)" size="16" class="text-primary" />
                    </div>
                    <div class="min-w-0">
                      <h4 class="text-xs font-bold text-gray-900 dark:text-white truncate">{{ sw.name }}</h4>
                      <span class="text-[9px] text-gray-400 dark:text-[#8e8e8e] font-medium block mt-0.5">
                        {{ sw.widgetType }} &bull; {{ Math.round((sw.colSpan / 3) * 100) }}% lebar
                      </span>
                    </div>
                  </div>
                  <div class="flex justify-end mt-2 pt-1.5 border-t border-gray-100 dark:border-[#2a2a2a]">
                    <button
                      class="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold text-red-500 dark:text-red-400 rounded-md hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors cursor-pointer bg-transparent border-none disabled:opacity-50 disabled:cursor-not-allowed"
                      :disabled="deletingCustomId === sw.id"
                      @click.stop="deleteCustomWidget(sw)"
                    >
                      <AppIcon name="trash-2" size="11" />
                      {{ deletingCustomId === sw.id ? "Menghapus..." : "Hapus" }}
                    </button>
                  </div>
                </div>
              </div>
              <p v-else class="text-[11px] text-gray-400 dark:text-[#8e8e8e]">
                Semua widget kustom sudah ditambahkan ke workspace. Klik "Buat Widget Kustom" untuk membuat baru.
              </p>
            </div>
          </div>
          <div class="flex justify-end gap-2 px-4 py-3 border-t border-gray-100 dark:border-[#2a2a2a]">
            <button
              class="px-3 py-1.5 text-xs font-bold text-gray-700 dark:text-[#8e8e8e] bg-gray-100 dark:bg-[#222] rounded-lg hover:bg-gray-200 dark:hover:bg-[#2a2a2a] transition-all"
              @click="showAddDialog = false"
            >
              Batal
            </button>
            <button
              class="px-3 py-1.5 text-xs font-bold text-white bg-primary rounded-lg hover:bg-primary/90 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              :disabled="!selectedTemplate"
              @click="addNewWidget"
            >
              Tambahkan Widget
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Custom Widget Builder -->
    <CustomWidgetBuilder
      v-model:visible="showBuilder"
      :widget="editingCustomWidget"
      @saved="handleCustomWidgetSaved"
      @close="closeCustomBuilder"
    />
  </div>

</template>

