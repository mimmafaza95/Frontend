<script setup>
import { ref, watch, onBeforeUnmount } from "vue";
import { useTaskStore } from "@/store/modules/task";
import { useToastStore } from "@/stores/toast";
import WikuIcon from "@/components/WikuIcon.vue";
import TaskSummary from "./TaskSummary.vue";
import TaskActivity from "./TaskActivity.vue";
import socket from "@/service/Socket";

const props = defineProps({
  visible: { type: Boolean, default: false },
  taskId: { type: String, default: "" },
});
const emit = defineEmits(["update:visible", "changed"]);

const taskStore = useTaskStore();
const toast = useToastStore();

const detail = ref(null);
const loading = ref(false);
const mobileTab = ref("detail");

async function load() {
  if (!props.taskId) return;
  loading.value = true;
  try {
    const res = await taskStore.fetchTaskDetail(props.taskId);
    if (res.success) {
      detail.value = res.data;
      taskStore.markAsRead(props.taskId);
      bindRoom(detail.value?.taskGroupId);
    } else {
      toast.error("Gagal", res.message);
    }
  } finally {
    loading.value = false;
  }
}

// realtime: perubahan tugas dari klien lain (status, prioritas, assignee, dll)
let boundRoom = null;
function onTaskUpdated() {
  if (props.visible && props.taskId) load();
}
function bindRoom(groupId) {
  if (boundRoom) socket.off(`task_updated_${boundRoom}`, onTaskUpdated);
  boundRoom = groupId || null;
  if (boundRoom) socket.on(`task_updated_${boundRoom}`, onTaskUpdated);
}
onBeforeUnmount(() => bindRoom(null));

watch(
  () => [props.visible, props.taskId],
  ([v]) => {
    if (v && props.taskId) {
      mobileTab.value = "detail";
      detail.value = null;
      load();
    }
  },
  { immediate: true }
);

function close() {
  emit("update:visible", false);
}

function onChanged() {
  emit("changed");
  load();
}
</script>

<template>
  <Teleport to="body">
    <div v-if="visible" class="fixed inset-0 z-[9995] flex items-center justify-center p-0 sm:p-4">
      <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" @click="close" />
      <div
        class="relative bg-white dark:bg-[#181818] w-full sm:rounded-xl shadow-xl border border-gray-200 dark:border-[#2a2a2a] flex flex-col h-full sm:h-[95vh] sm:max-w-[95vw] xl:max-w-[1600px] overflow-hidden"
      >
        <!-- Header -->
        <div class="flex items-center gap-2 px-4 py-2.5 border-b border-gray-100 dark:border-[#2a2a2a] flex-shrink-0">
          <WikuIcon name="square-check" size="16" class="text-primary" />
          <span class="text-sm font-semibold text-gray-800 dark:text-zinc-200 truncate">Detail Tugas</span>
          <button
            @click="close"
            class="ml-auto p-1 rounded text-gray-400 hover:text-gray-600 dark:hover:text-zinc-300 hover:bg-gray-100 dark:hover:bg-white/5 cursor-pointer"
          >
            <WikuIcon name="x" size="18" />
          </button>
        </div>

        <!-- Mobile tabs -->
        <div class="sm:hidden flex border-b border-gray-100 dark:border-[#2a2a2a] flex-shrink-0">
          <button
            @click="mobileTab = 'detail'"
            class="flex-1 py-2.5 text-xs font-medium transition-colors cursor-pointer"
            :class="mobileTab === 'detail' ? 'text-primary border-b-2 border-primary' : 'text-gray-400'"
          >Detail</button>
          <button
            @click="mobileTab = 'activity'"
            class="flex-1 py-2.5 text-xs font-medium transition-colors cursor-pointer"
            :class="mobileTab === 'activity' ? 'text-primary border-b-2 border-primary' : 'text-gray-400'"
          >Aktivitas</button>
        </div>

        <!-- Body -->
        <div v-if="loading && !detail" class="flex-1 flex items-center justify-center text-xs text-gray-400">Memuat tugas...</div>

        <div v-else-if="detail" class="flex-1 flex min-h-0">
          <div
            class="flex-1 min-w-0 overflow-y-auto"
            :class="mobileTab === 'detail' ? 'block' : 'hidden sm:block'"
          >
            <TaskSummary :task="detail" @updated="onChanged" @refresh-list="emit('changed')" />
          </div>
          <div
            class="w-full sm:w-[360px] lg:w-[480px] xl:w-[560px] flex-shrink-0 border-l border-gray-100 dark:border-[#2a2a2a]"
            :class="mobileTab === 'activity' ? 'block' : 'hidden sm:block'"
          >
            <TaskActivity :task-id="detail.id" :created-at="detail.createdAt" :has-chat="!!detail.memberId" />
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
