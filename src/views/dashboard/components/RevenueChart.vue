<script setup>
import { ref, onMounted } from "vue";
import { Chart, registerables } from 'chart.js';
import WikuIcon from "@/components/WikuIcon.vue";
import WButton from "@/components/ui/WButton.vue";

Chart.register(...registerables);

const emit = defineEmits(["remove"]);

defineProps({
  title: {
    type: String,
    default: "Tren Pendapatan Bulanan",
  },
});

const canvasRef = ref(null);

const lineChartData = {
  labels: ["Jan", "Feb", "Mar", "Apr", "Mei"],
  datasets: [
    {
      label: "Omset",
      data: [25000000, 32000000, 38000000, 45000000, 56400000],
      fill: true,
      backgroundColor: "rgba(124, 58, 237, 0.12)",
      borderColor: "#769cfb",
      borderWidth: 3,
      pointBackgroundColor: "#ffffff",
      pointBorderColor: "#769cfb",
      pointBorderWidth: 2,
      pointRadius: 5,
      pointHoverRadius: 7,
      tension: 0.4,
    },
  ],
};

const lineChartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { display: false },
    tooltip: {
      callbacks: {
        label: (ctx) => `Rp ${(ctx.parsed.y / 1000000).toFixed(1)}M`,
      },
    },
  },
  scales: {
    x: {
      grid: { display: false },
      ticks: { font: { size: 10, weight: "bold" }, color: "#94a3b8" },
    },
    y: {
      border: { display: false },
      grid: { color: "rgba(148, 163, 184, 0.15)", drawTicks: false },
      ticks: {
        font: { size: 9, weight: "bold" },
        color: "#94a3b8",
        callback: (v) => `Rp ${(v / 1000000).toFixed(0)}M`,
      },
    },
  },
};

onMounted(() => {
  if (canvasRef.value) {
    new Chart(canvasRef.value, {
      type: 'line',
      data: lineChartData,
      options: lineChartOptions,
    });
  }
});
</script>

<template>
  <div class="rounded-lg border border-gray-100 dark:border-[#2a2a2a] bg-white dark:bg-[#151515] h-full flex flex-col">
    <div class="p-5 pb-0">
      <div class="flex items-center justify-between pb-2 border-b border-gray-50 dark:border-[#2a2a2a]/50">
        <div>
          <h3 class="text-sm font-bold text-gray-900 dark:text-white">{{ title }}</h3>
          <p class="text-[10px] text-gray-400 dark:text-[#8e8e8e] font-normal mt-0.5">Analisis pertumbuhan omset akumulatif (Jan - Mei 2026)</p>
        </div>
        <span class="inline-flex items-center text-[10px] py-0.5 px-2 rounded-full font-semibold bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400">Omset</span>
      </div>
    </div>
    <div class="p-5">
      <div class="relative" style="height:240px">
        <canvas ref="canvasRef"></canvas>
      </div>
    </div>
    <div class="mt-auto px-5 pb-2 pt-2 border-t border-gray-100 dark:border-[#2a2a2a] flex justify-end">
      <WButton severity="danger" variant="text" size="sm" @click="emit('remove')">
        <WikuIcon name="trash-2" size="12" />
        Hapus
      </WButton>
    </div>
  </div>
</template>
