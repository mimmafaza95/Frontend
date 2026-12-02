<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick } from "vue";
import { Chart, registerables } from "chart.js";
import ApiService from "@/service/ApiService";
import WikuIcon from "@/components/WikuIcon.vue";
import { useMitraStore } from "@/store/modules/mitra";

Chart.register(...registerables);

const mitraStore = useMitraStore();
const loading = ref(true);
const loadingMonitor = ref(false);

const selectedTimeRange = ref("last_day");
const timeRangeOptions = [
  { label: "24 Jam Terakhir", value: "last_day" },
  { label: "7 Hari Terakhir", value: "last_week" },
  { label: "1 Bulan Terakhir", value: "last_month" },
  { label: "1 Tahun Terakhir", value: "last_year" },
];

const summary = ref({});
const trafficAggregate = ref([]);
const packageDistribution = ref([]);
const topUsage = ref([]);

const chartColors = ["#000080", "#3b82f6", "#a855f7", "#f59e0b", "#10b981", "#ef4444", "#06b6d4", "#84cc16"];

const trafficCanvas = ref(null);
const packageCanvas = ref(null);
let trafficChart = null;
let packageChart = null;

onMounted(() => load());
onUnmounted(() => {
  if (trafficChart) trafficChart.destroy();
  if (packageChart) packageChart.destroy();
});

async function load() {
  loading.value = true;
  await mitraStore.fetchMitra({ page: 1, pageSize: 1000 });
  loading.value = false;
  await loadMonitoring();
}

async function loadMonitoring() {
  loadingMonitor.value = true;
  const params = { last: selectedTimeRange.value, scope: "mitra" };
  try {
    const [s, c, t] = await Promise.all([
      ApiService.query("isp/member/dashboard/summary", { params }),
      ApiService.query("isp/member/dashboard/charts", { params }),
      ApiService.query("isp/member/dashboard/top_bandwidth_usage", { params }),
    ]);
    if (s.data?.success) summary.value = s.data.data || {};
    if (c.data?.success) {
      trafficAggregate.value = c.data.data?.trafficAggregate || [];
      packageDistribution.value = c.data.data?.packageDistribution || [];
    }
    if (t.data?.success) topUsage.value = t.data.data || [];
  } catch {
    summary.value = {};
  } finally {
    loadingMonitor.value = false;
    await nextTick();
    renderCharts();
  }
}

function convertBytes(bytes) {
  const sizes = ["Bytes", "KB", "MB", "GB", "TB", "PB"];
  if (!bytes || bytes === 0) return "n/a";
  const i = parseInt(Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${sizes[i]}`;
}

function renderCharts() {
  if (trafficChart) { trafficChart.destroy(); trafficChart = null; }
  if (packageChart) { packageChart.destroy(); packageChart = null; }

  if (trafficCanvas.value) {
    trafficChart = new Chart(trafficCanvas.value, {
      type: "line",
      data: {
        labels: trafficAggregate.value.map((d) => d.label || d.date || ""),
        datasets: [
          { label: "Download", data: trafficAggregate.value.map((d) => d.download || 0), borderColor: "#3b82f6", backgroundColor: "rgba(59,130,246,0.12)", fill: true, tension: 0.35, pointRadius: 0 },
          { label: "Upload", data: trafficAggregate.value.map((d) => d.upload || 0), borderColor: "#a855f7", backgroundColor: "rgba(168,85,247,0.12)", fill: true, tension: 0.35, pointRadius: 0 },
        ],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { x: { grid: { display: false }, ticks: { font: { size: 10 }, maxTicksLimit: 8 } }, y: { beginAtZero: true, ticks: { font: { size: 10 }, callback: (v) => convertBytes(v) } } },
      },
    });
  }

  if (packageCanvas.value && packageDistribution.value.length) {
    packageChart = new Chart(packageCanvas.value, {
      type: "doughnut",
      data: {
        labels: packageDistribution.value.map((p) => p.name),
        datasets: [{ data: packageDistribution.value.map((p) => p.count || p.value || 0), backgroundColor: chartColors, borderWidth: 0 }],
      },
      options: { responsive: true, maintainAspectRatio: false, cutout: "65%", plugins: { legend: { display: false } } },
    });
  }
}

const rows = computed(() => mitraStore.list);
const mitraStats = computed(() => ({
  total: mitraStore.totalRows || rows.value.length,
  active: rows.value.filter((r) => Number(r.status) === 1).length,
  inactive: rows.value.filter((r) => Number(r.status) !== 1).length,
  customers: rows.value.reduce((sum, r) => sum + (r.memberCount || 0), 0),
}));
const topMitra = computed(() =>
  [...rows.value].sort((a, b) => (b.memberCount || 0) - (a.memberCount || 0)).slice(0, 5)
);
</script>

<template>
  <div class="p-4 flex flex-col gap-5">
    <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
      <div>
        <h3 class="text-base font-bold text-gray-900 dark:text-white">Grafik Penggunaan Jaringan Mitra</h3>
        <p class="text-xs text-gray-500 dark:text-[#8e8e8e]">Agregat semua mitra dalam {{ timeRangeOptions.find(t => t.value === selectedTimeRange)?.label }}.</p>
      </div>
      <div class="flex items-center gap-2">
        <WSelect v-model="selectedTimeRange" :options="timeRangeOptions" @change="loadMonitoring" class="w-40" />
        <button @click="load" class="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-primary hover:bg-primary-hover rounded-lg cursor-pointer border-0">
          <WikuIcon name="refresh-cw" size="12" /> Refresh
        </button>
      </div>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      <div class="rounded-xl border border-gray-200 dark:border-[#2a2a2a] bg-white dark:bg-[#151515] p-4">
        <div class="p-2 rounded-lg bg-blue-50 dark:bg-blue-500/10 w-fit"><WikuIcon name="bar-chart-3" size="16" class="text-blue-500" /></div>
        <p class="text-[10px] text-gray-400 dark:text-[#8e8e8e] uppercase tracking-wide font-medium mt-3">Total Bandwidth</p>
        <h3 class="text-xl font-bold text-gray-900 dark:text-white mt-0.5">{{ loadingMonitor ? '-' : convertBytes(summary.totalBandwidth || 0) }}</h3>
      </div>
      <div class="rounded-xl border border-gray-200 dark:border-[#2a2a2a] bg-white dark:bg-[#151515] p-4">
        <div class="flex items-center justify-between">
          <div class="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-500/10"><WikuIcon name="server" size="16" class="text-indigo-500" /></div>
          <span class="text-[10px] font-semibold text-green-600 bg-green-50 dark:bg-green-500/10 px-2 py-0.5 rounded-full">{{ summary.sessionActive?.total ? ((summary.sessionActive.active / summary.sessionActive.total) * 100).toFixed(0) : 0 }}%</span>
        </div>
          <p class="text-[10px] text-gray-400 dark:text-[#8e8e8e] uppercase tracking-wide font-medium mt-3">Mitra Terhubung</p>
        <h3 class="text-xl font-bold text-gray-900 dark:text-white mt-0.5">{{ summary.sessionActive?.active || 0 }} <span class="text-sm font-normal text-gray-400">/ {{ summary.sessionActive?.total || 0 }}</span></h3>
      </div>
      <div class="rounded-xl border border-gray-200 dark:border-[#2a2a2a] bg-white dark:bg-[#151515] p-4">
        <div class="flex items-center justify-between">
          <div class="p-2 rounded-lg bg-amber-50 dark:bg-amber-500/10"><WikuIcon name="zap" size="16" class="text-amber-500" /></div>
          <span class="text-[10px] font-semibold text-gray-500 bg-gray-100 dark:bg-[#222] px-2 py-0.5 rounded-full">Rata-rata</span>
        </div>
        <p class="text-[10px] text-gray-400 dark:text-[#8e8e8e] uppercase tracking-wide font-medium mt-3">Bandwidth Rata-rata</p>
        <h3 class="text-xl font-bold text-gray-900 dark:text-white mt-0.5">{{ summary.avgBandwidth?.value || '0.00' }} <span class="text-sm font-normal text-gray-500">{{ summary.avgBandwidth?.unit || 'Mbps' }}</span></h3>
      </div>
      <div class="rounded-xl border border-gray-200 dark:border-[#2a2a2a] bg-white dark:bg-[#151515] p-4">
        <div class="p-2 rounded-lg bg-red-50 dark:bg-red-500/10 w-fit"><WikuIcon name="alert-triangle" size="16" class="text-red-500" /></div>
        <p class="text-[10px] text-gray-400 dark:text-[#8e8e8e] uppercase tracking-wide font-medium mt-3">Alert Kritis</p>
        <h3 class="text-xl font-bold text-gray-900 dark:text-white mt-0.5">{{ summary.criticalAlerts || 0 }}</h3>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-5">
      <div class="lg:col-span-2 rounded-xl border border-gray-200 dark:border-[#2a2a2a] bg-white dark:bg-[#151515] p-5">
        <div class="flex items-center justify-between mb-4">
          <div>
            <h4 class="text-sm font-bold text-gray-900 dark:text-white">Traffic Aggregate</h4>
            <p class="text-[11px] text-gray-500 dark:text-[#8e8e8e]">Download vs upload (semua mitra)</p>
          </div>
          <div class="flex items-center gap-3 text-[11px]">
            <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-blue-500"></span> Download</span>
            <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-purple-500"></span> Upload</span>
          </div>
        </div>
        <div class="relative" style="height: 260px"><canvas ref="trafficCanvas"></canvas></div>
      </div>

      <div class="rounded-xl border border-gray-200 dark:border-[#2a2a2a] bg-white dark:bg-[#151515] p-5">
        <h4 class="text-sm font-bold text-gray-900 dark:text-white mb-4">Distribusi Paket</h4>
        <div class="relative mx-auto" style="height: 160px; max-width: 160px"><canvas ref="packageCanvas"></canvas></div>
        <div class="mt-4 flex flex-col gap-2 max-h-28 overflow-auto">
          <div v-for="(item, i) in packageDistribution" :key="i" class="flex items-center justify-between text-xs">
            <span class="flex items-center gap-2 text-gray-600 dark:text-[#a3a3a3]"><span class="w-2.5 h-2.5 rounded-full" :style="{ backgroundColor: chartColors[i % chartColors.length] }"></span> {{ item.name }}</span>
            <span class="font-semibold text-gray-900 dark:text-white">{{ item.percentage ?? item.count }}%</span>
          </div>
          <p v-if="!packageDistribution.length" class="text-[11px] text-gray-400 text-center py-6">Belum ada data</p>
        </div>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div class="rounded-xl border border-gray-200 dark:border-[#2a2a2a] bg-white dark:bg-[#151515] overflow-hidden">
        <div class="px-4 py-2.5 border-b border-gray-100 dark:border-[#2a2a2a]"><h4 class="text-sm font-bold text-gray-900 dark:text-white">Pemakaian Bandwidth Teratas</h4></div>
        <div v-if="loadingMonitor" class="p-4 space-y-2"><div v-for="n in 3" :key="n" class="h-7 bg-gray-100 dark:bg-[#222] rounded animate-pulse" /></div>
        <div v-else-if="topUsage.length === 0" class="py-10 text-center text-xs text-gray-400 dark:text-[#878787]">Belum ada data</div>
        <table v-else class="w-full border-collapse">
          <thead><tr>
            <th class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-3 py-1.5 border-b border-gray-200 dark:border-[#262626] text-left">Pelanggan</th>
            <th class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-3 py-1.5 border-b border-gray-200 dark:border-[#262626] text-right">Download</th>
            <th class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-3 py-1.5 border-b border-gray-200 dark:border-[#262626] text-right">Upload</th>
            <th class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-3 py-1.5 border-b border-gray-200 dark:border-[#262626] text-right">Total</th>
          </tr></thead>
          <tbody>
            <tr v-for="u in topUsage" :key="u.memberId" class="hover:bg-gray-100/50 dark:hover:bg-white/[0.05]">
              <td class="px-3 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 border-b border-gray-100 dark:border-[#222]">{{ u.member?.user?.name || u.member?.username || '-' }}</td>
              <td class="px-3 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 border-b border-gray-100 dark:border-[#222] text-right">{{ convertBytes(u.download || 0) }}</td>
              <td class="px-3 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 border-b border-gray-100 dark:border-[#222] text-right">{{ convertBytes(u.upload || 0) }}</td>
              <td class="px-3 py-1.5 text-[11px] font-semibold text-gray-900 dark:text-white border-b border-gray-100 dark:border-[#222] text-right">{{ convertBytes(u.totalUsage || 0) }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="rounded-xl border border-gray-200 dark:border-[#2a2a2a] bg-white dark:bg-[#151515] overflow-hidden">
        <div class="px-4 py-2.5 border-b border-gray-100 dark:border-[#2a2a2a] flex items-center justify-between">
          <h4 class="text-sm font-bold text-gray-900 dark:text-white">Mitra Pelanggan Terbanyak</h4>
          <span class="text-[10px] text-gray-500 dark:text-[#8e8e8e]">{{ mitraStats.total }} mitra · {{ mitraStats.customers }} pelanggan</span>
        </div>
        <div v-if="loading" class="p-4 space-y-2"><div v-for="n in 4" :key="n" class="h-8 bg-gray-100 dark:bg-[#222] rounded animate-pulse" /></div>
        <div v-else-if="topMitra.length === 0" class="py-12 text-center text-xs text-gray-400 dark:text-[#878787]">Belum ada data</div>
        <div v-else>
          <div v-for="m in topMitra" :key="m.id" class="flex items-center gap-3 px-4 py-2.5 border-b border-gray-100 dark:border-[#2a2a2a] last:border-0">
            <div class="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-[11px] font-bold text-primary shrink-0">{{ (m.name || '?').charAt(0).toUpperCase() }}</div>
            <div class="flex-1 min-w-0">
              <p class="text-[12px] font-semibold text-gray-900 dark:text-white truncate">{{ m.name }}</p>
              <p class="text-[10px] text-gray-500 dark:text-[#8e8e8e] truncate">{{ m.email }}</p>
            </div>
            <span v-if="Number(m.status) === 1" class="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold bg-green-100 text-green-700 dark:bg-green-500/10 dark:text-green-400">AKTIF</span>
            <span v-else class="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold bg-gray-100 text-gray-500 dark:bg-[#222] dark:text-zinc-400">NONAKTIF</span>
            <span class="text-[11px] font-semibold text-primary w-24 text-right">{{ m.memberCount || 0 }} pelanggan</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
