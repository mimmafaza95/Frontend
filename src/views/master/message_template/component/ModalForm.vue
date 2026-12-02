<script setup>
import { ref, computed, watch, nextTick } from "vue";
import WikuIcon from "@/components/WikuIcon.vue";
import { useMessageTemplateStore } from "@/store/modules/messageTemplate";
import { useToastStore } from "@/stores/toast";
import { useEditor, EditorContent } from "@tiptap/vue-3";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";

const props = defineProps({ visible: Boolean, template: { type: Object, default: null } });
const emit = defineEmits(["update:visible", "saved"]);

const store = useMessageTemplateStore();
const toast = useToastStore();
const loading = ref(false);
const aiLoading = ref(false);
const aiPrompt = ref("");

const isEdit = computed(() => !!props.template?.id);

const form = ref({
  name: "",
  type: "CUSTOM",
  channel: "whatsapp",
  subject: "",
  content: "",
  description: "",
  isDefault: false,
  isActive: true,
});

const validate = ref({ name: "", type: "", content: "" });

const typeOptions = [
  { label: "Pending — Tagihan belum dibayar", value: "PENDING" },
  { label: "Berhasil — Pembayaran sukses", value: "SUCCESS" },
  { label: "Dibatalkan — Tagihan dibatalkan", value: "CANCEL" },
  { label: "Gagal — Pembayaran gagal", value: "FAILED" },
  { label: "Custom — Template umum", value: "CUSTOM" },
];

const channelOptions = [
  { label: "WhatsApp", value: "whatsapp", icon: "message-circle" },
  { label: "Email", value: "email", icon: "mail" },
];

const variableGroups = [
  {
    label: "Pelanggan",
    vars: ["nama_pelanggan", "id_pelanggan", "wilayah", "odp"],
  },
  {
    label: "Paket & Tagihan",
    vars: ["paket", "harga_paket", "kecepatan", "total", "jatuh_tempo", "invoice_id", "tanggal_tagihan", "status_pembayaran", "payment_link", "harga_promo", "promo_title"],
  },
  {
    label: "Perusahaan",
    vars: ["company_name", "company_email", "company_whatsapp", "company_bank"],
  },
];

const editorEl = ref(null);

const editor = useEditor({
  content: "",
  extensions: [
    StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
    Placeholder.configure({ placeholder: "Tulis konten email di sini..." }),
  ],
  onUpdate: ({ editor: ed }) => {
    form.value.content = ed.getHTML();
  },
});

watch(() => form.value.channel, (ch) => {
  if (ch === "email" && editor.value && form.value.content) {
    editor.value.commands.setContent(form.value.content);
  }
});

watch(() => props.visible, async (v) => {
  if (!v) return;
  if (isEdit.value) {
    form.value = {
      name: props.template.name || "",
      type: props.template.type || "CUSTOM",
      channel: props.template.channel || "whatsapp",
      subject: props.template.subject || "",
      content: props.template.content || "",
      description: props.template.description || "",
      isDefault: props.template.isDefault || false,
      isActive: props.template.isActive !== false,
    };
  } else {
    resetForm();
  }
  await nextTick();
  if (form.value.channel === "email" && editor.value && form.value.content) {
    editor.value.commands.setContent(form.value.content);
  }
});

function insertVariable(key) {
  const tag = `[${key}]`;
  if (form.value.channel === "email" && editor.value) {
    editor.value.chain().focus().insertContent(tag).run();
  } else {
    form.value.content += tag;
  }
}

function resetForm() {
  form.value = { name: "", type: "CUSTOM", channel: "whatsapp", subject: "", content: "", description: "", isDefault: false, isActive: true };
  validate.value = { name: "", type: "", content: "" };
  if (editor.value) editor.value.commands.setContent("");
}

function validateForm() {
  let ok = true;
  validate.value = { name: "", type: "", content: "" };
  if (!form.value.name.trim()) { validate.value.name = "Nama template wajib diisi"; ok = false; }
  if (!form.value.type) { validate.value.type = "Tipe wajib dipilih"; ok = false; }
  if (!form.value.content.trim()) { validate.value.content = "Konten pesan wajib diisi"; ok = false; }
  return ok;
}

async function generateAi() {
  if (!aiPrompt.value.trim()) { toast.warn("Peringatan", "Masukkan instruksi untuk AI"); return; }
  aiLoading.value = true;
  try {
    const res = await store.aiGenerate(aiPrompt.value, form.value.type);
    if (res.success) {
      form.value.content = res.data;
      if (form.value.channel === "email" && editor.value) {
        editor.value.commands.setContent(res.data);
      }
      toast.success("Berhasil", "Template berhasil di-generate oleh AI");
    }
  } catch (err) {
    toast.error("Gagal", err.response?.data?.message || "Gagal generate template AI");
  } finally {
    aiLoading.value = false;
  }
}

async function submit() {
  if (!validateForm()) return;
  loading.value = true;
  try {
    const payload = { ...form.value };
    if (form.value.channel !== "email") delete payload.subject;
    let res;
    if (isEdit.value) {
      res = await store.update(props.template.id, payload);
    } else {
      res = await store.create(payload);
    }
    if (res.success) {
      toast.success("Berhasil", res.message);
      emit("saved");
      emit("update:visible", false);
    } else {
      toast.error("Gagal", res.message);
    }
  } catch (err) {
    toast.error("Gagal", err.response?.data?.message || "Terjadi kesalahan");
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <Teleport to="body">
    <div v-if="visible" class="fixed inset-0 z-[9995] flex items-start justify-center pt-[5vh]">
      <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" />
      <div class="relative bg-white dark:bg-[#181818] rounded-lg shadow-xl border border-gray-200 dark:border-[#2a2a2a] w-full max-w-2xl mx-3 max-h-[90vh] overflow-y-auto">
        <div class="flex items-center justify-between px-3.5 py-2.5 border-b border-gray-100 dark:border-[#2a2a2a] sticky top-0 bg-white dark:bg-[#181818] z-10">
          <h3 class="text-sm font-semibold text-gray-900 dark:text-white">{{ isEdit ? 'Edit Template' : 'Tambah Template Baru' }}</h3>
          <button @click="emit('update:visible', false)" class="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 cursor-pointer border-0 bg-transparent p-1">&times;</button>
        </div>
        <form @submit.prevent="submit" class="px-3.5 py-3 space-y-4">
          <!-- Name + Type -->
          <div class="grid grid-cols-2 gap-3">
            <div class="space-y-1">
              <label class="text-xs font-medium text-gray-700 dark:text-zinc-300">Nama Template <span class="text-red-500">*</span></label>
              <input v-model="form.name" placeholder="Contoh: Tagihan Bulanan" class="w-full px-2.5 py-1.5 text-xs border border-gray-300 dark:border-[#444] rounded-lg bg-white dark:bg-[#222] text-gray-900 dark:text-zinc-200 placeholder-gray-400 dark:placeholder-[#666] focus:outline-none focus:ring-1 focus:ring-primary" />
              <p v-if="validate.name" class="text-[10px] text-red-500">{{ validate.name }}</p>
            </div>
            <div class="space-y-1">
              <label class="text-xs font-medium text-gray-700 dark:text-zinc-300">Tipe <span class="text-red-500">*</span></label>
              <WSelect v-model="form.type" :options="typeOptions" class="w-full" :error="!!validate.type" />
              <p v-if="validate.type" class="text-[10px] text-red-500">{{ validate.type }}</p>
            </div>
          </div>

          <!-- Channel -->
          <div class="space-y-1">
            <label class="text-xs font-medium text-gray-700 dark:text-zinc-300">Channel <span class="text-red-500">*</span></label>
            <div class="flex gap-2">
              <button
                v-for="ch in channelOptions" :key="ch.value"
                type="button"
                @click="form.channel = ch.value"
                class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium border transition-all cursor-pointer"
                :class="form.channel === ch.value ? 'bg-primary text-white border-primary' : 'bg-white dark:bg-[#222] text-gray-700 dark:text-zinc-300 border-gray-200 dark:border-[#444] hover:border-primary'"
              >
                <WikuIcon :name="ch.icon" size="13" />
                {{ ch.label }}
              </button>
            </div>
          </div>

          <!-- Email Subject -->
          <div v-if="form.channel === 'email'" class="space-y-1">
            <label class="text-xs font-medium text-gray-700 dark:text-zinc-300">Subjek Email <span class="text-red-500">*</span></label>
            <input v-model="form.subject" placeholder="Contoh: Tagihan Internet [company_name]" class="w-full px-2.5 py-1.5 text-xs border border-gray-300 dark:border-[#444] rounded-lg bg-white dark:bg-[#222] text-gray-900 dark:text-zinc-200 placeholder-gray-400 dark:placeholder-[#666] focus:outline-none focus:ring-1 focus:ring-primary" />
          </div>

          <!-- Variables + AI -->
          <div class="bg-blue-50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/50 rounded-lg p-3 space-y-2">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-1.5">
                <WikuIcon name="zap" size="13" class="text-primary" />
                <span class="text-xs font-medium text-gray-700 dark:text-zinc-300">Variabel</span>
              </div>
              <div class="flex items-center gap-1.5">
                <input v-model="aiPrompt" placeholder="Instruksi untuk AI..." class="w-44 px-2 py-1 text-[10px] border border-gray-300 dark:border-[#444] rounded bg-white dark:bg-[#222] text-gray-900 dark:text-zinc-200 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-primary" />
                <button type="button" @click="generateAi" :disabled="aiLoading" class="flex items-center gap-1 px-2 py-1 rounded text-[10px] font-medium text-white bg-purple-500 hover:bg-purple-600 disabled:opacity-50 transition-colors cursor-pointer border-0">
                  <template v-if="aiLoading">
                    <WikuIcon name="loader-2" size="10" class="animate-spin" />
                  </template>
                  <template v-else>
                    <WikuIcon name="sparkles" size="10" />
                  </template>
                  Generate AI
                </button>
              </div>
            </div>
            <div class="space-y-1">
              <div v-for="group in variableGroups" :key="group.label" class="flex items-start gap-2">
                <span class="text-[10px] font-semibold text-gray-500 dark:text-zinc-400 w-20 shrink-0 mt-0.5">{{ group.label }}:</span>
                <div class="flex flex-wrap gap-1">
                  <button
                    v-for="v in group.vars" :key="v"
                    type="button"
                    @click="insertVariable(v)"
                    class="px-1.5 py-0.5 rounded bg-white dark:bg-[#222] border border-blue-200 dark:border-blue-800 text-[10px] font-mono text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 transition-colors cursor-pointer"
                  >[{{ v }}]</button>
                </div>
              </div>
            </div>
          </div>

          <!-- Content: WhatsApp (plain text) -->
          <div v-if="form.channel === 'whatsapp'" class="space-y-1">
            <div class="flex items-center justify-between">
              <label class="text-xs font-medium text-gray-700 dark:text-zinc-300">Konten Pesan <span class="text-red-500">*</span></label>
              <span class="text-[9px] text-gray-400 dark:text-zinc-500">Klik variabel di atas</span>
            </div>
            <textarea v-model="form.content" rows="8" placeholder="Tulis konten pesan WhatsApp di sini..." class="w-full px-2.5 py-1.5 text-xs font-mono border border-gray-300 dark:border-[#444] rounded-lg bg-white dark:bg-[#222] text-gray-900 dark:text-zinc-200 placeholder-gray-400 dark:placeholder-[#666] focus:outline-none focus:ring-1 focus:ring-primary resize-none" />
            <p v-if="validate.content" class="text-[10px] text-red-500">{{ validate.content }}</p>
          </div>

          <!-- Content: Email (rich text editor) -->
          <div v-if="form.channel === 'email'" class="space-y-1">
            <div class="flex items-center justify-between">
              <label class="text-xs font-medium text-gray-700 dark:text-zinc-300">Konten Email <span class="text-red-500">*</span></label>
              <span class="text-[9px] text-gray-400 dark:text-zinc-500">Klik variabel di atas</span>
            </div>
            <!-- Toolbar -->
            <div v-if="editor" class="flex items-center gap-0.5 p-1.5 border border-gray-200 dark:border-[#444] rounded-t-lg bg-gray-50 dark:bg-[#1a1a1a] flex-wrap">
              <button type="button" @click="editor.chain().focus().toggleBold().run()" class="p-1 rounded text-gray-500 hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-[#333] transition-colors cursor-pointer border-0 bg-transparent" :class="{ 'bg-gray-200 dark:bg-[#333] text-primary': editor.isActive('bold') }">
                <WikuIcon name="bold" size="13" />
              </button>
              <button type="button" @click="editor.chain().focus().toggleItalic().run()" class="p-1 rounded text-gray-500 hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-[#333] transition-colors cursor-pointer border-0 bg-transparent" :class="{ 'bg-gray-200 dark:bg-[#333] text-primary': editor.isActive('italic') }">
                <WikuIcon name="italic" size="13" />
              </button>
              <span class="w-px h-4 bg-gray-300 dark:bg-[#444] mx-0.5" />
              <button type="button" @click="editor.chain().focus().toggleHeading({ level: 1 }).run()" class="p-1 rounded text-gray-500 hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-[#333] transition-colors cursor-pointer border-0 bg-transparent text-[11px] font-bold" :class="{ 'bg-gray-200 dark:bg-[#333] text-primary': editor.isActive('heading', { level: 1 }) }">H1</button>
              <button type="button" @click="editor.chain().focus().toggleHeading({ level: 2 }).run()" class="p-1 rounded text-gray-500 hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-[#333] transition-colors cursor-pointer border-0 bg-transparent text-[11px] font-bold" :class="{ 'bg-gray-200 dark:bg-[#333] text-primary': editor.isActive('heading', { level: 2 }) }">H2</button>
              <button type="button" @click="editor.chain().focus().toggleHeading({ level: 3 }).run()" class="p-1 rounded text-gray-500 hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-[#333] transition-colors cursor-pointer border-0 bg-transparent text-[11px] font-bold" :class="{ 'bg-gray-200 dark:bg-[#333] text-primary': editor.isActive('heading', { level: 3 }) }">H3</button>
              <span class="w-px h-4 bg-gray-300 dark:bg-[#444] mx-0.5" />
              <button type="button" @click="editor.chain().focus().toggleBulletList().run()" class="p-1 rounded text-gray-500 hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-[#333] transition-colors cursor-pointer border-0 bg-transparent" :class="{ 'bg-gray-200 dark:bg-[#333] text-primary': editor.isActive('bulletList') }">
                <WikuIcon name="list" size="13" />
              </button>
              <button type="button" @click="editor.chain().focus().toggleOrderedList().run()" class="p-1 rounded text-gray-500 hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-[#333] transition-colors cursor-pointer border-0 bg-transparent" :class="{ 'bg-gray-200 dark:bg-[#333] text-primary': editor.isActive('orderedList') }">
                <WikuIcon name="list-ordered" size="13" />
              </button>
              <span class="w-px h-4 bg-gray-300 dark:bg-[#444] mx-0.5" />
              <button type="button" @click="editor.chain().focus().setHorizontalRule().run()" class="p-1 rounded text-gray-500 hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-[#333] transition-colors cursor-pointer border-0 bg-transparent">
                <WikuIcon name="minus" size="13" />
              </button>
            </div>
            <!-- Editor -->
            <div class="border-x border-b border-gray-200 dark:border-[#444] rounded-b-lg bg-white dark:bg-[#222] prose-custom">
              <EditorContent :editor="editor" class="px-2.5 py-1.5 text-xs min-h-[200px] focus:outline-none" />
            </div>
            <p v-if="validate.content" class="text-[10px] text-red-500">{{ validate.content }}</p>
          </div>

          <!-- Description -->
          <div class="space-y-1">
            <label class="text-xs font-medium text-gray-700 dark:text-zinc-300">Deskripsi <span class="text-gray-400">(opsional)</span></label>
            <input v-model="form.description" placeholder="Deskripsi singkat template ini..." class="w-full px-2.5 py-1.5 text-xs border border-gray-300 dark:border-[#444] rounded-lg bg-white dark:bg-[#222] text-gray-900 dark:text-zinc-200 placeholder-gray-400 dark:placeholder-[#666] focus:outline-none focus:ring-1 focus:ring-primary" />
          </div>

          <!-- Options -->
          <div class="flex items-center gap-6 pt-1">
            <label class="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" v-model="form.isDefault" class="w-3.5 h-3.5 rounded border-gray-300 dark:border-[#444] text-primary focus:ring-primary" />
              <span class="text-xs text-gray-700 dark:text-zinc-300">Jadikan default untuk tipe ini</span>
            </label>
            <label class="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" v-model="form.isActive" class="w-3.5 h-3.5 rounded border-gray-300 dark:border-[#444] text-primary focus:ring-primary" />
              <span class="text-xs text-gray-700 dark:text-zinc-300">Template aktif</span>
            </label>
          </div>

          <!-- Actions -->
          <div class="flex justify-end gap-2 pt-2 border-t border-gray-100 dark:border-[#2a2a2a]">
            <button type="button" @click="emit('update:visible', false)" class="px-3 py-1.5 rounded-lg text-xs font-medium text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">Batal</button>
            <button type="submit" :disabled="loading" class="px-4 py-1.5 rounded-lg text-xs font-medium text-white bg-primary hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer border-0">
              <template v-if="loading">
                <span class="flex items-center gap-1"><WikuIcon name="loader-2" size="11" class="animate-spin" /> Menyimpan...</span>
              </template>
              <template v-else>{{ isEdit ? 'Simpan Perubahan' : 'Simpan Template' }}</template>
            </button>
          </div>
        </form>
      </div>
    </div>
  </Teleport>
</template>

<style>
.ProseMirror {
  outline: none;
  min-height: 200px;
}
.ProseMirror p {
  margin: 0.25em 0;
}
.ProseMirror h1 { font-size: 1.4em; font-weight: 700; margin: 0.5em 0 0.25em; }
.ProseMirror h2 { font-size: 1.2em; font-weight: 600; margin: 0.4em 0 0.2em; }
.ProseMirror h3 { font-size: 1.1em; font-weight: 600; margin: 0.3em 0 0.2em; }
.ProseMirror ul, .ProseMirror ol { padding-left: 1.5em; margin: 0.25em 0; }
.ProseMirror li { margin: 0.1em 0; }
.ProseMirror hr { margin: 0.5em 0; border-color: #e5e7eb; }
.ProseMirror p.is-editor-empty:first-child::before {
  content: attr(data-placeholder);
  float: left;
  color: #9ca3af;
  pointer-events: none;
  height: 0;
}
.dark .ProseMirror p.is-editor-empty:first-child::before {
  color: #6b7280;
}
</style>
