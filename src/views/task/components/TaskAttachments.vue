<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from "vue";
import { useTaskStore } from "@/store/modules/task";
import { useToastStore } from "@/stores/toast";
import { useConfirmStore } from "@/stores/confirm";
import { formatDate } from "@/service/Helper";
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
const uploading = ref(false);
const fileInput = ref(null);

async function load() {
  if (!props.taskId) return;
  loading.value = true;
  try {
    const res = await taskStore.fetchAttachments(props.taskId, "task");
    items.value = res.success ? res.data || [] : [];
  } finally {
    loading.value = false;
  }
}

function onRealtime() {
  load();
}

let boundRoom = null;
function bindRoom(id) {
  if (boundRoom) {
    socket.off(`task_attachment_created_${boundRoom}`, onRealtime);
    socket.off(`task_attachment_deleted_${boundRoom}`, onRealtime);
  }
  boundRoom = id || null;
  if (!boundRoom) return;
  socket.on(`task_attachment_created_${boundRoom}`, onRealtime);
  socket.on(`task_attachment_deleted_${boundRoom}`, onRealtime);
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

function pick() {
  fileInput.value?.click();
}

async function onFileChange(e) {
  const files = Array.from(e.target.files || []);
  e.target.value = "";
  if (!files.length) return;
  uploading.value = true;
  let ok = 0;
  try {
    for (const file of files) {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("taskManagementId", props.taskId);
      const res = await taskStore.uploadAttachment(fd);
      if (res.success) ok++;
      else toast.error("Gagal", res.message || "Gagal mengunggah file");
    }
    await load();
    if (ok) toast.success("Berhasil", "Lampiran diunggah");
  } catch (err) {
    toast.error("Gagal", "Tidak dapat mengunggah file");
  } finally {
    uploading.value = false;
  }
}

function isImage(a) {
  return (a.fileType || "").startsWith("image/");
}

function isPdf(a) {
  return a.fileType === "application/pdf" || (a.fileName || "").toLowerCase().endsWith(".pdf");
}

const preview = ref(null);
function openPreview(a) {
  preview.value = {
    url: a.fileUrl,
    name: a.fileName,
    type: isImage(a) ? "image" : isPdf(a) ? "pdf" : "file",
  };
}

function removeAttachment(a) {
  confirm.show({
    title: "Hapus Lampiran",
    message: `Yakin menghapus "${a.fileName}"?`,
    onAccept: async () => {
      const res = await taskStore.deleteAttachment(a.id);
      if (res.success) items.value = items.value.filter((x) => x.id !== a.id);
      else toast.error("Gagal", res.message);
    },
  });
}

function formatSize(bytes) {
  if (!bytes) return "";
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / 1024 / 1024).toFixed(1) + " MB";
}
</script>

<template>
  <div class="pt-4 border-t border-gray-100 dark:border-[#2a2a2a]">
    <div class="flex items-center justify-between mb-3">
      <div class="flex items-center gap-2">
        <WikuIcon name="paperclip" size="15" class="text-primary" />
        <span class="text-xs font-semibold text-gray-700 dark:text-zinc-200">Lampiran</span>
        <span v-if="items.length" class="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-primary/10 text-primary">{{ items.length }}</span>
      </div>
      <button
        @click="pick"
        :disabled="uploading"
        class="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-gray-200 dark:border-[#2a2a2a] text-[10px] text-gray-600 dark:text-zinc-300 hover:text-primary hover:border-primary/40 hover:bg-primary/5 transition-colors cursor-pointer bg-white dark:bg-[#181818] disabled:opacity-50"
      >
        <WikuIcon :name="uploading ? 'loader-2' : 'upload'" size="12" :class="uploading ? 'animate-spin' : ''" />
        Unggah
      </button>
      <input ref="fileInput" type="file" multiple class="hidden" @change="onFileChange" />
    </div>

    <div v-if="loading" class="py-3 text-center text-[11px] text-gray-400">Memuat lampiran...</div>

    <div v-else-if="items.length" class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
      <div
        v-for="a in items"
        :key="a.id"
        class="group relative border border-gray-100 dark:border-[#2a2a2a] rounded-lg p-2 hover:border-primary/30 transition-colors"
      >
        <button
          type="button"
          class="block w-full aspect-square rounded-md overflow-hidden bg-gray-100 dark:bg-[#222] mb-1.5 cursor-zoom-in"
          @click="openPreview(a)"
        >
          <img v-if="isImage(a)" :src="a.previewUrl || a.fileUrl" class="w-full h-full object-cover" />
          <div v-else class="w-full h-full flex items-center justify-center">
            <WikuIcon name="file-text" size="24" class="text-gray-400" />
          </div>
        </button>
        <p class="text-[10px] text-gray-600 dark:text-zinc-300 line-clamp-2 break-all leading-snug">{{ a.fileName }}</p>
        <button
          v-if="canUpdate"
          @click="removeAttachment(a)"
          class="absolute top-1 right-1 w-5 h-5 rounded-full bg-gray-700/80 dark:bg-zinc-600 text-white flex items-center justify-center cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity"
          title="Hapus"
        >
          <WikuIcon name="x" size="11" />
        </button>
      </div>
    </div>

    <div
      v-else
      class="py-6 text-center border border-dashed border-gray-200 dark:border-[#2a2a2a] rounded-lg"
    >
      <WikuIcon name="upload-cloud" size="20" class="mx-auto text-gray-300 mb-1" />
      <p class="text-[11px] text-gray-400">Belum ada lampiran</p>
    </div>

    <Teleport to="body">
      <div v-if="preview" class="fixed inset-0 z-[10020] flex items-center justify-center p-4">
        <div class="fixed inset-0 bg-black/80" @click="preview = null" />
        <div class="relative flex flex-col items-center max-w-[92vw] max-h-[92vh]">
          <button
            @click="preview = null"
            class="absolute -top-9 right-0 p-1 rounded text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <WikuIcon name="x" size="20" />
          </button>
          <template v-if="preview.type === 'image'">
            <img :src="preview.url" class="max-w-[92vw] max-h-[84vh] rounded-lg object-contain shadow-2xl" />
            <p class="mt-2 text-xs text-white/80 truncate max-w-[80vw]">{{ preview.name }}</p>
          </template>
          <template v-else-if="preview.type === 'pdf'">
            <iframe :src="preview.url" class="w-[90vw] h-[84vh] max-w-[90vw] rounded-lg bg-white shadow-2xl" />
            <div class="mt-2 flex items-center gap-3">
              <p class="text-xs text-white/80 truncate max-w-[60vw]">{{ preview.name }}</p>
              <a :href="preview.url" download class="text-xs text-white/80 hover:text-white underline flex-shrink-0">Unduh</a>
            </div>
          </template>
          <div v-else class="bg-white dark:bg-[#181818] rounded-xl p-6 flex flex-col items-center gap-3 min-w-[260px] max-w-[92vw]">
            <WikuIcon name="file-text" size="40" class="text-gray-400" />
            <p class="text-sm text-gray-700 dark:text-zinc-200 text-center break-all">{{ preview.name }}</p>
            <p class="text-[11px] text-gray-400">Preview tidak tersedia untuk jenis file ini</p>
            <div class="flex gap-2">
              <a :href="preview.url" target="_blank" class="px-3 py-1.5 rounded-md bg-primary text-white text-xs hover:bg-primary-hover">Buka</a>
              <a :href="preview.url" download class="px-3 py-1.5 rounded-md border border-gray-200 dark:border-[#2a2a2a] text-xs text-gray-600 dark:text-zinc-300 hover:border-primary">Unduh</a>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
