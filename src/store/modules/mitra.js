import { defineStore } from "pinia";
import { ref } from "vue";
import ApiService from "@/service/ApiService";

export const useMitraStore = defineStore("mitra", () => {
  const list = ref([]);
  const totalRows = ref(0);
  const detail = ref(null);
  const stats = ref(null);
  const loading = ref(false);

  async function fetchMitra(params = { page: 1, pageSize: 20 }) {
    loading.value = true;
    try {
      const res = await ApiService.query("isp/mitra/list", { params });
      if (res.data.success) {
        list.value = res.data.data.rows;
        totalRows.value = res.data.data.count || 0;
        return res.data;
      }
    } finally {
      loading.value = false;
    }
  }

  async function fetchDetail(id) {
    const res = await ApiService.get("isp/mitra/detail", id);
    if (res.data.success) detail.value = res.data.data;
    return res.data;
  }

  async function fetchStats(id) {
    const res = await ApiService.get("isp/mitra/stats", id);
    if (res.data.success) stats.value = res.data.data;
    return res.data;
  }

  return { list, totalRows, detail, stats, loading, fetchMitra, fetchDetail, fetchStats };
});
