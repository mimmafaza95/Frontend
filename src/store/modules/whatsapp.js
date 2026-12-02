import { defineStore } from "pinia";
import { ref } from "vue";
import ApiService from "@/service/ApiService";

export const useWhatsappStore = defineStore("whatsapp", () => {
  const list = ref([]);
  const loading = ref(false);

  async function fetchList(silent = false) {
    if (!silent) loading.value = true;
    try {
      const res = await ApiService.query("isp/whatsapp/list");
      if (res.data.success) {
        list.value = res.data.data || [];
        return res.data;
      }
    } finally {
      if (!silent) loading.value = false;
    }
  }

  async function create(payload) {
    const res = await ApiService.post("isp/whatsapp/create", payload);
    return res.data;
  }

  async function update(id, payload) {
    const res = await ApiService.put(`isp/whatsapp/update/${id}`, payload);
    return res.data;
  }

  async function remove(id) {
    const res = await ApiService.delete(`isp/whatsapp/delete/${id}`);
    return res.data;
  }

  async function testWhatsapp(id, targetNumber) {
    const res = await ApiService.post(`isp/whatsapp/test/${id}`, { targetNumber });
    return res.data;
  }

  async function logout(id) {
    const res = await ApiService.get("isp/whatsapp/logout", id);
    return res.data;
  }

  async function start(id) {
    const res = await ApiService.get("isp/whatsapp/start", id, {
      responseType: "blob",
    });
    return res;
  }

  async function facebookCallback(payload) {
    const res = await ApiService.post("wa/facebook-callback", payload);
    return res.data;
  }

  return { list, loading, fetchList, create, update, remove, testWhatsapp, logout, start, facebookCallback };
});
