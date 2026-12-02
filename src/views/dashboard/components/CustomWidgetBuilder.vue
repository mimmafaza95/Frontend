<script setup>
import { ref, computed, watch } from "vue";
import ApiService from "@/service/ApiService";
import { useToastStore } from "@/stores/toast";
import WDialog from "@/components/ui/WDialog.vue";
import WInput from "@/components/ui/WInput.vue";
import WSelect from "@/components/ui/WSelect.vue";
import WButton from "@/components/ui/WButton.vue";
import WikuIcon from "@/components/WikuIcon.vue";

const props = defineProps({
  visible: { type: Boolean, default: false },
  widget: { type: Object, default: null },
});

const emit = defineEmits(["update:visible", "saved", "close"]);
const toast = useToastStore();

const dialogVisible = computed({
  get: () => props.visible,
  set: (value) => emit("update:visible", value),
});

const isEditing = computed(() => !!props.widget);
const loading = ref(false);
const saving = ref(false);
const availableModels = ref([]);
const currentStep = ref(0);

const form = ref(defaultForm());

function defaultForm() {
  return {
    name: "",
    widgetType: "counter",
    sourceModel: "",
    aggregationType: "count",
    aggregationColumn: "",
    dateFilterType: "this_month",
    dateColumn: "createdAt",
    chartType: "bar",
    chartGroupBy: "",
    listColumns: [],
    listLimit: 5,
    listSortColumn: "createdAt",
    listSortDirection: "desc",
    additionalFilters: {},
    displayConfig: { icon: "bar-chart-3", color: "#769CFB" },
    colSpan: 1,
  };
}

const steps = [
  { name: "Tipe & Info", icon: "layout-grid", desc: "Nama & tipe widget" },
  { name: "Sumber Data", icon: "database", desc: "Tabel & filter periode" },
  { name: "Konfigurasi", icon: "sliders-horizontal", desc: "Agregasi & parameter" },
  { name: "Desain", icon: "palette", desc: "Warna, ikon & preview" },
];

const widgetTypes = [
  {
    value: "counter",
    label: "Metric Counter",
    badge: "Populer",
    badgeColor: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20",
    description: "Tampilkan angka tunggal besar seperti jumlah total, omset, atau rata-rata.",
    icon: "hash",
    color: "#10b981",
  },
  {
    value: "chart",
    label: "Grafik Visual",
    badge: "Analitik",
    badgeColor: "bg-primary/10 text-primary border border-primary/20",
    description: "Visualisasi tren bulanan, komparasi data, atau distribusi porsi paket.",
    icon: "bar-chart-3",
    color: "#769CFB",
  },
  {
    value: "list",
    label: "Tabel Mini / List",
    badge: "Rincian",
    badgeColor: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20",
    description: "Daftar beberapa baris data transaksi atau pelanggan terbaru.",
    icon: "list",
    color: "#f59e0b",
  },
];

const aggregationTypes = [
  { value: "count", label: "Jumlah Data (COUNT)", desc: "Menghitung total baris data yang cocok", icon: "hash" },
  { value: "sum", label: "Total Nominal (SUM)", desc: "Menjumlahkan nilai kolom numerik (misal total harga)", icon: "wallet" },
  { value: "avg", label: "Rata-rata (AVG)", desc: "Menghitung nilai rata-rata dari kolom numerik", icon: "trending-up" },
];

const dateFilterTypes = [
  { value: "today", label: "Hari Ini" },
  { value: "this_week", label: "Minggu Ini" },
  { value: "this_month", label: "Bulan Ini" },
  { value: "this_year", label: "Tahun Ini" },
  { value: "all", label: "Semua Waktu" },
];

const chartTypes = [
  { value: "bar", label: "Bar Chart", desc: "Kolom batang", icon: "bar-chart-3" },
  { value: "line", label: "Line Chart", desc: "Grafik garis tren", icon: "trending-up" },
  { value: "pie", label: "Pie Chart", desc: "Diagram lingkaran", icon: "pie-chart" },
  { value: "doughnut", label: "Doughnut", desc: "Diagram donat", icon: "circle-dot" },
];

const sortDirections = [
  { value: "desc", label: "Terbaru (Z-A / 9-0)" },
  { value: "asc", label: "Terlama (A-Z / 0-9)" },
];

const nameSuggestions = [
  "Pelanggan Baru Bulan Ini",
  "Total Omset Berlangganan",
  "Total Pembayaran Sukses",
  "Pemasangan Tertunda",
];

const iconOptions = [
  "bar-chart-3",
  "trending-up",
  "trending-down",
  "pie-chart",
  "activity",
  "gauge",
  "wallet",
  "banknote",
  "credit-card",
  "coins",
  "users",
  "user-plus",
  "user-check",
  "building-2",
  "shopping-cart",
  "package",
  "gift",
  "message-square",
  "mail",
  "phone",
  "bell",
  "calendar",
  "clock",
  "check-circle-2",
  "alert-triangle",
  "shield-check",
  "file-text",
  "folder",
  "clipboard-list",
  "settings",
  "wifi",
  "router",
  "server",
  "database",
  "star",
  "zap",
];

const colorOptions = [
  { hex: "#769CFB", name: "Primary Blue" },
  { hex: "#10B981", name: "Emerald" },
  { hex: "#F59E0B", name: "Amber" },
  { hex: "#EF4444", name: "Rose" },
  { hex: "#8B5CF6", name: "Purple" },
  { hex: "#EC4899", name: "Pink" },
  { hex: "#06B6D4", name: "Cyan" },
  { hex: "#84CC16", name: "Lime" },
];

const modelOptions = computed(() =>
  availableModels.value
    .filter((m) => m.id !== "voucher" && m.id !== "collector_collection")
    .map((m) => ({ value: m.id, label: m.label })),
);

const selectedModelConfig = computed(() => availableModels.value.find((m) => m.id === form.value.sourceModel) || null);

const aggregatableColumns = computed(() =>
  (selectedModelConfig.value?.columns || [])
    .filter((c) => c.aggregatable)
    .map((c) => ({ value: c.key, label: c.label })),
);

const allColumnOptions = computed(() =>
  (selectedModelConfig.value?.columns || []).map((c) => ({ value: c.key, label: c.label })),
);

const listColumnOptions = computed(() =>
  (selectedModelConfig.value?.columns || [])
    .filter((c) => c.key !== "id" && (c.type !== "relation" || c.listable))
    .map((c) => ({ value: c.key, label: c.label })),
);

const dateColumnOptions = computed(() => {
  const dcs = selectedModelConfig.value?.dateColumns || [{ key: "createdAt", label: "Tanggal Dibuat" }];
  return dcs.map((d) => ({ value: d.key, label: d.label }));
});

const filterOptions = computed(() => selectedModelConfig.value?.filterOptions || []);

function parseJsonField(field, defaultValue = null) {
  if (!field) return defaultValue;
  if (typeof field === "object") return field;
  try {
    return JSON.parse(field);
  } catch (e) {
    return defaultValue;
  }
}

async function fetchAvailableModels() {
  loading.value = true;
  try {
    const res = await ApiService.query("isp/custom_widget/available_models");
    if (res.data.success) availableModels.value = res.data.data;
  } catch (error) {
    toast.error("Gagal", "Memuat model data gagal");
  } finally {
    loading.value = false;
  }
}

function resetForm() {
  form.value = defaultForm();
  currentStep.value = 0;
}

function loadWidgetData() {
  if (!props.widget) return;
  const w = props.widget;
  form.value = {
    name: w.name || "",
    widgetType: w.widgetType || "counter",
    sourceModel: w.sourceModel || "",
    aggregationType: w.aggregationType || "count",
    aggregationColumn: w.aggregationColumn || "",
    dateFilterType: w.dateFilterType || "this_month",
    dateColumn: w.dateColumn || "createdAt",
    chartType: w.chartType || "bar",
    chartGroupBy: w.chartGroupBy || "",
    listColumns: parseJsonField(w.listColumns, []) || [],
    listLimit: w.listLimit || 5,
    listSortColumn: w.listSortColumn || "createdAt",
    listSortDirection: w.listSortDirection || "desc",
    additionalFilters: parseJsonField(w.additionalFilters, {}) || {},
    displayConfig: parseJsonField(w.displayConfig, { icon: "bar-chart-3", color: "#769CFB" }) || {
      icon: "bar-chart-3",
      color: "#769CFB",
    },
    colSpan: w.colSpan || 1,
  };
  if (String(form.value.displayConfig.icon || "").startsWith("bi ")) {
    form.value.displayConfig.icon = "bar-chart-3";
  }
  currentStep.value = 0;
}

watch(
  () => props.visible,
  (newVal) => {
    if (newVal) {
      fetchAvailableModels();
      if (props.widget) loadWidgetData();
      else resetForm();
    }
  },
  { immediate: true },
);

watch(
  () => form.value.widgetType,
  (newVal) => {
    const map = { counter: "hash", chart: "bar-chart-3", list: "list" };
    form.value.displayConfig.icon = map[newVal] || "bar-chart-3";
    if (newVal === "chart" && form.value.colSpan === 1) {
      form.value.colSpan = 2;
    }
  },
);

watch(
  () => form.value.sourceModel,
  (newModel, oldModel) => {
    if (newModel && oldModel && newModel !== oldModel) {
      form.value.aggregationColumn = "";
      form.value.chartGroupBy = "";
      form.value.listColumns = [];
      form.value.additionalFilters = {};
      if (dateColumnOptions.value.length > 0) {
        form.value.dateColumn = dateColumnOptions.value[0].value;
      }
    }
  },
);

function isStepValid(stepIdx) {
  switch (stepIdx) {
    case 0:
      return !!form.value.name?.trim() && !!form.value.widgetType;
    case 1:
      return !!form.value.sourceModel;
    case 2:
      if (form.value.widgetType === "counter") {
        return form.value.aggregationType === "count" || !!form.value.aggregationColumn;
      }
      if (form.value.widgetType === "chart") {
        const base = !!form.value.chartType && !!form.value.chartGroupBy;
        return form.value.aggregationType === "count" ? base : base && !!form.value.aggregationColumn;
      }
      if (form.value.widgetType === "list") return form.value.listColumns.length > 0;
      return true;
    default:
      return true;
  }
}

const canProceed = computed(() => isStepValid(currentStep.value));

function canJumpTo(index) {
  if (index <= currentStep.value) return true;
  for (let i = 0; i < index; i++) {
    if (!isStepValid(i)) return false;
  }
  return true;
}

function goToStep(index) {
  if (canJumpTo(index)) {
    currentStep.value = index;
  }
}

function nextStep() {
  if (currentStep.value < 3 && canProceed.value) currentStep.value++;
}

function prevStep() {
  if (currentStep.value > 0) currentStep.value--;
}

function toggleListColumn(key) {
  const idx = form.value.listColumns.indexOf(key);
  if (idx >= 0) form.value.listColumns.splice(idx, 1);
  else form.value.listColumns.push(key);
}

function selectAllColumns() {
  form.value.listColumns = listColumnOptions.value.map((c) => c.value);
}

function clearAllColumns() {
  form.value.listColumns = [];
}

async function handleSave() {
  saving.value = true;
  try {
    let response;
    if (isEditing.value) {
      response = await ApiService.put(`isp/custom_widget/update/${props.widget.id}`, form.value);
    } else {
      response = await ApiService.post("isp/custom_widget/create", form.value);
    }
    if (response.data.success) {
      toast.success("Berhasil", isEditing.value ? "Widget berhasil diperbarui" : "Widget berhasil dibuat");
      emit("saved", response.data.data);
      handleClose();
    } else {
      toast.error("Gagal", response.data.message || "Gagal menyimpan widget");
    }
  } catch (error) {
    toast.error("Error", "Terjadi kesalahan saat menyimpan widget");
  } finally {
    saving.value = false;
  }
}

function handleClose() {
  dialogVisible.value = false;
  emit("close");
}
</script>

<template>
  <WDialog
    v-model:visible="dialogVisible"
    :header="isEditing ? 'Edit Widget Studio' : 'Buat Widget Kustom'"
    width="max-w-3xl"
    @update:visible="handleClose"
  >
    <!-- ClickUp-Style Stepper Tabs -->
    <div class="mb-5 select-none">
      <div class="grid grid-cols-4 gap-1 p-1 bg-gray-100/70 dark:bg-[#1a1a1a] rounded-xl border border-gray-200/50 dark:border-[#2a2a2a]">
        <button
          v-for="(step, index) in steps"
          :key="step.name"
          type="button"
          class="flex items-center justify-center sm:justify-start gap-2 py-2 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer border-none"
          :class="[
            currentStep === index
              ? 'bg-white dark:bg-[#252525] text-primary shadow-xs ring-1 ring-black/5 dark:ring-white/10'
              : currentStep > index
                ? 'text-gray-700 dark:text-gray-300 hover:bg-white/50 dark:hover:bg-[#222]'
                : 'text-gray-400 dark:text-[#666] opacity-60'
          ]"
          :disabled="!canJumpTo(index)"
          @click="goToStep(index)"
        >
          <div
            class="w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-black shrink-0 transition-all"
            :class="[
              currentStep === index
                ? 'bg-primary text-white shadow-xs shadow-primary/40'
                : currentStep > index
                  ? 'bg-emerald-500 text-white'
                  : 'bg-gray-200 dark:bg-[#333] text-gray-400'
            ]"
          >
            <WikuIcon v-if="currentStep > index" name="check" size="12" />
            <span v-else>{{ index + 1 }}</span>
          </div>
          <div class="hidden sm:block text-left truncate leading-tight">
            <div class="truncate">{{ step.name }}</div>
          </div>
        </button>
      </div>
    </div>

    <!-- Step 1: Info & Tipe Widget -->
    <div v-show="currentStep === 0" class="space-y-4">
      <div>
        <label class="block text-[10px] font-bold text-gray-500 dark:text-[#8e8e8e] uppercase tracking-wider mb-1.5">
          Nama Widget <span class="text-red-500">*</span>
        </label>
        <WInput
          v-model="form.name"
          placeholder="Contoh: Pelanggan Baru Bulan Ini"
          fluid
        />
        <!-- Quick suggestions -->
        <div class="flex items-center gap-1.5 mt-2 flex-wrap">
          <span class="text-[10px] text-gray-400 dark:text-[#777]">Saran:</span>
          <button
            v-for="sugg in nameSuggestions"
            :key="sugg"
            type="button"
            class="text-[10px] px-2 py-0.5 rounded-md bg-gray-100 hover:bg-gray-200 dark:bg-[#222] dark:hover:bg-[#2a2a2a] text-gray-600 dark:text-gray-300 transition-colors border-none cursor-pointer"
            @click="form.name = sugg"
          >
            + {{ sugg }}
          </button>
        </div>
      </div>

      <div>
        <label class="block text-[10px] font-bold text-gray-500 dark:text-[#8e8e8e] uppercase tracking-wider mb-2">
          Pilih Format Tampilan <span class="text-red-500">*</span>
        </label>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div
            v-for="type in widgetTypes"
            :key="type.value"
            class="relative rounded-xl p-3.5 cursor-pointer transition-all border flex flex-col justify-between"
            :class="[
              form.widgetType === type.value
                ? 'border-primary bg-primary/5 dark:bg-primary/10 ring-2 ring-primary/20 shadow-xs'
                : 'border-gray-200 dark:border-[#2a2a2a] bg-white dark:bg-[#181818] hover:border-gray-300 dark:hover:border-[#383838] hover:shadow-xs'
            ]"
            @click="form.widgetType = type.value"
          >
            <div class="flex items-start justify-between gap-2 mb-2">
              <div
                class="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                :style="{ backgroundColor: `${type.color}18`, color: type.color }"
              >
                <WikuIcon :name="type.icon" size="18" />
              </div>
              <span class="text-[9px] font-bold px-1.5 py-0.5 rounded-full" :class="type.badgeColor">
                {{ type.badge }}
              </span>
            </div>
            <div>
              <h4
                class="text-xs font-bold transition-colors"
                :class="form.widgetType === type.value ? 'text-primary' : 'text-gray-900 dark:text-white'"
              >
                {{ type.label }}
              </h4>
              <p class="text-[10px] text-gray-500 dark:text-[#8e8e8e] mt-1 leading-snug">
                {{ type.description }}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Step 2: Sumber Data & Filter Waktu -->
    <div v-show="currentStep === 1" class="space-y-4">
      <div v-if="loading" class="flex flex-col items-center justify-center py-12 text-gray-400">
        <WikuIcon name="refresh-cw" size="24" class="animate-spin text-primary mb-2" />
        <span class="text-xs font-semibold">Memuat model data...</span>
      </div>

      <template v-else>
        <!-- Model Selection -->
        <div class="p-3.5 rounded-xl border border-gray-200/80 dark:border-[#2a2a2a] bg-white dark:bg-[#181818] space-y-2">
          <div class="flex items-center justify-between">
            <label class="text-[10px] font-bold text-gray-500 dark:text-[#8e8e8e] uppercase tracking-wider">
              Entitas Sumber Data <span class="text-red-500">*</span>
            </label>
            <span v-if="selectedModelConfig" class="text-[10px] font-semibold text-primary">
              {{ selectedModelConfig.columns?.length || 0 }} kolom tersedia
            </span>
          </div>
          <WSelect
            v-model="form.sourceModel"
            :options="modelOptions"
            placeholder="Pilih tabel database yang ingin dianalisa..."
          />
        </div>

        <template v-if="selectedModelConfig">
          <!-- Time Filter Pill Group -->
          <div class="p-3.5 rounded-xl border border-gray-200/80 dark:border-[#2a2a2a] bg-white dark:bg-[#181818] space-y-3">
            <div>
              <label class="block text-[10px] font-bold text-gray-500 dark:text-[#8e8e8e] uppercase tracking-wider mb-2">
                Periode Waktu
              </label>
              <div class="grid grid-cols-5 gap-1.5 p-1 bg-gray-100/70 dark:bg-[#151515] rounded-lg">
                <button
                  v-for="tf in dateFilterTypes"
                  :key="tf.value"
                  type="button"
                  class="py-1.5 px-2 rounded-md text-[11px] font-bold transition-all cursor-pointer border-none text-center truncate"
                  :class="[
                    form.dateFilterType === tf.value
                      ? 'bg-primary text-white shadow-xs'
                      : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white bg-transparent'
                  ]"
                  @click="form.dateFilterType = tf.value"
                >
                  {{ tf.label }}
                </button>
              </div>
            </div>

            <div v-if="dateColumnOptions.length > 0">
              <label class="block text-[10px] font-bold text-gray-500 dark:text-[#8e8e8e] uppercase tracking-wider mb-1.5">
                Kolom Tanggal Rujukan
              </label>
              <WSelect
                v-model="form.dateColumn"
                :options="dateColumnOptions"
                placeholder="Pilih kolom tanggal..."
              />
            </div>
          </div>

          <!-- Additional Filters -->
          <div v-if="filterOptions.length > 0" class="p-3.5 rounded-xl border border-gray-200/80 dark:border-[#2a2a2a] bg-white dark:bg-[#181818] space-y-3">
            <div class="flex items-center gap-1.5 text-xs font-bold text-gray-800 dark:text-gray-200">
              <WikuIcon name="filter" size="13" class="text-primary" />
              <span>Filter Spesifik (Opsional)</span>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div v-for="filter in filterOptions" :key="filter.key">
                <label class="block text-[10px] font-bold text-gray-500 dark:text-[#8e8e8e] uppercase tracking-wider mb-1">
                  {{ filter.label }}
                </label>
                <WSelect
                  v-if="filter.type === 'select'"
                  :model-value="form.additionalFilters[filter.key]"
                  :options="[{ value: null, label: '— Semua ' + filter.label + ' —' }, ...filter.options.map((o) => ({ value: o.value, label: o.label }))]"
                  :placeholder="`Pilih ${filter.label}`"
                  clearable
                  @update:model-value="(v) => (form.additionalFilters[filter.key] = v)"
                />
              </div>
            </div>
          </div>
        </template>
      </template>
    </div>

    <!-- Step 3: Konfigurasi Parameter -->
    <div v-show="currentStep === 2" class="space-y-4">
      <!-- Counter Config -->
      <template v-if="form.widgetType === 'counter'">
        <div>
          <label class="block text-[10px] font-bold text-gray-500 dark:text-[#8e8e8e] uppercase tracking-wider mb-2">
            Metode Perhitungan <span class="text-red-500">*</span>
          </label>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div
              v-for="ag in aggregationTypes"
              :key="ag.value"
              class="p-3 rounded-xl border cursor-pointer transition-all flex flex-col justify-between"
              :class="[
                form.aggregationType === ag.value
                  ? 'border-primary bg-primary/5 dark:bg-primary/10 ring-2 ring-primary/20 shadow-xs'
                  : 'border-gray-200 dark:border-[#2a2a2a] bg-white dark:bg-[#181818] hover:border-gray-300'
              ]"
              @click="form.aggregationType = ag.value"
            >
              <div class="flex items-center gap-2 mb-1.5">
                <WikuIcon :name="ag.icon" size="14" :class="form.aggregationType === ag.value ? 'text-primary' : 'text-gray-400'" />
                <span class="text-xs font-bold" :class="form.aggregationType === ag.value ? 'text-primary' : 'text-gray-900 dark:text-white'">
                  {{ ag.label }}
                </span>
              </div>
              <p class="text-[10px] text-gray-500 dark:text-[#8e8e8e] leading-snug">{{ ag.desc }}</p>
            </div>
          </div>
        </div>

        <div v-if="form.aggregationType !== 'count'" class="p-3.5 rounded-xl border border-gray-200/80 dark:border-[#2a2a2a] bg-white dark:bg-[#181818]">
          <label class="block text-[10px] font-bold text-gray-500 dark:text-[#8e8e8e] uppercase tracking-wider mb-1.5">
            Kolom Numerik yang Dihitung <span class="text-red-500">*</span>
          </label>
          <WSelect
            v-model="form.aggregationColumn"
            :options="aggregatableColumns"
            placeholder="Pilih kolom numerik..."
          />
        </div>
      </template>

      <!-- Chart Config -->
      <template v-if="form.widgetType === 'chart'">
        <div>
          <label class="block text-[10px] font-bold text-gray-500 dark:text-[#8e8e8e] uppercase tracking-wider mb-2">
            Tipe Grafik <span class="text-red-500">*</span>
          </label>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div
              v-for="chart in chartTypes"
              :key="chart.value"
              class="p-3 rounded-xl border cursor-pointer transition-all text-center flex flex-col items-center justify-center gap-1.5"
              :class="[
                form.chartType === chart.value
                  ? 'border-primary bg-primary/5 dark:bg-primary/10 ring-2 ring-primary/20 text-primary shadow-xs'
                  : 'border-gray-200 dark:border-[#2a2a2a] bg-white dark:bg-[#181818] hover:border-gray-300 text-gray-700 dark:text-gray-300'
              ]"
              @click="form.chartType = chart.value"
            >
              <div
                class="w-8 h-8 rounded-lg flex items-center justify-center"
                :class="form.chartType === chart.value ? 'bg-primary/10 text-primary' : 'bg-gray-100 dark:bg-[#252525] text-gray-400'"
              >
                <WikuIcon :name="chart.icon" size="16" />
              </div>
              <div class="text-xs font-bold leading-tight">{{ chart.label }}</div>
            </div>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="p-3.5 rounded-xl border border-gray-200/80 dark:border-[#2a2a2a] bg-white dark:bg-[#181818]">
            <label class="block text-[10px] font-bold text-gray-500 dark:text-[#8e8e8e] uppercase tracking-wider mb-1.5">
              Kelompokkan Berdasarkan (Group By) <span class="text-red-500">*</span>
            </label>
            <WSelect
              v-model="form.chartGroupBy"
              :options="allColumnOptions"
              placeholder="Pilih kolom pengelompokan..."
            />
          </div>

          <div class="p-3.5 rounded-xl border border-gray-200/80 dark:border-[#2a2a2a] bg-white dark:bg-[#181818]">
            <label class="block text-[10px] font-bold text-gray-500 dark:text-[#8e8e8e] uppercase tracking-wider mb-1.5">
              Metode Hitung Nilai
            </label>
            <WSelect v-model="form.aggregationType" :options="aggregationTypes" />
          </div>
        </div>

        <div v-if="form.aggregationType !== 'count'" class="p-3.5 rounded-xl border border-gray-200/80 dark:border-[#2a2a2a] bg-white dark:bg-[#181818]">
          <label class="block text-[10px] font-bold text-gray-500 dark:text-[#8e8e8e] uppercase tracking-wider mb-1.5">
            Kolom Nilai Grafik <span class="text-red-500">*</span>
          </label>
          <WSelect
            v-model="form.aggregationColumn"
            :options="aggregatableColumns"
            placeholder="Pilih kolom numerik..."
          />
        </div>
      </template>

      <!-- List Config -->
      <template v-if="form.widgetType === 'list'">
        <div class="p-3.5 rounded-xl border border-gray-200/80 dark:border-[#2a2a2a] bg-white dark:bg-[#181818] space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <label class="text-[10px] font-bold text-gray-500 dark:text-[#8e8e8e] uppercase tracking-wider">
              Pilih Kolom Tabel <span class="text-red-500">*</span>
              <span class="ml-1 text-primary">({{ form.listColumns.length }} dipilih)</span>
            </label>
            <div class="flex items-center gap-2">
              <button
                type="button"
                class="text-[10px] font-bold text-primary hover:underline bg-transparent border-none cursor-pointer"
                @click="selectAllColumns"
              >
                Pilih Semua
              </button>
              <span class="text-gray-300 dark:text-gray-600">&bull;</span>
              <button
                type="button"
                class="text-[10px] font-bold text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 bg-transparent border-none cursor-pointer"
                @click="clearAllColumns"
              >
                Hapus
              </button>
            </div>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="col in listColumnOptions"
              :key="col.value"
              type="button"
              class="px-2.5 py-1 text-[11px] font-semibold rounded-lg border transition-all cursor-pointer flex items-center gap-1.5"
              :class="[
                form.listColumns.includes(col.value)
                  ? 'bg-primary text-white border-primary shadow-xs'
                  : 'bg-transparent text-gray-700 dark:text-gray-300 border-gray-200 dark:border-[#2a2a2a] hover:border-gray-300'
              ]"
              @click="toggleListColumn(col.value)"
            >
              <WikuIcon v-if="form.listColumns.includes(col.value)" name="check" size="11" />
              <span>{{ col.label }}</span>
            </button>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="p-3.5 rounded-xl border border-gray-200/80 dark:border-[#2a2a2a] bg-white dark:bg-[#181818]">
            <label class="block text-[10px] font-bold text-gray-500 dark:text-[#8e8e8e] uppercase tracking-wider mb-1.5">
              Urutkan Berdasarkan
            </label>
            <WSelect v-model="form.listSortColumn" :options="listColumnOptions" placeholder="Pilih kolom..." />
          </div>
          <div class="p-3.5 rounded-xl border border-gray-200/80 dark:border-[#2a2a2a] bg-white dark:bg-[#181818]">
            <label class="block text-[10px] font-bold text-gray-500 dark:text-[#8e8e8e] uppercase tracking-wider mb-1.5">
              Arah Urutan
            </label>
            <WSelect v-model="form.listSortDirection" :options="sortDirections" />
          </div>
        </div>

        <div class="p-3.5 rounded-xl border border-gray-200/80 dark:border-[#2a2a2a] bg-white dark:bg-[#181818]">
          <label class="block text-[10px] font-bold text-gray-500 dark:text-[#8e8e8e] uppercase tracking-wider mb-1.5">
            Batas Jumlah Baris Data (Limit)
          </label>
          <WInput v-model.number="form.listLimit" type="number" min="1" max="50" fluid />
        </div>
      </template>
    </div>

    <!-- Step 4: Desain & Live ClickUp Preview -->
    <div v-show="currentStep === 3" class="space-y-4">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <!-- Settings Panel -->
        <div class="space-y-4">
          <!-- Width Option -->
          <div class="p-3.5 rounded-xl border border-gray-200/80 dark:border-[#2a2a2a] bg-white dark:bg-[#181818]">
            <label class="block text-[10px] font-bold text-gray-500 dark:text-[#8e8e8e] uppercase tracking-wider mb-2">
              Ukuran Lebar Grid
            </label>
            <div class="grid grid-cols-3 gap-2">
              <div
                v-for="cs in [
                  { value: 1, label: 'Kecil', desc: '1/4 baris' },
                  { value: 2, label: 'Sedang', desc: '1/2 baris' },
                  { value: 3, label: 'Penuh', desc: '1 baris' },
                ]"
                :key="cs.value"
                class="border rounded-lg p-2 cursor-pointer transition-all text-center"
                :class="[
                  form.colSpan === cs.value
                    ? 'border-primary bg-primary/5 text-primary ring-2 ring-primary/20 font-bold shadow-xs'
                    : 'border-gray-200 dark:border-[#2a2a2a] text-gray-700 dark:text-gray-300 hover:border-gray-300'
                ]"
                @click="form.colSpan = cs.value"
              >
                <div class="text-xs font-bold">{{ cs.label }}</div>
                <div class="text-[9px] text-gray-400 mt-0.5">{{ cs.desc }}</div>
              </div>
            </div>
          </div>

          <!-- Color Swatches -->
          <div class="p-3.5 rounded-xl border border-gray-200/80 dark:border-[#2a2a2a] bg-white dark:bg-[#181818]">
            <label class="block text-[10px] font-bold text-gray-500 dark:text-[#8e8e8e] uppercase tracking-wider mb-2">
              Warna Identitas
            </label>
            <div class="flex flex-wrap gap-2">
              <div
                v-for="color in colorOptions"
                :key="color.hex"
                class="w-7 h-7 rounded-lg cursor-pointer transition-transform hover:scale-110 flex items-center justify-center shadow-xs"
                :style="{ backgroundColor: color.hex }"
                :class="form.displayConfig.color === color.hex ? 'ring-2 ring-offset-2 ring-primary dark:ring-offset-[#181818]' : ''"
                :title="color.name"
                @click="form.displayConfig.color = color.hex"
              >
                <WikuIcon v-if="form.displayConfig.color === color.hex" name="check" size="13" color="white" />
              </div>
            </div>
          </div>

          <!-- Icon Selector -->
          <div class="p-3.5 rounded-xl border border-gray-200/80 dark:border-[#2a2a2a] bg-white dark:bg-[#181818]">
            <label class="block text-[10px] font-bold text-gray-500 dark:text-[#8e8e8e] uppercase tracking-wider mb-2">
              Pilih Ikon Simbol
            </label>
            <div class="max-h-[140px] overflow-y-auto p-1 custom-scrollbar">
              <div class="grid grid-cols-6 gap-1.5">
                <div
                  v-for="icon in iconOptions"
                  :key="icon"
                  class="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer transition-all"
                  :class="[
                    form.displayConfig.icon === icon
                      ? 'bg-primary text-white shadow-xs'
                      : 'bg-gray-100 dark:bg-[#222] text-gray-500 hover:bg-gray-200 dark:hover:bg-[#2a2a2a]'
                  ]"
                  @click="form.displayConfig.icon = icon"
                >
                  <WikuIcon :name="icon" size="14" />
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Live ClickUp Mockup Preview -->
        <div class="flex flex-col">
          <label class="block text-[10px] font-bold text-gray-500 dark:text-[#8e8e8e] uppercase tracking-wider mb-2">
            Live Preview di Dashboard
          </label>
          <div class="flex-1 rounded-xl border-2 border-dashed border-gray-200 dark:border-[#2a2a2a] bg-gray-50/70 dark:bg-[#121212] p-4 flex flex-col justify-center items-center">
            <!-- Simulated Card -->
            <div class="w-full max-w-sm rounded-lg border border-gray-200 dark:border-[#2a2a2a] bg-white dark:bg-[#181818] p-4 shadow-sm space-y-3">
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                  <p class="text-[10px] font-bold text-gray-400 dark:text-[#8e8e8e] uppercase tracking-wider truncate">
                    {{ form.name || "Nama Widget Kustom" }}
                  </p>
                  <div v-if="form.widgetType === 'counter'" class="mt-1">
                    <h3 class="text-xl font-black text-gray-900 dark:text-white tracking-tight truncate">
                      {{ form.aggregationType === 'sum' ? 'Rp 12.500.000' : '1.240' }}
                    </h3>
                    <span
                      class="inline-flex items-center gap-1 text-[9px] py-0.5 px-2 rounded-full font-semibold mt-1.5"
                      :style="{ backgroundColor: `${form.displayConfig.color}15`, color: form.displayConfig.color }"
                    >
                      <WikuIcon name="hash" size="10" />
                      Counter &bull; {{ form.aggregationType.toUpperCase() }}
                    </span>
                  </div>
                  <div v-else-if="form.widgetType === 'chart'" class="mt-1 space-y-1">
                    <span
                      class="inline-flex items-center gap-1 text-[9px] py-0.5 px-2 rounded-full font-semibold capitalize"
                      :style="{ backgroundColor: `${form.displayConfig.color}15`, color: form.displayConfig.color }"
                    >
                      <WikuIcon name="bar-chart-3" size="10" />
                      Grafik {{ form.chartType }}
                    </span>
                    <p class="text-[10px] text-gray-500 dark:text-[#8e8e8e] truncate">
                      Group: {{ form.chartGroupBy || '(Kolom belum dipilih)' }}
                    </p>
                  </div>
                  <div v-else-if="form.widgetType === 'list'" class="mt-1 space-y-1">
                    <span
                      class="inline-flex items-center gap-1 text-[9px] py-0.5 px-2 rounded-full font-semibold"
                      :style="{ backgroundColor: `${form.displayConfig.color}15`, color: form.displayConfig.color }"
                    >
                      <WikuIcon name="list" size="10" />
                      Tabel (Limit {{ form.listLimit }})
                    </span>
                    <p class="text-[10px] text-gray-500 dark:text-[#8e8e8e] truncate">
                      {{ form.listColumns.length ? form.listColumns.slice(0, 3).join(', ') : 'Pilih kolom...' }}
                    </p>
                  </div>
                </div>

                <div
                  class="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
                  :style="{ backgroundColor: `${form.displayConfig.color}18`, color: form.displayConfig.color }"
                >
                  <WikuIcon :name="form.displayConfig.icon" size="20" />
                </div>
              </div>

              <!-- Mini visual placeholder for chart / list -->
              <div v-if="form.widgetType === 'chart'" class="h-20 rounded-md bg-gray-50 dark:bg-[#202020] flex items-end justify-between px-3 pb-2 gap-1.5">
                <div class="w-full bg-primary/30 rounded-t h-[40%]" :style="{ backgroundColor: `${form.displayConfig.color}40` }"></div>
                <div class="w-full bg-primary/50 rounded-t h-[75%]" :style="{ backgroundColor: `${form.displayConfig.color}70` }"></div>
                <div class="w-full bg-primary rounded-t h-[95%]" :style="{ backgroundColor: form.displayConfig.color }"></div>
                <div class="w-full bg-primary/40 rounded-t h-[60%]" :style="{ backgroundColor: `${form.displayConfig.color}50` }"></div>
              </div>

              <div v-else-if="form.widgetType === 'list'" class="space-y-1">
                <div class="h-4 rounded bg-gray-100 dark:bg-[#222] w-full"></div>
                <div class="h-4 rounded bg-gray-100 dark:bg-[#222] w-5/6"></div>
              </div>

              <!-- Compact mock footer -->
              <div class="pt-2 border-t border-gray-100 dark:border-[#2a2a2a] flex items-center justify-between text-[10px] text-gray-400">
                <span>{{ form.dateFilterType }}</span>
                <span class="text-primary font-bold">Edit &bull; Hapus</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ClickUp Style Modal Footer -->
    <template #footer>
      <div class="flex items-center justify-between gap-3">
        <div class="text-xs text-gray-500 dark:text-[#8e8e8e] font-semibold hidden sm:block">
          Langkah <span class="text-primary font-black">{{ currentStep + 1 }}</span> dari 4 &bull; {{ steps[currentStep].name }}
        </div>
        <div class="flex items-center gap-2 w-full sm:w-auto justify-end">
          <WButton
            v-if="currentStep > 0"
            severity="secondary"
            variant="text"
            size="sm"
            @click="prevStep"
          >
            <WikuIcon name="arrow-left" size="12" />
            Kembali
          </WButton>
          <WButton
            severity="secondary"
            variant="outline"
            size="sm"
            @click="handleClose"
          >
            Batal
          </WButton>
          <WButton
            v-if="currentStep < 3"
            size="sm"
            :disabled="!canProceed"
            @click="nextStep"
          >
            <span>Lanjut</span>
            <WikuIcon name="arrow-right" size="12" />
          </WButton>
          <WButton
            v-else
            size="sm"
            :loading="saving"
            @click="handleSave"
          >
            <WikuIcon name="check" size="12" />
            <span>{{ isEditing ? "Simpan Perubahan" : "Buat Widget Sekarang" }}</span>
          </WButton>
        </div>
      </div>
    </template>
  </WDialog>
</template>

<style scoped>
.custom-scrollbar::-webkit-scrollbar {
  width: 4px;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background-color: #cbd5e1;
  border-radius: 20px;
}
</style>
