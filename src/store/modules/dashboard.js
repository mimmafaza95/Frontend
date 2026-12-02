import { defineStore } from "pinia";
import { ref } from "vue";
import ApiService from "@/service/ApiService";

export const useDashboardStore = defineStore("dashboard", () => {
  const summary = ref({
    totalCompanies: 0,
    totalMitra: 0,
    totalMembers: 0,
    activeSubscriptions: 0,
    pendingWithdraw: 0,
    expiringSoon: 0,
    newCompaniesThisMonth: 0,
    onlineUsers: 0,
    totalMitraBalance: 0,
    paidCompaniesCount: 0,
  });
  const revenue = ref({ thisMonth: 0, lastMonth: 0, growth: 0 });
  const charts = ref({
    monthlyRevenue: [],
    mitraGrowth: [],
    dailyRevenueThisMonth: [],
    packageDistribution: [],
    subscriptionStatus: [],
  });
  const topCompanies = ref([]);
  const recentTransactions = ref([]);
  const balance = ref(null);
  const loading = ref(false);

  async function fetchAnalytics() {
    loading.value = true;
    try {
      const res = await ApiService.query("isp/dashboard/analytics");
      if (res.data.success) {
        const d = res.data.data;
        summary.value = { ...summary.value, ...(d.summary || {}) };
        charts.value = { ...charts.value, ...(d.charts || {}) };
        topCompanies.value = d.rankings?.topCompaniesByMembers || [];
        recentTransactions.value = d.recentTransactions || [];
        return d;
      }
    } finally {
      loading.value = false;
    }
  }

  async function fetchBalance() {
    try {
      const res = await ApiService.query("isp/dashboard/summary");
      if (res.data.success) balance.value = res.data.data;
    } catch (e) {
      console.warn("Balance summary failed:", e);
    }
  }

  return { summary, revenue, charts, topCompanies, recentTransactions, balance, loading, fetchAnalytics, fetchBalance };
});
