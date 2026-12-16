<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useLiveChatStore } from "@/store/modules/livechat";
import { useWhatsappStore } from "@/store/modules/whatsapp";
import { useToastStore } from "@/stores/toast";
import { toInisialName, formatDate } from "@/service/Helper";
import ApiService from "@/service/ApiService";
import socket from "@/service/Socket";
import AppIcon from "@/components/AppIcon.vue";

const store = useLiveChatStore();
const waStore = useWhatsappStore();
const toast = useToastStore();
const route = useRoute();
const router = useRouter();

const search = ref("");
const selectedPhone = ref(null);
const selectedDeviceId = ref(null);
const draft = ref("");
const sending = ref(false);
const messagesBox = ref(null);
const vendorCode = ref("");

async function fetchVendorCode() {
  try {
    const res = await ApiService.get("isp/profile/vendor_code");
    if (res.data?.success) vendorCode.value = res.data.data?.vendorCode || "";
  } catch {
    /* ignore */
  }
}

function onStatusUpdate(payload) {
  if (!payload?.messageId) return;
  const msg = store.waMessages.find((m) => m.messageId === payload.messageId);
  if (msg && msg.status !== payload.status) msg.status = payload.status;
}

function bindStatusEvent() {
  socket.off("whatsapp:status-update", onStatusUpdate);
  if (vendorCode.value) socket.off(`whatsapp:status-update:${vendorCode.value}`, onStatusUpdate);
  socket.on("whatsapp:status-update", onStatusUpdate);
  if (vendorCode.value) socket.on(`whatsapp:status-update:${vendorCode.value}`, onStatusUpdate);
}

function unbindStatusEvent() {
  socket.off("whatsapp:status-update", onStatusUpdate);
  if (vendorCode.value) socket.off(`whatsapp:status-update:${vendorCode.value}`, onStatusUpdate);
}

const filterDeviceId = computed(() => route.query.deviceId || null);

const deviceOptions = computed(() =>
  (waStore.list || [])
    .filter((d) => d.deviceType === "waba_official")
    .map((d) => ({
      label: d.number ? `${d.name} (${d.number})` : d.name,
      value: d.id,
    }))
);

function onDeviceChange(v) {
  const q = { ...route.query };
  if (v == null || v === "") delete q.deviceId;
  else q.deviceId = v;
  router.replace({ query: q });
}

function normalizePhone(phone) {
  if (!phone) return "";
  let p = String(phone).replace(/[^\d+]/g, "");
  if (p.startsWith("+")) p = p.slice(1);
  if (p.startsWith("0")) p = "62" + p.slice(1);
  else if (!p.startsWith("62") && p.startsWith("8")) p = "62" + p;
  return p;
}

function stripHtml(html) {
  return (html || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

function mediaOf(m) {
  if (!m?.rawResponse) return null;
  try {
    const raw = typeof m.rawResponse === "string" ? JSON.parse(m.rawResponse) : m.rawResponse;
    return raw?.storedUrl || raw?.mediaUrl || null;
  } catch {
    return null;
  }
}

function hasCaption(m) {
  const t = (m.message || "").trim();
  return t && !["[Gambar]", "[Image]", "[Video]", "[Dokumen]", "[Media]"].includes(t);
}

const mediaPreview = ref(null);
function openMedia(url) {
  mediaPreview.value = url;
}

let boundPhone = null;
function bindRoom(phone) {
  if (boundPhone) {
    socket.off(`live_chat_whatsapp_${boundPhone}`, onNewMessage);
    socket.off(`live_chat_whatsapp_incoming_${boundPhone}`, onNewMessage);
  }
  const np = normalizePhone(phone);
  boundPhone = np || null;
  if (boundPhone) {
    socket.on(`live_chat_whatsapp_${boundPhone}`, onNewMessage);
    socket.on(`live_chat_whatsapp_incoming_${boundPhone}`, onNewMessage);
  }
}
function loadConvs() {
  const params = {};
  if (filterDeviceId.value) params.deviceId = filterDeviceId.value;
  return store.fetchWhatsAppConversations(params);
}

watch(filterDeviceId, () => {
  selectedPhone.value = null;
  selectedDeviceId.value = null;
  store.waMessages = [];
  loadConvs();
});

function onNewMessage() {
  if (selectedPhone.value) {
    store.fetchWhatsAppMessages(selectedPhone.value);
    loadConvs();
  }
}

let pollTimer = null;
function startPoll() {
  stopPoll();
  pollTimer = setInterval(() => {
    loadConvs();
    if (selectedPhone.value) store.fetchWhatsAppMessages(selectedPhone.value);
  }, 5000);
}
function stopPoll() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

onMounted(async () => {
  await Promise.all([waStore.fetchList(true), fetchVendorCode()]);
  bindStatusEvent();
  if (!filterDeviceId.value && deviceOptions.value.length) {
    onDeviceChange(deviceOptions.value[0].value);
  } else {
    loadConvs();
  }
  startPoll();
});

onBeforeUnmount(() => {
  stopPoll();
  bindRoom(null);
  unbindStatusEvent();
});

async function selectConv(conv) {
  selectedPhone.value = conv.phoneNumber;
  selectedDeviceId.value = conv.device?.id || null;
  bindRoom(conv.phoneNumber);
  await store.fetchWhatsAppMessages(conv.phoneNumber);
  scrollBottom();
  loadConvs();
}

async function send() {
  const text = draft.value.trim();
  if (!text || !selectedPhone.value) return;
  sending.value = true;
  try {
    const res = await store.sendWhatsApp(selectedPhone.value, text, selectedDeviceId.value);
    if (res.success) {
      draft.value = "";
      await store.fetchWhatsAppMessages(selectedPhone.value);
      loadConvs();
      scrollBottom();
    } else {
      toast.error("Gagal", res.message);
    }
  } catch (err) {
    toast.error("Gagal", err.response?.data?.message || "Tidak dapat mengirim pesan");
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
    <div class="w-full md:w-72 flex-shrink-0 border border-gray-200 dark:border-[#2a2a2a] rounded-xl bg-white dark:bg-[#151515] flex flex-col overflow-hidden" :class="selectedPhone ? 'hidden md:flex' : 'flex'">
      <div class="p-2.5 border-b border-gray-100 dark:border-[#2a2a2a] space-y-2">
        <WSelect
          :model-value="filterDeviceId ? Number(filterDeviceId) : null"
          :options="deviceOptions"
          option-label="label"
          option-value="value"
          placeholder="Semua Device"
          clearable
          searchable
          @update:model-value="onDeviceChange"
        />
        <div class="relative">
          <AppIcon name="search" size="13" class="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input v-model="search" placeholder="Cari nomor..." class="w-full bg-gray-50 dark:bg-[#111] border border-gray-200 dark:border-[#2a2a2a] rounded-lg pl-8 pr-3 py-1.5 text-xs text-gray-700 dark:text-zinc-200 outline-none focus:border-primary" />
        </div>
      </div>
      <div class="flex-1 overflow-y-auto">
        <div v-if="store.loadingWa && !store.waConversations.length" class="p-4 text-center text-[11px] text-gray-400">Memuat...</div>
        <div v-else-if="!store.waConversations.length" class="p-6 text-center text-[11px] text-gray-400">Belum ada percakapan WhatsApp</div>
        <button
          v-for="c in store.waConversations"
          :key="c.phoneNumber"
          @click="selectConv(c)"
          class="w-full flex items-start gap-2.5 px-3 py-2.5 text-left border-b border-gray-50 dark:border-[#1e1e1e] hover:bg-gray-50 dark:hover:bg-white/5 transition-colors cursor-pointer"
          :class="selectedPhone === c.phoneNumber ? 'bg-primary/5' : ''"
        >
          <span class="w-8 h-8 rounded-full bg-green-500/10 text-green-600 text-[10px] font-semibold flex items-center justify-center flex-shrink-0">
            {{ toInisialName(c.member?.name || c.phoneDisplay) }}
          </span>
          <span class="flex-1 min-w-0">
            <span class="flex items-center gap-1.5">
              <span class="text-xs font-semibold text-gray-800 dark:text-zinc-200 truncate">{{ c.member?.name || c.phoneDisplay }}</span>
              <span v-if="c.unreadCount" class="ml-auto w-4 h-4 rounded-full bg-green-500 text-white text-[9px] font-bold flex items-center justify-center flex-shrink-0">{{ c.unreadCount }}</span>
            </span>
            <span class="block text-[11px] text-gray-500 dark:text-zinc-400 truncate">{{ stripHtml(c.lastMessage) }}</span>
          </span>
        </button>
      </div>
    </div>

    <!-- Thread -->
    <div class="flex-1 min-w-0 border border-gray-200 dark:border-[#2a2a2a] rounded-xl bg-white dark:bg-[#151515] flex flex-col overflow-hidden" :class="selectedPhone ? 'flex' : 'hidden md:flex'">
      <template v-if="selectedPhone">
        <div class="flex items-center gap-2 px-3 py-2.5 border-b border-gray-100 dark:border-[#2a2a2a]">
          <button @click="selectedPhone = null" class="md:hidden p-1 rounded text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5 cursor-pointer"><AppIcon name="chevron-left" size="16" /></button>
          <span class="w-7 h-7 rounded-full bg-green-500/10 text-green-600 text-[10px] font-semibold flex items-center justify-center">{{ toInisialName(store.activeWaInfo?.member?.name || store.activeWaInfo?.phoneDisplay) }}</span>
          <div class="min-w-0">
            <p class="text-xs font-semibold text-gray-800 dark:text-zinc-200 truncate">{{ store.activeWaInfo?.member?.name || store.activeWaInfo?.phoneDisplay }}</p>
            <p class="text-[10px] text-gray-400 truncate">{{ store.activeWaInfo?.phoneDisplay }}</p>
          </div>
        </div>

        <div ref="messagesBox" class="flex-1 overflow-y-auto px-3 py-3 space-y-2 bg-[#efeae2] dark:bg-[#111]">
          <div v-if="!store.waMessages.length" class="text-center text-[11px] text-gray-400 py-8">Belum ada pesan</div>
          <div v-for="m in store.waMessages" :key="m.id" class="flex" :class="m.isIncoming ? 'justify-start' : 'justify-end'">
            <div class="max-w-[75%] px-3 py-2 rounded-xl text-xs shadow-sm" :class="m.isIncoming ? 'bg-white dark:bg-[#1e1e1e] text-gray-700 dark:text-zinc-200' : 'bg-[#d9fdd3] dark:bg-[#005c4b] text-gray-800 dark:text-zinc-100'">
              <template v-if="m.type === 'image' && mediaOf(m)">
                <img
                  :src="mediaOf(m)"
                  alt="Gambar"
                  loading="lazy"
                  class="rounded-lg max-w-[220px] w-full max-h-[220px] object-cover cursor-zoom-in bg-gray-100 dark:bg-[#222]"
                  @click="openMedia(mediaOf(m))"
                />
                <p v-if="hasCaption(m)" class="mt-1.5 break-words whitespace-pre-wrap">{{ m.message }}</p>
              </template>
              <p v-else-if="m.type === 'image'" class="text-[10px] text-gray-500">📷 Gambar</p>
              <p v-else class="break-words whitespace-pre-wrap">{{ m.message }}</p>
              <div class="flex items-center justify-end gap-1 mt-1">
                <p class="text-[9px] opacity-60 leading-none">{{ m.createdAt ? formatDate(m.createdAt, "HH:mm") : "" }}</p>
                <span v-if="!m.isIncoming" class="inline-flex items-center leading-none">
                  <AppIcon v-if="m.status === 'failed'" name="circle-alert" size="11" class="text-red-500" />
                  <AppIcon v-else-if="m.status === 'read'" name="check-check" size="13" class="text-[#53bdeb]" />
                  <AppIcon v-else-if="m.status === 'delivered'" name="check-check" size="13" class="opacity-60" />
                  <AppIcon v-else name="check" size="13" class="opacity-60" />
                </span>
              </div>
            </div>
          </div>
        </div>

        <div class="p-2.5 border-t border-gray-100 dark:border-[#2a2a2a] flex items-center gap-2">
          <input v-model="draft" placeholder="Tulis pesan..." @keyup.enter="send"
            class="flex-1 bg-gray-50 dark:bg-[#111] border border-gray-200 dark:border-[#2a2a2a] rounded-lg px-3 py-2 text-xs text-gray-700 dark:text-zinc-200 outline-none focus:border-primary" />
          <button @click="send" :disabled="!draft.trim() || sending" class="p-2 rounded-lg bg-green-500 text-white hover:bg-green-600 disabled:opacity-40 cursor-pointer"><AppIcon name="send" size="14" /></button>
        </div>
      </template>
      <div v-else class="flex-1 flex flex-col items-center justify-center text-gray-300 dark:text-zinc-600">
        <AppIcon name="message-circle" size="32" class="mb-2" />
        <p class="text-xs">Pilih percakapan WhatsApp</p>
      </div>
    </div>

    <Teleport to="body">
      <div v-if="mediaPreview" class="fixed inset-0 z-[10020] flex items-center justify-center p-4">
        <div class="fixed inset-0 bg-black/80" @click="mediaPreview = null" />
        <button
          @click="mediaPreview = null"
          class="absolute -top-9 right-0 p-1 rounded text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
        >
          <AppIcon name="x" size="20" />
        </button>
        <img :src="mediaPreview" class="relative max-w-[92vw] max-h-[92vh] rounded-lg object-contain shadow-2xl" />
      </div>
    </Teleport>
  </div>
</template>
