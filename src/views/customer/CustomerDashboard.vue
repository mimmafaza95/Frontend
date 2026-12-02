<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick } from "vue";
import { useRouter } from "vue-router";
import { Chart, registerables } from "chart.js";
import ApiService from "@/service/ApiService";
import WikuIcon from "@/components/WikuIcon.vue";
import TableTobBandwidthUsage from "./components/TableTobBandwidthUsage.vue";
import ModalAlertLog from "./components/ModalAlertLog.vue";
import { useCustomerMonitoringStore } from "@/store/modules/customerMonitoring";
import MitraDashboard from "@/views/mitra/MitraDashboard.vue";

Chart.register(...registerables);

const props = defineProps({
  scope: { type: String, default: "customer" },
});
const isMitra = computed(() => props.scope === "mitra");

const router = useRouter();
const monitoring = useCustomerMonitoringStore();

const selectedTimeRange = ref("last_day");
const timeRangeOptions = [
  { label: "24 Jam Terakhir", value: "last_day" },
  { label: "7 Hari Terakhir", value: "last_week" },
  { label: "1 Bulan Terakhir", value: "last_month" },
  { label: "1 Tahun Terakhir", value: "last_year" },
];

const loadingSummary = ref(false);
const loadingCharts = ref(false);
const showModalAlertLog = ref(false);
const statusFilter = ref("triggered,sent");
const summary = ref({});
const trafficAggregate = ref([]);
const packageDistribution = ref([]);

const isActive = computed(() => !!monitoring.config?.isActive);

const chartColors = [
  "#3b82f6", "#a855f7", "#f59e0b", "#ef4444", "#10b981",
  "#0ea5e9", "#f43f5e", "#60a5fa", "#5ee7e9", "#a2a2a2",
];

const trafficCanvas = ref(null);
const packageCanvas = ref(null);
let trafficChart = null;
let packageChart = null;

function convertBytes(bytes) {
  const sizes = ["Bytes", "KB", "MB", "GB", "TB", "PB"];
  if (!bytes && bytes !== 0) return "n/a";
  if (bytes === 0) return "n/a";
  const i = parseInt(Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${sizes[i]}`;
}

function formatBandwidth(bytes) {
  const bits = bytes * 8;
  const units = ["bps", "Kbps", "Mbps", "Gbps"];
  let value = bits;
  let i = 0;
  while (value >= 1000 && i < units.length - 1) { value /= 1000; i++; }
  return { value: value.toFixed(2), unit: units[i] };
}

async function fetchSummary() {
  loadingSummary.value = true;
  try {
    const res = await ApiService.query("isp/member/dashboard/summary", { params: { last: selectedTimeRange.value } });
    if (res.data?.success) summary.value = res.data.data || {};
  } catch { summary.value = {}; } finally { loadingSummary.value = false; }
}

async function fetchCharts() {
  loadingCharts.value = true;
  try {
    const res = await ApiService.query("isp/member/dashboard/charts", { params: { last: selectedTimeRange.value } });
    if (res.data?.success) {
      trafficAggregate.value = res.data.data?.trafficAggregate || [];
      packageDistribution.value = res.data.data?.packageDistribution || [];
    }
  } catch { trafficAggregate.value = []; packageDistribution.value = []; } finally {
    loadingCharts.value = false;
    await nextTick();
    renderCharts();
  }
}

function renderCharts() {
  if (trafficChart) { trafficChart.destroy(); trafficChart = null; }
  if (packageChart) { packageChart.destroy(); packageChart = null; }

  if (trafficCanvas.value) {
    trafficChart = new Chart(trafficCanvas.value, {
      type: "line",
      data: {
        labels: trafficAggregate.value.map((t) => t.label),
        datasets: [
          {
            label: "Download",
            data: trafficAggregate.value.map((t) => t.download),
            fill: true,
            backgroundColor: "rgba(59,130,246,0.1)",
            borderColor: "#3b82f6",
            tension: 0.4,
            borderWidth: 2,
            pointRadius: 0,
          },
          {
            label: "Upload",
            data: trafficAggregate.value.map((t) => t.upload),
            fill: true,
            backgroundColor: "rgba(168,85,247,0.1)",
            borderColor: "#a855f7",
            tension: 0.4,
            borderWidth: 2,
            pointRadius: 0,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label}: ${convertBytes(ctx.raw)}` } },
        },
        scales: {
          y: {
            beginAtZero: true,
            grid: { color: "rgba(148,163,184,0.15)" },
            ticks: { callback: (v) => convertBytes(v), font: { size: 9 } },
          },
          x: { grid: { display: false }, ticks: { font: { size: 9 } } },
        },
      },
    });
  }

  if (packageCanvas.value) {
    const labels = packageDistribution.value.map((p) => p.name);
    packageChart = new Chart(packageCanvas.value, {
      type: "doughnut",
      data: {
        labels,
        datasets: [{
          data: packageDistribution.value.map((p) => p.percentage),
          backgroundColor: labels.map((_, i) => chartColors[i % chartColors.length]),
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "60%",
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${ctx.raw}%` } },
        },
      },
    });
  }
}

function refreshAll() {
  fetchSummary();
  fetchCharts();
}

onMounted(async () => {
  if (isMitra.value) return;
  await monitoring.getConfig();
  if (isActive.value) refreshAll();
});

onUnmounted(() => {
  if (trafficChart) trafficChart.destroy();
  if (packageChart) packageChart.destroy();
});
</script>

<template>
  <MitraDashboard v-if="isMitra" />
  <div v-else class="p-4">
    <!-- Not active -->
    <div v-if="!isActive" class="flex flex-col items-center justify-center py-20 text-center">
      <WikuIcon name="frown" size="32" class="text-gray-300 dark:text-[#555] mb-3" />
      <p class="text-sm text-gray-500 dark:text-[#8e8e8e]">Monitoring belum diaktifkan!</p>
      <button @click="router.push('/customer/config')" class="mt-4 px-4 py-1.5 text-xs font-medium text-white bg-primary hover:bg-primary-dark rounded-lg cursor-pointer border-0">
        Aktifkan Sekarang
      </button>
    </div>

    <div v-else class="flex flex-col gap-5">
      <!-- Header -->
      <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h3 class="text-base font-bold text-gray-900 dark:text-white">Grafik Penggunaan Jaringan</h3>
          <p class="text-xs text-gray-500 dark:text-[#8e8e8e]">
            Menampilkan grafik penggunaan jaringan dalam {{ timeRangeOptions.find(t => t.value === selectedTimeRange)?.label }}.
          </p>
        </div>
        <div class="flex items-center gap-2">
          <button @click="showModalAlertLog = true" class="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-gray-600 dark:text-[#a3a3a3] border border-gray-200 dark:border-slate-700 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-800 cursor-pointer bg-transparent">
            <WikuIcon name="history" size="12" /> Log Alert
          </button>
          <WSelect v-model="selectedTimeRange" :options="timeRangeOptions" @change="refreshAll" class="w-40" />
          <button @click="refreshAll" class="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-primary hover:bg-primary-dark rounded-lg cursor-pointer border-0">
            <WikuIcon name="refresh-cw" size="12" /> Refresh
          </button>
        </div>
      </div>

      <!-- Stats -->
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="rounded-xl border border-gray-200 dark:border-[#2a2a2a] bg-white dark:bg-[#151515] p-4">
          <div class="flex items-center justify-between">
            <div class="p-2 rounded-lg bg-blue-50 dark:bg-blue-500/10">
              <WikuIcon name="bar-chart-3" size="16" class="text-blue-500" />
            </div>
          </div>
          <p class="text-[10px] text-gray-400 dark:text-[#8e8e8e] uppercase tracking-wide font-medium mt-3">Total Bandwidth</p>
          <h3 class="text-xl font-bold text-gray-900 dark:text-white mt-0.5">
            <span v-if="loadingSummary" class="inline-block h-5 w-24 bg-gray-200 dark:bg-[#333] rounded animate-pulse" />
            <span v-else>{{ convertBytes(summary.totalBandwidth || 0) }}</span>
          </h3>
        </div>

        <div class="rounded-xl border border-gray-200 dark:border-[#2a2a2a] bg-white dark:bg-[#151515] p-4">
          <div class="flex items-center justify-between">
            <div class="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-500/10">
              <WikuIcon name="server" size="16" class="text-indigo-500" />
            </div>
            <span class="text-[10px] font-semibold text-green-600 bg-green-50 dark:bg-green-500/10 px-2 py-0.5 rounded-full">
              {{ summary.sessionActive?.total ? ((summary.sessionActive.active / summary.sessionActive.total) * 100).toFixed(0) : 0 }}%
            </span>
          </div>
          <p class="text-[10px] text-gray-400 dark:text-[#8e8e8e] uppercase tracking-wide font-medium mt-3">Sesi Aktif</p>
          <h3 class="text-xl font-bold text-gray-900 dark:text-white mt-0.5">
            {{ summary.sessionActive?.active || 0 }}
            <span class="text-sm font-normal text-gray-400">/ {{ summary.sessionActive?.total || 0 }}</span>
          </h3>
        </div>

        <div class="rounded-xl border border-gray-200 dark:border-[#2a2a2a] bg-white dark:bg-[#151515] p-4">
          <div class="flex items-center justify-between">
            <div class="p-2 rounded-lg bg-amber-50 dark:bg-amber-500/10">
              <WikuIcon name="zap" size="16" class="text-amber-500" />
            </div>
            <span class="text-[10px] font-semibold text-gray-500 bg-gray-100 dark:bg-[#222] px-2 py-0.5 rounded-full">Rata-rata</span>
          </div>
          <p class="text-[10px] text-gray-400 dark:text-[#8e8e8e] uppercase tracking-wide font-medium mt-3">Bandwidth Rata-rata</p>
          <h3 class="text-xl font-bold text-gray-900 dark:text-white mt-0.5">
            {{ summary.avgBandwidth?.value || '0.00' }}
            <span class="text-sm font-normal text-gray-500">{{ summary.avgBandwidth?.unit || 'Mbps' }}</span>
          </h3>
        </div>

        <div class="rounded-xl border border-gray-200 dark:border-[#2a2a2a] bg-white dark:bg-[#151515] p-4">
          <div class="flex items-center justify-between">
            <div class="p-2 rounded-lg bg-red-50 dark:bg-red-500/10">
              <WikuIcon name="alert-triangle" size="16" class="text-red-500" />
            </div>
          </div>
          <p class="text-[10px] text-gray-400 dark:text-[#8e8e8e] uppercase tracking-wide font-medium mt-3">Alert Kritis</p>
          <h3 class="text-xl font-bold text-gray-900 dark:text-white mt-0.5">{{ summary.criticalAlerts || 0 }}</h3>
        </div>
      </div>

      <!-- Charts -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div class="lg:col-span-2 rounded-xl border border-gray-200 dark:border-[#2a2a2a] bg-white dark:bg-[#151515] p-5">
          <div class="flex items-center justify-between mb-4">
            <div>
              <h4 class="text-sm font-bold text-gray-900 dark:text-white">Traffic Aggregate</h4>
              <p class="text-[11px] text-gray-500 dark:text-[#8e8e8e]">Traffic download vs upload</p>
            </div>
            <div class="flex items-center gap-3 text-[11px]">
              <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-blue-500"></span> Download</span>
              <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-purple-500"></span> Upload</span>
            </div>
          </div>
          <div class="relative" style="height: 260px">
            <canvas ref="trafficCanvas"></canvas>
          </div>
        </div>

        <div class="rounded-xl border border-gray-200 dark:border-[#2a2a2a] bg-white dark:bg-[#151515] p-5">
          <h4 class="text-sm font-bold text-gray-900 dark:text-white mb-4">Distribusi Paket</h4>
          <div class="relative mx-auto" style="height: 160px; max-width: 160px">
            <canvas ref="packageCanvas"></canvas>
          </div>
          <div class="mt-4 flex flex-col gap-2 max-h-28 overflow-auto">
            <div v-for="(item, i) in packageDistribution" :key="i" class="flex items-center justify-between text-xs">
              <span class="flex items-center gap-2 text-gray-600 dark:text-[#a3a3a3]">
                <span class="w-2.5 h-2.5 rounded-full" :style="{ backgroundColor: chartColors[i % chartColors.length] }"></span>
                {{ item.name }}
              </span>
              <span class="font-semibold text-gray-900 dark:text-white">{{ item.percentage }}%</span>
            </div>
          </div>
        </div>
      </div>

      <TableTobBandwidthUsage :selected-time-range="selectedTimeRange" />
    </div>

    <ModalAlertLog v-model:visible="showModalAlertLog" :status-filter="statusFilter" />
  </div>
</template>
