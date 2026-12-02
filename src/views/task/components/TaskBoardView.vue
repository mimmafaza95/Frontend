<script setup>
import { ref, computed } from "vue";
import { useTaskStore } from "@/store/modules/task";
import { useToastStore } from "@/stores/toast";
import { useConfirmStore } from "@/stores/confirm";
import { toInisialName, formatDate } from "@/service/Helper";
import WikuIcon from "@/components/WikuIcon.vue";

const props = defineProps({
  tasks: { type: Array, default: () => [] },
  statuses: { type: Array, default: () => [] },
  canCreate: { type: Boolean, default: false },
  canUpdate: { type: Boolean, default: false },
  groupId: { type: [String, Number], default: null },
});
const emit = defineEmits(["open", "refresh", "manage-status"]);

const taskStore = useTaskStore();
const toast = useToastStore();
const confirm = useConfirmStore();

const dragTask = ref(null);
const dropTarget = ref(null);
const addingIn = ref(null);
const newTitle = ref("");
const orphanId = "__none__";

const columns = computed(() => {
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

function isOverdue(task) {
  if (!task.dueDate) return false;
  if (task.status_task?.name === "Selesai") return false;
  return new Date(task.dueDate) < new Date(new Date().toDateString());
}

function priorityClass(p) {
  if (p === "Tinggi") return "text-red-500";
  if (p === "Sedang") return "text-yellow-500";
  if (p === "Rendah") return "text-gray-400";
  return "";
}

function subtaskProgress(task) {
  const total = task?.subtasks?.length || 0;
  if (!total) return null;
  const done = task.subtasks.filter((s) => s.isCompleted).length;
  return { done, total, pct: Math.round((done / total) * 100) };
}

function onDragStart(task) {
  dragTask.value = task;
}

function canDeleteCol(col) {
  if (col.id === orphanId) return false;
  const s = props.statuses.find((x) => x.id === col.id);
  if (!s) return false;
  if (s.name === "Pending" || s.name === "Selesai") return false;
  if (s.userId == null) return false;
  return true;
}

function deleteColumn(col) {
  if (!canDeleteCol(col)) return;
  confirm.show({
    title: "Hapus Status",
    message: `Yakin menghapus status "${col.name}"? Tugas di kolom ini akan dipindah ke Pending.`,
    onAccept: async () => {
      const res = await taskStore.deleteStatus(col.id);
      if (res.success) {
        toast.success("Berhasil", "Status dihapus");
        emit("refresh");
      } else toast.error("Gagal", res.message);
    },
  });
}

async function onDrop(col) {
  dropTarget.value = null;
  const t = dragTask.value;
  dragTask.value = null;
  if (!t || col.id === orphanId || t.statusTaskId === col.id) return;
  const res = await taskStore.updateTask(t.id, { statusTaskId: col.id });
  if (res.success) {
    t.statusTaskId = col.id;
    t.status_task = { id: col.id, name: col.name, color: col.color };
    taskStore.patchTaskLocal(t.id, { statusTaskId: col.id, status_task: t.status_task });
  } else toast.error("Gagal", res.message);
}

function openAdd(col) {
  addingIn.value = col.id;
  newTitle.value = "";
}

async function addCard(col) {
  const title = newTitle.value.trim();
  if (!title) return;
  const payload = { title, taskGroupId: props.groupId };
  if (col.id !== orphanId) payload.statusTaskId = col.id;
  const res = await taskStore.createTask(payload);
  if (res.success) {
    newTitle.value = "";
    addingIn.value = null;
    emit("refresh");
  } else toast.error("Gagal", res.message);
}
</script>

<template>
  <div class="flex gap-3 overflow-x-auto p-2 items-start">
    <div v-if="addingIn" class="fixed inset-0 z-10" @click="addingIn = null" />
    <div
      v-for="col in columns"
      :key="col.id"
      class="min-w-[272px] w-[272px] flex-shrink-0 rounded-xl flex flex-col transition-colors"
      :class="dropTarget === col.id ? 'bg-primary/5 ring-1 ring-primary/30' : 'bg-gray-50 dark:bg-[#111]'"
      @dragover.prevent="col.id !== orphanId && (dropTarget = col.id)"
      @dragleave="dropTarget === col.id && (dropTarget = null)"
      @drop="onDrop(col)"
    >
      <!-- header -->
      <div class="flex items-center gap-1.5 px-2 pt-2 pb-1">
        <button
          class="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold text-white max-w-[170px] cursor-pointer hover:opacity-90 transition-opacity"
          :style="{ backgroundColor: col.color }"
          @click="emit('manage-status')"
        >
          <span class="truncate uppercase">{{ col.name }}</span>
          <WikuIcon name="chevron-down" size="12" class="flex-shrink-0 opacity-80" />
        </button>
        <span class="text-[10px] text-gray-400">{{ col.tasks.length }}</span>
        <div class="ml-auto flex items-center gap-0.5">
          <button
            v-if="canCreate"
            @click="openAdd(col)"
            class="p-1 rounded text-gray-400 hover:text-primary hover:bg-primary/10 cursor-pointer"
            title="Tambah tugas"
          >
            <WikuIcon name="plus" size="14" />
          </button>
          <button
            v-if="canUpdate && canDeleteCol(col)"
            @click="deleteColumn(col)"
            class="p-1 rounded text-gray-400 hover:text-red-500 hover:bg-red-500/10 cursor-pointer"
            title="Hapus status"
          >
            <WikuIcon name="trash-2" size="14" />
          </button>
        </div>
      </div>

      <!-- cards -->
      <div class="flex flex-col gap-2 px-2 pb-2 min-h-[40px] flex-1">
        <div
          v-for="task in col.tasks"
          :key="task.id"
          draggable="true"
          @dragstart="onDragStart(task)"
          @click="emit('open', task)"
          class="bg-white dark:bg-[#181818] rounded-lg shadow-sm border border-gray-100 dark:border-[#2a2a2a] p-2.5 cursor-pointer hover:shadow-md hover:border-primary/40 transition-all"
        >
          <p class="text-xs text-gray-800 dark:text-zinc-200 leading-snug mb-2 line-clamp-2">{{ task.title }}</p>
          <div v-if="subtaskProgress(task)" class="mb-2 flex items-center gap-1.5">
            <WikuIcon name="list-checks" size="11" class="text-gray-400 dark:text-zinc-500 flex-shrink-0" />
            <div class="flex-1 h-1 bg-gray-100 dark:bg-white/10 rounded-full overflow-hidden">
              <div
                class="h-full rounded-full transition-all"
                :class="subtaskProgress(task).pct === 100 ? 'bg-green-500' : 'bg-primary'"
                :style="{ width: subtaskProgress(task).pct + '%' }"
              />
            </div>
            <span class="text-[10px] text-gray-400 dark:text-zinc-500 tabular-nums">{{ subtaskProgress(task).done }}/{{ subtaskProgress(task).total }}</span>
          </div>
          <div class="flex items-center gap-2 flex-wrap">
            <span v-if="task.dueDate" class="inline-flex items-center gap-0.5 text-[10px]" :class="isOverdue(task) ? 'text-red-500' : 'text-gray-400'">
              <WikuIcon name="calendar" size="10" /> {{ formatDate(task.dueDate, "DD MMM") }}
            </span>
            <span v-if="task.priority" class="inline-flex items-center gap-0.5 text-[10px] font-medium" :class="priorityClass(task.priority)">
              <WikuIcon name="flag" size="10" /> {{ task.priority }}
            </span>
            <div class="flex items-center -space-x-1.5 ml-auto">
              <span
                v-for="(a, i) in (task.task_asign_users || []).slice(0, 3)"
                :key="i"
                class="w-5 h-5 rounded-full overflow-hidden bg-primary/10 text-primary border-2 border-white dark:border-[#181818] text-[8px] font-semibold flex items-center justify-center"
                :title="a.user?.name"
              >
                <img v-if="a.user?.imageProfile" :src="a.user.imageProfile" class="w-full h-full object-cover" />
                <template v-else>{{ toInisialName(a.user?.name) }}</template>
              </span>
            </div>
          </div>
        </div>

        <!-- add card inline -->
        <div v-if="addingIn === col.id" class="relative z-20 bg-white dark:bg-[#181818] rounded-lg shadow-sm border border-primary/40 p-2">
          <textarea
            v-model="newTitle"
            autofocus
            rows="1"
            placeholder="Judul tugas..."
            class="w-full bg-transparent border-0 text-xs text-gray-800 dark:text-zinc-200 placeholder-gray-400 outline-none resize-none"
            @keydown.enter.prevent="addCard(col)"
            @keydown.esc="addingIn = null"
          />
          <div class="flex items-center gap-1.5 mt-1">
            <button
              @click="addCard(col)"
              :disabled="!newTitle.trim()"
              class="px-2 py-1 rounded bg-primary text-white text-[10px] font-medium disabled:opacity-40 cursor-pointer"
            >Tambah</button>
            <button @click="addingIn = null" class="p-1 rounded text-gray-400 hover:text-gray-600 dark:hover:text-zinc-300 cursor-pointer">
              <WikuIcon name="x" size="13" />
            </button>
          </div>
        </div>
      </div>

      <!-- add task button -->
      <button
        v-if="canCreate && addingIn !== col.id"
        @click="openAdd(col)"
        class="flex items-center gap-1.5 px-2 py-2 mx-2 mb-2 rounded-md text-[11px] text-gray-500 dark:text-zinc-400 hover:bg-gray-200/60 dark:hover:bg-white/5 hover:text-primary transition-colors cursor-pointer"
      >
        <WikuIcon name="plus" size="13" /> Tambah Tugas
      </button>
    </div>
  </div>
</template>
