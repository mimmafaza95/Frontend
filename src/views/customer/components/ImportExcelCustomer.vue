<script setup>
import { ref, computed, onMounted } from "vue";
import { saveAs } from "file-saver";
import ApiService from "@/service/ApiService";
import WikuIcon from "@/components/WikuIcon.vue";
import { useToastStore } from "@/stores/toast";
import { useMikrotikStore } from "@/store/modules/mikrotik";
import { useRegionStore } from "@/store/modules/region";

const props = defineProps({
  modelValue: Boolean,
  scope: { type: String, default: "customer" },
});
const emit = defineEmits(["update:modelValue", "saved"]);
const isMitra = computed(() => props.scope === "mitra");

const toast = useToastStore();
const mikrotikStore = useMikrotikStore();
const regionStore = useRegionStore();

const open = computed({
  get: () => props.modelValue,
  set: (v) => emit("update:modelValue", v),
});

const mikrotikId = ref("");
const vendorRegionId = ref("");
const file = ref(null);
const fileName = ref("");
const loading = ref(false);
const errors = ref([]);

const mikrotikList = computed(() => mikrotikStore.list || []);
const regionList = computed(() => regionStore.list || []);

onMounted(() => {
  if (!mikrotikStore.list?.length) mikrotikStore.fetchMikrotik().catch(() => {});
  if (!regionStore.list?.length) regionStore.fetchList().catch(() => {});
});

function onFileChange(e) {
  const f = e.target.files?.[0];
  e.target.value = "";
  if (!f) return;
  if (!/\.(xlsx|xls)$/i.test(f.name)) {
    toast.error("Gagal", "File harus berformat Excel (.xlsx atau .xls)", 3000);
    return;
  }
  file.value = f;
  fileName.value = f.name;
  errors.value = [];
}

async function downloadTemplate() {
  try {
    const base = import.meta.env.VITE_APP_BASE_URL;
    const token = localStorage.getItem("accessToken");
    const url = isMitra.value ? "isp/mitra/download_excel_template" : "isp/member/download_excel_template";
    const res = await fetch(`${base}/${url}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error("Gagal mengunduh template");
    const blob = await res.blob();
    saveAs(blob, isMitra.value ? "template_upload_mitra.xlsx" : "template_upload_member.xlsx");
  } catch {
    toast.error("Gagal", "Gagal mengunduh template", 3000);
  }
}

function submit() {
  errors.value = [];
  if (!isMitra.value && !mikrotikId.value) { toast.warn("Validasi", "Server wajib dipilih", 3000); return; }
  if (!file.value) { toast.warn("Validasi", "Pilih file Excel terlebih dahulu", 3000); return; }
  loading.value = true;
  const fd = new FormData();
  fd.append("file", file.value);
  if (!isMitra.value) {
    fd.append("mikrotikSelect", mikrotikId.value);
    if (vendorRegionId.value) fd.append("vendorRegionId", vendorRegionId.value);
  }

  const endpoint = isMitra.value ? "isp/mitra/upload_excel" : "isp/member/upload_excel";
  ApiService.post(endpoint, fd, { headers: { "Content-Type": "multipart/form-data" } })
    .then((res) => {
      if (res.data?.success) {
        toast.success("Berhasil", res.data.message || "Pelajaran berhasil diimport", 4000);
        emit("saved");
        open.value = false;
        reset();
      } else {
        errors.value = res.data?.errors || [];
        toast.error("Gagal", res.data?.message || "Gagal import data", 4000);
      }
    })
    .catch((e) => {
      const d = e.response?.data;
      errors.value = d?.errors || [];
      toast.error("Gagal", d?.message || "Gagal import data", 4000);
    })
    .finally(() => { loading.value = false; });
}

function reset() {
  file.value = null;
  fileName.value = "";
  errors.value = [];
}
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="fixed inset-0 z-[9995] flex items-center justify-center p-3 sm:p-4">
      <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" />
      <div class="relative bg-white dark:bg-[#151515] rounded-xl shadow-xl w-full max-w-lg max-h-[calc(100dvh-1.5rem)] sm:max-h-[90vh] flex flex-col">
        <div class="flex items-center justify-between px-5 py-3 border-b border-gray-100 dark:border-[#2a2a2a] shrink-0">
          <h2 class="text-sm font-bold text-gray-900 dark:text-white">{{ isMitra ? 'Upload Excel Mitra' : 'Upload Excel Pelanggan' }}</h2>
          <button @click="open = false" class="text-gray-400 hover:text-gray-600 dark:hover:text-zinc-300"><WikuIcon name="x" size="16" /></button>
        </div>

        <div class="flex-1 overflow-y-auto p-5 space-y-4">
          <p class="text-[11px] text-gray-500 dark:text-[#8e8e8e]">Upload file Excel untuk menambahkan {{ isMitra ? 'mitra' : 'pelanggan' }} secara massal.</p>

          <div v-if="!isMitra" class="space-y-1">
            <label class="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-[#8e8e8e]">Server <span class="text-red-500">*</span></label>
            <WSelect v-model="mikrotikId" :options="mikrotikList" option-label="name" option-value="id" placeholder="Pilih Server" class="w-full" />
          </div>

          <div v-if="!isMitra" class="space-y-1">
            <label class="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-[#8e8e8e]">Wilayah (opsional)</label>
            <WSelect v-model="vendorRegionId" :options="regionList" option-label="name" option-value="id" placeholder="Semua Wilayah" clearable class="w-full" />
          </div>

          <div class="space-y-1">
            <label class="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-[#8e8e8e]">File Excel <span class="text-red-500">*</span></label>
            <label class="flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-gray-300 dark:border-[#444] bg-gray-50 dark:bg-[#1c1c1c] cursor-pointer hover:border-primary">
              <WikuIcon name="file-spreadsheet" size="16" class="text-green-600" />
              <span class="text-[11px] text-gray-600 dark:text-zinc-300 truncate">{{ fileName || 'Pilih file .xlsx / .xls (maks 5MB)' }}</span>
              <input type="file" accept=".xlsx,.xls" class="hidden" @change="onFileChange" />
            </label>
            <button @click="downloadTemplate" class="inline-flex items-center gap-1 text-[11px] text-primary hover:underline cursor-pointer border-0 bg-transparent p-0 mt-1">
              <WikuIcon name="download" size="11" /> Download Template Excel
            </button>
          </div>

          <div v-if="errors.length" class="rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-900/20 p-3 space-y-1 max-h-40 overflow-y-auto">
            <p class="text-[11px] font-semibold text-amber-700 dark:text-amber-400">{{ errors.length }} baris error:</p>
            <p v-for="(e, i) in errors" :key="i" class="text-[10px] text-amber-700 dark:text-amber-400">{{ e.row ? 'Baris ' + e.row + ': ' : '' }}{{ e.message || e }}</p>
          </div>
        </div>

        <div class="flex justify-end gap-2 px-5 py-3 border-t border-gray-100 dark:border-[#2a2a2a] shrink-0">
          <button @click="open = false" class="px-4 py-2 text-[11px] font-medium text-gray-600 dark:text-gray-400 bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded-lg hover:bg-gray-200 dark:hover:bg-[#2a2a2a] cursor-pointer">Batal</button>
          <button @click="submit" :disabled="loading || !file" class="px-4 py-2 text-[11px] font-medium text-white bg-primary hover:bg-primary-hover disabled:opacity-50 rounded-lg cursor-pointer">{{ loading ? 'Mengunggah...' : 'Upload' }}</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
