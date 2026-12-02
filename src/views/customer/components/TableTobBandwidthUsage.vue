<script setup>
import { ref, computed, onMounted, watch } from "vue";
import ApiService from "@/service/ApiService";
import { toInisialName } from "@/service/Helper";
import WikuIcon from "@/components/WikuIcon.vue";

const props = defineProps({
  selectedTimeRange: { type: String, default: "last_day" },
});

const rows = ref([]);
const loading = ref(false);

const timeRangeLabel = computed(() =>
  props.selectedTimeRange === "last_week" ? "7 Hari Terakhir" : "24 Jam Terakhir"
);

function convertBytes(bytes) {
  const sizes = ["Bytes", "KB", "MB", "GB", "TB", "PB"];
  const b = Number(bytes || 0);
  if (!b) return "n/a";
  const i = parseInt(Math.floor(Math.log(b) / Math.log(1024)));
  return `${(b / Math.pow(1024, i)).toFixed(1)} ${sizes[i]}`;
}

async function fetchTop() {
  loading.value = true;
  try {
    const res = await ApiService.query("isp/member/dashboard/top_bandwidth_usage", {
      params: { last: props.selectedTimeRange },
    });
    rows.value = res.data?.success ? (res.data.data || []) : [];
  } catch {
    rows.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(fetchTop);
watch(() => props.selectedTimeRange, fetchTop);
</script>

<template>
  <div class="rounded-xl border border-gray-200 dark:border-[#2a2a2a] bg-white dark:bg-[#151515] overflow-hidden">
    <div class="p-5 border-b border-gray-100 dark:border-[#2a2a2a] flex items-center justify-between">
      <div>
        <h4 class="text-sm font-bold text-gray-900 dark:text-white">Top 5 Pengguna Bandwidth Tertinggi</h4>
        <p class="text-[11px] text-gray-500 dark:text-[#8e8e8e]">Pengguna dengan penggunaan data tertinggi dalam {{ timeRangeLabel }}</p>
      </div>
      <div class="p-2 rounded-lg bg-gray-100 dark:bg-[#222]">
        <WikuIcon name="chart-line" size="16" class="text-gray-500" />
      </div>
    </div>

    <div class="overflow-x-auto">
      <table class="w-full border-collapse">
        <thead>
          <tr class="bg-gray-50 dark:bg-[#151515]">
            <th class="text-left text-[10px] font-bold uppercase tracking-wide text-gray-400 dark:text-[#8e8e8e] px-5 py-2.5">Pelanggan</th>
            <th class="text-left text-[10px] font-bold uppercase tracking-wide text-gray-400 dark:text-[#8e8e8e] px-3 py-2.5">Paket</th>
            <th class="text-left text-[10px] font-bold uppercase tracking-wide text-gray-400 dark:text-[#8e8e8e] px-3 py-2.5">Download</th>
            <th class="text-left text-[10px] font-bold uppercase tracking-wide text-gray-400 dark:text-[#8e8e8e] px-3 py-2.5">Upload</th>
            <th class="text-left text-[10px] font-bold uppercase tracking-wide text-gray-400 dark:text-[#8e8e8e] px-3 py-2.5">Total</th>
            <th class="text-left text-[10px] font-bold uppercase tracking-wide text-gray-400 dark:text-[#8e8e8e] px-3 py-2.5">Status</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="loading">
            <td colspan="6" class="px-5 py-6 text-center text-xs text-gray-400">Memuat...</td>
          </tr>
          <tr v-else-if="rows.length === 0">
            <td colspan="6" class="px-5 py-6 text-center text-xs text-gray-400">Tidak ada data</td>
          </tr>
          <tr v-for="item in rows" :key="item.memberId" class="border-t border-gray-100 dark:border-[#262626] hover:bg-gray-50 dark:hover:bg-[#1a1a1a]">
            <td class="px-5 py-3">
              <div class="flex items-center gap-3">
                <img v-if="item.member?.user?.imageProfile" :src="item.member.user.imageProfile" class="w-8 h-8 rounded-full object-cover" />
                <div v-else class="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-500/10 text-blue-600 flex items-center justify-center text-[11px] font-bold">
                  {{ toInisialName(item.member?.user?.name || item.member?.username || '') }}
                </div>
                <div class="flex flex-col">
                  <span class="text-xs font-semibold text-gray-900 dark:text-white">{{ item.member?.user?.name || item.member?.username || '-' }}</span>
                  <span class="text-[10px] text-gray-500 dark:text-[#8e8e8e]">ID: {{ item.member?.customerCode || '-' }}</span>
                </div>
              </div>
            </td>
            <td class="px-3 py-3 text-xs text-gray-700 dark:text-[#a3a3a3]">{{ item.member?.vendor_package?.name || '-' }}</td>
            <td class="px-3 py-3 text-xs text-gray-700 dark:text-[#a3a3a3]">{{ convertBytes(item.download) }}</td>
            <td class="px-3 py-3 text-xs text-gray-700 dark:text-[#a3a3a3]">{{ convertBytes(item.upload) }}</td>
            <td class="px-3 py-3 text-xs font-bold text-gray-900 dark:text-white">{{ convertBytes(item.totalUsage) }}</td>
            <td class="px-3 py-3">
              <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold" :class="item.member?.isConnected ? 'bg-green-100 text-green-700 dark:bg-green-500/10 dark:text-green-400' : 'bg-gray-100 text-gray-500 dark:bg-[#222] dark:text-[#8e8e8e]'">
                {{ item.member?.isConnected ? 'Online' : 'Disconnect' }}
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
