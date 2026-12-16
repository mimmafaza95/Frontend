<script setup>
import { ref, computed, watch, nextTick } from "vue";
import { useRouter } from "vue-router";
import { useTaskStore } from "@/store/modules/task";
import { useAuthStore } from "@/store/auth";
import { useToastStore } from "@/stores/toast";
import { toInisialName } from "@/service/Helper";
import AppIcon from "@/components/AppIcon.vue";
import WDatePicker from "@/components/ui/WDatePicker.vue";
import WButton from "@/components/ui/WButton.vue";
import TaskChecklist from "./TaskChecklist.vue";
import TaskAttachments from "./TaskAttachments.vue";
import CommentEditor from "./CommentEditor.vue";

const props = defineProps({
  task: { type: Object, default: null },
});
const emit = defineEmits(["updated"]);

const taskStore = useTaskStore();
const auth = useAuthStore();
const toast = useToastStore();
const router = useRouter();

function openSubtask(sub) {
  router.push({ name: "task_detail", params: { id: sub.id } });
}

const canUpdate = computed(() => auth.hasPermission("vendor_task_manajement_update"));
const canCreate = computed(() => auth.hasPermission("vendor_task_manajement_create"));

const registrationData = computed(() => {
  const d = props.task?.registrationData;
  if (!d) return null;
  if (typeof d === "string") {
    try { return JSON.parse(d); } catch { return null; }
  }
  return d;
});

const isMitraRegistration = computed(() => registrationData.value?.scope === "mitra");

function convertToCustomer() {
  if (!registrationData.value) return;
  localStorage.setItem("pending_registration_data", JSON.stringify(registrationData.value));
  const target = isMitraRegistration.value
    ? { name: "mitra_list", query: { action: "add_from_task" } }
    : { name: "customer_list", query: { action: "add_from_task" } };
  router.push(target);
}

const title = ref("");
const description = ref("");
const savingDesc = ref(false);
const editingTitle = ref(false);
const editDesc = ref(false);
const descEditorRef = ref(null);

const showAssignees = ref(false);
const showSubtaskInput = ref(false);
const newSubtask = ref("");
const subtaskInputRef = ref(null);

function openSubtaskInput() {
  showSubtaskInput.value = true;
  nextTick(() => subtaskInputRef.value?.focus());
}

const priorities = ["Tinggi", "Sedang", "Rendah"];
const menu = ref({ open: false, type: null, top: 0, left: 0 });

const assignees = computed(() => props.task?.task_asign_users || []);
const subtasks = computed(() => props.task?.subtasks || []);
const hasChecklist = ref(true);
const checklistRef = ref(null);

function onCreateChecklist() {
  hasChecklist.value = true;
  nextTick(() => checklistRef.value?.focusAdd());
}

watch(
  () => props.task,
  (t) => {
    if (!t) return;
    title.value = t.title || "";
    description.value = t.description || "";
  },
  { immediate: true }
);

function priorityClass(p) {
  if (p === "Tinggi") return "text-red-500";
  if (p === "Sedang") return "text-yellow-500";
  if (p === "Rendah") return "text-gray-400";
  return "text-gray-300 dark:text-zinc-600";
}

function openMenu(event, type) {
  // Ubah status selalu diizinkan (kolaborasi); aksi lain butuh canUpdate.
  if (type !== "status" && !canUpdate.value) return;
  if (menu.value.open && menu.value.type === type) {
    closeMenu();
    return;
  }
  const r = event.currentTarget.getBoundingClientRect();
  menu.value = { open: true, type, top: r.bottom + 4, left: Math.min(r.left, window.innerWidth - 220) };
}
function closeMenu() {
  menu.value = { open: false, type: null, top: 0, left: 0 };
}

async function saveTitle() {
  editingTitle.value = false;
  const t = title.value.trim();
  if (!t || t === props.task.title) {
    title.value = props.task.title;
    return;
  }
  const res = await taskStore.updateTask(props.task.id, { title: t });
  if (res.success) {
    props.task.title = t;
    taskStore.patchTaskLocal(props.task.id, { title: t });
    emit("updated");
  } else {
    title.value = props.task.title;
    toast.error("Gagal", res.message);
  }
}

async function updateField(payload) {
  const res = await taskStore.updateTask(props.task.id, payload);
  if (res.success) {
    Object.assign(props.task, payload);
    taskStore.patchTaskLocal(props.task.id, payload);
    emit("updated");
  } else toast.error("Gagal", res.message);
}

function changeStatus(statusId) {
  closeMenu();
  const s = taskStore.statuses.find((x) => x.id === statusId);
  updateField({ statusTaskId: statusId, status_task: s || null });
}

function changePriority(v) {
  closeMenu();
  updateField({ priority: v });
}

function changeDue(v) {
  updateField({ dueDate: v });
}

function changeStart(v) {
  updateField({ startDate: v });
}

function isAssigned(userId) {
  return assignees.value.some((a) => a.userId === userId);
}

async function toggleAssignee(user) {
  if (isAssigned(user.id)) {
    const res = await taskStore.removeAssignee(props.task.id, user.id);
    if (res.success) {
      props.task.task_asign_users = assignees.value.filter((a) => a.userId !== user.id);
      emit("updated");
    } else toast.error("Gagal", res.message);
  } else {
    const res = await taskStore.addAssignee(props.task.id, user.id);
    if (res.success) {
      props.task.task_asign_users = [...assignees.value, res.data];
      emit("updated");
    } else toast.error("Gagal", res.message);
  }
}

async function saveDescription() {
  let html = descEditorRef.value?.getPayload().html || "";
  if (html === "<p></p>") html = "";
  savingDesc.value = true;
  try {
    const res = await taskStore.updateTask(props.task.id, { description: html });
    if (res.success) {
      props.task.description = html;
      editDesc.value = false;
      emit("updated");
    } else toast.error("Gagal", res.message);
  } finally {
    savingDesc.value = false;
  }
}

function cancelDesc() {
  description.value = props.task.description || "";
  editDesc.value = false;
}

async function addSubtask() {
  const t = newSubtask.value.trim();
  if (!t) return;
  const res = await taskStore.createTask({ title: t, taskGroupId: props.task.taskGroupId, parentId: props.task.id });
  if (res.success) {
    newSubtask.value = "";
    showSubtaskInput.value = false;
    emit("updated");
    emit("refresh-list");
  } else toast.error("Gagal", res.message);
}

async function removeSubtask(sub) {
  const res = await taskStore.deleteTask(sub.id);
  if (res.success) emit("updated");
  else toast.error("Gagal", res.message);
}
</script>

<template>
  <div v-if="task" class="p-4 sm:p-6 space-y-4">
    <!-- breadcrumb-ish -->
    <p class="text-[11px] text-gray-400">Tugas</p>

    <!-- Title -->
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0 flex-1">
        <div v-if="editingTitle && canUpdate">
          <input
            v-model="title"
            class="w-full bg-transparent border-b-2 border-primary text-xl font-semibold text-gray-900 dark:text-white outline-none pb-1"
            @keyup.enter="saveTitle"
            @blur="saveTitle"
          />
        </div>
        <h2
          v-else
          class="text-xl font-semibold text-gray-900 dark:text-white leading-snug cursor-text"
          @click="canUpdate && (editingTitle = true)"
        >{{ task.title }}</h2>
      </div>
      <WButton
        v-if="registrationData"
        severity="success"
        size="sm"
        class="flex-shrink-0"
        @click="convertToCustomer"
      >
        <AppIcon name="user-plus" size="13" /> {{ isMitraRegistration ? "Simpan ke Mitra" : "Simpan ke Pelanggan" }}
      </WButton>
    </div>

    <!-- Properties grid -->
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-0.5 pt-1">
      <!-- Status -->
      <div class="flex items-center min-h-[34px]">
        <div class="w-32 flex items-center gap-2 text-[11px] text-gray-400 flex-shrink-0">
          <AppIcon name="circle-dot" size="14" /> Status
        </div>
        <button
          class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold text-white cursor-pointer hover:opacity-90 transition-opacity"
          :style="{ backgroundColor: task.status_task?.color || '#9ca3af' }"
          @click="openMenu($event, 'status')"
        >
          <span class="truncate uppercase">{{ task.status_task?.name || "Tanpa Status" }}</span>
          <AppIcon name="chevron-down" size="11" class="opacity-80" />
        </button>
      </div>

      <!-- Assignees -->
      <div class="flex items-center min-h-[34px] relative">
        <div class="w-32 flex items-center gap-2 text-[11px] text-gray-400 flex-shrink-0">
          <AppIcon name="users" size="14" /> Penerima
        </div>
        <div class="flex items-center cursor-pointer" @click="canUpdate && (showAssignees = !showAssignees)">
          <div v-if="assignees.length" class="flex items-center -space-x-1.5">
            <span
              v-for="a in assignees"
              :key="a.id || a.userId"
              class="w-6 h-6 rounded-full overflow-hidden border-2 border-white dark:border-[#181818] bg-primary/10 text-primary text-[9px] font-semibold flex items-center justify-center flex-shrink-0"
              :title="a.user?.name"
            >
              <img v-if="a.user?.imageProfile" :src="a.user.imageProfile" class="w-full h-full object-cover" />
              <template v-else>{{ toInisialName(a.user?.name) }}</template>
            </span>
          </div>
          <span v-else class="text-[11px] text-gray-400">Kosong</span>
          <span
            v-if="canUpdate"
            class="w-6 h-6 rounded-full border border-dashed border-gray-300 dark:border-[#444] flex items-center justify-center text-gray-400 hover:border-primary hover:text-primary transition-colors flex-shrink-0 ml-1.5"
          >
            <AppIcon name="plus" size="12" />
          </span>
        </div>
        <div v-if="showAssignees" class="fixed inset-0 z-10" @click="showAssignees = false" />
        <div v-if="showAssignees" class="absolute z-20 left-32 top-full mt-1 w-64 bg-white dark:bg-[#181818] border border-gray-200 dark:border-[#2a2a2a] rounded-lg shadow-xl py-1 max-h-64 overflow-y-auto">
          <p class="px-3 py-1.5 text-[10px] font-semibold text-gray-400 uppercase">Pilih Penerima</p>
          <div
            v-for="u in taskStore.technicians"
            :key="u.id"
            @click="toggleAssignee(u)"
            class="flex items-center gap-2 px-3 py-1.5 cursor-pointer hover:bg-gray-50 dark:hover:bg-white/5"
          >
            <span class="w-6 h-6 rounded-full bg-primary/10 text-primary text-[10px] font-semibold flex items-center justify-center flex-shrink-0">{{ toInisialName(u.name) }}</span>
            <span class="flex-1 text-xs text-gray-700 dark:text-zinc-200 truncate">{{ u.name }}</span>
            <AppIcon v-if="isAssigned(u.id)" name="check" size="13" class="text-primary flex-shrink-0" />
          </div>
        </div>
      </div>

      <!-- Dates -->
      <div class="flex items-start min-h-[34px]">
        <div class="w-32 flex items-center gap-2 text-[11px] text-gray-400 flex-shrink-0 pt-1">
          <AppIcon name="calendar" size="14" /> Tanggal
        </div>
        <div class="flex-1 flex flex-wrap items-center gap-1.5 min-w-0">
          <div class="w-24">
            <WDatePicker class="wdp-flat" :model-value="task.startDate" size="xs" clearable :disabled="!canUpdate" placeholder="Mulai" @update:model-value="changeStart" />
          </div>
          <AppIcon name="arrow-right" size="12" class="text-gray-300 flex-shrink-0" />
          <div class="w-24">
            <WDatePicker class="wdp-flat" :model-value="task.dueDate" size="xs" clearable :disabled="!canUpdate" placeholder="Tenggat" @update:model-value="changeDue" />
          </div>
        </div>
      </div>

      <!-- Priority -->
      <div class="flex items-center min-h-[34px]">
        <div class="w-32 flex items-center gap-2 text-[11px] text-gray-400 flex-shrink-0">
          <AppIcon name="flag" size="14" /> Prioritas
        </div>
        <button
          class="inline-flex items-center gap-1.5 text-[11px] font-medium cursor-pointer hover:underline"
          :class="priorityClass(task.priority)"
          @click="openMenu($event, 'priority')"
        >
          <AppIcon name="flag" size="13" />
          {{ task.priority || "Kosong" }}
        </button>
      </div>
    </div>

    <!-- Action links -->
    <div v-if="canCreate || canUpdate" class="flex flex-wrap items-center gap-4 pt-1 text-[11px] text-gray-500 dark:text-zinc-400">
      <button v-if="canCreate && !task.taskManagementId" @click="openSubtaskInput" class="inline-flex items-center gap-1.5 hover:text-primary cursor-pointer">
        <AppIcon name="plus" size="13" /> Tambah subtask
      </button>
      <button @click="onCreateChecklist" class="inline-flex items-center gap-1.5 hover:text-primary cursor-pointer">
        <AppIcon name="list-checks" size="13" /> Buat checklist
      </button>
    </div>

    <!-- Subtask input -->
    <div v-if="showSubtaskInput && !task.taskManagementId" class="flex items-center gap-2">
      <input
        ref="subtaskInputRef"
        v-model="newSubtask"
        placeholder="Nama subtask..."
        class="flex-1 bg-transparent border-b border-primary text-xs text-gray-700 dark:text-zinc-200 outline-none py-1"
        @keyup.enter="addSubtask"
        @keyup.esc="showSubtaskInput = false"
      />
      <WButton size="sm" @click="addSubtask">Simpan</WButton>
      <button
        @click="showSubtaskInput = false"
        class="px-2 py-1 rounded-md text-[11px] text-gray-500 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-white/5 cursor-pointer"
      >Batal</button>
    </div>

    <!-- Subtasks -->
    <div v-if="subtasks.length && !task.taskManagementId">
      <p class="text-[11px] font-semibold text-gray-400 uppercase tracking-wide mb-1.5">Subtask</p>
      <div class="space-y-0.5">
        <div
          v-for="sub in subtasks"
          :key="sub.id"
          @click="openSubtask(sub)"
          class="group flex items-center gap-2.5 py-1.5 rounded-md hover:bg-gray-50 dark:hover:bg-white/5 px-1 cursor-pointer"
        >
          <span class="w-3.5 h-3.5 rounded-full border-2 flex-shrink-0" :style="{ borderColor: sub.status_task?.color || '#9ca3af' }" />
          <span class="flex-1 text-xs text-gray-700 dark:text-zinc-200 truncate">{{ sub.title }}</span>
          <div class="flex items-center -space-x-1.5">
            <span
              v-for="(a, i) in (sub.task_asign_users || []).slice(0, 3)"
              :key="i"
              class="w-5 h-5 rounded-full overflow-hidden bg-primary/10 text-primary border-2 border-white dark:border-[#181818] text-[8px] font-semibold flex items-center justify-center"
              :title="a.user?.name"
            >
              <img v-if="a.user?.imageProfile" :src="a.user.imageProfile" class="w-full h-full object-cover" />
              <template v-else>{{ toInisialName(a.user?.name) }}</template>
            </span>
          </div>
          <AppIcon name="chevron-right" size="12" class="text-gray-300 dark:text-zinc-600 group-hover:text-gray-400 flex-shrink-0" />
          <button v-if="canUpdate" @click.stop="removeSubtask(sub)" class="p-1 rounded text-gray-400 opacity-0 group-hover:opacity-100 hover:text-red-500 hover:bg-red-500/10 cursor-pointer flex-shrink-0">
            <AppIcon name="trash-2" size="12" />
          </button>
        </div>
      </div>
    </div>

    <!-- Description -->
    <div>
      <template v-if="editDesc && canUpdate">
        <div class="fixed inset-0 z-10" @click="cancelDesc" />
        <div class="relative z-20 border border-gray-200 dark:border-[#2a2a2a] rounded-md bg-white dark:bg-[#181818] focus-within:border-primary transition-colors">
          <CommentEditor
            ref="descEditorRef"
            :model-value="task.description || ''"
            :users="taskStore.technicians"
            :submit-on-enter="false"
            placeholder="Tambahkan deskripsi..."
          />
          <div class="flex justify-end gap-2 px-2 pb-2">
            <WButton severity="secondary" size="sm" @click="cancelDesc">Batal</WButton>
            <WButton size="sm" :loading="savingDesc" @click="saveDescription">Simpan</WButton>
          </div>
        </div>
      </template>
      <div
        v-else
        class="text-xs w-full rounded-md px-2 py-2 -mx-2 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors cursor-text comment-rich"
        :class="task.description ? 'text-gray-700 dark:text-zinc-300' : 'text-gray-400'"
        @click="canUpdate && (editDesc = true)"
        v-html="task.description || 'Tambahkan deskripsi...'"
      />
    </div>

    <!-- Checklist & Attachments (borderless) -->
    <TaskChecklist v-if="hasChecklist" ref="checklistRef" :task-id="task.id" :can-update="canUpdate" />
    <TaskAttachments :task-id="task.id" :can-update="canUpdate" />
  </div>

  <!-- menu -->
  <Teleport to="body">
    <template v-if="menu.open">
      <div class="fixed inset-0 z-[10005]" @click="closeMenu" />
      <div v-if="menu.type === 'status'" class="fixed z-[10006] w-52 bg-white dark:bg-[#181818] border border-gray-200 dark:border-[#2a2a2a] rounded-lg shadow-xl py-1 max-h-64 overflow-y-auto" :style="{ top: menu.top + 'px', left: menu.left + 'px' }">
        <p class="px-3 py-1.5 text-[10px] font-semibold text-gray-400 uppercase">Status</p>
        <button
          v-for="s in taskStore.orderedStatuses"
          :key="s.id"
          @click="changeStatus(s.id)"
          class="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-white/5 cursor-pointer text-left"
        >
          <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" :style="{ backgroundColor: s.color }" />
          <span class="text-xs text-gray-700 dark:text-zinc-200">{{ s.name }}</span>
          <AppIcon v-if="task.statusTaskId === s.id" name="check" size="13" class="text-primary ml-auto" />
        </button>
      </div>
      <div v-else class="fixed z-[10006] w-44 bg-white dark:bg-[#181818] border border-gray-200 dark:border-[#2a2a2a] rounded-lg shadow-xl py-1" :style="{ top: menu.top + 'px', left: menu.left + 'px' }">
        <p class="px-3 py-1.5 text-[10px] font-semibold text-gray-400 uppercase">Prioritas</p>
        <button
          v-for="p in priorities"
          :key="p"
          @click="changePriority(p)"
          class="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-white/5 cursor-pointer text-left"
        >
          <AppIcon name="flag" size="13" :class="priorityClass(p)" />
          <span class="text-xs text-gray-700 dark:text-zinc-200">{{ p }}</span>
          <AppIcon v-if="task.priority === p" name="check" size="13" class="text-primary ml-auto" />
        </button>
      </div>
    </template>
  </Teleport>
</template>
