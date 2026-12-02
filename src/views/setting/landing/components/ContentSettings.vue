<script setup>
import { ref, computed, onMounted } from "vue";
import ApiService from "@/service/ApiService";
import { useToastStore } from "@/stores/toast";
import { useLandingStore, LANDING_DEFAULTS } from "@/store/landing";
import WikuIcon from "@/components/WikuIcon.vue";
import WButton from "@/components/ui/WButton.vue";
import WInput from "@/components/ui/WInput.vue";
import WSelect from "@/components/ui/WSelect.vue";

const toast = useToastStore();
const landing = useLandingStore();

// Skema field per section. Tipe: text | textarea | list (array of objects) | categoryList.
const SECTIONS = [
  {
    key: "hero", label: "Hero", fields: [
      { key: "title1", label: "Judul Baris 1", type: "text", hint: "Gunakan [kata] untuk memberi warna highlight, mis. Internet [Cepat] untuk" },
      { key: "title2", label: "Judul Baris 2", type: "text" },
      { key: "subtitle", label: "Subjudul", type: "textarea" },
      { key: "ctaPrimary", label: "Tombol Utama", type: "text" },
      { key: "ctaSecondary", label: "Tombol Sekunder", type: "text" },
    ],
  },
  {
    key: "trust", label: "Lebih dari Sekadar Internet", fields: [
      { key: "title", label: "Judul", type: "text" },
      { key: "subtitle", label: "Subjudul", type: "textarea" },
      { key: "values", label: "Daftar Nilai", type: "list", itemFields: [
        { key: "title", label: "Judul", type: "text" },
        { key: "desc", label: "Deskripsi", type: "textarea" },
      ], addLabel: "Tambah Nilai" },
    ],
  },
  {
    key: "package", label: "Paket Internet", fields: [
      { key: "eyebrow", label: "Label Atas", type: "text" },
      { key: "title", label: "Judul", type: "text" },
      { key: "subtitle", label: "Subjudul", type: "textarea" },
      { key: "badgePopuler", label: "Badge Populer", type: "text" },
      { key: "ctaCard", label: "Tombol Kartu", type: "text" },
      { key: "empty", label: "Teks Kosong", type: "textarea" },
    ],
  },
  {
    key: "advantages", label: "Keunggulan", fields: [
      { key: "eyebrow", label: "Label Atas", type: "text" },
      { key: "title", label: "Judul", type: "text" },
      { key: "items", label: "Daftar Keunggulan", type: "list", itemFields: [
        { key: "title", label: "Judul", type: "text" },
        { key: "desc", label: "Deskripsi", type: "textarea" },
      ], addLabel: "Tambah Keunggulan" },
    ],
  },
  {
    key: "audience", label: "Audiens", fields: [
      { key: "title", label: "Judul", type: "text" },
      { key: "subtitle", label: "Subjudul", type: "textarea" },
      { key: "categories", label: "Kategori", type: "categoryList" },
    ],
  },
  {
    key: "coverage", label: "Cek Coverage", fields: [
      { key: "eyebrow", label: "Label Atas", type: "text" },
      { key: "title", label: "Judul", type: "text" },
      { key: "subtitle", label: "Subjudul", type: "textarea" },
      { key: "cta", label: "Tombol Submit", type: "text" },
      { key: "successTitle", label: "Judul Sukses", type: "text" },
      { key: "successMessage", label: "Pesan Sukses", type: "textarea" },
      { key: "mapCaption", label: "Caption Peta", type: "text" },
    ],
  },
  {
    key: "speed", label: "Kecepatan / Statistik", fields: [
      { key: "title", label: "Judul", type: "text" },
      { key: "subtitle", label: "Subjudul", type: "textarea" },
      { key: "stats", label: "Statistik", type: "list", itemFields: [
        { key: "value", label: "Nilai", type: "text" },
        { key: "label", label: "Label", type: "text" },
      ], addLabel: "Tambah Statistik" },
    ],
  },
  {
    key: "testimonial", label: "Testimoni", fields: [
      { key: "title", label: "Judul", type: "text" },
      { key: "subtitle", label: "Subjudul", type: "textarea" },
      { key: "items", label: "Daftar Testimoni", type: "list", itemFields: [
        { key: "quote", label: "Kutipan", type: "textarea" },
        { key: "name", label: "Nama", type: "text" },
        { key: "role", label: "Peran", type: "text" },
      ], addLabel: "Tambah Testimoni" },
    ],
  },
  {
    key: "gallery", label: "Galeri", fields: [
      { key: "title", label: "Judul", type: "text" },
      { key: "subtitle", label: "Subjudul", type: "textarea" },
    ],
  },
  {
    key: "faq", label: "FAQ", fields: [
      { key: "title", label: "Judul", type: "text" },
      { key: "subtitle", label: "Subjudul", type: "textarea" },
      { key: "items", label: "Daftar Pertanyaan", type: "list", itemFields: [
        { key: "q", label: "Pertanyaan", type: "text" },
        { key: "a", label: "Jawaban", type: "textarea" },
      ], addLabel: "Tambah Pertanyaan" },
    ],
  },
  {
    key: "cta", label: "CTA Akhir", fields: [
      { key: "title", label: "Judul", type: "text" },
      { key: "subtitle", label: "Subjudul", type: "textarea" },
      { key: "ctaPrimary", label: "Tombol Utama", type: "text" },
      { key: "ctaSecondary", label: "Tombol Sekunder", type: "text" },
    ],
  },
];

const activeSection = ref("hero");
const loading = ref(true);
const saving = ref(false);
const form = ref({});

const current = computed(() => SECTIONS.find((s) => s.key === activeSection.value));

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function loadSection(key) {
  // isi form = default digabung konten tersimpan (deep clone agar tak mutate default)
  const def = clone(LANDING_DEFAULTS[key] || {});
  const saved = landing.content[key];
  if (saved) deepMerge(def, saved);
  form.value = def;
}

function deepMerge(target, source) {
  for (const k of Object.keys(source)) {
    if (
      source[k] && typeof source[k] === "object" && !Array.isArray(source[k]) &&
      target[k] && typeof target[k] === "object" && !Array.isArray(target[k])
    ) {
      deepMerge(target[k], source[k]);
    } else {
      target[k] = clone(source[k]);
    }
  }
}

function selectSection(key) {
  activeSection.value = key;
  loadSection(key);
}

async function fetchAll() {
  loading.value = true;
  try {
    const res = await ApiService.query("isp/landing/content/list");
    if (res.data?.success) landing.content = res.data.data || {};
  } catch {
    /* fallback ke default */
  } finally {
    loading.value = false;
    loadSection(activeSection.value);
  }
}

onMounted(fetchAll);

/* --- helper list editor --- */
function addItem(fieldKey) {
  const arr = form.value[fieldKey];
  if (!Array.isArray(arr)) form.value[fieldKey] = [];
  const blank = {};
  (current.value.fields.find((f) => f.key === fieldKey)?.itemFields || []).forEach((ifld) => {
    blank[ifld.key] = "";
  });
  arr.push(blank);
}

function removeItem(fieldKey, idx) {
  form.value[fieldKey].splice(idx, 1);
}

function addCategory() {
  if (!Array.isArray(form.value.categories)) form.value.categories = [];
  form.value.categories.push({ key: "", label: "", items: [] });
}

function removeCategory(idx) {
  form.value.categories.splice(idx, 1);
}

function addCategoryItem(cat) {
  if (!Array.isArray(cat.items)) cat.items = [];
  cat.items.push("");
}

function removeCategoryItem(cat, idx) {
  cat.items.splice(idx, 1);
}

async function save() {
  saving.value = true;
  try {
    const res = await ApiService.post("isp/landing/content/save", {
      section: activeSection.value,
      content: form.value,
    });
    if (res.data?.success) {
      toast.success("Berhasil", res.data.message, 3000);
      landing.content[activeSection.value] = clone(form.value);
    } else {
      toast.error("Gagal", res.data?.message || "Gagal menyimpan", 3000);
    }
  } catch (err) {
    toast.error("Gagal", err.response?.data?.message || err.message, 3000);
  } finally {
    saving.value = false;
  }
}

function resetToDefault() {
  form.value = clone(LANDING_DEFAULTS[activeSection.value] || {});
  toast.info("Info", "Form direset ke konten bawaan. Klik Simpan untuk menerapkan.", 3500);
}
</script>

<template>
  <div>
    <div class="flex flex-wrap items-center gap-2 mb-3">
      <WSelect
        :model-value="activeSection"
        :options="SECTIONS.map((s) => ({ value: s.key, label: s.label }))"
        class="w-full sm:w-64"
        @update:model-value="selectSection"
      />
      <div class="flex items-center gap-2 ml-auto">
        <WButton severity="secondary" @click="resetToDefault">
          <WikuIcon name="rotate-ccw" size="12" /> Reset Bawaan
        </WButton>
        <WButton :loading="saving" @click="save">
          <WikuIcon name="save" size="12" /> Simpan
        </WButton>
      </div>
    </div>

    <div v-if="loading" class="space-y-2">
      <div v-for="i in 5" :key="i" class="h-10 bg-gray-100 dark:bg-[#1c1c1c] rounded-lg animate-pulse" />
    </div>

    <div v-else class="bg-white dark:bg-[#181818] border border-gray-200 dark:border-[#2a2a2a] rounded-xl p-4 space-y-4">
      <template v-for="field in current.fields" :key="field.key">
        <!-- text -->
        <div v-if="field.type === 'text'" class="space-y-1">
          <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">{{ field.label }}</label>
          <WInput v-model="form[field.key]" fluid />
          <p v-if="field.hint" class="text-[9px] text-gray-400 dark:text-[#666]">{{ field.hint }}</p>
        </div>

        <!-- textarea -->
        <div v-else-if="field.type === 'textarea'" class="space-y-1">
          <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">{{ field.label }}</label>
          <textarea
            v-model="form[field.key]"
            rows="2"
            class="w-full rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#222] px-3 py-2 text-xs text-gray-900 dark:text-white outline-none focus:border-primary transition-colors resize-none"
          />
        </div>

        <!-- list of objects -->
        <div v-else-if="field.type === 'list'" class="space-y-2">
          <div class="flex items-center justify-between">
            <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">{{ field.label }}</label>
            <button
              type="button"
              class="text-[11px] font-semibold text-primary hover:underline cursor-pointer bg-transparent border-none flex items-center gap-1"
              @click="addItem(field.key)"
            >
              <WikuIcon name="plus" size="11" /> {{ field.addLabel || "Tambah" }}
            </button>
          </div>
          <div v-if="!form[field.key]?.length" class="text-[11px] text-gray-400 dark:text-[#555] py-2">Belum ada data.</div>
          <div
            v-for="(item, idx) in form[field.key]"
            :key="idx"
            class="relative border border-gray-100 dark:border-[#222] rounded-lg p-3 space-y-2 bg-gray-50 dark:bg-[#0f0f0f]"
          >
            <button
              type="button"
              class="absolute top-2 right-2 p-1 rounded text-gray-400 hover:text-red-500 cursor-pointer bg-transparent border-none"
              title="Hapus"
              @click="removeItem(field.key, idx)"
            >
              <WikuIcon name="trash-2" size="12" />
            </button>
            <div v-for="ifld in field.itemFields" :key="ifld.key" class="space-y-1 pr-6">
              <label class="text-[9px] font-semibold text-gray-400 dark:text-[#666] uppercase">{{ ifld.label }}</label>
              <textarea
                v-if="ifld.type === 'textarea'"
                v-model="item[ifld.key]"
                rows="2"
                class="w-full rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#222] px-2.5 py-1.5 text-[11px] text-gray-900 dark:text-white outline-none focus:border-primary resize-none"
              />
              <WInput v-else v-model="item[ifld.key]" size="sm" fluid />
            </div>
          </div>
        </div>

        <!-- category list (audience) -->
        <div v-else-if="field.type === 'categoryList'" class="space-y-2">
          <div class="flex items-center justify-between">
            <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">{{ field.label }}</label>
            <button
              type="button"
              class="text-[11px] font-semibold text-primary hover:underline cursor-pointer bg-transparent border-none flex items-center gap-1"
              @click="addCategory"
            >
              <WikuIcon name="plus" size="11" /> Tambah Kategori
            </button>
          </div>
          <div v-if="!form.categories?.length" class="text-[11px] text-gray-400 dark:text-[#555] py-2">Belum ada kategori.</div>
          <div
            v-for="(cat, ci) in form.categories"
            :key="ci"
            class="relative border border-gray-100 dark:border-[#222] rounded-lg p-3 space-y-2 bg-gray-50 dark:bg-[#0f0f0f]"
          >
            <button
              type="button"
              class="absolute top-2 right-2 p-1 rounded text-gray-400 hover:text-red-500 cursor-pointer bg-transparent border-none"
              title="Hapus kategori"
              @click="removeCategory(ci)"
            >
              <WikuIcon name="trash-2" size="12" />
            </button>
            <div class="grid grid-cols-2 gap-2 pr-6">
              <div class="space-y-1">
                <label class="text-[9px] font-semibold text-gray-400 dark:text-[#666] uppercase">Key</label>
                <WInput v-model="cat.key" size="sm" fluid placeholder="HOME" />
              </div>
              <div class="space-y-1">
                <label class="text-[9px] font-semibold text-gray-400 dark:text-[#666] uppercase">Label</label>
                <WInput v-model="cat.label" size="sm" fluid placeholder="Untuk Keluarga" />
              </div>
            </div>
            <div class="space-y-1">
              <div class="flex items-center justify-between">
                <label class="text-[9px] font-semibold text-gray-400 dark:text-[#666] uppercase">Item (satu per baris)</label>
                <button type="button" class="text-[10px] text-primary hover:underline cursor-pointer bg-transparent border-none" @click="addCategoryItem(cat)">+ Item</button>
              </div>
              <div v-for="(it, ii) in cat.items" :key="ii" class="flex items-center gap-1">
                <WInput v-model="cat.items[ii]" size="sm" fluid />
                <button type="button" class="p-1 text-gray-400 hover:text-red-500 cursor-pointer bg-transparent border-none" @click="removeCategoryItem(cat, ii)">
                  <WikuIcon name="x" size="11" />
                </button>
              </div>
              <p v-if="!cat.items?.length" class="text-[10px] text-gray-400 dark:text-[#555]">Belum ada item.</p>
            </div>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>
