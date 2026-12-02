import { defineStore } from "pinia";
import { ref } from "vue";
import ApiService from "@/service/ApiService";

export const useLiveChatStore = defineStore("livechat", () => {
  // Keluhan Pelanggan (task)
  const loadingTasks = ref(false);
  const taskConversations = ref([]);
  const taskMessages = ref([]);
  const activeTask = ref(null);

  // WhatsApp
  const loadingWa = ref(false);
  const waConversations = ref([]);
  const waMessages = ref([]);
  const activePhone = ref(null);
  const activeWaInfo = ref(null);

  async function fetchTaskConversations(params = {}) {
    loadingTasks.value = true;
    try {
      const res = await ApiService.query("isp/live-chat/tasks", { params });
      if (res.data.success) taskConversations.value = res.data.data?.rows || [];
      return res.data;
    } finally {
      loadingTasks.value = false;
    }
  }

  async function fetchTaskMessages(taskId) {
    const res = await ApiService.query(`isp/live-chat/tasks/${taskId}/messages`);
    if (res.data.success) {
      taskMessages.value = res.data.data?.rows || [];
      activeTask.value = res.data.data?.task || null;
    }
    return res.data;
  }

  async function sendTaskMessage(taskId, message) {
    const res = await ApiService.post(`isp/live-chat/tasks/${taskId}/send`, { message });
    return res.data;
  }

  async function fetchWhatsAppConversations(params = {}) {
    loadingWa.value = true;
    try {
      const res = await ApiService.query("isp/live-chat/whatsapp/conversations", { params });
      if (res.data.success) waConversations.value = res.data.data?.rows || [];
      return res.data;
    } finally {
      loadingWa.value = false;
    }
  }

  async function fetchWhatsAppMessages(phone) {
    const res = await ApiService.query(
      `isp/live-chat/whatsapp/${encodeURIComponent(phone)}/messages`
    );
    if (res.data.success) {
      waMessages.value = res.data.data?.rows || [];
      activePhone.value = res.data.data?.phone || phone;
      activeWaInfo.value = res.data.data || null;
    }
    return res.data;
  }

  async function sendWhatsApp(phone, message, deviceId) {
    const res = await ApiService.post("isp/live-chat/whatsapp/send", { phone, message, deviceId });
    return res.data;
  }

  return {
    loadingTasks,
    taskConversations,
    taskMessages,
    activeTask,
    loadingWa,
    waConversations,
    waMessages,
    activePhone,
    activeWaInfo,
    fetchTaskConversations,
    fetchTaskMessages,
    sendTaskMessage,
    fetchWhatsAppConversations,
    fetchWhatsAppMessages,
    sendWhatsApp,
  };
});
