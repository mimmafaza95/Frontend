<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from "vue";
import { useTaskStore } from "@/store/modules/task";
import { useToastStore } from "@/stores/toast";
import { useConfirmStore } from "@/stores/confirm";
import { toInisialName } from "@/service/Helper";
import WikuIcon from "@/components/WikuIcon.vue";
import socket from "@/service/Socket";

const props = defineProps({
  taskId: { type: String, default: "" },
  canUpdate: { type: Boolean, default: true },
});

const taskStore = useTaskStore();
const toast = useToastStore();
const confirm = useConfirmStore();

const items = ref([]);
const loading = ref(false);
const newTitle = ref("");
const adding = ref(false);
const editingId = ref(null);
const editingTitle = ref("");
const addInput = ref(null);

function focusAdd() {
  addInput.value?.focus();
}
defineExpose({ focusAdd });

const completedCount = computed(() => items.value.filter((c) => c.isCompleted).length);
const progress = computed(() =>
  items.value.length ? Math.round((completedCount.value / items.value.length) * 100) : 0
);

async function load({ silent = false } = {}) {
  if (!props.taskId) return;
  if (!silent) loading.value = true;
  try {
    const res = await taskStore.fetchChecklists(props.taskId);
    items.value = res.success ? res.data || [] : [];
  } finally {
    if (!silent) loading.value = false;
  }
}

let boundRoom = null;
function onChecklistEvent() {
  load({ silent: true });
}
function bindRoom(id) {
  if (boundRoom) socket.off(`task_checklist_changed_${boundRoom}`, onChecklistEvent);
  boundRoom = id || null;
  if (boundRoom) socket.on(`task_checklist_changed_${boundRoom}`, onChecklistEvent);
}

onMounted(() => {
  load();
  bindRoom(props.taskId);
});
watch(() => props.taskId, (id) => {
  load();
  bindRoom(id);
});
onBeforeUnmount(() => bindRoom(null));

async function addItem() {
  const title = newTitle.value.trim();
  if (!title) return;
  adding.value = true;
  try {
    const res = await taskStore.createChecklist({ taskManagementId: props.taskId, title });
    if (res.success) {
      items.value.push(res.data);
      newTitle.value = "";
    } else {
      toast.error("Gagal", res.message);
    }
  } finally {
    adding.value = false;
  }
}

async function toggle(item) {
  const next = !item.isCompleted;
  item.isCompleted = next;
  const res = await taskStore.updateChecklist(item.id, { isCompleted: next });
  if (!res.success) {
    item.isCompleted = !next;
    toast.error("Gagal", res.message);
  }
}

function startEdit(item) {
  editingId.value = item.id;
  editingTitle.value = item.title;
}

async function saveEdit(item) {
  const title = editingTitle.value.trim();
  if (!title || title === item.title) {
    editingId.value = null;
    return;
  }
  const res = await taskStore.updateChecklist(item.id, { title });
  if (res.success) item.title = title;
  else toast.error("Gagal", res.message);
  editingId.value = null;
  editingTitle.value = "";
}

function cancelEdit() {
  editingId.value = null;
  editingTitle.value = "";
}

function removeItem(item) {
  confirm.show({
    title: "Hapus Item",
    message: `Yakin menghapus "${item.title}"?`,
    onAccept: async () => {
      const res = await taskStore.deleteChecklist(item.id);
      if (res.success) items.value = items.value.filter((c) => c.id !== item.id);
      else toast.error("Gagal", res.message);
    },
  });
}

let dragIndex = null;
function onDragStart(index) {
  dragIndex = index;
}
async function onDrop(index) {
  if (dragIndex === null || dragIndex === index) return;
  const arr = [...items.value];
  const [moved] = arr.splice(dragIndex, 1);
  arr.splice(index, 0, moved);
  items.value = arr;
  dragIndex = null;
  await taskStore.reorderChecklist(arr.map((c, i) => ({ id: c.id, sortOrder: i })));
}
</script>

<template>
  <div class="pt-4 border-t border-gray-100 dark:border-[#2a2a2a]">
    <div class="flex items-center justify-between mb-3">
      <div class="flex items-center gap-2">
        <WikuIcon name="check-square" size="15" class="text-primary" />
        <span class="text-xs font-semibold text-gray-700 dark:text-zinc-200">Checklist</span>
        <span
          class="px-1.5 py-0.5 rounded text-[10px] font-semibold"
          :class="progress === 100 && items.length ? 'bg-green-500 text-white' : 'bg-gray-100 dark:bg-[#222] text-gray-500 dark:text-zinc-400'"
        >{{ completedCount }}/{{ items.length }}</span>
      </div>
    </div>

    <div class="h-1.5 w-full bg-gray-100 dark:bg-[#222] rounded-full overflow-hidden mb-3">
      <div
        class="h-full rounded-full transition-all"
        :class="progress === 100 ? 'bg-green-500' : 'bg-primary'"
        :style="{ width: progress + '%' }"
      />
    </div>

    <div v-if="loading" class="py-3 text-center text-[11px] text-gray-400">Memuat checklist...</div>

    <div v-else class="space-y-1">
      <div
        v-for="(item, i) in items"
        :key="item.id"
        draggable="true"
        @dragstart="onDragStart(i)"
        @dragover.prevent
        @drop="onDrop(i)"
        class="group flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-gray-50 dark:hover:bg-white/5"
      >
        <WikuIcon name="grip-vertical" size="12" class="text-gray-300 dark:text-zinc-600 cursor-move opacity-0 group-hover:opacity-100" />
        <input
          type="checkbox"
          :checked="item.isCompleted"
          :disabled="!canUpdate"
          @change="toggle(item)"
          class="w-3.5 h-3.5 rounded border-gray-300 dark:border-[#555] accent-primary cursor-pointer"
        />
        <template v-if="editingId === item.id">
          <input
            v-model="editingTitle"
            class="flex-1 bg-transparent border-b border-primary text-xs text-gray-700 dark:text-zinc-200 outline-none"
            @keyup.enter="saveEdit(item)"
            @keyup.esc="cancelEdit"
          />
          <button @click="saveEdit(item)" class="p-1 rounded text-green-500 hover:bg-green-500/10 cursor-pointer">
            <WikuIcon name="check" size="12" />
          </button>
        </template>
        <template v-else>
          <span
            class="flex-1 text-xs truncate cursor-pointer"
            :class="item.isCompleted ? 'line-through text-gray-400' : 'text-gray-700 dark:text-zinc-200'"
            @dblclick="canUpdate && startEdit(item)"
          >{{ item.title }}</span>
          <span
            v-if="item.assignedUser"
            class="w-5 h-5 rounded-full bg-primary/10 text-primary text-[9px] font-semibold flex items-center justify-center flex-shrink-0"
            :title="item.assignedUser.name"
          >{{ toInisialName(item.assignedUser.name) }}</span>
          <div v-if="canUpdate" class="flex items-center gap-0.5 opacity-0 group-hover:opacity-100">
            <button @click="startEdit(item)" class="p-1 rounded text-gray-400 hover:text-primary hover:bg-primary/10 cursor-pointer">
              <WikuIcon name="pencil" size="11" />
            </button>
            <button @click="removeItem(item)" class="p-1 rounded text-gray-400 hover:text-red-500 hover:bg-red-500/10 cursor-pointer">
              <WikuIcon name="trash-2" size="11" />
            </button>
          </div>
        </template>
      </div>
    </div>

    <div v-if="canUpdate" class="flex items-center gap-2 mt-3 pt-3 border-t border-gray-100 dark:border-[#2a2a2a]">
      <input
        ref="addInput"
        v-model="newTitle"
        placeholder="Tambah item checklist..."
        class="flex-1 bg-transparent border-0 text-xs text-gray-700 dark:text-zinc-200 placeholder-gray-400 outline-none"
        @keyup.enter="addItem"
      />
      <button
        @click="addItem"
        :disabled="!newTitle.trim() || adding"
        class="p-1 rounded text-primary hover:bg-primary/10 cursor-pointer disabled:opacity-40"
      >
        <WikuIcon name="plus" size="14" />
      </button>
    </div>
  </div>
</template>
