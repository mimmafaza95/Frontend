import { defineStore } from "pinia";
import { ref } from "vue";
import ApiService from "@/service/ApiService";

export const useSmtpStore = defineStore("smtp", () => {
  const list = ref([]);
  const loading = ref(false);

  async function fetchList() {
    loading.value = true;
    try {
      const res = await ApiService.query("isp/smtp/list");
      if (res.data.success) {
        list.value = res.data.data || [];
        return res.data;
      }
    } finally {
      loading.value = false;
    }
  }

  async function create(payload) {
    const res = await ApiService.post("isp/smtp/create", payload);
    return res.data;
  }

  async function update(id, payload) {
    const res = await ApiService.put(`isp/smtp/update/${id}`, payload);
    return res.data;
  }

  async function remove(id) {
    const res = await ApiService.delete(`isp/smtp/delete/${id}`);
    return res.data;
  }

  async function testEmail(id, targetEmail) {
    const res = await ApiService.post(`isp/smtp/test/${id}`, { targetEmail });
    return res.data;
  }

  async function googleAuth() {
    const res = await ApiService.get("isp/smtp/google/auth");
    return res.data;
  }

  return { list, loading, fetchList, create, update, remove, testEmail, googleAuth };
});
