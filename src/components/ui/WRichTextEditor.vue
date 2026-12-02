<script setup>
import { watch } from "vue";
import { useEditor, EditorContent } from "@tiptap/vue-3";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import WikuIcon from "@/components/WikuIcon.vue";

const props = defineProps({
  modelValue: { type: String, default: "" },
  placeholder: { type: String, default: "Tulis di sini..." },
  minHeight: { type: String, default: "200px" },
  variables: { type: Array, default: () => [] },
});

const emit = defineEmits(["update:modelValue"]);

const editor = useEditor({
  content: props.modelValue || "",
  extensions: [
    StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
    Placeholder.configure({ placeholder: props.placeholder }),
  ],
  onUpdate: ({ editor: ed }) => emit("update:modelValue", ed.getHTML()),
});

watch(
  () => props.modelValue,
  (val) => {
    const ed = editor.value;
    if (!ed) return;
    if ((val || "") !== ed.getHTML()) ed.commands.setContent(val || "");
  }
);

function insertVariable(key) {
  const ed = editor.value;
  if (!ed) return;
  ed.chain().focus().insertContent(`[${key}]`).run();
}

const btn =
  "p-1 rounded text-gray-500 dark:text-[#a3a3a3] hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-[#333] transition-colors cursor-pointer border-0 bg-transparent disabled:opacity-40";
const active = "bg-gray-200 dark:bg-[#333] text-primary";
</script>

<template>
  <div class="space-y-1.5">
    <div v-if="variables.length" class="flex flex-wrap gap-1">
      <button
        v-for="v in variables"
        :key="v"
        type="button"
        class="text-[10px] font-medium px-1.5 py-0.5 rounded bg-gray-100 dark:bg-[#222] text-gray-600 dark:text-[#a3a3a3] hover:bg-primary/10 hover:text-primary transition-colors cursor-pointer border-0"
        @click="insertVariable(v)"
      >
        {{ v }}
      </button>
    </div>

    <div v-if="editor" class="flex items-center gap-0.5 p-1.5 border border-gray-200 dark:border-[#333] rounded-t-md bg-gray-50 dark:bg-[#1a1a1a] flex-wrap">
      <button type="button" :class="[btn, editor.isActive('bold') && active]" @click="editor.chain().focus().toggleBold().run()">
        <WikuIcon name="bold" size="13" />
      </button>
      <button type="button" :class="[btn, editor.isActive('italic') && active]" @click="editor.chain().focus().toggleItalic().run()">
        <WikuIcon name="italic" size="13" />
      </button>
      <span class="w-px h-4 bg-gray-300 dark:bg-[#444] mx-0.5" />
      <button type="button" :class="[btn, 'text-[11px] font-bold', editor.isActive('heading', { level: 1 }) && active]" @click="editor.chain().focus().toggleHeading({ level: 1 }).run()">H1</button>
      <button type="button" :class="[btn, 'text-[11px] font-bold', editor.isActive('heading', { level: 2 }) && active]" @click="editor.chain().focus().toggleHeading({ level: 2 }).run()">H2</button>
      <button type="button" :class="[btn, 'text-[11px] font-bold', editor.isActive('heading', { level: 3 }) && active]" @click="editor.chain().focus().toggleHeading({ level: 3 }).run()">H3</button>
      <span class="w-px h-4 bg-gray-300 dark:bg-[#444] mx-0.5" />
      <button type="button" :class="[btn, editor.isActive('bulletList') && active]" @click="editor.chain().focus().toggleBulletList().run()">
        <WikuIcon name="list" size="13" />
      </button>
      <button type="button" :class="[btn, editor.isActive('orderedList') && active]" @click="editor.chain().focus().toggleOrderedList().run()">
        <WikuIcon name="list-ordered" size="13" />
      </button>
      <span class="w-px h-4 bg-gray-300 dark:bg-[#444] mx-0.5" />
      <button type="button" :class="btn" @click="editor.chain().focus().setHorizontalRule().run()">
        <WikuIcon name="minus" size="13" />
      </button>
    </div>

    <div class="border rounded-b-md bg-white dark:bg-[#222] overflow-hidden" :class="editor ? 'border-gray-200 dark:border-[#333]' : 'border-gray-200 dark:border-[#333] rounded-md'">
      <EditorContent :editor="editor" class="px-2.5 py-2 text-xs text-gray-900 dark:text-zinc-200 focus:outline-none" :style="{ minHeight }" />
    </div>
  </div>
</template>

<style scoped>
:deep(.tiptap) {
  outline: none;
}
:deep(.tiptap p) {
  margin: 0 0 0.5rem;
}
:deep(.tiptap h1) { font-size: 1.25rem; font-weight: 700; margin: 0.5rem 0; }
:deep(.tiptap h2) { font-size: 1.1rem; font-weight: 700; margin: 0.5rem 0; }
:deep(.tiptap h3) { font-size: 0.95rem; font-weight: 700; margin: 0.5rem 0; }
:deep(.tiptap ul) { list-style: disc; padding-left: 1.25rem; margin: 0.25rem 0; }
:deep(.tiptap ol) { list-style: decimal; padding-left: 1.25rem; margin: 0.25rem 0; }
:deep(.tiptap hr) { border-top: 1px solid #e5e7eb; margin: 0.5rem 0; }
:deep(.tiptap p.is-editor-empty:first-child::before) {
  content: attr(data-placeholder);
  float: left;
  color: #9ca3af;
  pointer-events: none;
  height: 0;
}
</style>
