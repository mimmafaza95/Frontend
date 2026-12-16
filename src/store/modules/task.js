import { defineStore } from "pinia";
import { ref, computed } from "vue";
import ApiService from "@/service/ApiService";

export const useTaskStore = defineStore("task", () => {
  const groups = ref([]);
  const statuses = ref([]);
  const tasks = ref([]);
  const technicians = ref([]);
  const loading = ref(false);
  const loadingTasks = ref(false);
  const selectedGroupId = ref(null);
  const showGroupForm = ref(false);
  const groupForm = ref({ id: null, title: "", description: "", icon: "layers" });
  const unreadCount = ref(0);

  // Urutan status konsisten untuk semua tampilan: Pending selalu paling atas,
  // Selesai selalu paling bawah, sisanya mengikuti sortOrder — status global
  // (taskGroupId null) dulu, baru status khusus grup aktif.
  const sortMid = (list) =>
    [...list].sort((a, b) => {
      const ga = a.taskGroupId ? 1 : 0;
      const gb = b.taskGroupId ? 1 : 0;
      if (ga !== gb) return ga - gb;
      const oa = a.sortOrder ?? 0;
      const ob = b.sortOrder ?? 0;
      if (oa !== ob) return oa - ob;
      return (a.id || 0) - (b.id || 0);
    });

  const orderedStatuses = computed(() => sortStatusList([...statuses.value]));

  function sortStatusList(list) {
    const pending = list.filter((s) => s.name === "Pending");
    const done = list.filter((s) => s.name === "Selesai");
    const mid = list.filter((s) => s.name !== "Pending" && s.name !== "Selesai");
    return [...pending, ...sortMid(mid), ...done];
  }

  async function fetchGroups() {
    loading.value = true;
    try {
      const res = await ApiService.query("isp/task/group_list");
      if (res.data.success) {
        groups.value = res.data.data?.rows || [];
      }
    } finally {
      loading.value = false;
    }
  }

  async function createGroup(payload) {
    const res = await ApiService.post("isp/task/group_create", payload);
    if (res.data.success) await fetchGroups();
    return res.data;
  }

  async function updateGroup(id, payload) {
    const res = await ApiService.put(`isp/task/group_update/${id}`, payload);
    if (res.data.success) await fetchGroups();
    return res.data;
  }

  async function deleteGroup(id) {
    const res = await ApiService.delete(`isp/task/group_delete/${id}`);
    if (res.data.success) await fetchGroups();
    return res.data;
  }

  function openGroupForm(group = null) {
    groupForm.value = group
      ? { id: group.id, title: group.title, description: group.description || "", icon: group.icon || "layers" }
      : { id: null, title: "", description: "", icon: "layers" };
    showGroupForm.value = true;
  }

  // Status yang tampil di list/board = global + status milik grup terpilih
  const statusGroupId = ref(null);

  async function loadStatuses(groupId = null) {
    try {
      const res = await ApiService.query("isp/status_task/list", {
        params: groupId ? { groupId } : {},
      });
      if (!res.data.success) return { rows: [], hidden: [], templates: [] };
      return {
        rows: res.data.data || [],
        hidden: res.data.hidden || [],
        templates: res.data.templates || [],
      };
    } catch {
      return { rows: [], hidden: [], templates: [] };
    }
  }

  async function fetchStatuses(groupId = null) {
    statusGroupId.value = groupId || null;
    const { rows } = await loadStatuses(groupId || null);
    statuses.value = rows;
  }

  async function createStatus(payload) {
    const res = await ApiService.post("isp/status_task/create", payload);
    if (res.data.success) await fetchStatuses(statusGroupId.value);
    return res.data;
  }

  async function updateStatus(payload) {
    const res = await ApiService.put("isp/status_task/update", { params: [payload] });
    if (res.data.success) await fetchStatuses(statusGroupId.value);
    return res.data;
  }

  async function reorderStatuses(items) {
    const res = await ApiService.put("isp/status_task/update", { params: items });
    if (res.data.success) await fetchStatuses(statusGroupId.value);
    return res.data;
  }

  async function deleteStatus(id) {
    const res = await ApiService.delete(`isp/status_task/delete/${id}`);
    if (res.data.success) await fetchStatuses(statusGroupId.value);
    return res.data;
  }

  async function fetchTasks(groupId, params = {}, { silent = false } = {}) {
    if (!groupId) {
      tasks.value = [];
      return;
    }
    if (!silent) loadingTasks.value = true;
    try {
      const res = await ApiService.query(`isp/task/list/${groupId}`, { params });
      if (res.data.success) {
        tasks.value = res.data.data?.rows || [];
      }
    } finally {
      if (!silent) loadingTasks.value = false;
    }
  }

  async function createTask(payload) {
    const res = await ApiService.post("isp/task/create", payload);
    return res.data;
  }

  async function updateTask(id, payload) {
    const res = await ApiService.put(`isp/task/update/${id}`, payload);
    return res.data;
  }

  function patchTaskLocal(id, payload) {
    const t = tasks.value.find((x) => x.id === id);
    if (t) Object.assign(t, payload);
  }

  async function deleteTask(id) {
    const res = await ApiService.delete(`isp/task/delete/${id}`);
    return res.data;
  }

  async function updateTaskAssignees(id, asignUserId) {
    const res = await ApiService.put(`isp/task/update_user/${id}`, {
      asignUserId,
    });
    return res.data;
  }

  async function fetchTaskDetail(id) {
    const res = await ApiService.get("isp/task/detail", id);
    return res.data;
  }

  async function fetchReplies(taskId) {
    const res = await ApiService.query(`isp/task/replay/list/${taskId}`);
    return res.data;
  }

  async function createReply(payload) {
    const res = await ApiService.post("isp/task/replay/create", payload);
    return res.data;
  }

  async function updateReply(id, payload) {
    const res = await ApiService.put(`isp/task/replay/update/${id}`, payload);
    return res.data;
  }

  async function deleteReply(id) {
    const res = await ApiService.delete(`isp/task/replay/delete/${id}`);
    return res.data;
  }

  async function fetchTechnicians() {
    const res = await ApiService.query("isp/user/list", {
      params: {
        includeSelf: "true",
        reseller: "false",
        pageSize: 500,
      },
    });
    if (res.data.success) {
      const rows = res.data.data?.rows || [];
      technicians.value = rows;
    }
    return technicians.value;
  }

  async function addAssignee(taskManagementId, userId) {
    const res = await ApiService.post("isp/task/create_user", {
      taskManagementId,
      userId,
    });
    return res.data;
  }

  async function removeAssignee(taskManagementId, userId) {
    const res = await ApiService.delete(
      `isp/task/delete_user/${taskManagementId}/${userId}`
    );
    return res.data;
  }

  async function markAsRead(taskId) {
    const res = await ApiService.post(`isp/task/mark_as_read/${taskId}`);
    if (res.data?.success) fetchUnreadCount();
    return res.data;
  }

  async function fetchUnreadCount() {
    try {
      const res = await ApiService.query("isp/task/unread_count");
      if (res.data?.success) unreadCount.value = Number(res.data.data) || 0;
    } catch {
    }
    return unreadCount.value;
  }

  async function likeReplay(replayId, emoji = "👍") {
    const res = await ApiService.query(`isp/task/replay/like/${replayId}`, {
      params: { emoji },
    });
    return res.data;
  }

  async function unlikeReplay(replayId, emoji) {
    const q = emoji ? `?emoji=${encodeURIComponent(emoji)}` : "";
    const res = await ApiService.delete(`isp/task/replay/like/${replayId}${q}`);
    return res.data;
  }

  async function createMention(payload) {
    const res = await ApiService.post("isp/task/mention/create", payload);
    return res.data;
  }

  // Checklist
  const checklists = ref([]);

  async function fetchChecklists(taskId) {
    const res = await ApiService.get("isp/task/checklist/list", taskId);
    if (res.data.success) checklists.value = res.data.data || [];
    return res.data;
  }

  async function createChecklist(payload) {
    const res = await ApiService.post("isp/task/checklist/create", payload);
    return res.data;
  }

  async function updateChecklist(id, payload) {
    const res = await ApiService.put(`isp/task/checklist/update/${id}`, payload);
    return res.data;
  }

  async function deleteChecklist(id) {
    const res = await ApiService.delete(`isp/task/checklist/delete/${id}`);
    return res.data;
  }

  async function reorderChecklist(items) {
    const res = await ApiService.post("isp/task/checklist/reorder", { items });
    return res.data;
  }

  // Attachments
  const attachments = ref([]);
  const attachmentsVersion = ref(0);

  async function fetchAttachments(taskId, type = "task") {
    const res = await ApiService.query(`isp/task/attachment/list/${taskId}`, {
      params: { type },
    });
    if (res.data.success) attachments.value = res.data.data || [];
    return res.data;
  }

  async function uploadAttachment(formData) {
    const res = await ApiService.post("isp/task/attachment/upload", formData);
    if (res.data.success) attachmentsVersion.value++;
    return res.data;
  }

  async function deleteAttachment(id) {
    const res = await ApiService.delete(`isp/task/attachment/delete/${id}`);
    if (res.data.success) attachmentsVersion.value++;
    return res.data;
  }

  return {
    groups,
    statuses,
    orderedStatuses,
    statusGroupId,
    tasks,
    technicians,
    loading,
    loadingTasks,
    selectedGroupId,
    showGroupForm,
    groupForm,
    unreadCount,
    fetchGroups,
    createGroup,
    updateGroup,
    deleteGroup,
    openGroupForm,
    loadStatuses,
    fetchStatuses,
    sortStatusList,
    createStatus,
    updateStatus,
    reorderStatuses,
    deleteStatus,
    fetchTasks,
    createTask,
    updateTask,
    patchTaskLocal,
    deleteTask,
    updateTaskAssignees,
    fetchTaskDetail,
    fetchReplies,
    createReply,
    updateReply,
    deleteReply,
    fetchTechnicians,
    addAssignee,
    removeAssignee,
    markAsRead,
    fetchUnreadCount,
    likeReplay,
    unlikeReplay,
    createMention,
    checklists,
    fetchChecklists,
    createChecklist,
    updateChecklist,
    deleteChecklist,
    reorderChecklist,
    attachments,
    attachmentsVersion,
    fetchAttachments,
    uploadAttachment,
    deleteAttachment,
  };
});
