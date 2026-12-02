<script setup>
import { ref, computed, watch, nextTick, onUnmounted } from "vue";
import ApiService from "@/service/ApiService";
import WikuIcon from "@/components/WikuIcon.vue";
import { useToastStore } from "@/stores/toast";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const props = defineProps({
  modelValue: Boolean,
  detailData: { type: Object, default: null },
});
const emit = defineEmits(["update:modelValue", "saved"]);
const toast = useToastStore();

const open = computed({
  get: () => props.modelValue,
  set: (v) => emit("update:modelValue", v),
});

const regionId = ref("");
const loadingSubmit = ref(false);
const loadingBoundary = ref(false);

const level = ref("kecamatan");
const levelOptions = [
  { label: "Kecamatan", value: "kecamatan" },
  { label: "Kabupaten / Kota", value: "kabupaten" },
];

const form = ref({
  name: "", latitude: null, longitude: null,
  regionType: null, regionCode: null, regionParent: null, geoJson: null,
});
const validate = ref({ name: "" });

const query = ref("");
const suggestions = ref([]);
const showSuggest = ref(false);
let searchTimer = null;

const hasBoundary = computed(() => !!form.value.geoJson);

let previewMap = null;
let previewLayer = null;
const previewEl = ref(null);

function resetForm() {
  regionId.value = "";
  level.value = "kecamatan";
  query.value = "";
  suggestions.value = [];
  form.value = { name: "", latitude: null, longitude: null, regionType: null, regionCode: null, regionParent: null, geoJson: null };
  validate.value = { name: "" };
}

function destroyPreview() {
  if (previewMap) {
    previewMap.remove();
    previewMap = null;
    previewLayer = null;
  }
}

function initPreview() {
  if (previewMap || !previewEl.value) return;
  previewMap = L.map(previewEl.value, { zoomControl: false, attributionControl: false, scrollWheelZoom: false })
    .setView([-2.548926, 118.0148634], 5);
  L.tileLayer("https://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}", { subdomains: ["mt0", "mt1", "mt2", "mt3"], maxZoom: 20 }).addTo(previewMap);
  setTimeout(() => previewMap && previewMap.invalidateSize(), 250);
}

function drawPreview() {
  if (!previewMap) return;
  if (previewLayer) { previewMap.removeLayer(previewLayer); previewLayer = null; }
  if (!form.value.geoJson) return;
  try {
    const geo = typeof form.value.geoJson === "string" ? JSON.parse(form.value.geoJson) : form.value.geoJson;
    previewLayer = L.geoJSON(geo, { style: { color: "#2563EB", weight: 2, fillColor: "#3B82F6", fillOpacity: 0.25 } }).addTo(previewMap);
    const bounds = previewLayer.getBounds();
    if (bounds.isValid()) previewMap.fitBounds(bounds, { padding: [20, 20] });
  } catch {}
}

function onSearchInput() {
  showSuggest.value = true;
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    const q = query.value.trim();
    if (q.length < 3) { suggestions.value = []; return; }
    ApiService.query("isp/region/search-boundary", { params: { q, level: level.value } })
      .then((res) => { suggestions.value = res.data?.success ? res.data.data : []; })
      .catch(() => { suggestions.value = []; });
  }, 400);
}

function selectSuggestion(item) {
  showSuggest.value = false;
  query.value = item.name;
  loadingBoundary.value = true;
  ApiService.query("isp/region/boundary", { params: { objectid: item.objectid, level: item.level } })
    .then((res) => {
      if (!res.data?.success) return;
      const d = res.data.data;
      form.value.name = d.name;
      form.value.latitude = d.latitude;
      form.value.longitude = d.longitude;
      form.value.regionType = d.level;
      form.value.regionCode = d.code;
      form.value.regionParent = d.parent;
      form.value.geoJson = d.geoJson;
      nextTick(() => { initPreview(); drawPreview(); });
    })
    .catch(() => toast.error("Gagal", "Gagal mengambil batas wilayah", 3000))
    .finally(() => { loadingBoundary.value = false; });
}

function removeBoundary() {
  form.value.geoJson = null;
  form.value.latitude = null;
  form.value.longitude = null;
  form.value.regionType = null;
  form.value.regionCode = null;
  form.value.regionParent = null;
  if (previewLayer && previewMap) { previewMap.removeLayer(previewLayer); previewLayer = null; }
}

function loadDetail(id) {
  ApiService.get("isp/region/detail", id).then((res) => {
    if (!res.data?.success) return;
    const d = res.data.data;
    form.value.name = d.name || "";
    form.value.latitude = d.latitude;
    form.value.longitude = d.longitude;
    form.value.regionType = d.regionType;
    form.value.regionCode = d.regionCode;
    form.value.regionParent = d.regionParent;
    form.value.geoJson = d.geoJson || null;
    level.value = d.regionType === "kabupaten" ? "kabupaten" : "kecamatan";
    query.value = d.name || "";
    nextTick(() => { initPreview(); drawPreview(); });
  });
}

watch(open, (val) => {
  if (val) {
    if (props.detailData?.id) {
      regionId.value = props.detailData.id;
      resetForm();
      regionId.value = props.detailData.id;
      loadDetail(props.detailData.id);
    } else {
      resetForm();
    }
  } else {
    destroyPreview();
    resetForm();
  }
});

function submit() {
  validate.value.name = "";
  if (!form.value.name.trim()) { validate.value.name = "Nama wilayah wajib diisi"; return; }
  loadingSubmit.value = true;
  const payload = {
    name: form.value.name,
    latitude: form.value.latitude,
    longitude: form.value.longitude,
    regionType: form.value.regionType,
    regionCode: form.value.regionCode,
    regionParent: form.value.regionParent,
    geoJson: form.value.geoJson,
  };
  const req = regionId.value
    ? ApiService.put(`isp/region/update/${regionId.value}`, payload)
    : ApiService.post("isp/region/create", payload);

  req.then((res) => {
    if (res.data?.success) {
      toast.success("Berhasil", res.data.message || "Wilayah disimpan", 3000);
      emit("saved");
      open.value = false;
    } else {
      if (res.data?.message === "SequelizeValidationError" && Array.isArray(res.data.error)) {
        res.data.error.forEach((e) => { validate.value[e.path] = e.message; });
      }
      toast.error("Gagal", res.data?.message || "Terjadi kesalahan", 3000);
    }
  }).catch((e) => {
    const d = e.response?.data;
    if (d?.message === "SequelizeValidationError" && Array.isArray(d.error)) {
      d.error.forEach((er) => { validate.value[er.path] = er.message; });
    }
    toast.error("Error", d?.message || "Gagal menghubungi server", 3000);
  }).finally(() => { loadingSubmit.value = false; });
}

onUnmounted(() => {
  clearTimeout(searchTimer);
  destroyPreview();
});
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="fixed inset-0 z-[9995] flex items-center justify-center p-3 sm:p-4">
      <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" />
      <div class="relative bg-white dark:bg-[#151515] rounded-xl shadow-xl w-full max-w-lg max-h-[calc(100dvh-1.5rem)] sm:max-h-[92vh] flex flex-col">
        <div class="flex items-center justify-between px-5 py-3 border-b border-gray-100 dark:border-[#2a2a2a] shrink-0">
          <h2 class="text-sm font-bold text-gray-900 dark:text-white">{{ regionId ? 'Edit Wilayah' : 'Tambah Wilayah' }}</h2>
          <button @click="open = false" class="text-gray-400 hover:text-gray-600 dark:hover:text-zinc-300"><WikuIcon name="x" size="16" /></button>
        </div>

        <div class="flex-1 overflow-y-auto p-5 space-y-4">
          <div class="space-y-1">
            <label class="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-[#8e8e8e]">Tipe Wilayah</label>
            <WSelect v-model="level" :options="levelOptions" class="w-full" />
          </div>

          <div class="space-y-1 relative">
            <label class="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-[#8e8e8e]">Cari Wilayah (Batas Otomatis)</label>
            <div class="relative">
              <input v-model="query" @input="onSearchInput" @focus="showSuggest = true" placeholder="Contoh: Cicurug" class="w-full rounded-lg border border-gray-300 dark:border-[#333] bg-white dark:bg-[#222] px-3 py-2 text-xs text-gray-700 dark:text-[#a3a3a3] outline-none focus:border-primary" />
              <WikuIcon v-if="loadingBoundary" name="loader" size="13" class="absolute right-2 top-1/2 -translate-y-1/2 animate-spin text-gray-400" />
            </div>
            <div v-if="showSuggest && suggestions.length" class="absolute z-30 left-0 right-0 mt-1 bg-white dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded-lg shadow-lg max-h-52 overflow-y-auto">
              <button v-for="s in suggestions" :key="s.objectid" type="button" @click="selectSuggestion(s)" class="w-full text-left px-3 py-2 text-xs hover:bg-gray-100 dark:hover:bg-[#2a2a2a] border-0 bg-transparent cursor-pointer border-b border-gray-100 dark:border-[#2a2a2a] last:border-0">
                <span class="font-medium text-gray-800 dark:text-zinc-200">{{ s.name }}</span>
                <span class="block text-[10px] text-gray-500 dark:text-[#878787]">{{ [s.parent, s.province].filter(Boolean).join(', ') }}</span>
              </button>
            </div>
            <p class="text-[10px] text-gray-400 dark:text-[#878787]">Ketik minimal 3 huruf, lalu pilih untuk mengambil batas wilayah.</p>
          </div>

          <div class="space-y-1">
            <label class="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-[#8e8e8e]">Nama Wilayah</label>
            <input v-model="form.name" placeholder="Nama wilayah" class="w-full rounded-lg border px-3 py-2 text-xs bg-white dark:bg-[#222] text-gray-700 dark:text-[#a3a3a3] outline-none focus:border-primary" :class="validate.name ? 'border-red-400' : 'border-gray-300 dark:border-[#333]'" />
            <p v-if="validate.name" class="text-[10px] text-red-500">{{ validate.name }}</p>
          </div>

          <div v-if="hasBoundary" class="space-y-2">
            <div class="flex items-center justify-between">
              <span class="text-[11px] text-gray-500 dark:text-[#8e8e8e]">Batas: {{ form.name }} <span v-if="form.regionParent">({{ form.regionParent }})</span></span>
              <button type="button" @click="removeBoundary" class="text-[11px] text-red-500 hover:underline cursor-pointer border-0 bg-transparent">Hapus Batas</button>
            </div>
            <div ref="previewEl" class="w-full rounded-xl overflow-hidden" style="height: 240px" />
          </div>
        </div>

        <div class="flex justify-end gap-2 px-5 py-3 border-t border-gray-100 dark:border-[#2a2a2a] shrink-0">
          <button @click="open = false" class="px-4 py-2 text-[11px] font-medium text-gray-600 dark:text-gray-400 bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded-lg hover:bg-gray-200 dark:hover:bg-[#2a2a2a] cursor-pointer">Batal</button>
          <button @click="submit" :disabled="loadingSubmit" class="px-4 py-2 text-[11px] font-medium text-white bg-primary hover:bg-primary-hover disabled:opacity-50 rounded-lg cursor-pointer">{{ loadingSubmit ? 'Menyimpan...' : 'Simpan' }}</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
