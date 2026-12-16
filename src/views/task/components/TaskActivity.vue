<script setup>
import { ref, watch, onMounted, onBeforeUnmount, computed, nextTick } from "vue";
import { useRouter } from "vue-router";
import { useTaskStore } from "@/store/modules/task";
import { useAuthStore } from "@/store/auth";
import { useToastStore } from "@/stores/toast";
import { useConfirmStore } from "@/stores/confirm";
import { toInisialName, formatDate } from "@/service/Helper";
import AppIcon from "@/components/AppIcon.vue";
import CommentEditor from "./CommentEditor.vue";
import socket from "@/service/Socket";

const props = defineProps({
  taskId: { type: String, default: "" },
  createdAt: { type: String, default: "" },
  hasChat: { type: Boolean, default: false },
});

const taskStore = useTaskStore();
const auth = useAuthStore();
const toast = useToastStore();
const confirm = useConfirmStore();
const router = useRouter();

// Klik mention pelanggan/invoice/mitra di komentar → buka detail terkait
function onCommentClick(e) {
  const el = e.target?.closest?.('.mention[data-type="mention"]');
  if (!el) return;
  const kind = el.getAttribute("kind");
  const code = el.getAttribute("code") || el.getAttribute("data-id");
  if (!kind || !code || kind === "user") return;
  if (kind === "member") router.push(`/customer/${code}`);
  else if (kind === "invoice") router.push(`/transaction/invoice/${code}`);
  else if (kind === "mitra") router.push(`/mitra/${code}`);
}

const items = ref([]);
const loading = ref(false);
const sending = ref(false);
const scrollBox = ref(null);
const commentRef = ref(null);

const activityTab = ref("internal");

const filtered = computed(() => {
  const base = items.value.filter(
    (r) => r.replayType === "internal" || r.replayType === "log"
  );
  if (!search.value.trim()) return base;
  const q = search.value.trim().toLowerCase();
  return base.filter((r) => {
    const text = plain(r.message) + " " + (r.name || r.user?.name || "");
    return text.toLowerCase().includes(q);
  });
});
const customerMessages = computed(() =>
  items.value.filter((r) => r.replayType === "message")
);
const currentUserId = computed(() => auth.user?.id ?? (Number(localStorage.getItem("userId")) || null));

const search = ref("");
const showSearch = ref(false);
const collapsedGroups = ref({});
function toggleGroup(key) {
  collapsedGroups.value[key] = !collapsedGroups.value[key];
}

function plain(html) {
  return (html || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ");
}

function isCustomerMsg(m) {
  return m.user?.role === "member";
}

function dateKey(d) {
  return new Date(d).toDateString();
}
function dateLabel(d) {
  const dt = new Date(d);
  const t = new Date();
  const today = new Date(t.getFullYear(), t.getMonth(), t.getDate());
  const day = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
  const diff = Math.round((today - day) / 86400000);
  if (diff === 0) return "Hari ini";
  if (diff === 1) return "Kemarin";
  return formatDate(d, "DD MMM YYYY");
}
const groupedReplies = computed(() => {
  const out = [];
  let cur = null;
  filtered.value.forEach((r) => {
    const k = r.createdAt ? dateKey(r.createdAt) : "unknown";
    if (!cur || cur.key !== k) {
      cur = { key: k, label: r.createdAt ? dateLabel(r.createdAt) : "", items: [] };
      out.push(cur);
    }
    cur.items.push(r);
  });
  return out;
});

function isNearBottom() {
  const el = scrollBox.value;
  if (!el) return true;
  return el.scrollHeight - el.scrollTop - el.clientHeight < 160;
}

async function load({ scroll = null, silent = false } = {}) {
  if (!props.taskId) return;
  const shouldScroll = scroll == null ? isNearBottom() : scroll;
  if (!silent) loading.value = true;
  try {
    const res = await taskStore.fetchReplies(props.taskId);
    items.value = res.success ? res.data || [] : [];
  } finally {
    if (!silent) loading.value = false;
  }
  await nextTick();
  if (shouldScroll) scrollToBottom();
}

function onRealtime() {
  load({ scroll: isNearBottom(), silent: true });
}

let boundRoom = null;
function bindRoom(id) {
  if (boundRoom) {
    socket.off(`vendor_task_message_${boundRoom}`, onRealtime);
    socket.off(`vendor_task_message_deleted_${boundRoom}`, onRealtime);
    socket.off(`vendor_task_message_updated_${boundRoom}`, onRealtime);
    socket.off(`vendor_task_message_liked_${boundRoom}`, onRealtime);
    socket.off(`task_attachment_created_${boundRoom}`, onRealtime);
    socket.off(`task_attachment_deleted_${boundRoom}`, onRealtime);
  }
  boundRoom = id || null;
  if (!boundRoom) return;
  socket.on(`vendor_task_message_${boundRoom}`, onRealtime);
  socket.on(`vendor_task_message_deleted_${boundRoom}`, onRealtime);
  socket.on(`vendor_task_message_updated_${boundRoom}`, onRealtime);
  socket.on(`vendor_task_message_liked_${boundRoom}`, onRealtime);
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

function scrollToBottom() {
  if (scrollBox.value) scrollBox.value.scrollTop = scrollBox.value.scrollHeight;
}

function isEmptyHtml(html) {
  const t = (html || "").replace(/<[^>]*>/g, "").replace(/&nbsp;/g, "").trim();
  return !t;
}

async function submitComment(html, mentionedUserIds = []) {
  if (isEmptyHtml(html) && !pendingFiles.value.length) return;
  sending.value = true;
  try {
    const res = await taskStore.createReply({
      message: html || "",
      taskManagementId: props.taskId,
      replayType: activityTab.value === "customer" ? "message" : "internal",
    });
    if (!res.success) {
      toast.error("Gagal", res.message);
      return;
    }
    const replayId = res.data?.id;
    if (replayId && mentionedUserIds.length) {
      await taskStore.createMention({ taskReplayId: replayId, mentionedUserIds });
    }
    for (const pf of pendingFiles.value) {
      const fd = new FormData();
      fd.append("file", pf.file);
      if (replayId) fd.append("taskReplayId", replayId);
      await taskStore.uploadAttachment(fd);
    }
    clearPending();
    commentRef.value?.clear();
    await load();
  } finally {
    sending.value = false;
  }
}

function onEditorSubmit(payload) {
  submitComment(payload?.html, payload?.mentionedUserIds || []);
}

function onClickComment() {
  const payload = commentRef.value?.getPayload();
  submitComment(payload?.html, payload?.mentionedUserIds || []);
}

const showMore = ref(false);
function openCommands(e) {
  commentRef.value?.openCommands(e);
}
function clearComment() {
  commentRef.value?.clear();
  showMore.value = false;
}

// tombol "+": menu unggah + sisip blok
const showPlus = ref(false);
const plusMenu = ref({ left: 0, bottom: 0 });
const imageInput = ref(null);
const fileInput = ref(null);

const plusBlocks = [
  { title: "Heading 1", icon: "heading-1" },
  { title: "Heading 2", icon: "heading-2" },
  { title: "Heading 3", icon: "heading-3" },
  { title: "Heading 4", icon: "heading-4" },
  { title: "Bullet list", icon: "list" },
  { title: "Numbered list", icon: "list-ordered" },
  { title: "Checklist", icon: "list-checks" },
  { title: "Kutipan", icon: "quote" },
  { title: "Garis pemisah", icon: "minus" },
  { title: "Mention", icon: "at-sign" },
];

function openPlus(e) {
  const r = e.currentTarget.getBoundingClientRect();
  plusMenu.value = { left: Math.max(8, r.left), bottom: window.innerHeight - r.top + 6 };
  showPlus.value = true;
}
function insertBlock(b) {
  commentRef.value?.runBlock(b.title);
  showPlus.value = false;
}
function pickImage() {
  showPlus.value = false;
  imageInput.value?.click();
}
function pickFile() {
  showPlus.value = false;
  fileInput.value?.click();
}
const pendingFiles = ref([]);

function onPlusUpload(e) {
  const files = Array.from(e.target.files || []);
  e.target.value = "";
  files.forEach((f) => {
    const isImage = (f.type || "").startsWith("image/");
    pendingFiles.value.push({
      file: f,
      name: f.name,
      isImage,
      preview: isImage ? URL.createObjectURL(f) : null,
    });
  });
}

function removePending(i) {
  const pf = pendingFiles.value[i];
  if (pf?.preview) URL.revokeObjectURL(pf.preview);
  pendingFiles.value.splice(i, 1);
}

function clearPending() {
  pendingFiles.value.forEach((pf) => pf.preview && URL.revokeObjectURL(pf.preview));
  pendingFiles.value = [];
}

const preview = ref(null);
function openPreview(att) {
  preview.value = {
    url: att.fileUrl,
    name: att.fileName,
    isImage: (att.fileType || "").startsWith("image/"),
  };
}

// edit / hapus komentar (hanya milik sendiri)
const editingId = ref(null);
const editEditor = ref(null);
function setEditRef(el) {
  editEditor.value = el;
}
function canModify(r) {
  if (r.replayType === "log") return false;
  if (typeof r.isMine === "boolean") return r.isMine;
  const uid = currentUserId.value;
  if (uid == null) return false;
  const authorId = r.userId ?? r.user?.id;
  return authorId != null && String(authorId) === String(uid);
}
function startEdit(r) {
  editingId.value = r.id;
}
function cancelEdit() {
  editingId.value = null;
  editEditor.value = null;
}
async function saveEdit(r) {
  const html = editEditor.value?.getPayload().html || "";
  const res = await taskStore.updateReply(r.id, { message: html });
  if (res.success) {
    r.message = html;
    cancelEdit();
  } else {
    toast.error("Gagal", res.message);
  }
}
function removeReply(r) {
  confirm.show({
    title: "Hapus Komentar",
    message: "Yakin menghapus komentar ini?",
    onAccept: async () => {
      const res = await taskStore.deleteReply(r.id);
      if (res.success) {
        items.value = items.value.filter((x) => x.id !== r.id);
        toast.success("Berhasil", "Komentar dihapus");
      } else {
        toast.error("Gagal", res.message);
      }
    },
  });
}

const EMOJIS = [
  "👍", "👎", "❤️", "🔥", "🎉", "🚀", "👀", "✅",
  "😂", "🤣", "😊", "😍", "🥳", "😎", "🤔", "😅",
  "😢", "😮", "😡", "🤦", "🙌", "👏", "💪", "🙏",
  "🤝", "👋", "🤙", "✌️", "🤞", "👌", "🖐️", "☝️",
  "💯", "⚡", "⭐", "🌟", "💡", "📌", "🛠️", "🔧",
  "🧰", "🚧", "❌", "⚠️", "🔔", "📣", "💰", "🏠",
  "📶", "🔌", "💻", "📡", "🗓️", "⏰", "📞", "🧾",
];

function reactionsOf(reply) {
  const map = {};
  (reply.task_user_likes || []).forEach((l) => {
    const e = l.emoji || "👍";
    if (!map[e]) map[e] = { emoji: e, count: 0, names: [] };
    map[e].count++;
    const nm = l.user?.name || l.User?.name || l.name;
    if (nm) map[e].names.push(nm);
  });
  return Object.values(map);
}

function myReaction(reply, emoji) {
  return (reply.task_user_likes || []).some(
    (l) => (l.emoji || "👍") === emoji && String(l.userId) === String(currentUserId.value)
  );
}

async function toggleReaction(reply, emoji) {
  const likes = reply.task_user_likes || [];
  const mine = likes.filter((l) => String(l.userId) === String(currentUserId.value));
  const alreadySame = mine.some((l) => (l.emoji || "👍") === emoji);
  if (alreadySame) {
    const res = await taskStore.unlikeReplay(reply.id, emoji);
    if (res.success) {
      reply.task_user_likes = likes.filter((l) => !mine.includes(l));
    }
  } else {
    // Ganti reaksi: emoji lain yang sebelumnya dipilih user dihapus, emoji baru dipasang
    const res = await taskStore.likeReplay(reply.id, emoji);
    if (res.success) {
      reply.task_user_likes = [
        ...likes.filter((l) => !mine.includes(l)),
        { emoji, userId: currentUserId.value, user: { name: auth.user?.user?.name || auth.user?.name } },
      ];
    }
  }
}

// emoji menu (reaksi komentar & sisip emoji di editor)
const emojiMenu = ref(null);
function openFormEmoji(e) {
  const r = e.currentTarget.getBoundingClientRect();
  emojiMenu.value = { mode: "form", reply: null, left: r.left, top: r.bottom + 4 };
}
function openReactionPicker(reply, e) {
  const r = e.currentTarget.getBoundingClientRect();
  emojiMenu.value = { mode: "reaction", reply, left: r.left, top: r.bottom + 4 };
}
function pickEmoji(emoji) {
  const m = emojiMenu.value;
  if (!m) return;
  if (m.mode === "form") commentRef.value?.insertEmoji(emoji);
  else if (m.reply) toggleReaction(m.reply, emoji);
  emojiMenu.value = null;
}
</script>

<template>
  <div class="flex flex-col h-full bg-gray-50 dark:bg-[#111]">
    <div class="flex items-center gap-2 px-4 py-2.5 border-b border-gray-100 dark:border-[#2a2a2a] flex-shrink-0 bg-white dark:bg-[#141414]">
      <span class="text-[13px] font-semibold text-gray-800 dark:text-zinc-100 tracking-tight">Aktivitas</span>
      <div class="flex items-center gap-0.5 bg-gray-100 dark:bg-[#1e1e1e] border border-gray-200 dark:border-[#2a2a2a] rounded-lg p-0.5">
        <button @click="activityTab = 'internal'" class="px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer" :class="activityTab === 'internal' ? 'bg-white dark:bg-[#2a2a2a] text-primary shadow-sm' : 'text-gray-500 dark:text-zinc-400 hover:text-gray-700 dark:hover:text-zinc-200'">Komentar</button>
        <button v-if="hasChat" @click="activityTab = 'customer'" class="px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer" :class="activityTab === 'customer' ? 'bg-white dark:bg-[#2a2a2a] text-primary shadow-sm' : 'text-gray-500 dark:text-zinc-400 hover:text-gray-700 dark:hover:text-zinc-200'">Chat Pelanggan</button>
      </div>
      <span class="ml-auto flex items-center gap-1.5">
        <span
          v-if="createdAt"
          class="hidden md:inline text-[10px] text-gray-400 dark:text-zinc-500 mr-1"
        >Dibuat {{ formatDate(createdAt, "DD MMM YYYY") }}</span>
        <button
          @click="showSearch = !showSearch"
          class="w-7 h-7 inline-flex items-center justify-center rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-zinc-300 hover:bg-gray-100 dark:hover:bg-white/5 cursor-pointer border-0 bg-transparent"
          title="Cari"
        >
          <AppIcon name="search" size="14" />
        </button>
        <span class="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-gray-100 dark:bg-white/5 text-[10px] font-semibold text-gray-500 dark:text-zinc-400">
          {{ activityTab === 'internal' ? filtered.length : customerMessages.length }}
        </span>
      </span>
    </div>
    <div v-if="showSearch" class="px-4 py-2.5 border-b border-gray-100 dark:border-[#2a2a2a] flex-shrink-0 bg-white dark:bg-[#141414]">
      <div class="relative">
        <AppIcon name="search" size="13" class="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          v-model="search"
          autofocus
          placeholder="Cari komentar..."
          class="w-full bg-gray-50 dark:bg-[#1a1a1a] border border-gray-200 dark:border-[#2a2a2a] text-xs text-gray-800 dark:text-zinc-200 placeholder-gray-400 rounded-lg outline-none focus:border-primary/60 focus:bg-white dark:focus:bg-[#181818] transition-colors pl-8 pr-3 py-1.5"
        />
      </div>
    </div>

    <div ref="scrollBox" class="flex-1 overflow-y-auto px-4 py-4" @click="onCommentClick">
      <template v-if="activityTab === 'internal'">
      <div v-if="loading" class="py-6 flex items-center justify-center gap-2 text-[11px] text-gray-400">
        <AppIcon name="loader" size="13" class="animate-spin" /> Memuat komentar...
      </div>
      <div v-else-if="!filtered.length" class="py-12 text-center">
        <div class="w-12 h-12 rounded-full bg-gray-100 dark:bg-white/5 flex items-center justify-center mx-auto mb-2">
          <AppIcon :name="search ? 'search' : 'message-square'" size="20" class="text-gray-300 dark:text-zinc-600" />
        </div>
        <p class="text-[11px] text-gray-400 dark:text-zinc-500">{{ search ? "Komentar tidak ditemukan" : "Belum ada komentar. Mulai diskusi di bawah." }}</p>
      </div>

      <div v-else class="space-y-6">
        <div v-for="grp in groupedReplies" :key="grp.key" class="space-y-3">
          <!-- pemisah tanggal -->
          <div class="flex items-center gap-2.5">
            <div class="h-px flex-1 bg-gray-200/80 dark:bg-[#242424]" />
            <button
              v-if="grp.label"
              @click="toggleGroup(grp.key)"
              class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-gray-200 dark:border-[#2a2a2a] bg-white dark:bg-[#181818] text-[10px] font-semibold text-gray-500 dark:text-zinc-400 hover:text-gray-700 dark:hover:text-zinc-200 transition-colors cursor-pointer shadow-sm"
            >
              <AppIcon :name="collapsedGroups[grp.key] ? 'chevron-right' : 'chevron-down'" size="11" />
              {{ grp.label }}
              <span class="text-gray-300 dark:text-zinc-600">· {{ grp.items.length }}</span>
            </button>
            <div class="h-px flex-1 bg-gray-200/80 dark:bg-[#242424]" />
          </div>

          <div v-show="!collapsedGroups[grp.key]" class="space-y-4">
          <template v-for="r in grp.items" :key="r.id">
            <!-- log (riwayat sistem) -->
            <div v-if="r.replayType === 'log'" class="flex gap-2.5">
              <div class="w-8 flex-shrink-0 flex justify-center">
                <span class="mt-0.5 w-6 h-6 rounded-full bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-[#2a2a2a] flex items-center justify-center">
                  <AppIcon name="activity" size="11" class="text-gray-400 dark:text-zinc-500" />
                </span>
              </div>
              <div class="flex-1 min-w-0 flex items-start justify-between gap-3 border-l border-dashed border-gray-200 dark:border-[#2a2a2a] pl-3 -ml-[17px] pt-0.5">
                <span class="flex-1 min-w-0 text-[11px] text-gray-400 dark:text-zinc-500 italic comment-rich leading-relaxed" v-html="r.message" />
                <span class="flex-shrink-0 text-[10px] text-gray-300 dark:text-zinc-600 tabular-nums">{{ r.createdAt ? formatDate(r.createdAt, "HH:mm") : "" }}</span>
              </div>
            </div>

            <!-- komentar -->
            <div v-else class="flex gap-3">
              <span class="w-8 h-8 rounded-xl overflow-hidden bg-primary/10 text-primary text-[11px] font-bold flex items-center justify-center flex-shrink-0 ring-1 ring-gray-200/80 dark:ring-[#2a2a2a]">
                <img v-if="r.user?.imageProfile" :src="r.user.imageProfile" class="w-full h-full object-cover" />
                <template v-else>{{ toInisialName(r.name || r.user?.name) }}</template>
              </span>
              <div class="flex-1 min-w-0">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="text-xs font-semibold text-gray-800 dark:text-zinc-100">{{ r.name || r.user?.name }}</span>
                  <span
                    v-if="canModify(r)"
                    class="text-[9px] font-semibold px-1.5 py-px rounded bg-primary/10 text-primary"
                  >Anda</span>
                  <span class="text-[10px] text-gray-400 dark:text-zinc-500 tabular-nums">{{ r.createdAt ? formatDate(r.createdAt, "HH:mm") : "" }}</span>
                  <span v-if="r.createdAt && r.updatedAt && r.updatedAt !== r.createdAt" class="text-[10px] text-gray-300 dark:text-zinc-600">· diedit</span>
                  <span v-if="editingId === r.id" class="text-[10px] text-amber-500 font-medium">· mengedit</span>
                </div>

                <!-- mode edit -->
                <template v-if="editingId === r.id">
                  <div class="mt-1.5 border border-primary/40 rounded-xl bg-white dark:bg-[#181818] shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-primary)_10%,transparent)] transition-colors overflow-hidden">
                    <CommentEditor
                      :ref="setEditRef"
                      :model-value="r.message"
                      :users="taskStore.technicians"
                      :submit-on-enter="false"
                      placeholder="Edit komentar..."
                    />
                    <div class="flex justify-end gap-2 px-2.5 py-2 border-t border-gray-100 dark:border-[#2a2a2a] bg-gray-50/70 dark:bg-[#141414]">
                      <button @click="cancelEdit" class="px-2.5 py-1 rounded-md border border-gray-200 dark:border-[#2a2a2a] text-[11px] text-gray-600 dark:text-zinc-300 hover:bg-white dark:hover:bg-white/5 cursor-pointer transition-colors">Batal</button>
                      <button @click="saveEdit(r)" class="px-2.5 py-1 rounded-md bg-primary text-white text-[11px] font-medium hover:bg-primary-hover cursor-pointer transition-colors">Simpan</button>
                    </div>
                  </div>
                </template>

                <!-- mode lihat -->
                <template v-else>
                  <div class="mt-1.5 text-[13px] break-words leading-relaxed comment-rich text-gray-700 dark:text-zinc-300 bg-white dark:bg-[#181818] border border-gray-200/90 dark:border-[#262626] rounded-2xl rounded-tl-md px-3.5 py-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                    <div v-if="r.task_attachments?.length" class="mb-2 flex flex-wrap gap-2">
                      <button
                        v-for="att in r.task_attachments"
                        :key="att.id"
                        type="button"
                        @click="openPreview(att)"
                        class="block cursor-pointer"
                      >
                        <img
                          v-if="(att.fileType || '').startsWith('image/')"
                          :src="att.previewUrl || att.fileUrl"
                          class="w-20 h-20 rounded-lg object-cover border border-gray-200 dark:border-[#2a2a2a] hover:border-primary hover:ring-2 hover:ring-primary/20 transition-all"
                        />
                        <span
                          v-else
                          class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-[#2a2a2a] bg-gray-50 dark:bg-[#111] text-[10px] text-gray-600 dark:text-zinc-300 hover:border-primary transition-colors"
                        >
                          <AppIcon name="file-text" size="12" /> {{ att.fileName }}
                        </span>
                      </button>
                    </div>
                    <div v-html="r.message" />
                  </div>
                  <div class="flex items-center gap-1 mt-1.5 flex-wrap">
                    <button
                      v-for="rc in reactionsOf(r)"
                      :key="rc.emoji"
                      @click="toggleReaction(r, rc.emoji)"
                      v-tooltip="rc.names.length ? rc.names : ''"
                      class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full border text-[10px] font-medium transition-colors cursor-pointer"
                      :class="myReaction(r, rc.emoji)
                        ? 'bg-primary/10 border-primary/40 text-primary'
                        : 'bg-gray-50 dark:bg-[#1c1c1c] border-gray-200 dark:border-[#2a2a2a] text-gray-600 dark:text-zinc-300 hover:border-primary/40'"
                    >
                      <span>{{ rc.emoji }}</span>
                      <span>{{ rc.count }}</span>
                    </button>
                    <button
                      @click="openReactionPicker(r, $event)"
                      title="Tambah reaksi"
                      class="inline-flex items-center justify-center w-6 h-6 rounded-full text-gray-400 hover:text-primary hover:bg-primary/10 cursor-pointer transition-colors"
                    >
                      <AppIcon name="smile" size="13" />
                    </button>
                    <span class="w-px h-3 bg-gray-200 dark:bg-[#2a2a2a] mx-1" />
                    <template v-if="canModify(r)">
                      <button @click="startEdit(r)" title="Ubah komentar" class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium text-gray-400 hover:text-primary hover:bg-primary/5 cursor-pointer transition-colors">
                        <AppIcon name="pencil" size="11" /> Ubah
                      </button>
                      <button @click="removeReply(r)" title="Hapus komentar" class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium text-gray-400 hover:text-red-500 hover:bg-red-500/5 cursor-pointer transition-colors">
                        <AppIcon name="trash-2" size="11" /> Hapus
                      </button>
                    </template>
                  </div>
                </template>
              </div>
            </div>
          </template>
          </div>
        </div>
      </div>
      </template>

      <template v-else>
        <div v-if="!customerMessages.length" class="py-12 text-center">
          <div class="w-12 h-12 rounded-full bg-gray-100 dark:bg-white/5 flex items-center justify-center mx-auto mb-2">
            <AppIcon name="message-circle" size="20" class="text-gray-300 dark:text-zinc-600" />
          </div>
          <p class="text-[11px] text-gray-400 dark:text-zinc-500">Belum ada chat pelanggan</p>
        </div>
        <div v-else class="space-y-3">
          <div v-for="m in customerMessages" :key="m.id" class="flex" :class="isCustomerMsg(m) ? 'justify-start' : 'justify-end'">
            <div class="max-w-[80%]">
              <div
                class="px-3.5 py-2.5 text-xs shadow-sm"
                :class="isCustomerMsg(m)
                  ? 'bg-white dark:bg-[#181818] border border-gray-200 dark:border-[#2a2a2a] rounded-2xl rounded-tl-md text-gray-700 dark:text-zinc-200'
                  : 'bg-primary text-white rounded-2xl rounded-tr-md'"
              >
                <p v-if="isCustomerMsg(m)" class="text-[10px] font-semibold text-primary mb-1">{{ m.user?.name || m.name }}</p>
                <div class="break-words comment-rich" v-html="m.message" />
              </div>
              <p class="text-[9px] mt-1 text-gray-300 dark:text-zinc-600 tabular-nums" :class="isCustomerMsg(m) ? 'text-left' : 'text-right'">
                {{ m.createdAt ? formatDate(m.createdAt, "HH:mm") : "" }}
              </p>
            </div>
          </div>
        </div>
      </template>
    </div>

    <div class="flex-shrink-0 border-t border-gray-100 dark:border-[#2a2a2a] p-3 bg-white dark:bg-[#141414]">
      <div class="rounded-xl border border-gray-200 dark:border-[#2a2a2a] bg-white dark:bg-[#181818] focus-within:border-primary/50 focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-primary)_10%,transparent)] transition-all">
        <div v-if="pendingFiles.length" class="flex flex-wrap gap-2 px-3 pt-3">
          <div v-for="(pf, i) in pendingFiles" :key="i" class="relative group">
            <img
              v-if="pf.isImage"
              :src="pf.preview"
              class="w-16 h-16 rounded-lg object-cover border border-gray-200 dark:border-[#2a2a2a]"
            />
            <div
              v-else
              class="flex items-center gap-1.5 px-2 py-1.5 rounded-lg border border-gray-200 dark:border-[#2a2a2a] bg-gray-50 dark:bg-[#111] max-w-[180px]"
            >
              <AppIcon name="file-text" size="14" class="text-gray-400 flex-shrink-0" />
              <span class="text-[10px] text-gray-600 dark:text-zinc-300 truncate">{{ pf.name }}</span>
            </div>
            <button
              type="button"
              @click="removePending(i)"
              class="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-gray-700 dark:bg-zinc-600 text-white flex items-center justify-center cursor-pointer shadow hover:bg-red-500 transition-colors"
              title="Hapus"
            >
              <AppIcon name="x" size="11" />
            </button>
          </div>
        </div>
        <CommentEditor
          ref="commentRef"
          :users="taskStore.technicians"
          :placeholder="activityTab === 'customer' ? 'Balas pelanggan...' : 'Tulis komentar... (Enter untuk kirim)'"
          @submit="onEditorSubmit"
        />
        <div class="flex items-center gap-0.5 px-2 pb-2 pt-0.5">
          <button
            @click="openPlus"
            title="Lampiran & blok"
            class="w-7 h-7 inline-flex items-center justify-center rounded-lg text-gray-400 hover:text-primary hover:bg-primary/10 cursor-pointer border-0 bg-transparent transition-colors"
          >
            <AppIcon name="plus" size="15" />
          </button>
          <button
            @click="openFormEmoji"
            title="Emoji"
            class="w-7 h-7 inline-flex items-center justify-center rounded-lg text-gray-400 hover:text-primary hover:bg-primary/10 cursor-pointer border-0 bg-transparent transition-colors"
          >
            <AppIcon name="smile" size="15" />
          </button>
          <span class="hidden sm:inline-flex items-center gap-1 ml-1 text-[10px] text-gray-300 dark:text-zinc-600 select-none">
            <AppIcon name="at-sign" size="12" /> mention · <b class="font-semibold">/</b> blok
          </span>
          <button
            @click="showMore = !showMore"
            class="w-7 h-7 inline-flex items-center justify-center rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-zinc-300 hover:bg-gray-100 dark:hover:bg-white/5 cursor-pointer border-0 bg-transparent transition-colors ml-auto"
            title="Lainnya"
          >
            <AppIcon name="ellipsis" size="15" />
          </button>
          <button
            @click="onClickComment"
            :disabled="sending"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-white text-[11px] font-semibold hover:bg-primary-hover disabled:opacity-40 cursor-pointer transition-colors shadow-sm"
          >
            <AppIcon v-if="sending" name="loader" size="12" class="animate-spin" />
            <AppIcon v-else name="send" size="12" />
            Kirim
          </button>
        </div>
        <div v-if="showMore" class="mx-2 mb-2 rounded-lg border border-gray-200 dark:border-[#2a2a2a] bg-white dark:bg-[#181818] shadow-lg py-1">
          <button @click="clearComment" class="w-full flex items-center gap-2 px-3 py-1.5 text-left text-[11px] text-gray-600 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-white/5 cursor-pointer">
            <AppIcon name="eraser" size="13" /> Bersihkan komentar
          </button>
        </div>
        <input ref="imageInput" type="file" accept="image/*" class="hidden" @change="onPlusUpload" />
        <input ref="fileInput" type="file" class="hidden" @change="onPlusUpload" />
      </div>
    </div>

    <Teleport to="body">
      <template v-if="showPlus">
        <div class="fixed inset-0 z-[10005]" @click="showPlus = false" />
        <div
          class="fixed z-[10006] w-56 bg-white dark:bg-[#181818] border border-gray-200 dark:border-[#2a2a2a] rounded-lg shadow-xl py-1 max-h-[60vh] overflow-y-auto"
          :style="{ left: plusMenu.left + 'px', bottom: plusMenu.bottom + 'px' }"
        >
          <p class="px-3 py-1.5 text-[10px] font-semibold text-gray-400 uppercase">Lampiran</p>
          <button type="button" @click="pickImage" class="w-full flex items-center gap-2 px-3 py-1.5 text-left text-xs text-gray-700 dark:text-zinc-200 hover:bg-gray-50 dark:hover:bg-white/5 cursor-pointer">
            <AppIcon name="image" size="14" class="text-gray-500 dark:text-zinc-400" /> Unggah gambar
          </button>
          <button type="button" @click="pickFile" class="w-full flex items-center gap-2 px-3 py-1.5 text-left text-xs text-gray-700 dark:text-zinc-200 hover:bg-gray-50 dark:hover:bg-white/5 cursor-pointer">
            <AppIcon name="paperclip" size="14" class="text-gray-500 dark:text-zinc-400" /> Unggah file
          </button>
          <p class="px-3 py-1.5 mt-1 border-t border-gray-100 dark:border-[#2a2a2a] text-[10px] font-semibold text-gray-400 uppercase">Sisipkan</p>
          <button
            v-for="b in plusBlocks"
            :key="b.title"
            type="button"
            @click="insertBlock(b)"
            class="w-full flex items-center gap-2 px-3 py-1.5 text-left text-xs text-gray-700 dark:text-zinc-200 hover:bg-gray-50 dark:hover:bg-white/5 cursor-pointer"
          >
            <AppIcon :name="b.icon" size="14" class="text-gray-500 dark:text-zinc-400" /> {{ b.title }}
          </button>
        </div>
      </template>
    </Teleport>

    <Teleport to="body">
      <div v-if="preview" class="fixed inset-0 z-[10020] flex items-center justify-center p-4">
        <div class="fixed inset-0 bg-black/80" @click="preview = null" />
        <div class="relative flex flex-col items-center max-w-[92vw] max-h-[92vh]">
          <button
            @click="preview = null"
            class="absolute -top-9 right-0 p-1 rounded text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <AppIcon name="x" size="20" />
          </button>
          <template v-if="preview.isImage">
            <img :src="preview.url" class="max-w-[92vw] max-h-[84vh] rounded-lg object-contain shadow-2xl" />
            <p class="mt-2 text-xs text-white/80 truncate max-w-[80vw]">{{ preview.name }}</p>
          </template>
          <div v-else class="bg-white dark:bg-[#181818] rounded-xl p-6 flex flex-col items-center gap-3 min-w-[260px] max-w-[92vw]">
            <AppIcon name="file-text" size="40" class="text-gray-400" />
            <p class="text-sm text-gray-700 dark:text-zinc-200 text-center break-all">{{ preview.name }}</p>
            <div class="flex gap-2">
              <a :href="preview.url" target="_blank" class="px-3 py-1.5 rounded-md bg-primary text-white text-xs hover:bg-primary-hover">Buka</a>
              <a :href="preview.url" download class="px-3 py-1.5 rounded-md border border-gray-200 dark:border-[#2a2a2a] text-xs text-gray-600 dark:text-zinc-300 hover:border-primary">Unduh</a>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <Teleport to="body">
      <template v-if="emojiMenu">
        <div class="fixed inset-0 z-[10005]" @click="emojiMenu = null" />
        <div
          class="fixed z-[10006] grid grid-cols-8 gap-0.5 p-2 bg-white dark:bg-[#181818] border border-gray-200 dark:border-[#2a2a2a] rounded-lg shadow-xl max-h-[50vh] overflow-y-auto"
          :style="{ left: emojiMenu.left + 'px', top: emojiMenu.top + 'px' }"
        >
          <button
            v-for="e in EMOJIS"
            :key="e"
            type="button"
            @click="pickEmoji(e)"
            class="text-lg leading-none p-1 rounded hover:bg-gray-100 dark:hover:bg-white/10 cursor-pointer"
          >{{ e }}</button>
        </div>
      </template>
    </Teleport>
  </div>
</template>

<style>
.comment-rich p { margin: 0 0 0.25rem; }
.comment-rich p:last-child { margin-bottom: 0; }
.comment-rich ul { list-style: disc; padding-left: 1.1rem; margin: 0.2rem 0; }
.comment-rich ol { list-style: decimal; padding-left: 1.1rem; margin: 0.2rem 0; }
.comment-rich h1 { font-size: 1.1rem; font-weight: 700; margin: 0.3rem 0; }
.comment-rich h2 { font-size: 1rem; font-weight: 700; margin: 0.25rem 0; }
.comment-rich h3 { font-size: 0.9rem; font-weight: 700; margin: 0.2rem 0; }
.comment-rich h4 { font-size: 0.85rem; font-weight: 700; margin: 0.2rem 0; }
.comment-rich blockquote { border-left: 3px solid #d1d5db; padding-left: 0.6rem; color: #6b7280; margin: 0.25rem 0; }
.comment-rich hr { border-top: 1px solid #e5e7eb; margin: 0.4rem 0; }
.comment-rich table {
  border-collapse: collapse;
  width: 100%;
  margin: 0.35rem 0;
  font-size: inherit;
}
.comment-rich th,
.comment-rich td {
  border: 1px solid #e5e7eb;
  padding: 4px 8px;
  text-align: left;
  vertical-align: top;
  word-break: break-word;
}
.comment-rich th {
  background: #f9fafb;
  font-weight: 600;
  color: #374151;
}
.comment-rich table:not(:has(th)) td:first-child {
  font-weight: 600;
  color: #374151;
}
.dark .comment-rich th {
  background: #222;
  color: #d4d4d8;
  border-color: #333;
}
.dark .comment-rich td {
  border-color: #333;
}
.dark .comment-rich td:first-child {
  color: #d4d4d8;
}
.comment-rich ul[data-type="taskList"] { list-style: none; padding-left: 0; }
.comment-rich ul[data-type="taskList"] li { display: flex; align-items: flex-start; gap: 0.4rem; }
.comment-rich ul[data-type="taskList"] li > label { flex: 0 0 auto; margin-top: 0.1rem; }
.comment-rich .mention {
  color: var(--color-primary);
  background: color-mix(in srgb, var(--color-primary) 12%, transparent);
  border-radius: 4px;
  padding: 0 3px;
  font-weight: 500;
}
.comment-rich .mention[kind="member"],
.comment-rich .mention[kind="invoice"],
.comment-rich .mention[kind="mitra"] {
  cursor: pointer;
  text-decoration: underline dotted;
  text-underline-offset: 2px;
}
.comment-rich .mention[kind="member"]:hover,
.comment-rich .mention[kind="invoice"]:hover,
.comment-rich .mention[kind="mitra"]:hover {
  text-decoration-style: solid;
}
</style>
