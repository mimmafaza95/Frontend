<script setup>
import { ref, onMounted, computed } from "vue";
import ApiService from "@/service/ApiService";
import { useToastStore } from "@/stores/toast";
import { useConfirmStore } from "@/stores/confirm";
import WikuIcon from "@/components/WikuIcon.vue";
import WButton from "@/components/ui/WButton.vue";
import WInput from "@/components/ui/WInput.vue";
import WDialog from "@/components/ui/WDialog.vue";

const toast = useToastStore();
const confirmStore = useConfirmStore();

const rows = ref([]);
const loading = ref(true);
const search = ref("");
const dragIndex = ref(null);
const dragOverIndex = ref(null);
const reordering = ref(false);

const openDialog = ref(false);
const saving = ref(false);
const form = ref({});
const imageFile = ref(null);
const imagePreview = ref(null);
const imageInput = ref(null);
const detail = ref(null);

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase();
  if (!q) return rows.value;
  return rows.value.filter((r) => String(r.caption || "").toLowerCase().includes(q));
});

async function fetchList() {
  loading.value = true;
  try {
    const res = await ApiService.query("isp/landing/gallery/list");
    if (res.data?.success) rows.value = res.data.data || [];
  } catch {
    rows.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(fetchList);

/* Drag & drop urutan (HTML5) — hanya saat pencarian kosong */
function onDragStart(idx, e) {
  if (search.value.trim()) return;
  dragIndex.value = idx;
  e.dataTransfer.effectAllowed = "move";
  e.dataTransfer.setData("text/plain", String(idx));
}

function onDragOver(e) {
  if (dragIndex.value == null) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = "move";
}

function onDragEnter(idx) {
  if (dragIndex.value == null) return;
  dragOverIndex.value = idx;
}

function onDragLeave(idx, e) {
  const el = e.currentTarget;
  if (e.relatedTarget && el.contains(e.relatedTarget)) return;
  if (dragOverIndex.value === idx) dragOverIndex.value = null;
}

async function onDrop(idx) {
  const from = dragIndex.value;
  resetDrag();
  if (from == null || from === idx) return;
  const arr = rows.value;
  const [item] = arr.splice(from, 1);
  arr.splice(idx, 0, item);
  arr.forEach((r, i) => (r.sortOrder = i + 1));
  reordering.value = true;
  try {
    const res = await ApiService.put("isp/landing/gallery/reorder", {
      orderIds: arr.map((r) => r.id),
    });
    if (res.data?.success) toast.success("Berhasil", "Urutan galeri disimpan", 2500);
    else toast.error("Gagal", res.data?.message || "Urutan gagal disimpan", 3000);
  } catch (err) {
    toast.error("Gagal", err.response?.data?.message || err.message, 3000);
    fetchList();
  } finally {
    reordering.value = false;
  }
}

function resetDrag() {
  dragIndex.value = null;
  dragOverIndex.value = null;
}

function openCreate() {
  form.value = { caption: "", isActive: true, isLanding: true };
  imageFile.value = null;
  imagePreview.value = null;
  if (imageInput.value) imageInput.value.value = "";
  openDialog.value = true;
}

function openEdit(row) {
  form.value = { ...row, isActive: !!row.isActive, isLanding: !!row.isLanding };
  imageFile.value = null;
  imagePreview.value = null;
  if (imageInput.value) imageInput.value.value = "";
  openDialog.value = true;
}

function openDetail(row) {
  detail.value = row;
}

function closeDetail() {
  detail.value = null;
}

const previewSrc = computed(() => {
  if (imagePreview.value) return imagePreview.value;
  return form.value.imagePath || "";
});

function onImageChange(e) {
  const file = e.target.files[0];
  if (!file) return;
  if (!String(file.type).startsWith("image/")) {
    toast.error("Gagal", "File harus berupa gambar", 3000);
    return;
  }
  if (file.size > 2 * 1024 * 1024) {
    toast.error("Gagal", "Ukuran gambar maksimal 2MB", 3000);
    return;
  }
  imageFile.value = file;
  imagePreview.value = URL.createObjectURL(file);
}

function removeImagePick() {
  imageFile.value = null;
  imagePreview.value = null;
  form.value.imagePath = "";
  if (imageInput.value) imageInput.value.value = "";
}

function toFormData(payload, file) {
  const fd = new FormData();
  Object.entries(payload).forEach(([k, v]) => {
    if (v === undefined || v === null) return;
    fd.append(k, v);
  });
  if (file) fd.append("imageFile", file);
  return fd;
}

async function save() {
  const f = form.value;
  const isEdit = !!f.id;
  if (!isEdit && !imageFile.value) {
    toast.error("Gagal", "Gambar wajib diunggah", 3000);
    return;
  }

  const payload = {
    caption: f.caption || "",
    isActive: f.isActive ? "1" : "0",
    isLanding: f.isLanding ? "1" : "0",
  };

  saving.value = true;
  try {
    const url = isEdit ? `isp/landing/gallery/update/${f.id}` : "isp/landing/gallery/create";
    const body = toFormData(payload, imageFile.value);
    const res = isEdit ? await ApiService.put(url, body) : await ApiService.post(url, body);
    if (res.data?.success) {
      toast.success("Berhasil", res.data.message, 3000);
      openDialog.value = false;
      fetchList();
    } else {
      toast.error("Gagal", res.data?.message || "Terjadi kesalahan", 3000);
    }
  } catch (err) {
    toast.error("Gagal", err.response?.data?.message || err.message, 3000);
  } finally {
    saving.value = false;
  }
}

async function toggleActive(row) {
  try {
    const res = await ApiService.put(`isp/landing/gallery/update/${row.id}`, {
      isActive: row.isActive ? "0" : "1",
    });
    if (res.data?.success) {
      row.isActive = !row.isActive;
      toast.success("Berhasil", "Status gambar diperbarui", 2500);
    }
  } catch (err) {
    toast.error("Gagal", err.response?.data?.message || err.message, 3000);
  }
}

async function toggleLanding(row) {
  try {
    const res = await ApiService.put(`isp/landing/gallery/update/${row.id}`, {
      isLanding: row.isLanding ? "0" : "1",
    });
    if (res.data?.success) {
      row.isLanding = !row.isLanding;
      toast.success("Berhasil", row.isLanding ? "Ditampilkan di landing page" : "Disembunyikan dari landing page", 2500);
    }
  } catch (err) {
    toast.error("Gagal", err.response?.data?.message || err.message, 3000);
  }
}

function removeRow(row) {
  confirmStore.show({
    title: "Hapus Gambar",
    message: `Yakin menghapus gambar${row.caption ? ` "${row.caption}"` : ""} dari galeri?`,
    acceptLabel: "Hapus",
    onAccept: async () => {
      try {
        const res = await ApiService.delete(`isp/landing/gallery/delete/${row.id}`);
        if (res.data?.success) {
          toast.success("Berhasil", res.data.message, 3000);
          fetchList();
        }
      } catch (err) {
        toast.error("Gagal", err.response?.data?.message || err.message, 3000);
      }
    },
  });
}
</script>

<template>
  <div>
    <div class="flex flex-wrap items-center gap-2 mb-3">
      <div class="relative flex-1 min-w-[180px] max-w-xs">
        <WikuIcon name="search" size="12" class="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <WInput v-model="search" placeholder="Cari deskripsi..." fluid class="pl-8" />
      </div>
      <WButton @click="openCreate">
        <WikuIcon name="plus" size="12" /> Tambah Gambar
      </WButton>
    </div>

    <div v-if="loading" class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
      <div v-for="i in 8" :key="i" class="h-40 bg-gray-100 dark:bg-[#1c1c1c] rounded-xl animate-pulse" />
    </div>

    <div v-else-if="!filtered.length" class="border border-dashed border-gray-300 dark:border-[#333] rounded-xl p-8 text-center text-gray-400 dark:text-[#555] text-xs">
      <WikuIcon name="image" size="28" class="mx-auto mb-2" />
      <p v-if="search">Tidak ada gambar yang cocok dengan pencarian.</p>
      <p v-else>Belum ada gambar. Klik "Tambah Gambar" untuk mulai.</p>
    </div>

    <div v-else class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3" :class="reordering ? 'opacity-60 pointer-events-none' : ''">
      <div
        v-for="(row, idx) in filtered"
        :key="row.id"
        class="relative bg-white dark:bg-[#181818] border border-gray-200 dark:border-[#2a2a2a] rounded-xl overflow-hidden hover:shadow-sm transition-all"
        :class="[
          dragIndex === idx ? 'opacity-40' : '',
          dragOverIndex === idx && dragIndex !== idx ? 'ring-2 ring-primary ring-offset-1 dark:ring-offset-[#181818]' : '',
          search.trim() ? '' : 'cursor-grab active:cursor-grabbing',
        ]"
        :draggable="!search.trim()"
        @dragstart="onDragStart(idx, $event)"
        @dragover="onDragOver"
        @dragenter="onDragEnter(idx)"
        @dragleave="onDragLeave(idx, $event)"
        @drop.prevent="onDrop(idx)"
        @dragend="resetDrag"
      >
        <WikuIcon name="grip-vertical" size="12" class="absolute top-1.5 left-1.5 text-white drop-shadow z-10" />

        <span
          v-if="row.isLanding"
          class="absolute top-1.5 left-7 z-10 text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-accent text-white shadow"
        >
          Landing
        </span>

        <button
          @click="toggleActive(row)"
          class="absolute top-1.5 right-1.5 w-9 h-5 rounded-full transition-colors cursor-pointer border-none z-10"
          :class="row.isActive ? 'bg-green-500' : 'bg-gray-300 dark:bg-[#333]'"
          :aria-label="row.isActive ? 'Nonaktifkan' : 'Aktifkan'"
          :title="row.isActive ? 'Nonaktifkan' : 'Aktifkan'"
        >
          <span
            class="absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all"
            :class="row.isActive ? 'left-[18px]' : 'left-0.5'"
          />
        </button>

        <button
          class="aspect-[4/3] bg-gray-100 dark:bg-[#0f0f0f] block w-full p-0 border-none cursor-zoom-in"
          title="Lihat detail"
          @click="openDetail(row)"
        >
          <img :src="row.imagePath" :alt="row.caption || 'Gambar galeri'" class="w-full h-full object-cover" loading="lazy" />
        </button>

        <div class="p-2.5">
          <p class="text-[11px] font-medium text-gray-900 dark:text-white truncate" :title="row.caption">
            {{ row.caption || "Tanpa deskripsi" }}
          </p>
          <div class="flex items-center justify-end gap-1 mt-1.5 pt-1.5 border-t border-gray-100 dark:border-[#222]">
            <button @click="openDetail(row)" title="Detail" class="p-1.5 rounded-lg text-gray-400 hover:text-navy hover:bg-navy/10 transition-colors cursor-pointer border-none bg-transparent">
              <WikuIcon name="eye" size="13" />
            </button>
            <button @click="openEdit(row)" title="Edit" class="p-1.5 rounded-lg text-gray-400 hover:text-primary hover:bg-primary/10 transition-colors cursor-pointer border-none bg-transparent">
              <WikuIcon name="pencil" size="13" />
            </button>
            <button @click="removeRow(row)" title="Hapus" class="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer border-none bg-transparent">
              <WikuIcon name="trash-2" size="13" />
            </button>
          </div>
        </div>
      </div>
    </div>

    <p class="text-[10px] text-gray-400 dark:text-[#666] mt-2">
      Seret kartu untuk mengatur urutan. Gambar berlabel "Landing" akan tampil di section Galeri landing page sesuai urutan.
    </p>

    <WDialog :visible="openDialog" :header="form.id ? 'Edit Gambar Galeri' : 'Tambah Gambar Galeri'" width="max-w-md" @update:visible="openDialog = $event">
      <div class="space-y-3">
        <div class="space-y-1">
          <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">
            Gambar (maks 2MB) <span v-if="!form.id" class="text-red-500">*</span>
          </label>
          <div
            class="relative border-2 border-dashed border-gray-300 dark:border-[#333] rounded-lg p-2 text-center cursor-pointer bg-gray-50 dark:bg-[#0c0c0c]"
            @click="imageInput?.click()"
          >
            <input ref="imageInput" type="file" accept=".jpg,.jpeg,.png,.webp" class="hidden" @change="onImageChange" />
            <img v-if="previewSrc" :src="previewSrc" class="w-full h-40 object-cover rounded bg-gray-50 dark:bg-[#0c0c0c]" />
            <button
              v-if="previewSrc"
              type="button"
              @click.stop="removeImagePick"
              class="absolute top-1 right-1 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center cursor-pointer border-none text-[10px] z-10"
            >
              <WikuIcon name="x" size="10" />
            </button>
            <div v-else>
              <WikuIcon name="image" size="18" class="text-gray-400 dark:text-[#555] mx-auto" />
              <p class="text-[10px] text-gray-400 mt-1">Klik untuk upload gambar</p>
            </div>
          </div>
          <p v-if="form.id" class="text-[9px] text-gray-400 dark:text-[#666]">Biarkan kosong jika tidak ingin mengganti gambar.</p>
        </div>

        <div class="space-y-1">
          <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">Deskripsi Singkat</label>
          <WInput v-model="form.caption" placeholder="mis. Instalasi ODP di wilayah Bogor" fluid />
        </div>

        <div class="pt-1 flex items-center gap-4">
          <label class="flex items-center gap-2 text-xs text-gray-700 dark:text-gray-300 cursor-pointer">
            <input v-model="form.isActive" type="checkbox" class="accent-primary" /> Aktif
          </label>
          <label class="flex items-center gap-2 text-xs text-gray-700 dark:text-gray-300 cursor-pointer">
            <input v-model="form.isLanding" type="checkbox" class="accent-primary" /> Tampilkan di Landing
          </label>
        </div>
      </div>

      <template #footer>
        <div class="flex justify-end gap-2">
          <WButton severity="secondary" @click="openDialog = false">Batal</WButton>
          <WButton :loading="saving" @click="save">Simpan</WButton>
        </div>
      </template>
    </WDialog>

    <!-- Lightbox detail -->
    <Teleport to="body">
      <div
        v-if="detail"
        class="fixed inset-0 z-[9995] flex items-center justify-center p-4 bg-navy-dark/90 backdrop-blur-sm"
        @click.self="closeDetail"
      >
        <button
          class="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 text-white flex items-center justify-center hover:bg-white/20 transition-colors cursor-pointer border-none"
          aria-label="Tutup"
          @click="closeDetail"
        >
          <WikuIcon name="x" size="20" />
        </button>
        <figure class="max-w-3xl w-full">
          <img :src="detail.imagePath" :alt="detail.caption || ''" class="w-full max-h-[70vh] object-contain rounded-xl bg-white/5" />
          <figcaption class="mt-4 text-center">
            <p class="text-sm font-semibold text-white">{{ detail.caption || "Tanpa deskripsi" }}</p>
            <div class="flex items-center justify-center gap-2 mt-2 text-[11px] text-white/70">
              <span
                class="px-2 py-0.5 rounded-full border"
                :class="detail.isActive ? 'bg-green-500/20 border-green-400/40 text-green-300' : 'bg-white/10 border-white/20'"
              >
                {{ detail.isActive ? "Aktif" : "Nonaktif" }}
              </span>
              <span
                class="px-2 py-0.5 rounded-full border"
                :class="detail.isLanding ? 'bg-accent/20 border-accent/40 text-accent' : 'bg-white/10 border-white/20'"
              >
                {{ detail.isLanding ? "Tampil di Landing" : "Tidak di Landing" }}
              </span>
            </div>
          </figcaption>
        </figure>
      </div>
    </Teleport>
  </div>
</template>
