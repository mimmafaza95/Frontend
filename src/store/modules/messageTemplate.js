import { defineStore } from "pinia";
import { ref } from "vue";
import ApiService from "@/service/ApiService";
import { dummyMessageTemplates } from "@/assets/data/dummyData";

export const useMessageTemplateStore = defineStore("messageTemplate", () => {
  const list = ref([]);
  const loading = ref(false);

  async function fetchList() {
    loading.value = true;
    try {
      const res = await ApiService.query("isp/message_template/list");
      if (res.data.success) {
        list.value = res.data.data || [];
        return res.data;
      }
    } catch {
      list.value = dummyMessageTemplates;
    } finally {
      loading.value = false;
    }
  }

  async function create(payload) {
    try {
      const res = await ApiService.post("isp/message_template/create", payload);
      return res.data;
    } catch {
      const newItem = { id: Date.now(), ...payload, updatedAt: new Date().toISOString() };
      list.value.push(newItem);
      return { success: true, message: "Template berhasil ditambahkan (dummy)" };
    }
  }

  async function update(id, payload) {
    try {
      const res = await ApiService.put(`isp/message_template/update/${id}`, payload);
      return res.data;
    } catch {
      const idx = list.value.findIndex(t => t.id === id);
      if (idx > -1) Object.assign(list.value[idx], payload, { updatedAt: new Date().toISOString() });
      return { success: true, message: "Template berhasil diupdate (dummy)" };
    }
  }

  async function remove(id) {
    try {
      const res = await ApiService.delete(`isp/message_template/delete/${id}`);
      return res.data;
    } catch {
      list.value = list.value.filter(t => t.id !== id);
      return { success: true, message: "Template berhasil dihapus (dummy)" };
    }
  }

  async function aiGenerate(prompt, type) {
    try {
      const res = await ApiService.post("isp/message_template/ai_generate", { prompt, type });
      if (res.data.success) return res.data;
    } catch {
      const templates = {
        pending: `Halo [nama_pelanggan] 👋\n\nKami ingatkan bahwa tagihan internet Anda untuk periode [tanggal_tagihan] sebesar Rp [total] akan jatuh tempo pada [jatuh_tempo].\n\nSilakan lakukan pembayaran melalui:\n🔗 [payment_link]\n\nTerima kasih,\n[company_name]`,
        success: `Halo [nama_pelanggan] ✅\n\nPembayaran tagihan internet Anda sebesar Rp [total] telah kami terima.\n\n📋 No. Invoice: [invoice_id]\n📅 Tanggal: [tanggal_tagihan]\n\nTerima kasih telah melakukan pembayaran tepat waktu!\n\n- [company_name]`,
        cancel: `Halo [nama_pelanggan]\n\nTagihan internet Anda dengan invoice [invoice_id] sebesar Rp [total] telah dibatalkan.\n\nJika ada pertanyaan, silakan hubungi:\n📞 [company_whatsapp]\n📧 [company_email]\n\n- [company_name]`,
        failed: `Halo [nama_pelanggan] ❌\n\nMaaf, pembayaran tagihan internet Anda sebesar Rp [total] gagal diproses.\n\nSilakan coba lagi melalui:\n🔗 [payment_link]\n\nAtau hubungi kami:\n📞 [company_whatsapp]`,
      };
      const key = type?.toLowerCase() || "custom";
      return { success: true, data: templates[key] || templates.pending };
    }
  }

  async function setDefault(id) {
    try {
      const res = await ApiService.put(`isp/message_template/set_default/${id}`, {});
      return res.data;
    } catch {
      list.value.forEach(t => t.isDefault = false);
      const idx = list.value.findIndex(t => t.id === id);
      if (idx > -1) list.value[idx].isDefault = true;
      return { success: true, message: "Default template berhasil diubah (dummy)" };
    }
  }

  return { list, loading, fetchList, create, update, remove, setDefault, aiGenerate };
});
