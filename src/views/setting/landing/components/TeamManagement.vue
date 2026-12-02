<script setup>
import { ref, onMounted, computed } from "vue";
import ApiService from "@/service/ApiService";
import { useToastStore } from "@/stores/toast";
import { useConfirmStore } from "@/stores/confirm";
import { toInisialName } from "@/service/Helper";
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
const photoFile = ref(null);
const photoPreview = ref(null);
const removePhotoFlag = ref(false);
const photoInput = ref(null);

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase();
  if (!q) return rows.value;
  return rows.value.filter(
    (r) =>
      String(r.name || "").toLowerCase().includes(q) ||
      String(r.position || "").toLowerCase().includes(q),
  );
});

async function fetchList() {
  loading.value = true;
  try {
    const res = await ApiService.query("isp/landing/team/list");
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
    const res = await ApiService.put("isp/landing/team/reorder", {
      orderIds: arr.map((r) => r.id),
    });
    if (res.data?.success) toast.success("Berhasil", "Urutan tim disimpan", 2500);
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
  const maxOrder = rows.value.reduce((m, r) => Math.max(m, Number(r.sortOrder) || 0), 0);
  form.value = { name: "", position: "", socialLink: "", whatsapp: "", sortOrder: maxOrder + 1, isActive: true, isLanding: false };
  photoFile.value = null;
  photoPreview.value = null;
  removePhotoFlag.value = false;
  if (photoInput.value) photoInput.value.value = "";
  openDialog.value = true;
}

function openEdit(row) {
  form.value = { ...row, isActive: !!row.isActive, isLanding: !!row.isLanding };
  photoFile.value = null;
  photoPreview.value = null;
  removePhotoFlag.value = false;
  if (photoInput.value) photoInput.value.value = "";
  openDialog.value = true;
}

const previewSrc = computed(() => {
  if (photoPreview.value) return photoPreview.value;
  if (removePhotoFlag.value) return "";
  return form.value.photo || "";
});

function onPhotoChange(e) {
  const file = e.target.files[0];
  if (!file) return;
  if (!String(file.type).startsWith("image/")) {
    toast.error("Gagal", "File harus berupa gambar", 3000);
    return;
  }
  if (file.size > 2 * 1024 * 1024) {
    toast.error("Gagal", "Ukuran foto maksimal 2MB", 3000);
    return;
  }
  photoFile.value = file;
  removePhotoFlag.value = false;
  photoPreview.value = URL.createObjectURL(file);
}

function removePhoto() {
  photoFile.value = null;
  photoPreview.value = null;
  if (form.value.photo) removePhotoFlag.value = true;
  form.value.photo = "";
  if (photoInput.value) photoInput.value.value = "";
}

function toFormData(payload, file, remove) {
  const fd = new FormData();
  Object.entries(payload).forEach(([k, v]) => {
    if (v === undefined || v === null) return;
    fd.append(k, v);
  });
  if (file) fd.append("photo", file);
  if (remove) fd.append("removePhoto", "1");
  return fd;
}

async function save() {
  const f = form.value;
  const name = String(f.name || "").trim();
  if (!name) {
    toast.error("Gagal", "Nama wajib diisi", 3000);
    return;
  }
  const payload = {
    name,
    position: f.position || "",
    socialLink: f.socialLink || "",
    whatsapp: f.whatsapp || "",
    sortOrder: Number(f.sortOrder) || 0,
    isActive: f.isActive ? "1" : "0",
    isLanding: f.isLanding ? "1" : "0",
  };

  saving.value = true;
  try {
    const isEdit = !!f.id;
    const url = isEdit ? `isp/landing/team/update/${f.id}` : "isp/landing/team/create";
    const body = toFormData(payload, photoFile.value, removePhotoFlag.value);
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
    const res = await ApiService.put(`isp/landing/team/update/${row.id}`, {
      isActive: row.isActive ? "0" : "1",
    });
    if (res.data?.success) {
      row.isActive = !row.isActive;
      toast.success("Berhasil", "Status anggota diperbarui", 2500);
    }
  } catch (err) {
    toast.error("Gagal", err.response?.data?.message || err.message, 3000);
  }
}

function removeRow(row) {
  confirmStore.show({
    title: "Hapus Anggota Tim",
    message: `Yakin menghapus "${row.name}" dari daftar tim?`,
    acceptLabel: "Hapus",
    onAccept: async () => {
      try {
        const res = await ApiService.delete(`isp/landing/team/delete/${row.id}`);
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
        <WInput v-model="search" placeholder="Cari nama / jabatan..." fluid class="pl-8" />
      </div>
      <WButton @click="openCreate">
        <WikuIcon name="plus" size="12" /> Tambah Anggota
      </WButton>
    </div>

    <div v-if="loading" class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
      <div v-for="i in 8" :key="i" class="h-44 bg-gray-100 dark:bg-[#1c1c1c] rounded-xl animate-pulse" />
    </div>

    <div v-else-if="!filtered.length" class="border border-dashed border-gray-300 dark:border-[#333] rounded-xl p-8 text-center text-gray-400 dark:text-[#555] text-xs">
      <WikuIcon name="users" size="28" class="mx-auto mb-2" />
      <p v-if="search">Tidak ada anggota yang cocok dengan pencarian.</p>
      <p v-else>Belum ada anggota tim. Klik "Tambah Anggota" untuk mulai.</p>
    </div>

    <div v-else class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3" :class="reordering ? 'opacity-60 pointer-events-none' : ''">
      <div
        v-for="(row, idx) in filtered"
        :key="row.id"
        class="relative bg-white dark:bg-[#181818] border border-gray-200 dark:border-[#2a2a2a] rounded-xl p-3 text-center hover:shadow-sm transition-all"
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
        <WikuIcon name="grip-vertical" size="12" class="absolute top-1.5 left-1.5 text-gray-300 dark:text-[#444]" />

        <button
          @click="toggleActive(row)"
          class="absolute top-1.5 right-1.5 w-9 h-5 rounded-full transition-colors cursor-pointer border-none"
          :class="row.isActive ? 'bg-green-500' : 'bg-gray-300 dark:bg-[#333]'"
          :aria-label="row.isActive ? 'Nonaktifkan' : 'Aktifkan'"
          :title="row.isActive ? 'Nonaktifkan' : 'Aktifkan'"
        >
          <span
            class="absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all"
            :class="row.isActive ? 'left-[18px]' : 'left-0.5'"
          />
        </button>

        <div class="w-14 h-14 rounded-full overflow-hidden bg-navy/10 flex items-center justify-center mx-auto">
          <img v-if="row.photo" :src="row.photo" :alt="row.name" class="w-full h-full object-cover" />
          <span v-else class="text-sm font-bold text-navy">{{ toInisialName(row.name) }}</span>
        </div>

        <p class="mt-2 text-xs font-semibold text-gray-900 dark:text-white truncate">{{ row.name }}</p>
        <p class="text-[11px] text-gray-500 dark:text-[#878787] truncate">{{ row.position || "Tanpa jabatan" }}</p>

        <div class="flex items-center justify-center gap-1 mt-1 min-h-[18px]">
          <a
            v-if="row.whatsapp"
            :href="`https://wa.me/${row.whatsapp}`"
            target="_blank"
            rel="noopener"
            title="WhatsApp"
            class="text-green-500 hover:text-green-600 transition-colors"
          >
            <WikuIcon name="message-circle" size="13" />
          </a>
          <a
            v-if="row.socialLink"
            :href="row.socialLink"
            target="_blank"
            rel="noopener"
            title="Link sosial"
            class="text-gray-400 hover:text-primary transition-colors"
          >
            <WikuIcon name="link" size="13" />
          </a>
        </div>

        <span
          v-if="row.isLanding"
          class="inline-block mt-1 text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-accent/10 text-accent border border-accent/30"
        >
          Landing
        </span>

        <div class="flex items-center justify-center gap-1 mt-2 pt-2 border-t border-gray-100 dark:border-[#222]">
          <button @click="openEdit(row)" title="Edit" class="p-1.5 rounded-lg text-gray-400 hover:text-primary hover:bg-primary/10 transition-colors cursor-pointer border-none bg-transparent">
            <WikuIcon name="pencil" size="13" />
          </button>
          <button @click="removeRow(row)" title="Hapus" class="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer border-none bg-transparent">
            <WikuIcon name="trash-2" size="13" />
          </button>
        </div>
      </div>
    </div>

    <p class="text-[10px] text-gray-400 dark:text-[#666] mt-2">
      Seret kartu untuk mengatur urutan. Anggota yang dicentang "Tampilkan di Landing" akan tampil di section Tim landing page sesuai urutan.
    </p>

    <WDialog :visible="openDialog" :header="form.id ? 'Edit Anggota Tim' : 'Tambah Anggota Tim'" width="max-w-md" @update:visible="openDialog = $event">
      <div class="space-y-3">
        <div class="space-y-1">
          <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">Foto (maks 2MB)</label>
          <div
            class="relative border-2 border-dashed border-gray-300 dark:border-[#333] rounded-lg p-2 text-center cursor-pointer bg-gray-50 dark:bg-[#0c0c0c]"
            @click="photoInput?.click()"
          >
            <input ref="photoInput" type="file" accept=".jpg,.jpeg,.png,.webp" class="hidden" @change="onPhotoChange" />
            <img v-if="previewSrc" :src="previewSrc" class="w-full h-36 object-contain rounded bg-gray-50 dark:bg-[#0c0c0c]" />
            <button
              v-if="previewSrc"
              type="button"
              @click.stop="removePhoto"
              class="absolute top-1 right-1 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center cursor-pointer border-none text-[10px] z-10"
            >
              <WikuIcon name="x" size="10" />
            </button>
            <div v-else>
              <WikuIcon name="camera" size="18" class="text-gray-400 dark:text-[#555] mx-auto" />
              <p class="text-[10px] text-gray-400 mt-1">Klik untuk upload foto</p>
            </div>
          </div>
        </div>

        <div class="space-y-1">
          <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">Nama <span class="text-red-500">*</span></label>
          <WInput v-model="form.name" placeholder="Nama lengkap" fluid />
        </div>

        <div class="space-y-1">
          <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">Jabatan</label>
          <WInput v-model="form.position" placeholder="mis. Direktur, Teknisi Jaringan" fluid />
        </div>

        <div class="space-y-1">
          <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">Link Sosial (opsional)</label>
          <WInput v-model="form.socialLink" placeholder="https://instagram.com/..." fluid />
        </div>

        <div class="space-y-1">
          <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">WhatsApp (opsional)</label>
          <WInput v-model="form.whatsapp" placeholder="08xxxxxxxxxx" fluid />
          <p class="text-[9px] text-gray-400 dark:text-[#666]">Nomor aktif yang bisa dihubungi. Ditampilkan sebagai tombol WhatsApp di landing.</p>
        </div>

        <div class="flex items-center gap-4 pt-1">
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
  </div>
</template>
