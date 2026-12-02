<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useTaskStore } from "@/store/modules/task";
import { useAuthStore } from "@/store/auth";
import { useToastStore } from "@/stores/toast";
import { useConfirmStore } from "@/stores/confirm";
import WikuIcon from "@/components/WikuIcon.vue";
import WButton from "@/components/ui/WButton.vue";
import WInput from "@/components/ui/WInput.vue";
import WDialog from "@/components/ui/WDialog.vue";
import TaskListView from "./components/TaskListView.vue";
import TaskBoardView from "./components/TaskBoardView.vue";
import socket from "@/service/Socket";

const route = useRoute();
const router = useRouter();
const taskStore = useTaskStore();
const auth = useAuthStore();
const toast = useToastStore();
const confirm = useConfirmStore();

const view = ref(localStorage.getItem("isp_task_view") || "list");
const search = ref("");

const canCreate = computed(() => auth.hasPermission("vendor_task_manajement_create"));
const canUpdate = computed(() => auth.hasPermission("vendor_task_manajement_update"));
const canDelete = computed(() => auth.hasPermission("vendor_task_manajement_delete"));

const selectedGroupId = computed({
  get: () => taskStore.selectedGroupId,
  set: (v) => {
    taskStore.selectedGroupId = v;
  },
});

const selectedGroup = computed(() =>
  taskStore.groups.find((g) => g.id === selectedGroupId.value) || null
);

const filteredTasks = computed(() => {
  if (!search.value) return taskStore.tasks;
  const q = search.value.toLowerCase();
  return taskStore.tasks.filter((t) => (t.title || "").toLowerCase().includes(q));
});

function openDetail(task) {
  router.push({ name: "task_detail", params: { id: task.id } });
}

watch(view, (v) => localStorage.setItem("isp_task_view", v));

watch(
  () => route.name,
  (n) => {
    if (n === "task_index" && taskStore.selectedGroupId) {
      taskStore.fetchTasks(taskStore.selectedGroupId, { search: search.value }, { silent: true });
    }
  }
);

onMounted(async () => {
  await Promise.all([
    taskStore.fetchGroups(),
    taskStore.fetchTechnicians(),
  ]);
  if (taskStore.groups.length && !selectedGroupId.value) {
    selectedGroupId.value = taskStore.groups[0].id;
    return;
  }
  await taskStore.fetchStatuses(selectedGroupId.value);
  if (selectedGroupId.value) {
    taskStore.fetchTasks(selectedGroupId.value, { search: search.value });
  }
  bindRoom(selectedGroupId.value);
});

// realtime: task milik grup aktif (silent — jangan tampilkan skeleton, geser
// kartu/drag sudah dirapikan lewat patch lokal)
function onRealtime() {
  if (selectedGroupId.value)
    taskStore.fetchTasks(selectedGroupId.value, { search: search.value }, { silent: true });
}
let boundRoom = null;
function bindRoom(id) {
  if (boundRoom) {
    socket.off(`task_created_${boundRoom}`, onRealtime);
    socket.off(`task_updated_${boundRoom}`, onRealtime);
    socket.off(`task_deleted_${boundRoom}`, onRealtime);
  }
  boundRoom = id || null;
  if (!boundRoom) return;
  socket.on(`task_created_${boundRoom}`, onRealtime);
  socket.on(`task_updated_${boundRoom}`, onRealtime);
  socket.on(`task_deleted_${boundRoom}`, onRealtime);
}

watch(selectedGroupId, (v) => {
  taskStore.fetchStatuses(v);
  taskStore.fetchTasks(v, { search: search.value });
  if (v) taskStore.fetchGroups();
  bindRoom(v);
});

onBeforeUnmount(() => bindRoom(null));

let searchTimer = null;
watch(search, (v) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    taskStore.fetchTasks(selectedGroupId.value, { search: v }, { silent: true });
  }, 350);
});

function refresh() {
  taskStore.fetchTasks(selectedGroupId.value, { search: search.value }, { silent: true });
}

// ---- Grup ----
const showGroupForm = computed({
  get: () => taskStore.showGroupForm,
  set: (v) => {
    taskStore.showGroupForm = v;
  },
});
const groupForm = computed(() => taskStore.groupForm);
const savingGroup = ref(false);

const groupIcons = [
  "layers", "folder", "ticket", "wrench", "router", "wifi", "network", "server",
  "shield", "users", "user", "clipboard-list", "file-text", "map-pin", "phone", "message-square",
  "alert-triangle", "settings", "tag", "box", "package", "home", "briefcase", "zap",
  "activity", "star", "flag", "calendar", "clock", "target", "cpu", "hard-drive",
  "cloud", "database", "globe", "key", "link", "lock", "mail", "monitor",
];

async function saveGroup() {
  if (!groupForm.value.title.trim()) {
    toast.error("Validasi", "Nama grup wajib diisi");
    return;
  }
  savingGroup.value = true;
  try {
    const res = groupForm.value.id
      ? await taskStore.updateGroup(groupForm.value.id, {
          title: groupForm.value.title,
          description: groupForm.value.description,
          icon: groupForm.value.icon,
        })
      : await taskStore.createGroup({
          title: groupForm.value.title,
          description: groupForm.value.description,
          icon: groupForm.value.icon,
          indexGroup: taskStore.groups.length,
        });
    if (res.success) {
      toast.success("Berhasil", "Grup tugas disimpan");
      showGroupForm.value = false;
    } else {
      toast.error("Gagal", res.message);
    }
  } finally {
    savingGroup.value = false;
  }
}

// ---- Status ----
// Dua cakupan: "global" (berlaku untuk semua grup) dan "group" (khusus grup aktif).
const showStatusForm = ref(false);
const statusMode = ref("manage");
const statusForm = ref({ id: null, name: "", color: "#3B82F6" });
const savingStatus = ref(false);
const statusScope = ref("group");

const effectiveScope = computed(() =>
  statusScope.value === "group" && selectedGroupId.value ? "group" : "global"
);
const statusScopeGroupId = computed(() =>
  effectiveScope.value === "group" ? selectedGroupId.value : null
);
const statusScopeLabel = computed(() =>
  effectiveScope.value === "group"
    ? `Grup: ${selectedGroup.value?.title || "-"}`
    : "Global (semua grup)"
);

const statusManagerItems = ref([]);
const statusHiddenItems = ref([]);
const statusTemplates = ref([]);
const dragStatusIndex = ref(null);

function isPinnedStatus(s) {
  return s.name === "Pending" || s.name === "Selesai";
}
function isSystemStatus(s) {
  return s.userId == null;
}
function isRowInScope(s) {
  return (s.taskGroupId || null) === statusScopeGroupId.value;
}
function canDragStatus(s) {
  if (isPinnedStatus(s)) return false;
  if (effectiveScope.value === "group") return isRowInScope(s);
  return true;
}
function canEditStatus(s) {
  if (isPinnedStatus(s) || isSystemStatus(s)) return false;
  return isRowInScope(s);
}
function canHideStatus(s) {
  return effectiveScope.value === "group" && isSystemStatus(s) && !isPinnedStatus(s);
}
function statusScopeHint(s) {
  if (isPinnedStatus(s)) return "Mutlak";
  if (isSystemStatus(s)) return "Bawaan";
  return "Grup";
}

async function openStatusManager(scope = null) {
  if (scope === "global" || scope === "group") statusScope.value = scope;
  statusMode.value = "manage";
  statusForm.value = { id: null, name: "", color: "#3B82F6" };
  showStatusForm.value = true;
  await reloadStatusManager();
}

async function reloadStatusManager() {
  const { rows, hidden, templates } = await taskStore.loadStatuses(statusScopeGroupId.value);
  statusManagerItems.value = taskStore.sortStatusList(rows);
  statusHiddenItems.value = hidden;
  statusTemplates.value = effectiveScope.value === "group" ? templates : [];
}

async function copyGlobalStatus(t) {
  const res = await taskStore.createStatus({
    statusGlobalId: t.id,
    taskGroupId: statusScopeGroupId.value,
  });
  if (res.success) {
    toast.success("Berhasil", `Status "${t.name}" disalin ke grup`);
    await reloadStatusManager();
  } else toast.error("Gagal", res.message);
}

async function customizeGlobalStatus(t) {
  const res = await taskStore.createStatus({
    statusGlobalId: t.id,
    taskGroupId: statusScopeGroupId.value,
  });
  if (!res.success) {
    toast.error("Gagal", res.message);
    return;
  }
  await taskStore.createStatus({
    statusGlobalId: t.id,
    taskGroupId: statusScopeGroupId.value,
    hidden: true,
  });
  await reloadStatusManager();
  openStatusForm(res.data);
}

async function hideGlobalStatus(s) {
  const res = await taskStore.createStatus({
    statusGlobalId: s.id,
    taskGroupId: statusScopeGroupId.value,
    hidden: true,
  });
  if (res.success) {
    toast.success("Berhasil", `Status "${s.name}" disembunyikan di grup ini`);
    await reloadStatusManager();
  } else toast.error("Gagal", res.message);
}

async function restoreHiddenStatus(h) {
  const res = await taskStore.deleteStatus(h.id);
  if (res.success) {
    toast.success("Berhasil", `Status "${h.name}" dipulihkan`);
    await reloadStatusManager();
  } else toast.error("Gagal", res.message);
}

function onStatusDragStart(index) {
  if (!canDragStatus(statusManagerItems.value[index])) return;
  dragStatusIndex.value = index;
}

async function onStatusDrop(index) {
  const from = dragStatusIndex.value;
  dragStatusIndex.value = null;
  if (from == null || from === index) return;
  if (!canDragStatus(statusManagerItems.value[index])) return;
  const arr = [...statusManagerItems.value];
  const [moved] = arr.splice(from, 1);
  arr.splice(index, 0, moved);
  statusManagerItems.value = taskStore.sortStatusList(arr);
  const scopeKey = statusScopeGroupId.value;
  const items = statusManagerItems.value
    .filter((s) => (s.taskGroupId || null) === scopeKey)
    .map((s, i) => ({ id: s.id, sortOrder: i }));
  const res = await taskStore.reorderStatuses(items);
  if (!res.success) toast.error("Gagal", res.message);
  else await reloadStatusManager();
}

function openStatusForm(status = null) {
  statusMode.value = "form";
  statusForm.value = status
    ? { id: status.id, name: status.name, color: status.color || "#3B82F6" }
    : { id: null, name: "", color: "#3B82F6" };
  showStatusForm.value = true;
}

async function saveStatus() {
  if (!statusForm.value.name.trim()) {
    toast.error("Gagal", "Nama status wajib diisi");
    return;
  }
  savingStatus.value = true;
  try {
    const res = statusForm.value.id
      ? await taskStore.updateStatus({
          id: statusForm.value.id,
          name: statusForm.value.name.trim(),
          color: statusForm.value.color,
        })
      : await taskStore.createStatus({
          name: statusForm.value.name.trim(),
          color: statusForm.value.color,
          taskGroupId: statusScopeGroupId.value,
        });
    if (res.success) {
      toast.success("Berhasil", statusForm.value.id ? "Status diperbarui" : "Status ditambahkan");
      openStatusManager();
    } else {
      toast.error("Gagal", res.message);
    }
  } finally {
    savingStatus.value = false;
  }
}

function deleteStatus(status) {
  if (isPinnedStatus(status)) {
    toast.error("Gagal", "Pending dan Selesai tidak bisa dihapus");
    return;
  }
  if (isSystemStatus(status)) {
    toast.error("Gagal", "Status bawaan tidak bisa dihapus langsung");
    return;
  }
  confirm.show({
    title: "Hapus Status",
    message: status.statusGlobalId
      ? `Yakin menghapus "${status.name}"? Status default-nya akan dipulihkan di grup ini.`
      : `Yakin menghapus status "${status.name}"?`,
    onAccept: async () => {
      const res = await taskStore.deleteStatus(status.id);
      if (res.success) {
        toast.success("Berhasil", "Status dihapus");
        await reloadStatusManager();
      } else toast.error("Gagal", res.message);
    },
  });
}
</script>

<template>
  <div class="p-4 sm:p-4 space-y-4">
    <!-- Toolbar -->
    <div class="flex flex-wrap items-center gap-2">
      <div class="relative flex-1 min-w-[140px] max-w-xs">
        <WikuIcon name="search" size="14" class="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
        <WInput v-model="search" placeholder="Cari tugas..." size="sm" fluid class="pl-8" />
      </div>

      <div class="flex items-center gap-1 bg-gray-100 dark:bg-[#1e1e1e] border border-gray-200 dark:border-[#2a2a2a] rounded-lg p-0.5">
        <button
          @click="view = 'list'"
          class="flex items-center gap-1 px-2 py-1 rounded text-xs transition-colors cursor-pointer"
          :class="view === 'list' ? 'bg-primary text-white' : 'text-gray-500 dark:text-zinc-400 hover:text-gray-700'"
        >
          <WikuIcon name="list" size="13" /> <span class="hidden sm:inline">List</span>
        </button>
        <button
          @click="view = 'board'"
          class="flex items-center gap-1 px-2 py-1 rounded text-xs transition-colors cursor-pointer"
          :class="view === 'board' ? 'bg-primary text-white' : 'text-gray-500 dark:text-zinc-400 hover:text-gray-700'"
        >
          <WikuIcon name="kanban" size="13" /> <span class="hidden sm:inline">Board</span>
        </button>
      </div>

      <div class="flex items-center gap-2 ml-auto">
        <button
          v-if="canUpdate"
          @click="openStatusManager"
          class="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-md border border-gray-200 dark:border-[#2a2a2a] text-[11px] leading-none text-gray-600 dark:text-zinc-300 hover:text-primary hover:border-primary/40 hover:bg-primary/5 transition-colors cursor-pointer bg-white dark:bg-[#181818]"
          title="Kelola status"
        >
          <WikuIcon name="settings" size="13" />
        </button>
      </div>
    </div>

    <!-- Judul grup aktif -->
    <div v-if="selectedGroup" class="flex items-center gap-2">
      <WikuIcon :name="selectedGroup.icon || 'layers'" size="15" class="text-primary" />
      <h1 class="text-sm font-semibold text-gray-800 dark:text-zinc-200">{{ selectedGroup.title }}</h1>
      <span class="text-[11px] text-gray-400">{{ taskStore.tasks.length }} tugas</span>
    </div>

    <!-- Belum ada grup -->
    <div
      v-if="!taskStore.loading && taskStore.groups.length === 0"
      class="border border-dashed border-gray-300 dark:border-[#333] rounded-xl p-8 sm:p-12 text-center"
    >
      <WikuIcon name="folder-plus" size="40" class="mx-auto text-gray-300 dark:text-zinc-600 mb-3" />
      <p class="text-sm text-gray-600 dark:text-zinc-400 mb-3">Belum ada grup tugas. Buat grup terlebih dahulu (misal: Tiket, Instalasi).</p>
      <WButton size="sm" @click="taskStore.openGroupForm()">Buat Grup</WButton>
    </div>

    <template v-else>
      <div v-if="taskStore.loadingTasks" class="space-y-2">
        <div v-for="i in 5" :key="i" class="h-12 bg-gray-200 dark:bg-[#333] rounded-lg animate-pulse" />
      </div>

      <TaskListView
        v-else-if="view === 'list'"
        :tasks="filteredTasks"
        :statuses="taskStore.orderedStatuses"
        :technicians="taskStore.technicians"
        :can-create="canCreate"
        :can-update="canUpdate"
        :can-delete="canDelete"
        :group-id="selectedGroupId"
        @open="openDetail"
        @refresh="refresh"
        @manage-status="openStatusManager"
      />

      <TaskBoardView
        v-else
        :tasks="filteredTasks"
        :statuses="taskStore.orderedStatuses"
        :can-create="canCreate"
        :can-update="canUpdate"
        :group-id="selectedGroupId"
        @open="openDetail"
        @refresh="refresh"
      />
    </template>

    <!-- Dialog Grup -->
    <WDialog v-model:visible="showGroupForm" :header="groupForm.id ? 'Ubah Grup' : 'Tambah Grup'" width="max-w-sm">
      <div class="space-y-3">
        <div>
          <label class="block text-[11px] text-gray-500 dark:text-zinc-400 mb-1">Nama Grup *</label>
          <WInput v-model="groupForm.title" placeholder="misal: Tiket Gangguan" size="md" fluid />
        </div>
        <div>
          <label class="block text-[11px] text-gray-500 dark:text-zinc-400 mb-1">Ikon</label>
          <div class="flex items-center gap-2 mb-2">
            <span class="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center flex-shrink-0">
              <WikuIcon :name="groupForm.icon || 'layers'" size="16" />
            </span>
            <span class="text-[11px] text-gray-400 truncate">{{ groupForm.icon || "layers" }}</span>
          </div>
          <div class="grid grid-cols-8 gap-1 max-h-28 overflow-y-auto border border-gray-200 dark:border-[#2a2a2a] rounded-lg p-2">
            <button
              v-for="ic in groupIcons"
              :key="ic"
              type="button"
              @click="groupForm.icon = ic"
              class="w-7 h-7 rounded flex items-center justify-center cursor-pointer transition-colors"
              :class="groupForm.icon === ic ? 'bg-primary/10 text-primary' : 'text-gray-500 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-white/5'"
              :title="ic"
            >
              <WikuIcon :name="ic" size="15" />
            </button>
          </div>
        </div>
        <div>
          <label class="block text-[11px] text-gray-500 dark:text-zinc-400 mb-1">Deskripsi</label>
          <WInput v-model="groupForm.description" placeholder="Deskripsi (opsional)" size="md" fluid />
        </div>
      </div>
      <template #footer>
        <div class="flex justify-end gap-2">
          <WButton severity="secondary" size="md" @click="showGroupForm = false">Batal</WButton>
          <WButton size="md" :loading="savingGroup" @click="saveGroup">Simpan</WButton>
        </div>
      </template>
    </WDialog>

    <!-- Dialog Status -->
    <WDialog
      v-model:visible="showStatusForm"
      :header="statusMode === 'manage' ? 'Kelola Status' : (statusForm.id ? 'Ubah Status' : 'Tambah Status')"
      width="max-w-sm"
    >
      <div v-if="statusMode === 'manage'" class="space-y-3">
        <div class="flex items-center gap-1 p-0.5 bg-gray-100 dark:bg-[#1e1e1e] border border-gray-200 dark:border-[#2a2a2a] rounded-lg">
          <button
            type="button"
            @click="openStatusManager('global')"
            class="flex-1 px-2 py-1.5 rounded text-[11px] leading-none transition-colors cursor-pointer"
            :class="effectiveScope === 'global' ? 'bg-primary text-white' : 'text-gray-500 dark:text-zinc-400 hover:text-gray-700 dark:hover:text-zinc-200'"
          >
            Global
          </button>
          <button
            type="button"
            :disabled="!selectedGroupId"
            @click="openStatusManager('group')"
            class="flex-1 px-2 py-1.5 rounded text-[11px] leading-none transition-colors cursor-pointer truncate disabled:opacity-40 disabled:cursor-not-allowed"
            :class="effectiveScope === 'group' ? 'bg-primary text-white' : 'text-gray-500 dark:text-zinc-400 hover:text-gray-700 dark:hover:text-zinc-200'"
          >
            Grup: {{ selectedGroup?.title || "-" }}
          </button>
        </div>
        <p class="text-[11px] text-gray-400 dark:text-zinc-500 -mt-1">
          {{
            effectiveScope === "global"
              ? "Status Global berlaku untuk semua grup tugas."
              : "Pending & Selesai mutlak. Bawaan lain bisa disembunyikan; status Global disalin/kustomisasi ke grup."
          }}
        </p>

        <div class="space-y-1 max-h-56 overflow-y-auto pr-1">
          <div
            v-for="(s, i) in statusManagerItems"
            :key="s.id"
            :draggable="canDragStatus(s)"
            @dragstart="onStatusDragStart(i)"
            @dragover.prevent
            @drop="onStatusDrop(i)"
            class="flex items-center gap-2 px-2.5 py-2 rounded-lg border border-gray-100 dark:border-[#2a2a2a] bg-white dark:bg-[#181818] transition-opacity"
            :class="[dragStatusIndex === i ? 'opacity-40' : '', canDragStatus(s) ? 'cursor-move hover:border-primary/30' : '']"
          >
            <WikuIcon
              :name="canDragStatus(s) ? 'grip-vertical' : 'lock'"
              :size="canDragStatus(s) ? 13 : 12"
              class="text-gray-300 dark:text-zinc-600 flex-shrink-0"
            />
            <span class="w-3 h-3 rounded-full flex-shrink-0" :style="{ backgroundColor: s.color }" />
            <span class="text-xs text-gray-700 dark:text-zinc-300 flex-1 truncate">{{ s.name }}</span>
            <span
              v-if="effectiveScope === 'group' || isSystemStatus(s)"
              class="text-[9px] px-1.5 py-0.5 rounded-full bg-gray-100 dark:bg-white/5 text-gray-500 dark:text-zinc-400 flex-shrink-0 whitespace-nowrap"
            >{{ statusScopeHint(s) }}</span>
            <button
              v-if="canHideStatus(s)"
              @click="hideGlobalStatus(s)"
              class="p-1 rounded text-gray-400 hover:text-amber-500 hover:bg-amber-500/10 cursor-pointer border-0 bg-transparent"
              title="Sembunyikan di grup ini"
            >
              <WikuIcon name="eye-off" size="13" />
            </button>
            <template v-if="canEditStatus(s)">
              <button @click="openStatusForm(s)" class="p-1 rounded text-gray-400 hover:text-primary hover:bg-primary/10 cursor-pointer border-0 bg-transparent" title="Ubah">
                <WikuIcon name="pencil" size="13" />
              </button>
              <button @click="deleteStatus(s)" class="p-1 rounded text-gray-400 hover:text-red-500 hover:bg-red-500/10 cursor-pointer border-0 bg-transparent" title="Hapus">
                <WikuIcon name="trash-2" size="13" />
              </button>
            </template>
            <span v-else-if="isPinnedStatus(s)" class="text-[10px] text-gray-400 flex-shrink-0">{{ s.name === 'Pending' ? 'paling atas' : 'paling bawah' }}</span>
          </div>
        </div>

        <template v-if="effectiveScope === 'group'">
          <div v-if="statusTemplates.length" class="space-y-1">
            <p class="text-[10px] font-semibold text-gray-400 dark:text-zinc-500 uppercase">Status Global (salin ke grup)</p>
            <div
              v-for="t in statusTemplates"
              :key="'tpl-' + t.id"
              class="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-dashed border-gray-200 dark:border-[#2a2a2a]"
            >
              <span class="w-3 h-3 rounded-full flex-shrink-0" :style="{ backgroundColor: t.color }" />
              <span class="text-xs text-gray-600 dark:text-zinc-300 flex-1 truncate">{{ t.name }}</span>
              <span
                v-if="t.copied"
                class="text-[9px] px-1.5 py-0.5 rounded-full bg-primary/10 text-primary flex-shrink-0 whitespace-nowrap"
              >sudah di grup</span>
              <template v-else>
                <button @click="copyGlobalStatus(t)" class="p-1 rounded text-gray-400 hover:text-primary hover:bg-primary/10 cursor-pointer border-0 bg-transparent" title="Salin ke grup">
                  <WikuIcon name="copy" size="13" />
                </button>
                <button @click="customizeGlobalStatus(t)" class="p-1 rounded text-gray-400 hover:text-primary hover:bg-primary/10 cursor-pointer border-0 bg-transparent" title="Kustomisasi (ganti di grup ini)">
                  <WikuIcon name="pencil" size="13" />
                </button>
              </template>
            </div>
          </div>

          <div v-if="statusHiddenItems.length" class="space-y-1">
            <p class="text-[10px] font-semibold text-gray-400 dark:text-zinc-500 uppercase">Disembunyikan di grup</p>
            <div
              v-for="h in statusHiddenItems"
              :key="'hid-' + h.id"
              class="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-gray-100 dark:border-[#2a2a2a] opacity-60"
            >
              <WikuIcon name="eye-off" size="12" class="text-gray-400 flex-shrink-0" />
              <span class="w-3 h-3 rounded-full flex-shrink-0" :style="{ backgroundColor: h.color }" />
              <span class="text-xs text-gray-500 dark:text-zinc-400 flex-1 truncate line-through">{{ h.name }}</span>
              <button @click="restoreHiddenStatus(h)" class="p-1 rounded text-gray-400 hover:text-primary hover:bg-primary/10 cursor-pointer border-0 bg-transparent" title="Pulihkan">
                <WikuIcon name="rotate-ccw" size="13" />
              </button>
            </div>
          </div>
        </template>

        <WButton size="sm" class="w-full" @click="openStatusForm()">
          <WikuIcon name="plus" size="13" />
          {{ effectiveScope === "group" ? "Tambah Status untuk Grup" : "Tambah Status Global" }}
        </WButton>
      </div>

      <div v-else class="space-y-3">
        <p class="text-[11px] text-gray-400 dark:text-zinc-500">
          {{ (statusForm.id ? "Cakupan status: " : "Akan disimpan ke: ") + statusScopeLabel }}
        </p>
        <div>
          <label class="block text-[11px] text-gray-500 dark:text-zinc-400 mb-1">Nama Status *</label>
          <WInput v-model="statusForm.name" placeholder="misal: Menunggu Sparepart" size="md" fluid />
        </div>
        <div>
          <label class="block text-[11px] text-gray-500 dark:text-zinc-400 mb-1">Warna</label>
          <div class="flex items-center gap-2">
            <input
              v-model="statusForm.color"
              type="color"
              class="w-10 h-10 rounded-lg border border-gray-200 dark:border-[#333] cursor-pointer bg-transparent p-0.5"
            />
            <div class="flex items-center gap-1.5 flex-wrap flex-1">
              <button
                v-for="c in ['#3B82F6','#10B981','#F59E0B','#EF4444','#8B5CF6','#EC4899','#6B7280']"
                :key="c"
                @click="statusForm.color = c"
                class="w-6 h-6 rounded-full border-2 cursor-pointer transition-transform hover:scale-110"
                :class="statusForm.color === c ? 'border-gray-900 dark:border-white scale-110' : 'border-transparent'"
                :style="{ backgroundColor: c }"
              />
            </div>
          </div>
        </div>
      </div>
      <template #footer>
        <div class="flex justify-end gap-2">
          <WButton v-if="statusMode === 'form'" severity="secondary" size="md" @click="openStatusManager">Kembali</WButton>
          <WButton v-else severity="secondary" size="md" @click="showStatusForm = false">Tutup</WButton>
          <WButton v-if="statusMode === 'form'" size="md" :loading="savingStatus" @click="saveStatus">Simpan</WButton>
        </div>
      </template>
    </WDialog>

    <!-- Popup Detail -->
    <!-- Detail (route terpisah /task/:id) -->
    <router-view />
  </div>
</template>
