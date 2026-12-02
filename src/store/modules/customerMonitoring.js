import { defineStore } from "pinia";
import { ref } from "vue";
import ApiService from "@/service/ApiService";

export const useCustomerMonitoringStore = defineStore("customerMonitoring", () => {
  const config = ref({});
  const scope = ref("customer");
  const dashboard = ref({ summary: {}, trafficAggregate: [], packageDistribution: [] });

  async function getConfig(s = "customer") {
    scope.value = s;
    try {
      const res = await ApiService.query("isp/monitoring/get", { params: { scope: s } });
      if (res.data?.success) config.value = res.data.data || {};
      return res.data;
    } catch {
      return { success: false };
    }
  }

  async function updateConfig() {
    try {
      const res = await ApiService.post("isp/monitoring/save", { ...config.value, scope: scope.value }, {
        headers: { "Content-Type": "application/json" },
      });
      if (res.data?.success) config.value = res.data.data || {};
      return res.data;
    } catch (e) {
      return e.response?.data || { success: false, message: "Gagal menyimpan konfigurasi" };
    }
  }

  return { config, scope, dashboard, getConfig, updateConfig };
});
