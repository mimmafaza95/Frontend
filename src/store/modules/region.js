import { defineStore } from "pinia";
import { ref } from "vue";
import ApiService from "@/service/ApiService";

export const useRegionStore = defineStore("region", () => {
  const list = ref([]);
  const loading = ref(false);

  async function fetchList(params = {}) {
    loading.value = true;
    try {
      const res = await ApiService.query("isp/region/list", { params });
      if (res.data.success) list.value = res.data.data?.rows || res.data.data || [];
    } catch { list.value = [] }
    finally { loading.value = false }
  }

  return { list, loading, fetchList };
});
