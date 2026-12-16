<script setup>
import { ref, computed, onBeforeUnmount } from "vue";
import { useEditor, EditorContent } from "@tiptap/vue-3";
import { Extension } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import Mention from "@tiptap/extension-mention";
import Suggestion from "@tiptap/suggestion";
import { TableKit } from "@tiptap/extension-table";
import { toInisialName, formatCurrency } from "@/service/Helper";
import AppIcon from "@/components/AppIcon.vue";
import ApiService from "@/service/ApiService";

const props = defineProps({
  modelValue: { type: String, default: "" },
  users: { type: Array, default: () => [] },
  placeholder: { type: String, default: "Write a comment" },
  submitOnEnter: { type: Boolean, default: true },
  disabled: Boolean,
});

const emit = defineEmits(["submit"]);

const emptyPopup = { open: false, type: null, items: [], index: 0, style: {}, command: null };
const popup = ref({ ...emptyPopup });

function styleFromRect(rect) {
  if (!rect) return {};
  const width = 256;
  const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
  const openUp = rect.bottom > window.innerHeight * 0.6;
  return openUp
    ? { left: left + "px", bottom: window.innerHeight - rect.top + 4 + "px" }
    : { left: left + "px", top: rect.bottom + 4 + "px" };
}

function updatePopup(type, p, reset) {
  const rect = p.clientRect ? p.clientRect() : null;
  popup.value = {
    open: true,
    type,
    items: p.items || [],
    index: reset ? 0 : Math.max(0, Math.min(popup.value.index, (p.items || []).length - 1)),
    style: styleFromRect(rect),
    command: p.command,
  };
}

function closePopup() {
  popup.value = { ...emptyPopup };
  mentionTab.value = "orang";
  remoteItems.value = [];
  lastQuery.value = "";
}

// ---- Tab mention: Orang (staf) | Transaksi (invoice) | Pelanggan ----
const mentionTabs = [
  { id: "orang", label: "Orang" },
  { id: "transaksi", label: "Transaksi" },
  { id: "pelanggan", label: "Pelanggan" },
  { id: "mitra", label: "Mitra" },
];
const mentionTab = ref("orang");
const lastQuery = ref("");
const remoteItems = ref([]);
const remoteLoading = ref(false);
let remoteTimer = null;

function filterUsers(q) {
  const query = (q || "").toLowerCase();
  return props.users
    .filter((u) => (u.name || "").toLowerCase().includes(query))
    .slice(0, 8)
    .map((u) => ({ kind: "user", id: u.id, label: u.name, sub: u.email || "" }));
}

function currentMentionItems() {
  if (mentionTab.value === "orang") return filterUsers(lastQuery.value);
  return remoteItems.value;
}

function syncPopupItems() {
  if (!popup.value.open || popup.value.type !== "mention") return;
  popup.value.items = currentMentionItems();
  popup.value.index = 0;
}

async function fetchTransaksi(q) {
  remoteLoading.value = true;
  try {
    const res = await ApiService.query("isp/history_payment/list", {
      params: { search: q, pageSize: 8 },
    });
    const rows = res.data?.data?.rows || [];
    remoteItems.value = rows.map((r) => {
      const customer = r.member?.user?.name || r.member?.name || r.member?.username || "Pelanggan";
      return {
        kind: "invoice",
        id: r.invoiceId,
        code: r.invoiceId,
        label: r.invoiceId,
        sub: `${customer} · ${formatCurrency(r.amount)} · ${r.status}`,
      };
    });
  } catch {
    remoteItems.value = [];
  } finally {
    remoteLoading.value = false;
    syncPopupItems();
  }
}

async function fetchPelanggan(q) {
  remoteLoading.value = true;
  try {
    const res = await ApiService.query("isp/member/list", {
      params: { search: q, pageSize: 8 },
    });
    const rows = res.data?.data?.rows || [];
    remoteItems.value = rows.map((m) => {
      const name = m.user?.name || m.name || m.username || "-";
      return {
        kind: "member",
        id: m.id,
        code: m.customerCode || null,
        label: name,
        sub: m.customerCode || m.username || "",
      };
    });
  } catch {
    remoteItems.value = [];
  } finally {
    remoteLoading.value = false;
    syncPopupItems();
  }
}

async function fetchMitra(q) {
  remoteLoading.value = true;
  try {
    const res = await ApiService.query("isp/mitra/list", {
      params: { search: q, pageSize: 8 },
    });
    const rows = res.data?.data?.rows || [];
    remoteItems.value = rows.map((m) => ({
      kind: "mitra",
      id: m.id,
      code: m.customerCode || m.id,
      label: m.name || m.email || "-",
      sub: m.email || m.whatsappNo || "",
    }));
  } catch {
    remoteItems.value = [];
  } finally {
    remoteLoading.value = false;
    syncPopupItems();
  }
}

function scheduleRemoteFetch(q) {
  clearTimeout(remoteTimer);
  const tab = mentionTab.value;
  if (tab === "orang") return;
  if (!q.trim()) {
    remoteItems.value = [];
    syncPopupItems();
    return;
  }
  remoteTimer = setTimeout(() => {
    if (tab === "transaksi") fetchTransaksi(q);
    else if (tab === "pelanggan") fetchPelanggan(q);
    else if (tab === "mitra") fetchMitra(q);
  }, 280);
}

function switchMentionTab(tab) {
  if (mentionTab.value === tab) return;
  mentionTab.value = tab;
  remoteItems.value = [];
  popup.value.index = 0;
  if (tab === "orang") {
    syncPopupItems();
    return;
  }
  scheduleRemoteFetch(lastQuery.value);
}

const mentionHint = computed(() => {
  if (remoteLoading.value) return "Mencari...";
  if (mentionTab.value === "transaksi") return "Ketik nama pelanggan atau ID invoice untuk mencari...";
  if (mentionTab.value === "pelanggan") return "Ketik nama pelanggan untuk mencari...";
  if (mentionTab.value === "mitra") return "Ketik nama mitra untuk mencari...";
  return "Tidak ada hasil";
});

function selectPopup(item) {
  const p = popup.value;
  if (!p.open || !item) return;
  p.command && p.command(item);
  closePopup();
}

function onKey(type, event) {
  const p = popup.value;
  if (!p.open || p.type !== type || !p.items.length) return false;
  if (event.key === "ArrowDown") {
    p.index = (p.index + 1) % p.items.length;
    return true;
  }
  if (event.key === "ArrowUp") {
    p.index = (p.index - 1 + p.items.length) % p.items.length;
    return true;
  }
  if (event.key === "Enter" || event.key === "Tab") {
    selectPopup(p.items[p.index]);
    return true;
  }
  if (event.key === "Escape") {
    closePopup();
    return true;
  }
  return false;
}

function makeRenderer(type) {
  return () => ({
    onStart: (p) => updatePopup(type, p, true),
    onUpdate: (p) => updatePopup(type, p, false),
    onKeyDown: (p) => onKey(type, p.event),
    onExit: () => {
      if (popup.value.type === type) closePopup();
    },
  });
}

// Mention dengan jenis target: user (notif), member, mitra, invoice (chip referensi)
const MentionTarget = Mention.extend({
  addAttributes() {
    const parent = this.parent?.() || {};
    return {
      ...parent,
      kind: { default: "user" },
      code: { default: null },
    };
  },
});

const mentionSuggestion = {
  items: ({ query }) => {
    lastQuery.value = query || "";
    if (mentionTab.value === "orang") return filterUsers(query);
    scheduleRemoteFetch(lastQuery.value);
    return remoteItems.value;
  },
  command: ({ editor: ed, range, props: item }) => {
    ed.chain().focus().deleteRange(range).run();
    ed
      .chain()
      .focus()
      .insertContent({
        type: "mention",
        attrs: {
          id: item.id,
          label: item.label,
          kind: item.kind || "user",
          code: item.code || null,
        },
      })
      .run();
    ed.chain().focus().insertContent(" ").run();
  },
  render: makeRenderer("mention"),
};

const slashCommands = [
  { title: "Teks biasa", desc: "Paragraf normal", icon: "type", keywords: "normal teks paragraf text paragraph", run: (e) => e.chain().focus().setParagraph().run() },
  { title: "Heading 1", desc: "Judul besar", icon: "heading-1", keywords: "h1 heading judul", run: (e) => e.chain().focus().setHeading({ level: 1 }).run() },
  { title: "Heading 2", desc: "Judul sedang", icon: "heading-2", keywords: "h2 heading judul", run: (e) => e.chain().focus().setHeading({ level: 2 }).run() },
  { title: "Heading 3", desc: "Judul kecil", icon: "heading-3", keywords: "h3 heading judul", run: (e) => e.chain().focus().setHeading({ level: 3 }).run() },
  { title: "Heading 4", desc: "Sub judul", icon: "heading-4", keywords: "h4 heading judul", run: (e) => e.chain().focus().setHeading({ level: 4 }).run() },
  { title: "Bullet list", desc: "Daftar poin", icon: "list", keywords: "bullet unordered daftar poin", run: (e) => e.chain().focus().toggleBulletList().run() },
  { title: "Numbered list", desc: "Daftar bernomor", icon: "list-ordered", keywords: "number ordered daftar nomor", run: (e) => e.chain().focus().toggleOrderedList().run() },
  { title: "Checklist", desc: "Daftar tugas centang", icon: "list-checks", keywords: "checklist todo task to-do centang toggle", run: (e) => e.chain().focus().toggleTaskList().run() },
  { title: "Kutipan", desc: "Blockquote", icon: "quote", keywords: "quote blockquote kutipan", run: (e) => e.chain().focus().toggleBlockquote().run() },
  { title: "Garis pemisah", desc: "Divider", icon: "minus", keywords: "divider hr garis pemisah", run: (e) => e.chain().focus().setHorizontalRule().run() },
  { title: "Table", desc: "Sisipkan tabel 3x3", icon: "table", keywords: "table tabel grid kolom baris cell", run: (e) => e.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
  { title: "Tebal", desc: "Bold", icon: "bold", keywords: "bold tebal", run: (e) => e.chain().focus().toggleBold().run() },
  { title: "Miring", desc: "Italic", icon: "italic", keywords: "italic miring", run: (e) => e.chain().focus().toggleItalic().run() },
  { title: "Coret", desc: "Strikethrough", icon: "strikethrough", keywords: "strike coret", run: (e) => e.chain().focus().toggleStrike().run() },
  { title: "Mention", desc: "Sebut pengguna", icon: "at-sign", keywords: "mention sebut orang user", run: (e) => e.chain().focus().insertContent("@").run() },
];

const slashSuggestion = {
  char: "/",
  items: ({ query }) => {
    const q = (query || "").toLowerCase();
    return slashCommands.filter((c) => c.title.toLowerCase().includes(q) || c.keywords.includes(q));
  },
  render: makeRenderer("slash"),
  command: ({ editor, range, props: item }) => {
    editor.chain().focus().deleteRange(range).run();
    item.run(editor);
  },
};

const SlashCommand = Extension.create({
  name: "slashCommand",
  addOptions() {
    return { suggestion: null };
  },
  addProseMirrorPlugins() {
    if (!this.options.suggestion) return [];
    return [Suggestion({ editor: this.editor, ...this.options.suggestion })];
  },
});

const editor = useEditor({
  content: props.modelValue || "",
  editable: !props.disabled,
  extensions: [
    StarterKit.configure({ heading: { levels: [1, 2, 3, 4] } }),
    Placeholder.configure({ placeholder: props.placeholder }),
    TaskList,
    TaskItem.configure({ nested: true }),
    MentionTarget.configure({ HTMLAttributes: { class: "mention" }, suggestion: mentionSuggestion }),
    SlashCommand.configure({ suggestion: slashSuggestion }),
    TableKit.configure({
      table: { resizable: false },
      tableCell: { minWidth: 60 },
    }),
  ],
  editorProps: {
    handleKeyDown: (view, event) => {
      if (event.key === "Enter" && !event.shiftKey) {
        if (props.submitOnEnter && !popup.value.open) {
          emit("submit", getPayload());
          return true;
        }
      }
      return false;
    },
  },
});

function getMentionIds() {
  const ids = [];
  const walk = (node) => {
    if (
      node.type === "mention" &&
      node.attrs &&
      node.attrs.id != null &&
      (node.attrs.kind === "user" || node.attrs.kind == null)
    ) {
      ids.push(node.attrs.id);
    }
    (node.content || []).forEach(walk);
  };
  if (editor.value) walk(editor.value.getJSON());
  return [...new Set(ids)];
}

function getPayload() {
  return {
    html: editor.value ? editor.value.getHTML() : "",
    mentionedUserIds: getMentionIds(),
  };
}

function clear() {
  editor.value?.commands.clearContent();
}

function openCommands(e) {
  const rect = e.currentTarget.getBoundingClientRect();
  popup.value = {
    open: true,
    type: "slash",
    items: slashCommands,
    index: 0,
    style: styleFromRect(rect),
    command: (item) => {
      item.run(editor.value);
      closePopup();
    },
  };
}

function runBlock(title) {
  const c = slashCommands.find((x) => x.title === title);
  if (c && editor.value) c.run(editor.value);
}

function insertEmoji(emoji) {
  editor.value?.chain().focus().insertContent(emoji).run();
}

defineExpose({ clear, getPayload, openCommands, runBlock, insertEmoji, focus: () => editor.value?.commands.focus() });

onBeforeUnmount(() => editor.value?.destroy());
</script>

<template>
  <div class="flex flex-col">
    <EditorContent :editor="editor" class="comment-editor text-gray-900 dark:text-zinc-200" />

    <Teleport to="body">
      <div
        v-if="popup.open"
        class="fixed z-[10010] w-72 bg-white dark:bg-[#181818] border border-gray-200 dark:border-[#2a2a2a] rounded-lg shadow-xl py-1 max-h-72 overflow-y-auto"
        :style="popup.style"
      >
        <!-- tab mention -->
        <div
          v-if="popup.type === 'mention'"
          class="flex items-center gap-0.5 px-1.5 pt-1.5 pb-1.5 border-b border-gray-100 dark:border-[#2a2a2a] sticky top-0 bg-white dark:bg-[#181818] z-10"
        >
          <button
            v-for="t in mentionTabs"
            :key="t.id"
            type="button"
            @mousedown.prevent="switchMentionTab(t.id)"
            class="px-2 py-1 rounded-md text-[10px] font-semibold transition-colors cursor-pointer"
            :class="mentionTab === t.id ? 'bg-primary/10 text-primary' : 'text-gray-400 hover:text-gray-600 dark:hover:text-zinc-300'"
          >{{ t.label }}</button>
          <AppIcon v-if="remoteLoading" name="loader" size="11" class="animate-spin text-gray-400 ml-auto mr-1" />
        </div>

        <p v-else class="px-3 py-1.5 text-[10px] font-semibold text-gray-400 uppercase">Perintah</p>

        <button
          v-for="(item, i) in popup.items"
          :key="i"
          type="button"
          @mousedown.prevent="selectPopup(item)"
          @mouseenter="popup.index = i"
          class="w-full flex items-center gap-2 px-2.5 py-1.5 text-left cursor-pointer"
          :class="popup.index === i ? 'bg-gray-100 dark:bg-white/5' : ''"
        >
          <template v-if="popup.type === 'slash'">
            <span class="w-6 h-6 rounded bg-gray-100 dark:bg-[#222] flex items-center justify-center flex-shrink-0">
              <AppIcon :name="item.icon" size="13" class="text-gray-500 dark:text-zinc-300" />
            </span>
            <span class="flex-1 min-w-0">
              <span class="block text-xs text-gray-700 dark:text-zinc-200 truncate">{{ item.title }}</span>
              <span class="block text-[10px] text-gray-400 truncate">{{ item.desc }}</span>
            </span>
          </template>
          <template v-else-if="item.kind === 'invoice'">
            <span class="w-6 h-6 rounded bg-amber-50 dark:bg-amber-500/10 flex items-center justify-center flex-shrink-0">
              <AppIcon name="receipt" size="13" class="text-amber-600" />
            </span>
            <span class="flex-1 min-w-0">
              <span class="block text-xs font-medium text-gray-700 dark:text-zinc-200 truncate">{{ item.label }}</span>
              <span class="block text-[10px] text-gray-400 truncate">{{ item.sub }}</span>
            </span>
          </template>
          <template v-else-if="item.kind === 'member'">
            <span class="w-6 h-6 rounded-full bg-emerald-50 dark:bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
              <AppIcon name="user" size="13" class="text-emerald-600" />
            </span>
            <span class="flex-1 min-w-0">
              <span class="block text-xs text-gray-700 dark:text-zinc-200 truncate">{{ item.label }}</span>
              <span class="block text-[10px] text-gray-400 truncate">{{ item.sub }}</span>
            </span>
          </template>
          <template v-else-if="item.kind === 'mitra'">
            <span class="w-6 h-6 rounded bg-violet-50 dark:bg-violet-500/10 flex items-center justify-center flex-shrink-0">
              <AppIcon name="building-2" size="13" class="text-violet-600" />
            </span>
            <span class="flex-1 min-w-0">
              <span class="block text-xs text-gray-700 dark:text-zinc-200 truncate">{{ item.label }}</span>
              <span class="block text-[10px] text-gray-400 truncate">{{ item.sub }}</span>
            </span>
          </template>
          <template v-else>
            <span class="w-6 h-6 rounded-full bg-primary/10 text-primary text-[10px] font-semibold flex items-center justify-center flex-shrink-0">
              {{ toInisialName(item.label) }}
            </span>
            <span class="flex-1 min-w-0">
              <span class="block text-xs text-gray-700 dark:text-zinc-200 truncate">{{ item.label }}</span>
              <span v-if="item.sub" class="block text-[10px] text-gray-400 truncate">{{ item.sub }}</span>
            </span>
          </template>
        </button>

        <p
          v-if="!popup.items.length"
          class="px-3 py-2 text-[11px] text-gray-400"
        >{{ mentionHint }}</p>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
:deep(.comment-editor .tiptap) {
  outline: none;
  min-height: 44px;
  max-height: 220px;
  overflow-y: auto;
  padding: 8px 12px;
  font-size: 12px;
  color: inherit;
}
:deep(.comment-editor .tiptap p) { margin: 0 0 0.25rem; }
:deep(.comment-editor .tiptap p:last-child) { margin-bottom: 0; }
:deep(.comment-editor .tiptap p.is-editor-empty:first-child::before) {
  content: attr(data-placeholder);
  float: left;
  color: #9ca3af;
  pointer-events: none;
  height: 0;
}
:deep(.comment-editor .tiptap h1) { font-size: 1.15rem; font-weight: 700; margin: 0.35rem 0; }
:deep(.comment-editor .tiptap h2) { font-size: 1.05rem; font-weight: 700; margin: 0.3rem 0; }
:deep(.comment-editor .tiptap h3) { font-size: 0.95rem; font-weight: 700; margin: 0.25rem 0; }
:deep(.comment-editor .tiptap h4) { font-size: 0.85rem; font-weight: 700; margin: 0.2rem 0; }
:deep(.comment-editor .tiptap ul) { list-style: disc; padding-left: 1.15rem; margin: 0.2rem 0; }
:deep(.comment-editor .tiptap ol) { list-style: decimal; padding-left: 1.15rem; margin: 0.2rem 0; }
:deep(.comment-editor .tiptap blockquote) { border-left: 3px solid #d1d5db; padding-left: 0.6rem; color: #6b7280; margin: 0.25rem 0; }
:deep(.comment-editor .tiptap hr) { border-top: 1px solid #e5e7eb; margin: 0.4rem 0; }
:deep(.comment-editor .tiptap table) {
  border-collapse: collapse;
  width: 100%;
  margin: 0.35rem 0;
  font-size: 12px;
  overflow: hidden;
  table-layout: fixed;
}
:deep(.comment-editor .tiptap th),
:deep(.comment-editor .tiptap td) {
  border: 1px solid #d1d5db;
  padding: 4px 8px;
  vertical-align: top;
  position: relative;
  box-sizing: border-box;
  min-width: 60px;
  word-break: break-word;
}
:deep(.comment-editor .tiptap th) {
  background: #f3f4f6;
  font-weight: 600;
  color: #374151;
}
:global(html.dark .comment-editor .tiptap th) {
  background: #222;
  color: #d4d4d8;
  border-color: #333;
}
:global(html.dark .comment-editor .tiptap td) {
  border-color: #444;
}
:deep(.comment-editor .tiptap .selectedCell::after) {
  content: "";
  position: absolute;
  inset: 0;
  background: rgba(59, 130, 246, 0.12);
  pointer-events: none;
}
:deep(.comment-editor .tiptap ul[data-type="taskList"]) { list-style: none; padding-left: 0; }
:deep(.comment-editor .tiptap ul[data-type="taskList"] li) { display: flex; align-items: flex-start; gap: 0.4rem; }
:deep(.comment-editor .tiptap ul[data-type="taskList"] li > label) { flex: 0 0 auto; margin-top: 0.1rem; }
:deep(.comment-editor .tiptap ul[data-type="taskList"] li > div) { flex: 1 1 auto; }
:deep(.comment-editor .mention) {
  color: var(--color-primary);
  background: color-mix(in srgb, var(--color-primary) 12%, transparent);
  border-radius: 4px;
  padding: 0 3px;
  font-weight: 500;
}
</style>
