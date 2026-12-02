<script setup>
import { computed } from "vue";
import { useDashboardStore } from "@/store/modules/dashboard";
import { formatCurrency } from "@/service/Helper";

const dash = useDashboardStore();

const props = defineProps({ loading: Boolean });

const mockSummary = {
  totalCompanies: 18,
  totalMitra: 18,
  totalMembers: 1420,
  activeSubscriptions: 1385,
  pendingWithdraw: 4350000,
  expiringSoon: 12,
  newCompaniesThisMonth: 3,
  onlineUsers: 1205,
  totalMitraBalance: 12450000,
  paidCompaniesCount: 15,
};

const mockRevenue = {
  thisMonth: 56420000,
  lastMonth: 48900000,
  growth: 15.3,
};

const summaryData = computed(() =>
  dash.summary?.totalCompanies ? dash.summary : mockSummary
);

const revenueData = computed(() =>
  dash.revenue?.thisMonth ? dash.revenue : mockRevenue
);
</script>

<template>
  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
    <div class="rounded-lg border border-gray-100 dark:border-[#2a2a2a] bg-white dark:bg-[#151515] p-5">
      <div class="flex justify-between items-start">
        <div class="space-y-1.5">
          <p class="text-[10px] font-bold text-gray-400 dark:text-[#8e8e8e] uppercase tracking-wider">Total Pendapatan</p>
          <h3 class="text-2xl font-black text-gray-900 dark:text-white tracking-tight">
            <div v-if="loading" class="animate-pulse bg-gray-200 dark:bg-[#333] rounded-md" style="width:100px;height:24px"></div>
            <span v-else>{{ formatCurrency(revenueData.thisMonth || 0) }}</span>
          </h3>
          <span class="inline-flex items-center gap-1 text-[10px] py-0.5 px-2 rounded-full font-semibold bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400">+{{ revenueData.growth }}% bulan ini</span>
        </div>
        <div class="w-10 h-10 rounded-lg bg-violet-500/10 text-violet-500 flex items-center justify-center text-base">
          <i class="pi pi-wallet"></i>
        </div>
      </div>
    </div>
    <div class="rounded-lg border border-gray-100 dark:border-[#2a2a2a] bg-white dark:bg-[#151515] p-5">
      <div class="flex justify-between items-start">
        <div class="space-y-1.5">
          <p class="text-[10px] font-bold text-gray-400 dark:text-[#8e8e8e] uppercase tracking-wider">Total Pelanggan</p>
          <h3 class="text-2xl font-black text-gray-900 dark:text-white tracking-tight">
            <div v-if="loading" class="animate-pulse bg-gray-200 dark:bg-[#333] rounded-md" style="width:60px;height:24px"></div>
            <span v-else>{{ summaryData.totalMembers }}</span>
          </h3>
          <span class="inline-flex items-center gap-1 text-[10px] py-0.5 px-2 rounded-full font-semibold bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400">{{ summaryData.onlineUsers }} Online</span>
        </div>
        <div class="w-10 h-10 rounded-lg bg-blue-500/10 text-blue-500 flex items-center justify-center text-base">
          <i class="pi pi-users"></i>
        </div>
      </div>
    </div>
    <div class="rounded-lg border border-gray-100 dark:border-[#2a2a2a] bg-white dark:bg-[#151515] p-5">
      <div class="flex justify-between items-start">
        <div class="space-y-1.5">
          <p class="text-[10px] font-bold text-gray-400 dark:text-[#8e8e8e] uppercase tracking-wider">Mitra Reseller</p>
          <h3 class="text-2xl font-black text-gray-900 dark:text-white tracking-tight">
            <div v-if="loading" class="animate-pulse bg-gray-200 dark:bg-[#333] rounded-md" style="width:60px;height:24px"></div>
            <span v-else>{{ summaryData.totalCompanies }} Mitra</span>
          </h3>
          <span class="inline-flex items-center gap-1 text-[10px] py-0.5 px-2 rounded-full font-semibold bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400">{{ summaryData.newCompaniesThisMonth }} baru bulan ini</span>
        </div>
        <div class="w-10 h-10 rounded-lg bg-indigo-500/10 text-indigo-500 flex items-center justify-center text-base">
          <i class="pi pi-building"></i>
        </div>
      </div>
    </div>
    <div class="rounded-lg border border-gray-100 dark:border-[#2a2a2a] bg-white dark:bg-[#151515] p-5">
      <div class="flex justify-between items-start">
        <div class="space-y-1.5">
          <p class="text-[10px] font-bold text-gray-400 dark:text-[#8e8e8e] uppercase tracking-wider">Saldo</p>
          <h3 class="text-2xl font-black text-gray-900 dark:text-white tracking-tight">
            <div v-if="loading" class="animate-pulse bg-gray-200 dark:bg-[#333] rounded-md" style="width:100px;height:24px"></div>
            <span v-else>{{ formatCurrency(summaryData.totalMitraBalance || 0) }}</span>
          </h3>
          <span class="inline-flex items-center gap-1 text-[10px] py-0.5 px-2 rounded-full font-semibold bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400">Saldo tersedia</span>
        </div>
        <div class="w-10 h-10 rounded-lg bg-amber-500/10 text-amber-500 flex items-center justify-center text-base">
          <i class="pi pi-wallet"></i>
        </div>
      </div>
    </div>
  </div>
</template>
