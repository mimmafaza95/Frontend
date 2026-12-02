<script setup>
import { ref, computed } from "vue";
import { useTaskStore } from "@/store/modules/task";
import { useToastStore } from "@/stores/toast";
import { useConfirmStore } from "@/stores/confirm";
import { toInisialName, formatDate } from "@/service/Helper";
import WikuIcon from "@/components/WikuIcon.vue";
import WDatePicker from "@/components/ui/WDatePicker.vue";

const props = defineProps({
  tasks: { type: Array, default: () => [] },
  statuses: { type: Array, default: () => [] },
  technicians: { type: Array, default: () => [] },
  canCreate: { type: Boolean, default: false },
  canUpdate: { type: Boolean, default: false },
  canDelete: { type: Boolean, default: false },
  groupId: { type: [String, Number], default: null },
});
const emit = defineEmits(["open", "refresh", "manage-status"]);

const taskStore = useTaskStore();
const toast = useToastStore();
const confirm = useConfirmStore();

const collapsed = ref({});
const expandedTasks = ref({});
const editingId = ref(null);
const editingTitle = ref("");
const newSubtasks = ref({});
const newTaskTitle = ref({});
const dragTask = ref(null);
const dropTarget = ref(null);

// generic inline menu (status / priority / assignee)
const menu = ref({ open: false, type: null, taskId: null, top: 0, left: 0 });
const menuTask = computed(() => props.tasks.find((t) => t.id === menu.value.taskId) || null);

const priorities = ["Tinggi", "Sedang", "Rendah"];
const orphanId = "__none__";

const grouped = computed(() => {
  const cols = props.statuses.map((s) => ({
    id: s.id,
    name: s.name,
    color: s.color || "#9ca3af",
    tasks: props.tasks.filter((t) => t.statusTaskId === s.id),
  }));
  const orphans = props.tasks.filter((t) => !t.statusTaskId || !props.statuses.some((s) => s.id === t.statusTaskId));
  if (orphans.length) cols.push({ id: orphanId, name: "Tanpa Status", color: "#9ca3af", tasks: orphans });
  return cols;
});

function toggleGroup(id) {
  collapsed.value[id] = !collapsed.value[id];
}

function isOverdue(task) {
  if (!task.dueDate) return false;
  if (task.status_task?.name === "Selesai") return false;
  return new Date(task.dueDate) < new Date(new Date().toDateString());
}

function priorityClass(p) {
  if (p === "Tinggi") return "text-red-500";
  if (p === "Sedang") return "text-yellow-500";
  if (p === "Rendah") return "text-gray-400";
  return "text-gray-300 dark:text-zinc-600";
}

function openMenu(event, type, task) {
  // Ubah status selalu diizinkan; aksi lain (assignee/prioritas) butuh canUpdate.
  if (type !== "status" && !props.canUpdate) return;
  if (menu.value.open && menu.value.taskId === task.id && menu.value.type === type) {
    closeMenu();
    return;
  }
  const r = event.currentTarget.getBoundingClientRect();
  menu.value = {
    open: true,
    type,
    taskId: task.id,
    top: r.bottom + 4,
    left: Math.min(r.left, window.innerWidth - 220),
  };
}

function closeMenu() {
  menu.value = { open: false, type: null, taskId: null, top: 0, left: 0 };
}

async function changeStatus(task, statusId) {
  closeMenu();
  const s = props.statuses.find((x) => x.id === statusId);
  const res = await taskStore.updateTask(task.id, { statusTaskId: statusId });
  if (res.success) {
    task.statusTaskId = statusId;
    task.status_task = s || null;
    taskStore.patchTaskLocal(task.id, { statusTaskId: statusId, status_task: s || null });
  } else toast.error("Gagal", res.message);
}

async function changePriority(task, v) {
  closeMenu();
  const val = v || "Sedang";
  const res = await taskStore.updateTask(task.id, { priority: val });
  if (res.success) {
    task.priority = val;
    taskStore.patchTaskLocal(task.id, { priority: val });
  } else toast.error("Gagal", res.message);
}

async function changeDue(task, v) {
  const res = await taskStore.updateTask(task.id, { dueDate: v });
  if (res.success) {
    task.dueDate = v;
    taskStore.patchTaskLocal(task.id, { dueDate: v });
  } else toast.error("Gagal", res.message);
}

function isAssigned(task, userId) {
  return (task.task_asign_users || []).some((a) => a.userId === userId);
}

async function toggleAssignee(task, user) {
  if (isAssigned(task, user.id)) {
    const res = await taskStore.removeAssignee(task.id, user.id);
    if (res.success) {
      task.task_asign_users = (task.task_asign_users || []).filter((a) => a.userId !== user.id);
      taskStore.patchTaskLocal(task.id, { task_asign_users: task.task_asign_users });
    } else toast.error("Gagal", res.message);
  } else {
    const res = await taskStore.addAssignee(task.id, user.id);
    if (res.success) {
      task.task_asign_users = [...(task.task_asign_users || []), res.data];
      taskStore.patchTaskLocal(task.id, { task_asign_users: task.task_asign_users });
    } else toast.error("Gagal", res.message);
  }
}

function startEdit(task) {
  editingId.value = task.id;
  editingTitle.value = task.title;
}

async function saveTitle(task) {
  const t = editingTitle.value.trim();
  editingId.value = null;
  if (!t || t === task.title) return;
  const res = await taskStore.updateTask(task.id, { title: t });
  if (res.success) {
    task.title = t;
    taskStore.patchTaskLocal(task.id, { title: t });
  } else toast.error("Gagal", res.message);
}

async function addSubtask(parent) {
  const title = (newSubtasks.value[parent.id] || "").trim();
  if (!title) return;
  const res = await taskStore.createTask({ title, taskGroupId: props.groupId, parentId: parent.id });
  if (res.success) {
    newSubtasks.value[parent.id] = "";
    expandedTasks.value[parent.id] = true;
    emit("refresh");
  } else toast.error("Gagal", res.message);
}

async function addTask(group) {
  const title = (newTaskTitle.value[group.id] || "").trim();
  if (!title) return;
  const payload = { title, taskGroupId: props.groupId };
  if (group.id !== orphanId) payload.statusTaskId = group.id;
  const res = await taskStore.createTask(payload);
  if (res.success) {
    newTaskTitle.value[group.id] = "";
    emit("refresh");
  } else toast.error("Gagal", res.message);
}

function deleteTask(task) {
  confirm.show({
    title: "Hapus Tugas",
    message: `Yakin menghapus tugas "${task.title}"?`,
    onAccept: async () => {
      const res = await taskStore.deleteTask(task.id);
      if (res.success) {
        toast.success("Berhasil", "Tugas dihapus");
        emit("refresh");
      } else toast.error("Gagal", res.message);
    },
  });
}

function onDragStart(task) {
  dragTask.value = task;
}

async function onDropGroup(group) {
  dropTarget.value = null;
  const t = dragTask.value;
  dragTask.value = null;
  if (!t || group.id === orphanId || t.statusTaskId === group.id) return;
  await changeStatus(t, group.id);
}

function priorityLabel(p) {
  return p || "Prioritas";
}
</script>

<template>
  <div class="border border-gray-200 dark:border-[#2a2a2a] rounded-xl bg-white dark:bg-[#151515] overflow-hidden">
    <div class="overflow-x-auto">
      <div class="min-w-[720px]">
        <!-- header -->
        <div class="flex items-center gap-3 px-3 py-2 border-b border-gray-100 dark:border-[#2a2a2a] text-[11px] text-gray-400 dark:text-zinc-500">
          <div class="flex-1 min-w-0 font-medium">Nama</div>
          <div class="w-[130px] flex-shrink-0 font-medium">Penerima</div>
          <div class="w-[130px] flex-shrink-0 font-medium">Tenggat</div>
          <div class="w-[130px] flex-shrink-0 font-medium">Prioritas</div>
          <div class="w-8 flex-shrink-0"></div>
        </div>

        <template v-for="g in grouped" :key="g.id">
          <!-- group header (drop target) -->
          <div
            class="flex items-center gap-2 px-3 py-2 cursor-pointer select-none transition-colors"
            :class="dropTarget === g.id ? 'bg-primary/10' : 'bg-gray-50 dark:bg-[#111]'"
            @click="toggleGroup(g.id)"
            @dragover.prevent="g.id !== orphanId && (dropTarget = g.id)"
            @dragleave="dropTarget === g.id && (dropTarget = null)"
            @drop="onDropGroup(g)"
          >
            <WikuIcon :name="collapsed[g.id] ? 'chevron-right' : 'chevron-down'" size="12" class="text-gray-400" />
            <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" :style="{ backgroundColor: g.color }" />
            <span class="text-[11px] font-semibold text-gray-600 dark:text-zinc-300 uppercase tracking-wide">{{ g.name }}</span>
            <span class="text-[10px] text-gray-400 bg-gray-200/70 dark:bg-[#222] px-1.5 rounded-full">{{ g.tasks.length }}</span>
          </div>

          <template v-if="!collapsed[g.id]">
            <template v-for="task in g.tasks" :key="task.id">
              <!-- task row -->
              <div
                class="group flex items-center gap-3 px-3 py-2 border-b border-gray-50 dark:border-[#1e1e1e] hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
                draggable="true"
                @dragstart="onDragStart(task)"
              >
                <!-- name -->
                <div class="flex-1 min-w-0 flex items-center gap-2">
                  <button
                    v-if="task.subtasks?.length"
                    @click="expandedTasks[task.id] = !expandedTasks[task.id]"
                    class="p-0.5 rounded text-gray-400 hover:text-gray-600 cursor-pointer flex-shrink-0"
                  >
                    <WikuIcon :name="expandedTasks[task.id] ? 'chevron-down' : 'chevron-right'" size="12" />
                  </button>
                  <span v-else class="w-4 flex-shrink-0" />

                  <button
                    class="w-4 h-4 rounded-full border-2 flex-shrink-0 cursor-pointer hover:scale-110 transition-transform"
                    :style="{ borderColor: task.status_task?.color || '#9ca3af' }"
                    :title="task.status_task?.name || 'Ubah status'"
                    @click.stop="openMenu($event, 'status', task)"
                  />

                  <template v-if="editingId === task.id">
                    <input
                      v-model="editingTitle"
                      autofocus
                      class="flex-1 bg-transparent border-b border-primary text-xs text-gray-800 dark:text-zinc-200 outline-none"
                      @keyup.enter="saveTitle(task)"
                      @blur="saveTitle(task)"
                      @keyup.esc="editingId = null"
                    />
                  </template>
                  <template v-else>
                    <button
                      class="truncate text-xs text-gray-800 dark:text-zinc-200 hover:text-primary transition-colors cursor-pointer"
                      @click="emit('open', task)"
                    >{{ task.title }}</button>
                    <span v-if="task.subtasks?.length" class="inline-flex items-center gap-0.5 text-[10px] text-gray-400 flex-shrink-0">
                      <WikuIcon name="list-checks" size="11" /> {{ task.subtasks.length }}
                    </span>
                    <button
                      v-if="canUpdate"
                      @click.stop="startEdit(task)"
                      class="p-1 rounded text-gray-400 opacity-0 group-hover:opacity-100 hover:text-primary hover:bg-primary/10 cursor-pointer flex-shrink-0"
                    >
                      <WikuIcon name="pencil" size="11" />
                    </button>
                  </template>
                </div>

                <!-- assignee -->
                <div
                  class="w-[130px] flex-shrink-0 flex items-center gap-1 cursor-pointer"
                  @click="openMenu($event, 'assignee', task)"
                >
                  <div class="flex items-center -space-x-1.5">
                    <span
                      v-for="(a, i) in (task.task_asign_users || []).slice(0, 3)"
                      :key="i"
                      class="w-6 h-6 rounded-full overflow-hidden bg-primary/10 text-primary border-2 border-white dark:border-[#151515] text-[9px] font-semibold flex items-center justify-center"
                      :title="a.user?.name"
                    >
                      <img v-if="a.user?.imageProfile" :src="a.user.imageProfile" class="w-full h-full object-cover" />
                      <template v-else>{{ toInisialName(a.user?.name) }}</template>
                    </span>
                    <span
                      v-if="!(task.task_asign_users || []).length"
                      class="w-6 h-6 rounded-full border border-dashed border-gray-200 dark:border-[#333] flex items-center justify-center text-gray-300 dark:text-zinc-600"
                    >
                      <WikuIcon name="plus" size="11" />
                    </span>
                  </div>
                  <span v-if="(task.task_asign_users || []).length > 3" class="text-[10px] text-gray-400">+{{ task.task_asign_users.length - 3 }}</span>
                </div>

                <!-- due -->
                <div class="w-[130px] flex-shrink-0">
                  <WDatePicker
                    class="wdp-flat"
                    :model-value="task.dueDate"
                    size="xs"
                    clearable
                    :disabled="!canUpdate"
                    placeholder="—"
                    @update:model-value="(v) => changeDue(task, v)"
                  />
                </div>

                <!-- priority -->
                <div class="w-[130px] flex-shrink-0">
                  <button
                    class="inline-flex items-center gap-1 text-[11px] cursor-pointer hover:underline"
                    :class="priorityClass(task.priority)"
                    @click.stop="openMenu($event, 'priority', task)"
                  >
                    <WikuIcon name="flag" size="12" />
                    <span>{{ priorityLabel(task.priority) }}</span>
                  </button>
                </div>

                <!-- actions -->
                <div class="w-8 flex-shrink-0 flex justify-end">
                  <button
                    v-if="canDelete"
                    @click.stop="deleteTask(task)"
                    class="p-1 rounded text-gray-400 hover:text-red-500 hover:bg-red-500/10 cursor-pointer"
                  >
                    <WikuIcon name="trash-2" size="13" />
                  </button>
                </div>
              </div>

              <!-- subtasks -->
              <template v-if="expandedTasks[task.id]">
                <div
                  v-for="sub in task.subtasks || []"
                  :key="sub.id"
                  class="flex items-center gap-3 px-3 py-1.5 border-b border-gray-50 dark:border-[#1e1e1e] bg-gray-50/40 dark:bg-white/[0.02]"
                >
                  <div class="flex-1 min-w-0 flex items-center gap-2 pl-10">
                    <button
                      class="w-3.5 h-3.5 rounded-full border-2 flex-shrink-0 cursor-pointer hover:scale-110 transition-transform"
                      :style="{ borderColor: sub.status_task?.color || '#9ca3af' }"
                      @click.stop="openMenu($event, 'status', sub)"
                    />
                    <button class="truncate text-xs text-gray-600 dark:text-zinc-300 hover:text-primary cursor-pointer" @click="emit('open', sub)">{{ sub.title }}</button>
                  </div>
                  <div class="w-[130px] flex-shrink-0 flex items-center -space-x-1.5">
                    <span
                      v-for="(a, i) in (sub.task_asign_users || []).slice(0, 3)"
                      :key="i"
                      class="w-5 h-5 rounded-full overflow-hidden bg-primary/10 text-primary border-2 border-white dark:border-[#151515] text-[8px] font-semibold flex items-center justify-center"
                      :title="a.user?.name"
                    >
                      <img v-if="a.user?.imageProfile" :src="a.user.imageProfile" class="w-full h-full object-cover" />
                      <template v-else>{{ toInisialName(a.user?.name) }}</template>
                    </span>
                  </div>
                  <div class="w-[130px] flex-shrink-0 text-[10px]" :class="isOverdue(sub) ? 'text-red-500' : 'text-gray-400'">
                    {{ sub.dueDate ? formatDate(sub.dueDate, "DD MMM") : "" }}
                  </div>
                  <div class="w-[130px] flex-shrink-0">
                    <span v-if="sub.priority" class="inline-flex items-center gap-1 text-[10px]" :class="priorityClass(sub.priority)">
                      <WikuIcon name="flag" size="10" /> {{ sub.priority }}
                    </span>
                  </div>
                  <div class="w-8 flex-shrink-0 flex justify-end">
                    <button v-if="canDelete" @click.stop="deleteTask(sub)" class="p-1 rounded text-gray-400 hover:text-red-500 hover:bg-red-500/10 cursor-pointer">
                      <WikuIcon name="trash-2" size="12" />
                    </button>
                  </div>
                </div>

                <div
                  v-if="canCreate"
                  class="flex items-center gap-2 px-3 py-1.5 border-b border-gray-50 dark:border-[#1e1e1e]"
                >
                  <div class="flex items-center gap-2 pl-10 flex-1">
                    <WikuIcon name="plus" size="12" class="text-gray-400" />
                    <input
                      v-model="newSubtasks[task.id]"
                      placeholder="Tambah subtask..."
                      class="flex-1 bg-transparent border-0 text-xs text-gray-700 dark:text-zinc-200 placeholder-gray-300 dark:placeholder-zinc-600 outline-none"
                      @keyup.enter="addSubtask(task)"
                    />
                  </div>
                </div>
              </template>
            </template>

            <!-- add task -->
            <div v-if="canCreate" class="flex items-center gap-2 px-3 py-2 border-b border-gray-50 dark:border-[#1e1e1e]">
              <WikuIcon name="plus" size="14" class="text-gray-400" />
              <input
                v-model="newTaskTitle[g.id]"
                placeholder="Tambah tugas..."
                class="flex-1 bg-transparent border-0 text-xs text-gray-700 dark:text-zinc-200 placeholder-gray-400 outline-none"
                @keyup.enter="addTask(g)"
              />
            </div>
          </template>
        </template>

        <!-- new status -->
        <button
          v-if="canUpdate"
          @click="emit('manage-status')"
          class="flex items-center gap-2 px-3 py-2 text-[11px] text-gray-400 hover:text-primary transition-colors cursor-pointer"
        >
          <WikuIcon name="plus" size="13" /> Status baru
        </button>
      </div>
    </div>

    <div v-if="!tasks.length" class="py-8 text-center">
      <WikuIcon name="inbox" size="32" class="mx-auto text-gray-300 dark:text-zinc-600 mb-2" />
      <p class="text-xs text-gray-400">Belum ada tugas di grup ini</p>
    </div>

    <!-- inline menu -->
    <Teleport to="body">
      <template v-if="menu.open && menuTask">
        <div class="fixed inset-0 z-[10005]" @click="closeMenu" />

        <!-- status -->
        <div v-if="menu.type === 'status'" class="fixed z-[10006] w-52 bg-white dark:bg-[#181818] border border-gray-200 dark:border-[#2a2a2a] rounded-lg shadow-xl py-1 max-h-64 overflow-y-auto" :style="{ top: menu.top + 'px', left: menu.left + 'px' }">
          <p class="px-3 py-1.5 text-[10px] font-semibold text-gray-400 uppercase">Status</p>
          <button
            v-for="s in statuses"
            :key="s.id"
            @click="changeStatus(menuTask, s.id)"
            class="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-white/5 cursor-pointer text-left"
          >
            <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" :style="{ backgroundColor: s.color }" />
            <span class="text-xs text-gray-700 dark:text-zinc-200">{{ s.name }}</span>
            <WikuIcon v-if="menuTask.statusTaskId === s.id" name="check" size="13" class="text-primary ml-auto" />
          </button>
        </div>

        <!-- priority -->
        <div v-else-if="menu.type === 'priority'" class="fixed z-[10006] w-44 bg-white dark:bg-[#181818] border border-gray-200 dark:border-[#2a2a2a] rounded-lg shadow-xl py-1" :style="{ top: menu.top + 'px', left: menu.left + 'px' }">
          <p class="px-3 py-1.5 text-[10px] font-semibold text-gray-400 uppercase">Prioritas</p>
          <button
            v-for="p in priorities"
            :key="p"
            @click="changePriority(menuTask, p)"
            class="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-white/5 cursor-pointer text-left"
          >
            <WikuIcon name="flag" size="13" :class="priorityClass(p)" />
            <span class="text-xs text-gray-700 dark:text-zinc-200">{{ p }}</span>
            <WikuIcon v-if="menuTask.priority === p" name="check" size="13" class="text-primary ml-auto" />
          </button>
        </div>

        <!-- assignee -->
        <div v-else class="fixed z-[10006] w-56 bg-white dark:bg-[#181818] border border-gray-200 dark:border-[#2a2a2a] rounded-lg shadow-xl py-1 max-h-64 overflow-y-auto" :style="{ top: menu.top + 'px', left: menu.left + 'px' }">
          <p class="px-3 py-1.5 text-[10px] font-semibold text-gray-400 uppercase">Penerima</p>
          <button
            v-for="u in technicians"
            :key="u.id"
            @click="toggleAssignee(menuTask, u)"
            class="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-white/5 cursor-pointer text-left"
          >
            <span class="w-6 h-6 rounded-full bg-primary/10 text-primary text-[10px] font-semibold flex items-center justify-center flex-shrink-0">{{ toInisialName(u.name) }}</span>
            <span class="flex-1 text-xs text-gray-700 dark:text-zinc-200 truncate">{{ u.name }}</span>
            <WikuIcon v-if="isAssigned(menuTask, u.id)" name="check" size="13" class="text-primary flex-shrink-0" />
          </button>
          <p v-if="!technicians.length" class="px-3 py-2 text-[11px] text-gray-400">Tidak ada staf</p>
        </div>
      </template>
    </Teleport>
  </div>
</template>

<style>
.wdp-flat > div {
  border-color: transparent !important;
  background: transparent !important;
}
.wdp-flat > div:hover {
  border-color: #e5e7eb !important;
}
.dark .wdp-flat > div:hover {
  border-color: #333 !important;
}
</style>
