import { defineStore } from "pinia";
import { ref } from "vue";
import ApiService from "@/service/ApiService";

export const useCoaStore = defineStore("coa", () => {
  const list = ref([]);
  const totalRows = ref(0);
  const loading = ref(false);

  async function fetchList(params = { page: 1, pageSize: 20 }) {
    loading.value = true;
    try {
      const res = await ApiService.query("isp/chart_of_account/list", { params });
      if (res.data.success) {
        list.value = res.data.data.rows;
        totalRows.value = res.data.data.count || 0;
        return res.data;
      }
    } finally {
      loading.value = false;
    }
  }

  async function create(payload) {
    const res = await ApiService.post("isp/chart_of_account/create", payload);
    return res.data;
  }

  async function update(id, payload) {
    const res = await ApiService.put(`isp/chart_of_account/update/${id}`, payload);
    return res.data;
  }

  async function remove(id) {
    const res = await ApiService.delete(`isp/chart_of_account/delete/${id}`);
    return res.data;
  }

  return { list, totalRows, loading, fetchList, create, update, remove };
});
