import { defineStore } from "pinia";
import { ref } from "vue";
import ApiService from "@/service/ApiService";

export const useJournalStore = defineStore("journal", () => {
  const list = ref([]);
  const totalRows = ref(0);
  const loading = ref(false);

  async function fetchList(params = { page: 1, pageSize: 10 }) {
    loading.value = true;
    try {
      const res = await ApiService.query("isp/journal/list", { params });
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
    const res = await ApiService.post("isp/journal/create", payload);
    return res.data;
  }

  async function update(id, payload) {
    const res = await ApiService.put(`isp/journal/update/${id}`, payload);
    return res.data;
  }

  async function remove(id) {
    const res = await ApiService.delete(`isp/journal/delete/${id}`);
    return res.data;
  }

  return { list, totalRows, loading, fetchList, create, update, remove };
});
