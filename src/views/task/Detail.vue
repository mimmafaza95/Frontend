<script setup>
import { ref, computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useTaskStore } from "@/store/modules/task";
import TaskDetailDialog from "./components/TaskDetailDialog.vue";

const route = useRoute();
const router = useRouter();
const taskStore = useTaskStore();

const visible = ref(true);
const taskId = computed(() => route.params.id);

function refreshList() {
  if (taskStore.selectedGroupId) {
    taskStore.fetchTasks(taskStore.selectedGroupId, {}, { silent: true });
  }
}

function close() {
  visible.value = false;
  if (taskStore.selectedGroupId) {
    taskStore.fetchTasks(taskStore.selectedGroupId, {}, { silent: true });
  }
  router.push({ name: "task_index" });
}
</script>

<template>
  <TaskDetailDialog :visible="visible" :task-id="taskId" @update:visible="close" @changed="refreshList" />
</template>
