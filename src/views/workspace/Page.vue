<script setup>
import { ref, computed, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import WikuIcon from "@/components/WikuIcon.vue";
import BlockRenderer from "@/components/workspace/BlockRenderer.vue";
import { useCustomPagesStore } from "@/store/modules/customPages";
import { useToastStore } from "@/stores/toast";
import { useConfirmStore } from "@/stores/confirm";

const route = useRoute();
const router = useRouter();
const store = useCustomPagesStore();
const toast = useToastStore();
const confirm = useConfirmStore();

const showAddBlock = ref(false);

const page = computed(() => store.getBySlug(route.params.slug));

watch(() => route.params.slug, () => {
  if (!page.value) router.push("/workspace");
}, { immediate: true });

const blockTypes = [
  { type: "notes", label: "Catatan", icon: "sticky-note", desc: "Teks bebas / markdown" },
  { type: "stat", label: "Statistik", icon: "bar-chart", desc: "Kartu angka ringkasan" },
  { type: "link", label: "Shortcut", icon: "link", desc: "Kumpulan link ke halaman lain" },
  { type: "embed", label: "Embed", icon: "globe", desc: "Iframe dashboard eksternal" },
  { type: "list", label: "Tabel", icon: "table", desc: "Tabel data sederhana" },
];

const defaultData = {
  notes: { content: "" },
  stat: { title: "Judul", value: "0", icon: "bar-chart", color: "#769cfb" },
  link: { links: [] },
  embed: { url: "", title: "", height: 400 },
  list: { title: "", headers: [], rows: [] },
};

function addBlock(type) {
  store.addBlock(page.value.slug, { type, data: defaultData[type] || {} });
  showAddBlock.value = false;
  toast.success("Berhasil", "Blok berhasil ditambahkan");
}

function removeBlock(blockId) {
  confirm.show({
    title: "Hapus Blok",
    message: "Yakin ingin menghapus blok ini?",
    onAccept: () => {
      store.removeBlock(page.value.slug, blockId);
      toast.success("Berhasil", "Blok berhasil dihapus");
    },
  });
}

function updateBlock(blockId, data) {
  store.updateBlock(page.value.slug, blockId, data);
}

function deletePage() {
  confirm.show({
    title: "Hapus Halaman",
    message: `Yakin ingin menghapus halaman "${page.value?.name}"?`,
    onAccept: () => {
      store.remove(page.value.slug);
      toast.success("Berhasil", "Halaman berhasil dihapus");
      router.push("/workspace");
    },
  });
}

const sortedBlocks = computed(() => {
  return [...(page.value?.blocks || [])].sort((a, b) => a.order - b.order);
});
</script>

<template>
  <div class="h-full flex flex-col" v-if="page">
    <!-- Toolbar -->
    <div class="h-10 flex items-center justify-between px-4 border-b border-gray-200 dark:border-[#262626] flex-shrink-0">
      <div class="flex items-center gap-2 min-w-0">
        <div class="flex items-center gap-1.5 text-[10px] text-gray-500 dark:text-[#878787]">
          <WikuIcon :name="page.icon || 'file-text'" size="13" :color="page.color" />
          <span class="font-semibold text-gray-700 dark:text-zinc-300 truncate">{{ page.name }}</span>
        </div>
        <span v-if="page.isCustom" class="px-1.5 py-0.5 rounded text-[9px] font-medium bg-primary/10 text-primary">Custom</span>
      </div>
      <div class="flex items-center gap-2">
        <div class="flex overflow-hidden rounded bg-primary text-white cursor-pointer">
          <span @click="showAddBlock = true" class="px-2.5 py-1 text-[11px] font-medium border-r border-primary-dark flex items-center gap-1 hover:bg-primary-hover transition-colors">
            <WikuIcon name="plus" size="11" /> Tambah Blok
          </span>
          <span @click="showAddBlock = true" class="px-1.5 py-1 hover:bg-primary-hover transition-colors"><WikuIcon name="chevron-down" size="11" /></span>
        </div>
        <button v-if="page.isCustom" @click="deletePage" title="Hapus Halaman" class="p-1.5 rounded text-gray-400 hover:text-red-500 hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">
          <WikuIcon name="trash-2" size="13" />
        </button>
      </div>
    </div>

    <div class="flex-1 overflow-auto p-4">
      <!-- Blocks grid -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div v-for="block in sortedBlocks" :key="block.id" class="relative group" :class="block.type === 'embed' || block.type === 'notes' ? 'sm:col-span-2 lg:col-span-3' : ''">
          <button @click="removeBlock(block.id)" class="absolute -top-2 -right-2 z-10 w-5 h-5 rounded-full bg-red-500 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer border-0 text-[10px] hover:bg-red-600">&times;</button>
          <BlockRenderer :block="block" @update="(data) => updateBlock(block.id, data)" />
        </div>
      </div>

      <!-- Empty state -->
      <div v-if="sortedBlocks.length === 0" class="flex items-center justify-center py-20 text-[11px] text-gray-400 dark:text-[#878787]">
        <div class="text-center">
          <WikuIcon name="layout-grid" size="32" class="mx-auto mb-2 text-gray-300 dark:text-[#555]" />
          <p>Halaman masih kosong</p>
          <button @click="showAddBlock = true" class="mt-3 px-3 py-1.5 rounded-lg text-xs font-medium bg-primary text-white hover:bg-primary-hover transition-colors cursor-pointer border-0">
            Tambah Blok Pertama
          </button>
        </div>
      </div>
    </div>

    <!-- Add Block Popover -->
    <Teleport to="body">
      <div v-if="showAddBlock" class="fixed inset-0 z-[9995] flex items-start justify-center pt-[15vh]">
        <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" />
        <div class="relative bg-white dark:bg-[#181818] rounded-lg shadow-xl border border-gray-200 dark:border-[#2a2a2a] w-full max-w-sm mx-3">
          <div class="flex items-center justify-between px-3.5 py-2.5 border-b border-gray-100 dark:border-[#2a2a2a]">
            <h3 class="text-sm font-semibold text-gray-900 dark:text-white">Tambah Blok</h3>
            <button @click="showAddBlock = false" class="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 cursor-pointer border-0 bg-transparent p-1">&times;</button>
          </div>
          <div class="p-3 space-y-1">
            <button
              v-for="bt in blockTypes" :key="bt.type"
              @click="addBlock(bt.type)"
              class="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent text-left"
            >
              <div class="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <WikuIcon :name="bt.icon" size="14" class="text-primary" />
              </div>
              <div class="min-w-0">
                <p class="text-xs font-medium text-gray-900 dark:text-white">{{ bt.label }}</p>
                <p class="text-[10px] text-gray-400 dark:text-zinc-500">{{ bt.desc }}</p>
              </div>
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>

  <!-- Page not found -->
  <div v-else class="h-full flex items-center justify-center text-[11px] text-gray-400 dark:text-[#878787]">
    <div class="text-center">
      <WikuIcon name="file-x" size="32" class="mx-auto mb-2" />
      <p>Halaman tidak ditemukan</p>
    </div>
  </div>
</template>
