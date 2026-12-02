<script setup>
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from "vue";
import { Chart, registerables } from 'chart.js';
import { useDashboardStore } from "@/store/modules/dashboard";
import WikuIcon from "@/components/WikuIcon.vue";
import WButton from "@/components/ui/WButton.vue";

Chart.register(...registerables);

const emit = defineEmits(["remove"]);

defineProps({
  title: {
    type: String,
    default: "Distribusi Paket",
  },
});

const dash = useDashboardStore();
const canvasRef = ref(null);
let chartInstance = null;

const palette = ["#6366f1", "#a78bfa", "#ec4899", "#10b981", "#f59e0b", "#3b82f6", "#14b8a6", "#f43f5e"];

const distribution = computed(() => dash.charts?.packageDistribution || []);

const legendItems = computed(() =>
  distribution.value.map((item, i) => ({
    ...item,
    color: palette[i % palette.length],
  })),
);

function renderChart() {
  if (!canvasRef.value) return;
  if (chartInstance) {
    chartInstance.destroy();
    chartInstance = null;
  }
  const items = legendItems.value;
  if (!items.length) return;
  chartInstance = new Chart(canvasRef.value, {
    type: 'doughnut',
    data: {
      labels: items.map((i) => i.name),
      datasets: [
        {
          data: items.map((i) => i.value),
          backgroundColor: items.map((i) => i.color),
          borderWidth: 0,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "65%",
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => `${ctx.label}: ${ctx.parsed} pelanggan`,
          },
        },
      },
    },
  });
}

watch(
  () => dash.charts?.packageDistribution,
  async () => {
    await nextTick();
    renderChart();
  },
  { deep: true },
);
onMounted(renderChart);
onUnmounted(() => {
  if (chartInstance) chartInstance.destroy();
});
</script>

<template>
  <div class="rounded-lg border border-gray-100 dark:border-[#2a2a2a] bg-white dark:bg-[#151515] h-full flex flex-col">
    <div class="p-5 pb-0">
      <div class="flex items-center justify-between pb-2 border-b border-gray-50 dark:border-[#2a2a2a]/50">
        <div>
          <h3 class="text-sm font-bold text-gray-900 dark:text-white">{{ title }}</h3>
          <p class="text-[10px] text-gray-400 dark:text-[#8e8e8e] font-normal mt-0.5">Sebaran paket pelanggan</p>
        </div>
      </div>
    </div>
    <div class="p-5">
      <div class="flex flex-col items-center pt-2">
        <div v-if="legendItems.length" style="height:200px; width:200px">
          <canvas ref="canvasRef"></canvas>
        </div>
        <div
          v-else
          class="h-[200px] w-full flex flex-col items-center justify-center text-gray-400 border-2 border-dashed border-gray-200 dark:border-[#2a2a2a] rounded-lg"
        >
          <WikuIcon name="pie-chart" size="26" class="opacity-30 mb-1" />
          <span class="text-xs font-semibold">Tidak ada data</span>
        </div>
        <div v-if="legendItems.length" class="flex flex-wrap justify-center gap-x-4 gap-y-2 mt-4">
          <div v-for="item in legendItems" :key="item.name" class="flex items-center gap-1.5">
            <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" :style="{ backgroundColor: item.color }"></span>
            <span class="text-[10px] font-medium text-gray-600 dark:text-[#8e8e8e]">{{ item.name }}</span>
            <span class="text-[10px] font-bold text-gray-900 dark:text-white">{{ item.percentage }}%</span>
          </div>
        </div>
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
