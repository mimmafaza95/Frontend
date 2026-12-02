import { defineStore } from "pinia";
import { ref } from "vue";
import ApiService from "@/service/ApiService";

export const useReportStore = defineStore("report", () => {
  const loading = ref(false);

  async function fetchReport(type, payload) {
    loading.value = true;
    try {
      const res = await ApiService.post(`isp/report/${type}`, payload, {
        headers: { "Content-Type": "application/json" },
      });
      return res.data;
    } finally {
      loading.value = false;
    }
  }

  return { loading, fetchReport };
});
