<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from "vue";
import { useLiveChatStore } from "@/store/modules/livechat";
import { useToastStore } from "@/stores/toast";
import { toInisialName, formatDate } from "@/service/Helper";
import ApiService from "@/service/ApiService";
import socket from "@/service/Socket";
import WikuIcon from "@/components/WikuIcon.vue";

const store = useLiveChatStore();
const toast = useToastStore();

const vendorCode = ref("");

const helpLink = computed(() => {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}/help/${vendorCode.value || ""}`;
});

function copyHelpLink() {
  navigator.clipboard.writeText(helpLink.value).then(() => {
    toast.success("Berhasil", "Link Pusat Bantuan disalin");
  });
}

function stripHtml(html) {
  return (html || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").trim();
}

async function fetchVendorCode() {
  try {
    const res = await ApiService.get("isp/profile/vendor_code");
    if (res.data?.success) vendorCode.value = res.data.data?.vendorCode || "";
  } catch {
    /* ignore */
  }
}

let boundRoom = null;
function bindRoom(taskId) {
  if (boundRoom) socket.off(`vendor_task_message_${boundRoom}`, onNewMessage);
  boundRoom = taskId || null;
  if (boundRoom) socket.on(`vendor_task_message_${boundRoom}`, onNewMessage);
}
function onNewMessage() {
  if (selectedTaskId.value) {
    store.fetchTaskMessages(selectedTaskId.value);
    store.fetchTaskConversations();
  }
}

let pollTimer = null;
function startPoll() {
  stopPoll();
  pollTimer = setInterval(() => store.fetchTaskConversations(), 8000);
}
function stopPoll() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

onMounted(() => {
  fetchVendorCode();
  store.fetchTaskConversations();
  startPoll();
});

onBeforeUnmount(() => {
  stopPoll();
  bindRoom(null);
});

const search = ref("");
const selectedTaskId = ref(null);
const draft = ref("");
const sending = ref(false);
const messagesBox = ref(null);

async function selectTask(task) {
  selectedTaskId.value = task.id;
  bindRoom(task.id);
  await store.fetchTaskMessages(task.id);
  store.fetchTaskConversations();
}

async function send() {
  const text = draft.value.trim();
  if (!text || !selectedTaskId.value) return;
  sending.value = true;
  try {
    const res = await store.sendTaskMessage(selectedTaskId.value, text);
    if (res.success) {
      draft.value = "";
      await store.fetchTaskMessages(selectedTaskId.value);
      scrollBottom();
    } else {
      toast.error("Gagal", res.message);
    }
  } finally {
    sending.value = false;
  }
}

function scrollBottom() {
  setTimeout(() => {
    if (messagesBox.value) messagesBox.value.scrollTop = messagesBox.value.scrollHeight;
  }, 50);
}
</script>

<template>
  <div class="flex gap-3 h-[calc(100vh-210px)] min-h-[420px]">
    <!-- List -->
    <div class="w-full md:w-72 flex-shrink-0 border border-gray-200 dark:border-[#2a2a2a] rounded-xl bg-white dark:bg-[#151515] flex flex-col overflow-hidden" :class="selectedTaskId ? 'hidden md:flex' : 'flex'">
      <div class="p-2.5 border-b border-gray-100 dark:border-[#2a2a2a]">
        <div class="relative">
          <WikuIcon name="search" size="13" class="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input v-model="search" placeholder="Cari keluhan..." class="w-full bg-gray-50 dark:bg-[#111] border border-gray-200 dark:border-[#2a2a2a] rounded-lg pl-8 pr-3 py-1.5 text-xs text-gray-700 dark:text-zinc-200 outline-none focus:border-primary" />
        </div>
      </div>
      <div class="flex-1 overflow-y-auto">
        <div v-if="store.loadingTasks && !store.taskConversations.length" class="p-4 text-center text-[11px] text-gray-400">Memuat...</div>
        <div v-else-if="!store.taskConversations.length" class="p-6 text-center text-[11px] text-gray-400">Belum ada keluhan</div>
        <button
          v-for="t in store.taskConversations"
          :key="t.id"
          @click="selectTask(t)"
          class="w-full flex items-start gap-2.5 px-3 py-2.5 text-left border-b border-gray-50 dark:border-[#1e1e1e] hover:bg-gray-50 dark:hover:bg-white/5 transition-colors cursor-pointer"
          :class="selectedTaskId === t.id ? 'bg-primary/5' : ''"
        >
          <span class="w-8 h-8 rounded-full bg-primary/10 text-primary text-[10px] font-semibold flex items-center justify-center flex-shrink-0">
            {{ toInisialName(t.member?.user?.name || t.title) }} 
          </span>
         
          <span class="flex-1 min-w-0">
            <span class="flex items-center gap-1.5">
              <span class="text-xs font-semibold text-gray-800 dark:text-zinc-200 truncate">{{ t.member?.user?.name || "Pelanggan" }}</span>  
              <span v-if="t.unreadCount" class="ml-auto w-4 h-4 rounded-full bg-primary text-white text-[9px] font-bold flex items-center justify-center flex-shrink-0">{{ t.unreadCount }}</span>
            </span>
            <div class="text-[8px] text-gray-400">( {{  t.member?.vendor?.vendor_mikrotik?.name }}) </div>
            <span class="block text-[12px] text-gray-500 dark:text-zinc-400 truncate">{{ stripHtml(t.latestMessage?.message) || t.title }}</span>
          </span>
        </button>
      </div>
    </div>

    <!-- Thread -->
    <div class="flex-1 min-w-0 flex flex-col gap-3" :class="selectedTaskId ? 'flex' : 'hidden md:flex'">
      <div class="p-3 rounded-xl bg-primary/5 border border-primary/15">
        <div class="flex items-center justify-between mb-2">
          <p class="text-[11px] font-medium text-gray-600 dark:text-zinc-300">Link Pusat Bantuan</p>
          <button @click="copyHelpLink" class="inline-flex items-center gap-1 px-2 py-1 rounded bg-primary text-white text-[10px] font-medium hover:bg-primary-hover cursor-pointer">Salin</button>
        </div>
        <input :value="helpLink" readonly class="w-full bg-white dark:bg-[#111] border border-gray-200 dark:border-[#2a2a2a] rounded px-2 py-1 text-[11px] text-gray-500 dark:text-zinc-400 outline-none" />
      </div>

      <div class="flex-1 min-w-0 border border-gray-200 dark:border-[#2a2a2a] rounded-xl bg-white dark:bg-[#151515] flex flex-col overflow-hidden">
      <template v-if="selectedTaskId">
        <div class="flex items-center gap-2 px-3 py-2.5 border-b border-gray-100 dark:border-[#2a2a2a]">
          <button @click="selectedTaskId = null" class="md:hidden p-1 rounded text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5 cursor-pointer"><WikuIcon name="chevron-left" size="16" /></button>
          <span class="w-7 h-7 rounded-full bg-primary/10 text-primary text-[10px] font-semibold flex items-center justify-center">{{ toInisialName(store.activeTask?.member?.user?.name || store.activeTask?.title) }}</span>
          <div class="min-w-0">
            <p class="text-xs font-semibold text-gray-800 dark:text-zinc-200 truncate">{{ store.activeTask?.member?.user?.name || "Pelanggan" }}</p>
            <p class="text-[10px] text-gray-400 truncate">{{ store.activeTask?.title }}</p>
          </div>
        </div>

        <div ref="messagesBox" class="flex-1 overflow-y-auto px-3 py-3 space-y-2 bg-gray-50/50 dark:bg-[#111]/50">
          <div v-if="!store.taskMessages.length" class="text-center text-[11px] text-gray-400 py-8">Belum ada pesan</div>
          <div v-for="m in store.taskMessages" :key="m.id" class="flex" :class="m.user?.role === 'member' ? 'justify-start' : 'justify-end'">
            <div class="max-w-[75%] px-3 py-2 rounded-xl text-xs" :class="m.user?.role === 'member' ? 'bg-white dark:bg-[#181818] border border-gray-100 dark:border-[#2a2a2a] text-gray-700 dark:text-zinc-200' : 'bg-primary text-white'">
              <p v-if="m.user?.role === 'member'" class="text-[10px] font-semibold mb-0.5">{{ m.user?.name }}</p>
              <p class="break-words" v-html="m.message" />
              <p class="text-[9px] mt-1 opacity-70 text-right">{{ m.createdAt ? formatDate(m.createdAt, "HH:mm") : "" }}</p>
            </div>
          </div>
        </div>

        <div class="p-2.5 border-t border-gray-100 dark:border-[#2a2a2a] flex items-center gap-2">
          <input v-model="draft" placeholder="Tulis balasan..." @keyup.enter="send"
            class="flex-1 bg-gray-50 dark:bg-[#111] border border-gray-200 dark:border-[#2a2a2a] rounded-lg px-3 py-2 text-xs text-gray-700 dark:text-zinc-200 outline-none focus:border-primary" />
          <button @click="send" :disabled="!draft.trim() || sending" class="p-2 rounded-lg bg-primary text-white hover:bg-primary-hover disabled:opacity-40 cursor-pointer"><WikuIcon name="send" size="14" /></button>
        </div>
      </template>
      <div v-else class="flex-1 flex flex-col items-center justify-center text-gray-300 dark:text-zinc-600">
        <WikuIcon name="message-circle" size="32" class="mb-2" />
        <p class="text-xs">Pilih keluhan untuk melihat percakapan</p>
      </div>
      </div>
    </div>
  </div>
</template>
