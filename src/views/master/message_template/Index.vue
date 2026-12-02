<script setup>
import { ref, computed, onMounted } from "vue";
import WikuIcon from "@/components/WikuIcon.vue";
import { useMessageTemplateStore } from "@/store/modules/messageTemplate";
import { useToastStore } from "@/stores/toast";
import { useConfirmStore } from "@/stores/confirm";
import ModalForm from "./component/ModalForm.vue";

const store = useMessageTemplateStore();
const toast = useToastStore();
const confirm = useConfirmStore();

const openModal = ref(false);
const selectedTemplate = ref(null);
const filterType = ref("");
const filterChannel = ref("");

const typeOptions = [
  { label: "Semua Tipe", value: "" },
  { label: "Pending", value: "PENDING" },
  { label: "Berhasil", value: "SUCCESS" },
  { label: "Dibatalkan", value: "CANCEL" },
  { label: "Gagal", value: "FAILED" },
  { label: "Custom", value: "CUSTOM" },
];

const channelOptions = [
  { label: "Semua Channel", value: "" },
  { label: "WhatsApp", value: "whatsapp", icon: "message-circle" },
  { label: "Email", value: "email", icon: "mail" },
];

const filteredList = computed(() => {
  let result = store.list;
  if (filterType.value) result = result.filter(t => t.type === filterType.value);
  if (filterChannel.value) result = result.filter(t => t.channel === filterChannel.value);
  return result;
});

const typeLabels = {
  PENDING: "Pending", SUCCESS: "Berhasil", CANCEL: "Dibatalkan", FAILED: "Gagal", CUSTOM: "Custom",
};

const typeColors = {
  PENDING: "bg-yellow-100 dark:bg-yellow-900/20 text-yellow-700 dark:text-yellow-400",
  SUCCESS: "bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-400",
  CANCEL: "bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-400",
  FAILED: "bg-red-100 dark:bg-red-900/20 text-red-700 dark:text-red-400",
  CUSTOM: "bg-blue-100 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400",
};

const channelIcons = { whatsapp: "message-circle", email: "mail" };
const channelLabels = { whatsapp: "WhatsApp", email: "Email" };

onMounted(() => { store.fetchList(); });

function openCreate() { selectedTemplate.value = null; openModal.value = true; }
function openEdit(t) { selectedTemplate.value = { ...t }; openModal.value = true; }

function onSaved() {
  openModal.value = false;
  store.fetchList();
}

function setDefault(t) {
  store.setDefault(t.id).then(res => {
    if (res.success) { toast.success("Berhasil", res.message); store.fetchList(); }
  });
}

function remove(t) {
  confirm.show({
    title: "Hapus Template",
    message: `Yakin ingin menghapus template "${t.name}"?`,
    onAccept: async () => {
      const res = await store.remove(t.id);
      if (res.success) { toast.success("Berhasil", res.message); }
    },
  });
}
</script>

<template>
  <div class="h-full flex flex-col">
    <!-- Toolbar -->
    <div class="h-10 flex items-center justify-between px-4 border-b border-gray-200 dark:border-[#262626] flex-shrink-0">
      <div class="flex items-center gap-2">
        <div class="flex items-center gap-1.5 text-[10px] text-gray-500 dark:text-[#878787]">
          <WikuIcon name="file-text" size="13" color="#4f46e5" />
          <span class="font-semibold text-gray-700 dark:text-zinc-300">Template Pesan</span>
        </div>
      </div>
      <div class="flex items-center gap-3">
        <div class="flex overflow-hidden rounded bg-primary text-white cursor-pointer">
          <span @click="openCreate" class="px-2.5 py-1 text-[11px] font-medium border-r border-primary-dark flex items-center gap-1 hover:bg-primary-hover transition-colors">
            <WikuIcon name="plus" size="11" /> Tambah Template
          </span>
          <span @click="openCreate" class="px-1.5 py-1 hover:bg-primary-hover transition-colors"><WikuIcon name="chevron-down" size="11" /></span>
        </div>
      </div>
    </div>

    <div class="flex-1 overflow-auto p-4 space-y-4">
      <!-- Info + Filters -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div class="space-y-1">
          <label class="text-[10px] font-medium text-gray-500 dark:text-zinc-400">Filter Tipe</label>
          <WSelect v-model="filterType" :options="typeOptions" size="xs" class="w-full" />
        </div>
        <div class="space-y-1">
          <label class="text-[10px] font-medium text-gray-500 dark:text-zinc-400">Filter Channel</label>
          <WSelect v-model="filterChannel" :options="channelOptions" size="xs" class="w-full" />
        </div>
        <div class="bg-blue-50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/50 rounded-lg p-3">
          <div class="flex items-start gap-2">
            <WikuIcon name="info" size="14" class="text-primary mt-0.5 shrink-0" />
            <div>
              <p class="text-[10px] font-semibold text-gray-700 dark:text-zinc-300">Variabel Tersedia</p>
              <code class="text-[9px] text-gray-500 dark:text-zinc-400">[nama_pelanggan], [paket], [total], [payment_link], [company_name] ...</code>
            </div>
          </div>
        </div>
      </div>

      <!-- Loading -->
      <div v-if="store.loading" class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        <div v-for="n in 3" :key="n" class="bg-white dark:bg-[#151515] border border-gray-200 dark:border-[#262626] rounded-lg p-4 space-y-3">
          <div class="h-4 bg-gray-200 dark:bg-[#333] rounded animate-pulse w-2/3" />
          <div class="h-12 bg-gray-200 dark:bg-[#333] rounded animate-pulse" />
          <div class="h-3 bg-gray-200 dark:bg-[#333] rounded animate-pulse w-1/3" />
        </div>
      </div>

      <!-- Empty -->
      <div v-else-if="filteredList.length === 0" class="flex items-center justify-center py-16 text-[11px] text-gray-400 dark:text-[#878787]">
        <div class="text-center">
          <WikuIcon name="file-text" size="32" class="mx-auto mb-2 text-gray-300 dark:text-[#555]" />
          <p>Belum ada template pesan</p>
        </div>
      </div>

      <!-- Template Cards -->
      <div v-else class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        <div v-for="t in filteredList" :key="t.id" class="bg-white dark:bg-[#151515] border border-gray-200 dark:border-[#262626] rounded-lg overflow-hidden hover:shadow-md dark:hover:shadow-[#111] transition-all group">
          <!-- Card Header -->
          <div class="p-3.5 border-b border-gray-100 dark:border-[#262626]">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2 mb-1">
                  <span class="text-xs font-semibold text-gray-900 dark:text-white truncate">{{ t.name }}</span>
                  <span v-if="t.isDefault" class="shrink-0 px-1.5 py-0.5 rounded text-[9px] font-bold bg-primary/10 text-primary">Default</span>
                </div>
                <div class="flex items-center gap-1.5">
                  <span class="px-1.5 py-0.5 rounded text-[9px] font-medium" :class="typeColors[t.type] || typeColors.CUSTOM">{{ typeLabels[t.type] || t.type }}</span>
                  <span class="flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-medium bg-gray-100 dark:bg-[#222] text-gray-600 dark:text-zinc-400">
                    <WikuIcon :name="channelIcons[t.channel] || 'mail'" size="10" />
                    {{ channelLabels[t.channel] || t.channel }}
                  </span>
                  <span v-if="!t.isActive" class="px-1.5 py-0.5 rounded text-[9px] font-medium bg-red-100 dark:bg-red-900/20 text-red-600 dark:text-red-400">Nonaktif</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Card Preview -->
          <div class="p-3.5 bg-gray-50 dark:bg-[#1a1a1a] min-h-[60px]">
            <p class="text-[11px] text-gray-600 dark:text-zinc-400 line-clamp-3 whitespace-pre-line font-mono">{{ t.content }}</p>
          </div>

          <!-- Card Footer -->
          <div class="flex items-center justify-between px-3.5 py-2 border-t border-gray-100 dark:border-[#262626]">
            <span class="text-[10px] text-gray-400 dark:text-zinc-500">{{ new Date(t.updatedAt).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) }}</span>
            <div class="flex items-center gap-0.5">
              <button v-if="!t.isDefault" @click="setDefault(t)" title="Jadikan Default" class="p-1 rounded text-gray-400 hover:text-amber-500 hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">
                <WikuIcon name="star" size="12" />
              </button>
              <button @click="openEdit(t)" title="Edit" class="p-1 rounded text-gray-400 hover:text-primary hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">
                <WikuIcon name="pencil" size="12" />
              </button>
              <button @click="remove(t)" title="Hapus" class="p-1 rounded text-gray-400 hover:text-red-500 hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">
                <WikuIcon name="trash-2" size="12" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <ModalForm :visible="openModal" :template="selectedTemplate" @update:visible="openModal = $event" @saved="onSaved" />
  </div>
</template>
