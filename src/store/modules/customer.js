import { defineStore } from "pinia";
import { ref } from "vue";
import ApiService from "@/service/ApiService";

export const useCustomerStore = defineStore("customer", () => {
  const list = ref([]);
  const totalRows = ref(0);
  const loading = ref(false);

  async function fetchCustomersByMitra(mitraId, params = { page: 1, pageSize: 20 }) {
    loading.value = true;
    try {
      const res = await ApiService.query(`isp/mitra/customer/${mitraId}`, { params });
      if (res.data.success) {
        list.value = res.data.data.rows || [];
        totalRows.value = res.data.data.count || 0;
        return res.data;
      }
    } finally {
      loading.value = false;
    }
  }

  return { list, totalRows, loading, fetchCustomersByMitra };
});
