<script setup>
import { useRouter } from "vue-router";
import { formatCurrency, formatDate } from "@/service/Helper";
import WikuIcon from "@/components/WikuIcon.vue";

defineProps({
  summary: {
    type: Object,
    default: () => ({ count: 0, total: 0, latest: [], mitraBalance: 0, mitraCount: 0 }),
  },
});

const router = useRouter();

const STATUS_META = {
  PENDING: { label: "Menunggu", cls: "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400" },
  APPROVED: { label: "Disetujui", cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400" },
  REJECTED: { label: "Ditolak", cls: "bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400" },
};

function statusMeta(status) {
  return STATUS_META[status] || { label: status || "-", cls: "bg-gray-100 text-gray-500 dark:bg-white/5 dark:text-zinc-400" };
}
</script>

<template>
  <div
    class="bg-white dark:bg-[#151515] rounded-xl border border-amber-200 dark:border-amber-500/20 overflow-hidden shadow-sm h-full flex flex-col"
  >
    <div class="flex items-center justify-between gap-2 p-3 border-b border-amber-100 dark:border-amber-500/10">
      <div class="flex items-center gap-2 min-w-0">
        <div class="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-500/10 flex items-center justify-center flex-shrink-0">
          <WikuIcon name="banknote" size="16" class="text-amber-600" />
        </div>
        <div class="min-w-0">
          <h3 class="text-xs font-bold text-gray-900 dark:text-white">Request Penarikan Dana</h3>
          <p class="text-[10px] text-gray-500 dark:text-[#8e8e8e] truncate">
            <template v-if="summary.count > 0">
              {{ summary.count }} pengajuan menunggu konfirmasi
            </template>
            <template v-else>Tidak ada pengajuan menunggu</template>
          </p>
        </div>
      </div>
      <button
        class="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 rounded-lg hover:bg-amber-100 dark:hover:bg-amber-500/20 transition-colors cursor-pointer border-none flex-shrink-0"
        @click="router.push({ name: 'setting_withdrawal' })"
      >
        Detail
        <WikuIcon name="arrow-right" size="12" />
      </button>
    </div>

    <div class="px-3 py-2.5 border-b border-amber-100 dark:border-amber-500/10 bg-amber-50/60 dark:bg-amber-500/5">
      <p class="text-[10px] text-gray-500 dark:text-[#8e8e8e]">Total Saldo Semua Mitra</p>
      <p class="text-lg font-black text-gray-900 dark:text-white leading-tight">
        {{ formatCurrency(summary.mitraBalance || 0) }}
      </p>
      <p class="text-[10px] text-gray-400 dark:text-[#8e8e8e] mt-0.5">
        {{ summary.mitraCount || 0 }} mitra
        <template v-if="summary.count > 0"> • menunggu {{ formatCurrency(summary.total || 0) }}</template>
      </p>
    </div>

    <div class="flex-1 max-h-40 overflow-y-auto divide-y divide-gray-50 dark:divide-slate-800/50">
      <div
        v-for="w in (summary.latest || []).slice(0, 3)"
        :key="w.id"
        class="flex items-center justify-between gap-2 px-3 py-2"
      >
        <div class="min-w-0">
          <p class="text-[11px] font-semibold text-gray-800 dark:text-gray-200 truncate">
            {{ w.mitraName || w.accountName || `User #${w.userId}` }}
          </p>
          <p class="text-[10px] text-gray-400 truncate">
            {{ w.bankName }} · {{ w.accountNumber }} · {{ formatDate(w.createdAt) }}
          </p>
        </div>
        <div class="text-right flex-shrink-0">
          <p class="text-[11px] font-bold text-gray-900 dark:text-white whitespace-nowrap">
            {{ formatCurrency(w.amount) }}
          </p>
          <span
            class="inline-block mt-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold whitespace-nowrap"
            :class="statusMeta(w.status).cls"
          >{{ statusMeta(w.status).label }}</span>
        </div>
      </div>
      <div v-if="!(summary.latest || []).length" class="px-3 py-6 text-center">
        <WikuIcon name="inbox" size="20" class="mx-auto mb-1 text-gray-300 dark:text-gray-600" />
        <p class="text-[10px] text-gray-400 dark:text-[#8e8e8e]">Belum ada permintaan penarikan dari mitra</p>
      </div>
    </div>
  </div>
</template>
