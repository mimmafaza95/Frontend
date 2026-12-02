<script setup>
import { computed } from "vue";
import { useDashboardStore } from "@/store/modules/dashboard";
import { formatCurrency, toInisialName } from "@/service/Helper";
import WikuIcon from "@/components/WikuIcon.vue";
import WButton from "@/components/ui/WButton.vue";

const emit = defineEmits(["remove"]);

defineProps({
  title: {
    type: String,
    default: "Transaksi Terbaru",
  },
});

const dash = useDashboardStore();

const mockRecentTransactions = [
  { id: "TX-9021", mitra: { name: "Mitra Berkah Net" }, total_amount: 450000, method: "QRIS", status: "Success", createdAt: "27 Mei 2026 10:14" },
  { id: "TX-9020", mitra: { name: "Jaya Network" }, total_amount: 800000, method: "Transfer Bank", status: "Success", createdAt: "27 Mei 2026 09:45" },
  { id: "TX-9019", mitra: { name: "Bintang Media" }, total_amount: 199000, method: "QRIS", status: "Pending", createdAt: "27 Mei 2026 08:30" },
  { id: "TX-9018", mitra: { name: "Hasanah Net" }, total_amount: 1200000, method: "Transfer Bank", status: "Success", createdAt: "26 Mei 2026 18:22" },
  { id: "TX-9017", mitra: { name: "Tunas Baru Net" }, total_amount: 350000, method: "Alfamart", status: "Failed", createdAt: "26 Mei 2026 15:40" },
];

const transactions = computed(() =>
  dash.recentTransactions?.length ? dash.recentTransactions : mockRecentTransactions
);

const statusSeverity = (s) =>
  s === "Success" ? "success" : s === "Pending" ? "warn" : "danger";

const statusClass = (s) => {
  const map = {
    success: 'bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400',
    warn: 'bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400',
    danger: 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400',
  };
  return map[statusSeverity(s)] || map.success;
};
</script>

<template>
  <div class="rounded-lg border border-gray-100 dark:border-[#2a2a2a] bg-white dark:bg-[#151515] h-full flex flex-col">
    <div class="p-5 pb-0">
      <div class="flex items-center justify-between pb-3 border-b border-gray-50 dark:border-[#2a2a2a]/50">
        <div>
          <h3 class="text-sm font-bold text-gray-900 dark:text-white">{{ title }}</h3>
          <p class="text-[10px] text-gray-400 dark:text-[#8e8e8e] font-normal mt-0.5">5 riwayat pembayaran terakhir di ekosistem</p>
        </div>
        <a href="/transaction" class="text-xs font-bold text-primary hover:text-primary/80 transition-all">Lihat Semua</a>
      </div>
    </div>
    <div class="p-5">
      <table class="w-full text-xs mt-2">
        <thead>
          <tr class="border-b border-gray-50 dark:border-[#2a2a2a]/50">
            <th class="text-left font-bold text-gray-500 dark:text-[#8e8e8e] py-2 px-2">Mitra</th>
            <th class="text-left font-bold text-gray-500 dark:text-[#8e8e8e] py-2 px-2">Jumlah</th>
            <th class="text-left font-bold text-gray-500 dark:text-[#8e8e8e] py-2 px-2">Metode</th>
            <th class="text-left font-bold text-gray-500 dark:text-[#8e8e8e] py-2 px-2">Status</th>
            <th class="text-left font-bold text-gray-500 dark:text-[#8e8e8e] py-2 px-2">Tanggal</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="data in transactions" :key="data.id" class="border-b border-gray-50/50 dark:border-[#2a2a2a]/30">
            <td class="py-3 px-2">
              <div class="flex items-center gap-2">
                <div class="w-7 h-7 rounded-full bg-primary text-white flex items-center justify-center text-[10px] font-black flex-shrink-0">
                  {{ toInisialName(data.mitra?.name) }}
                </div>
                <div>
                  <h5 class="font-bold text-gray-800 dark:text-[#d4d4d4] leading-none">{{ data.mitra?.name }}</h5>
                  <span class="text-[9px] text-gray-400 font-mono">{{ data.id }}</span>
                </div>
              </div>
            </td>
            <td class="py-3 px-2">
              <span class="font-bold text-gray-900 dark:text-white">{{ formatCurrency(data.total_amount || 0) }}</span>
            </td>
            <td class="py-3 px-2">
              <span class="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-650 dark:text-[#8e8e8e]">
                <i class="pi pi-credit-card text-[9px] text-gray-400"></i> {{ data.method }}
              </span>
            </td>
            <td class="py-3 px-2">
              <span :class="['inline-flex items-center text-[9px] py-0.5 px-2 rounded-full font-semibold', statusClass(data.status)]">
                {{ data.status === 'Success' ? 'Berhasil' : data.status === 'Pending' ? 'Memproses' : 'Gagal' }}
              </span>
            </td>
            <td class="py-3 px-2">
              <span class="text-gray-400 dark:text-[#8e8e8e] text-[10px] font-medium">{{ data.createdAt }}</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="mt-auto px-5 pb-2 pt-2 border-t border-gray-100 dark:border-[#2a2a2a] flex justify-end">
      <WButton severity="danger" variant="text" size="sm" @click="emit('remove')">
        <WikuIcon name="trash-2" size="12" />
        Hapus
      </WButton>
    </div>
  </div>
</template>
