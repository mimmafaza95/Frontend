<script setup>
import { computed } from "vue";
import { useDashboardStore } from "@/store/modules/dashboard";
import { formatCurrency } from "@/service/Helper";
import WikuIcon from "@/components/WikuIcon.vue";
import WButton from "@/components/ui/WButton.vue";

const emit = defineEmits(["remove"]);

const props = defineProps({
  type: {
    type: String,
    required: true,
  },
  loading: {
    type: Boolean,
    default: false,
  },
});

const dash = useDashboardStore();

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

const config = computed(() => {
  switch (props.type) {
    case "revenue":
      return {
        label: "Total Pendapatan",
        value: formatCurrency(revenueData.value.thisMonth || 0),
        subtext: `+${revenueData.value.growth}% bulan ini`,
        subtextSeverity: "success",
        subtextIcon: "trending-up",
        icon: "wallet",
        iconBg: "bg-violet-500/10 text-violet-500",
        iconColor: "#8b5cf6",
      };
    case "members":
      return {
        label: "Total Pelanggan",
        value: `${summaryData.value.totalMembers || 0} Pelanggan`,
        subtext: `${summaryData.value.onlineUsers || 0} Online`,
        subtextSeverity: "info",
        subtextIcon: "wifi",
        icon: "users",
        iconBg: "bg-blue-500/10 text-blue-500",
        iconColor: "#3b82f6",
      };
    case "mitra":
      return {
        label: "Mitra Reseller",
        value: `${summaryData.value.totalCompanies} Mitra`,
        subtext: `${summaryData.value.newCompaniesThisMonth} baru bulan ini`,
        subtextSeverity: "info",
        subtextIcon: "plus",
        icon: "building-2",
        iconBg: "bg-indigo-500/10 text-indigo-500",
        iconColor: "#6366f1",
      };
    case "balance":
      return {
        label: "Saldo Reseller",
        value: formatCurrency(summaryData.value.totalMitraBalance || 0),
        subtext: "Saldo tersedia",
        subtextSeverity: "success",
        subtextIcon: "check-circle-2",
        icon: "banknote",
        iconBg: "bg-amber-500/10 text-amber-500",
        iconColor: "#f59e0b",
      };
    default:
      return {
        label: "Metrik",
        value: "-",
        subtext: "",
        subtextSeverity: "secondary",
        subtextIcon: "info",
        icon: "help-circle",
        iconBg: "bg-gray-500/10 text-gray-500",
        iconColor: "#6b7280",
      };
  }
});

const tagClass = (severity) => {
  const map = {
    success: 'bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400',
    info: 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400',
    warn: 'bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400',
    danger: 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400',
    secondary: 'bg-gray-50 dark:bg-gray-900/20 text-gray-600 dark:text-gray-400',
  };
  return map[severity] || map.secondary;
};
</script>

<template>
  <div class="rounded-lg border border-gray-100 dark:border-[#2a2a2a] bg-white dark:bg-[#151515] h-full flex flex-col">
    <div class="p-5 flex-1">
      <div class="flex justify-between items-start">
        <div class="space-y-1.5 min-w-0">
          <p class="text-[10px] font-bold text-gray-400 dark:text-[#8e8e8e] uppercase tracking-wider truncate">
            {{ config.label }}
          </p>
          <h3 class="text-xl font-black text-gray-900 dark:text-white tracking-tight truncate">
            <div v-if="loading" class="animate-pulse bg-gray-200 dark:bg-[#333] rounded-md" style="width:100px;height:24px"></div>
            <span v-else>{{ config.value }}</span>
          </h3>
          <div class="flex items-center gap-1">
            <span :class="['inline-flex items-center gap-1 text-[10px] py-0.5 px-2 rounded-full font-semibold', tagClass(config.subtextSeverity)]">
              <WikuIcon :name="config.subtextIcon" size="10" />
              {{ config.subtext }}
            </span>
          </div>
        </div>
        <div :class="['w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0', config.iconBg]">
          <WikuIcon :name="config.icon" size="20" />
        </div>
      </div>
    </div>
    <div class="px-5 pb-2 pt-2 border-t border-gray-100 dark:border-[#2a2a2a] flex justify-end">
      <WButton severity="danger" variant="text" size="sm" @click="emit('remove')">
        <WikuIcon name="trash-2" size="12" />
        Hapus
      </WButton>
    </div>
  </div>
</template>
