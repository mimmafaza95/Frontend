import { defineStore } from "pinia";
import { ref } from "vue";
import ApiService from "@/service/ApiService";

export const usePackageStore = defineStore("package", () => {
  const list = ref([]);
  const loading = ref(false);

  async function fetchList(params = {}) {
    loading.value = true;
    try {
      const res = await ApiService.query("isp/package/list", { params });
      if (res.data.success) list.value = res.data.data.rows || [];
    } catch { list.value = [] }
    finally { loading.value = false }
  }

  return { list, loading, fetchList };
});
