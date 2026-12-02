<script setup>
import { computed, ref, watch, onMounted, onUnmounted, nextTick } from "vue";
import { Chart, registerables } from "chart.js";
import ApiService from "@/service/ApiService";
import { useToastStore } from "@/stores/toast";
import { useConfirmStore } from "@/stores/confirm";
import WikuIcon from "@/components/WikuIcon.vue";
import WButton from "@/components/ui/WButton.vue";

Chart.register(...registerables);

const props = defineProps({
  widget: {
    type: Object,
    required: true,
  },
});

const emit = defineEmits(["edit", "deleted"]);
const toast = useToastStore();
const confirm = useConfirmStore();
const deleting = ref(false);

const chartColors = [
  "#10b981",
  "#3b82f6",
  "#a855f7",
  "#f59e0b",
  "#ef4444",
  "#0ea5e9",
  "#f43f5e",
  "#60a5fa",
  "#5ee7e9",
  "#a2a2a2",
  "#fe6b6b",
  "#e5e7eb",
];

const canvasRef = ref(null);
let chartInstance = null;

const parseJsonField = (field, defaultValue = null) => {
  if (!field) return defaultValue;
  if (typeof field === "object") return field;
  try {
    return JSON.parse(field);
  } catch (e) {
    return defaultValue;
  }
};

const widgetData = computed(() => props.widget.data);

const displayConfig = computed(() => {
  const defaultConfig = { icon: "bar-chart-3", color: "#769CFB" };
  return parseJsonField(props.widget.displayConfig, defaultConfig);
});

const iconName = computed(() => {
  const raw = displayConfig.value.icon || "bar-chart-3";
  // kompatibel data lama Wiku ("bi bi-xxx") — pakai nama lucide generik
  if (raw.startsWith("bi ")) return "bar-chart-3";
  return raw;
});

const formattedValue = computed(() => {
  if (props.widget.widgetType === "counter" && widgetData.value) {
    return widgetData.value.formattedValue ?? widgetData.value.value ?? 0;
  }
  return null;
});

const iconStyle = computed(() => ({
  backgroundColor: `${displayConfig.value.color || "#769CFB"}20`,
  color: displayConfig.value.color || "#769CFB",
}));

const isPieOrDoughnut = computed(() => {
  const t = widgetData.value?.chartType;
  return t === "pie" || t === "doughnut";
});

const actualChartType = computed(() => widgetData.value?.chartType || "bar");

const hasChartData = computed(() => {
  const d = widgetData.value;
  if (!d || !Array.isArray(d.datasets)) return false;
  return d.datasets.some((ds) => Array.isArray(ds.data) && ds.data.some((v) => Number(v) > 0));
});

const hasListData = computed(() => {
  return Array.isArray(widgetData.value?.data) && widgetData.value.data.length > 0;
});

const listColumns = computed(() => {
  const d = widgetData.value;
  const meta = d?.columnMeta;
  if (Array.isArray(meta) && meta.length) return meta;
  const cols = Array.isArray(d?.columns) ? d.columns : [];
  return cols.map((key) => ({ key, label: humanizeColumnLabel(key), type: "string" }));
});

function humanizeColumnLabel(key) {
  return String(key)
    .replace(/\./g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/^./, (s) => s.toUpperCase());
}

function isOptionValue(value) {
  return value && typeof value === "object" && value.isOption;
}

function optionCellStyle(opt) {
  const color = opt?.color || "#769CFB";
  return {
    backgroundColor: `${color}15`,
    color,
    border: `1px solid ${color}30`,
  };
}

function formatListValue(value, key) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Ya" : "Tidak";
  if (typeof value === "object" && value.isOption) return value.label;
  if (key.includes("price") || key.includes("amount") || key.includes("Amount")) {
    return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);
  }
  if (key.includes("At") || key.includes("date") || key.includes("Date")) {
    return new Date(value).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
  }
  return value;
}

function buildChartData() {
  const d = widgetData.value;
  if (!d?.datasets) return null;

  const palette = d.isCategorical ? chartColors : null;
  const datasets = d.datasets.map((ds, i) => {
    const base = {
      label: ds.label || props.widget.name,
      data: ds.data || [],
    };
    if (d.isCategorical) {
      base.backgroundColor = ds.backgroundColor || (palette ? palette.map((c) => c) : chartColors[0]);
      base.borderWidth = 1;
    } else {
      const color = displayConfig.value.color || "#769CFB";
      base.backgroundColor = color + "33";
      base.borderColor = color;
      base.borderWidth = 2;
      base.tension = 0.4;
      base.fill = true;
      base.pointBackgroundColor = "#fff";
      base.pointBorderColor = color;
      base.pointBorderWidth = 2;
      base.pointRadius = 3;
    }
    return base;
  });

  return { labels: d.labels || [], datasets };
}

function buildChartOptions() {
  const pie = isPieOrDoughnut.value;
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: pie,
        position: "bottom",
        labels: { boxWidth: 12, font: { size: 10 }, usePointStyle: true },
      },
    },
    scales: pie
      ? {}
      : {
          x: {
            grid: { display: false },
            ticks: { font: { size: 9 }, color: "#94a3b8" },
          },
          y: {
            border: { display: false },
            grid: { color: "rgba(148,163,184,0.15)" },
            ticks: { font: { size: 9 }, color: "#94a3b8" },
          },
        },
  };
}

function renderChart() {
  if (props.widget.widgetType !== "chart") return;
  nextTick(() => {
    if (!canvasRef.value || !hasChartData.value) return;
    if (chartInstance) {
      chartInstance.destroy();
      chartInstance = null;
    }
    chartInstance = new Chart(canvasRef.value, {
      type: actualChartType.value,
      data: buildChartData(),
      options: buildChartOptions(),
    });
  });
}

watch(
  () => props.widget.data,
  () => renderChart(),
  { deep: true },
);

onMounted(() => renderChart());
onUnmounted(() => {
  if (chartInstance) chartInstance.destroy();
});

function handleEdit() {
  emit("edit", props.widget);
}

function handleDelete() {
  confirm.show({
    title: "Hapus Widget",
    message: `Apakah Anda yakin ingin menghapus widget "${props.widget.name}"?`,
    acceptLabel: "Hapus",
    onAccept: async () => {
      try {
        deleting.value = true;
        const res = await ApiService.delete(`isp/custom_widget/delete/${props.widget.id}`);
        if (res.data.success) {
          toast.success("Berhasil", "Widget berhasil dihapus");
          emit("deleted", props.widget.id);
        } else {
          toast.error("Gagal", res.data.message || "Gagal menghapus widget");
        }
      } catch (e) {
        toast.error("Error", "Terjadi kesalahan saat menghapus widget");
      } finally {
        deleting.value = false;
      }
    },
  });
}
</script>

<template>
  <div
    class="rounded-lg border border-gray-100 dark:border-[#2a2a2a] bg-white dark:bg-[#151515] h-full p-4 sm:p-5 pb-2 sm:pb-2.5 flex flex-col"
  >
    <!-- Counter -->
    <template v-if="widget.widgetType === 'counter'">
      <div class="flex justify-between items-start gap-2">
        <div class="min-w-0">
          <p class="text-[10px] font-bold text-gray-400 dark:text-[#8e8e8e] uppercase tracking-wider truncate">
            {{ widget.name }}
          </p>
          <h3 class="text-xl font-black text-gray-900 dark:text-white tracking-tight mt-1.5 truncate">
            {{ formattedValue }}
          </h3>
          <span
            class="inline-flex items-center gap-1 text-[10px] py-0.5 px-2 rounded-full font-semibold mt-2"
            :style="{ backgroundColor: `${displayConfig.color}15`, color: displayConfig.color }"
          >
            <WikuIcon name="hash" size="10" />
            Counter
          </span>
        </div>
        <div class="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0" :style="iconStyle">
          <WikuIcon :name="iconName" size="20" />
        </div>
      </div>
    </template>

    <!-- Chart -->
    <template v-else-if="widget.widgetType === 'chart'">
      <div class="flex justify-between items-start gap-2 mb-3">
        <div class="min-w-0">
          <p class="text-[10px] font-bold text-gray-400 dark:text-[#8e8e8e] uppercase tracking-wider truncate">
            {{ widget.name }}
          </p>
          <span
            class="inline-flex items-center text-[10px] py-0.5 px-2 rounded-full font-semibold mt-1.5"
            :style="{ backgroundColor: `${displayConfig.color}15`, color: displayConfig.color }"
          >
            {{ actualChartType }}
          </span>
        </div>
        <div class="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0" :style="iconStyle">
          <WikuIcon :name="iconName" size="20" />
        </div>
      </div>
      <div v-if="hasChartData" class="flex-1 min-h-[180px] relative">
        <canvas ref="canvasRef" class="w-full h-full"></canvas>
      </div>
      <div
        v-else
        class="flex-1 min-h-[180px] flex flex-col items-center justify-center text-center text-gray-400 border-2 border-dashed border-gray-200 dark:border-[#2a2a2a] rounded-lg"
      >
        <WikuIcon name="bar-chart-3" size="26" class="opacity-30 mb-1 mx-auto" />
        <span class="text-xs font-semibold">Tidak ada data</span>
        <span class="text-[10px] mt-0.5">Coba ubah filter tanggal</span>
      </div>
    </template>

    <!-- List -->
    <template v-else-if="widget.widgetType === 'list'">
      <div class="flex justify-between items-start gap-2 mb-3">
        <p class="text-[10px] font-bold text-gray-400 dark:text-[#8e8e8e] uppercase tracking-wider truncate min-w-0">
          {{ widget.name }}
        </p>
        <div class="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0" :style="iconStyle">
          <WikuIcon :name="iconName" size="20" />
        </div>
      </div>
      <div
        v-if="hasListData"
        class="flex-1 min-h-0 overflow-auto custom-scrollbar rounded-lg border border-gray-100 dark:border-[#2a2a2a]"
      >
        <table class="w-full text-[11px] border-collapse">
          <thead>
            <tr class="bg-gray-50 dark:bg-[#1a1a1a]">
              <th
                v-for="col in listColumns"
                :key="col.key"
                class="text-left text-[9px] font-bold uppercase tracking-wider text-gray-400 dark:text-[#8e8e8e] px-2.5 py-2 whitespace-nowrap sticky top-0 bg-gray-50 dark:bg-[#1a1a1a] z-10"
              >
                {{ col.label }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(item, index) in widgetData.data"
              :key="index"
              class="border-t border-gray-50 dark:border-[#2a2a2a]/60 hover:bg-gray-50/70 dark:hover:bg-[#1a1a1a]/60 transition-colors"
            >
              <td
                v-for="col in listColumns"
                :key="col.key"
                class="px-2.5 py-2 text-gray-700 dark:text-gray-300 whitespace-nowrap max-w-[160px] truncate"
              >
                <span
                  v-if="isOptionValue(item[col.key])"
                  class="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold"
                  :style="optionCellStyle(item[col.key])"
                >
                  {{ item[col.key].label }}
                </span>
                <span v-else class="font-medium">{{ formatListValue(item[col.key], col.key) }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div
        v-else
        class="flex-1 py-10 flex flex-col items-center justify-center text-center bg-gray-50 dark:bg-[#1a1a1a] rounded-lg border-2 border-dashed border-gray-200 dark:border-[#2a2a2a]"
      >
        <WikuIcon name="inbox" size="26" class="text-gray-300 mb-1 mx-auto" />
        <p class="text-xs font-semibold text-gray-400">Tidak ada data</p>
      </div>
    </template>

  <!-- Error -->
  <div
    v-if="widget.error"
    class="absolute inset-0 bg-white/90 dark:bg-[#151515]/90 flex items-center justify-center z-30 rounded-lg"
  >
    <div class="text-center w-full px-2">
      <WikuIcon name="alert-triangle" size="24" class="text-yellow-500 mb-1 mx-auto" />
      <p class="text-xs text-gray-500 text-center">{{ widget.error }}</p>
    </div>
  </div>

  <!-- Actions -->
  <div class="mt-auto pt-2 border-t border-gray-100 dark:border-[#2a2a2a] flex justify-end gap-1.5 relative z-40">
      <WButton severity="secondary" variant="text" size="sm" @click="handleEdit">
        <WikuIcon name="pencil" size="12" />
        Edit
      </WButton>
      <WButton severity="danger" variant="text" size="sm" :loading="deleting" @click="handleDelete">
        <WikuIcon name="trash-2" size="12" />
        Hapus
      </WButton>
    </div>
  </div>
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
