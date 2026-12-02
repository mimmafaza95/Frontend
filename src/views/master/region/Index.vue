<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from "vue";
import ApiService from "@/service/ApiService";
import WikuIcon from "@/components/WikuIcon.vue";
import { useToastStore } from "@/stores/toast";
import { useConfirmStore } from "@/stores/confirm";
import AddEdit from "./component/AddEdit.vue";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const toast = useToastStore();
const confirm = useConfirmStore();

const loading = ref(false);
const viewMode = ref("table");
const search = ref("");
let searchTimer = null;

const regionList = ref({
  page: 1,
  pageSize: 10,
  data: [],
  totalRows: 0,
  orderBy: "createdAt",
  sortBy: "DESC",
});

const modalAddEdit = ref(false);
const detailData = ref(null);

const mapLoading = ref(false);
const mapRegionList = ref([]);
const mapRegionCount = computed(() => mapRegionList.value.filter((r) => r.geoJson).length);
let dataMap = null;
let regionLayers = [];

const palette = ["#2563EB", "#16A34A", "#EA580C", "#9333EA", "#0891B2", "#DB2777", "#CA8A04", "#4F46E5", "#059669", "#DC2626"];

const totalPages = computed(() => Math.max(1, Math.ceil(regionList.value.totalRows / regionList.value.pageSize)));

onMounted(() => getData());

onUnmounted(() => {
  clearTimeout(searchTimer);
  destroyMap();
});

watch(search, () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    regionList.value.page = 1;
    getData();
  }, 400);
});

watch(viewMode, (mode) => {
  if (mode === "map") {
    nextTick(() => {
      initMap();
      getMapData();
    });
  } else {
    destroyMap();
  }
});

function getData(page) {
  loading.value = true;
  const params = {
    page: page || regionList.value.page,
    pageSize: regionList.value.pageSize,
    search: search.value,
    orderBy: regionList.value.orderBy,
    sortBy: regionList.value.sortBy,
  };
  ApiService.query("isp/region/list", { params })
    .then((res) => {
      if (res.data?.success) {
        const data = res.data.data;
        regionList.value.data = data?.rows || data || [];
        regionList.value.totalRows = data?.count ?? regionList.value.data.length;
      }
    })
    .catch(() => {
      regionList.value.data = [];
      regionList.value.totalRows = 0;
      toast.error("Gagal", "Gagal mengambil data wilayah", 3000);
    })
    .finally(() => { loading.value = false; });
}

function goPage(p) {
  if (p < 1 || p > totalPages.value) return;
  regionList.value.page = p;
  getData();
}

function openAdd() {
  detailData.value = null;
  modalAddEdit.value = true;
}
function openEdit(row) {
  detailData.value = row;
  modalAddEdit.value = true;
}

function confirmDelete(row) {
  confirm.show({
    title: "Hapus Wilayah",
    message: `Yakin ingin menghapus wilayah "${row.name}"?`,
    acceptLabel: "Hapus",
    rejectLabel: "Batal",
    onAccept: () => {
      ApiService.delete(`isp/region/delete/${row.id}`).then((res) => {
        if (res.data?.success) {
          toast.success("Berhasil", res.data.message || "Wilayah dihapus", 3000);
          getData(1);
        } else {
          toast.error("Gagal", res.data?.message || "Gagal menghapus", 3000);
        }
      }).catch(() => toast.error("Error", "Gagal menghubungi server", 3000));
    },
  });
}

function initMap() {
  if (dataMap || !document.getElementById("regionMap")) return;
  dataMap = L.map("regionMap", {
    zoomControl: true,
    attributionControl: false,
    maxZoom: 22,
    minZoom: 4,
    maxBounds: [[-11.0, 94.0], [6.0, 141.0]],
    maxBoundsViscosity: 1.0,
  }).setView([-2.548926, 118.0148634], 5);
  L.tileLayer("https://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}", {
    subdomains: ["mt0", "mt1", "mt2", "mt3"],
    maxZoom: 22,
  }).addTo(dataMap);
  setTimeout(() => dataMap && dataMap.invalidateSize(), 250);
}

function destroyMap() {
  if (dataMap) {
    dataMap.remove();
    dataMap = null;
    regionLayers = [];
  }
}

function getMapData() {
  mapLoading.value = true;
  ApiService.query("isp/region/map")
    .then((res) => {
      if (res.data?.success) {
        mapRegionList.value = res.data.data || [];
        renderRegions();
      }
    })
    .finally(() => { mapLoading.value = false; });
}

function renderRegions() {
  if (!dataMap) return;
  regionLayers.forEach((layer) => dataMap.removeLayer(layer));
  regionLayers = [];
  const bounds = L.latLngBounds();
  let colorIndex = 0;

  mapRegionList.value.forEach((region) => {
    if (!region.geoJson) return;
    let geo;
    try {
      geo = typeof region.geoJson === "string" ? JSON.parse(region.geoJson) : region.geoJson;
    } catch {
      return;
    }
    const color = palette[colorIndex % palette.length];
    colorIndex++;
    const layer = L.geoJSON(geo, {
      style: { color, weight: 2, fillColor: color, fillOpacity: 0.2 },
      onEachFeature: (feature, lyr) => {
        lyr.bindPopup(`
          <div style="min-width:150px;padding:2px;">
            <div style="font-weight:700;font-size:13px;color:#111827;">${region.name}</div>
            ${region.regionParent ? `<div style="font-size:11px;color:#6B7280;">${region.regionParent}</div>` : ""}
            <div style="margin-top:6px;font-size:11px;color:#374151;">${region.totalMember ?? 0} Pelanggan</div>
          </div>
        `);
        lyr.on("mouseover", () => lyr.setStyle({ fillOpacity: 0.45, weight: 3 }));
        lyr.on("mouseout", () => lyr.setStyle({ fillOpacity: 0.2, weight: 2 }));
      },
    }).addTo(dataMap);
    regionLayers.push(layer);
    const layerBounds = layer.getBounds();
    if (layerBounds.isValid()) bounds.extend(layerBounds);
  });

  if (bounds.isValid()) dataMap.fitBounds(bounds, { padding: [30, 30] });
}
</script>

<template>
  <div class="h-full flex flex-col">
    <div class="h-10 flex items-center justify-between px-4 border-b border-gray-200 dark:border-[#262626] flex-shrink-0">
      <div class="flex items-center gap-2">
        <div class="flex items-center gap-1 bg-gray-100 dark:bg-[#151515] border border-gray-200 dark:border-[#262626] rounded-lg p-0.5">
          <button @click="viewMode = 'table'" class="flex items-center justify-center w-7 h-7 rounded transition-all cursor-pointer border-0" :class="viewMode === 'table' ? 'bg-white dark:bg-[#222] text-gray-900 dark:text-white shadow-xs' : 'text-gray-400 dark:text-[#878787] hover:text-gray-700'"><WikuIcon name="list" size="13" /></button>
          <button @click="viewMode = 'grid'" class="flex items-center justify-center w-7 h-7 rounded transition-all cursor-pointer border-0" :class="viewMode === 'grid' ? 'bg-white dark:bg-[#222] text-gray-900 dark:text-white shadow-xs' : 'text-gray-400 dark:text-[#878787] hover:text-gray-700'"><WikuIcon name="grid" size="13" /></button>
          <button @click="viewMode = 'map'" class="flex items-center justify-center w-7 h-7 rounded transition-all cursor-pointer border-0" :class="viewMode === 'map' ? 'bg-white dark:bg-[#222] text-gray-900 dark:text-white shadow-xs' : 'text-gray-400 dark:text-[#878787] hover:text-gray-700'"><WikuIcon name="map" size="13" /></button>
        </div>
        <div v-if="viewMode !== 'map'" class="flex items-center gap-1.5 bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded px-2 py-0.5 text-[11px] min-w-[200px]">
          <WikuIcon name="search" size="11" />
          <input v-model="search" placeholder="Cari wilayah..." class="bg-transparent border-0 outline-none text-gray-700 dark:text-zinc-300 placeholder-gray-400 dark:placeholder-[#878787] w-full text-[11px]" />
        </div>
      </div>
      <button @click="openAdd" class="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-white bg-primary hover:bg-primary-hover rounded-lg transition-colors cursor-pointer border-0">
        <WikuIcon name="plus" size="11" /> Tambah
      </button>
    </div>

    <div class="flex-1 overflow-auto">
      <!-- Table -->
      <template v-if="viewMode === 'table'">
        <table class="w-full border-collapse">
          <thead>
            <tr>
              <th class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-3 py-1.5 border-r border-b border-gray-200 dark:border-[#262626] text-left">Wilayah</th>
              <th class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-3 py-1.5 border-r border-b border-gray-200 dark:border-[#262626] text-left">Induk</th>
              <th class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-3 py-1.5 border-r border-b border-gray-200 dark:border-[#262626] text-left">Tipe</th>
              <th class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-3 py-1.5 border-r border-b border-gray-200 dark:border-[#262626] text-left">Pelanggan</th>
              <th class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-3 py-1.5 border-b border-gray-200 dark:border-[#262626] text-right w-[100px]">Aksi</th>
            </tr>
          </thead>
          <tbody v-if="loading">
            <tr v-for="n in 5" :key="n">
              <td v-for="c in 5" :key="c" class="px-3 py-2 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0"><div class="h-3 bg-gray-200 dark:bg-[#333] rounded animate-pulse w-3/4" /></td>
            </tr>
          </tbody>
          <tbody v-else>
            <tr v-for="row in regionList.data" :key="row.id" class="hover:bg-gray-100/50 dark:hover:bg-white/[0.05]">
              <td class="px-3 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 border-r border-b border-gray-200 dark:border-[#262626] font-medium">{{ row.name }}</td>
              <td class="px-3 py-1.5 text-[11px] text-gray-500 dark:text-[#878787] border-r border-b border-gray-200 dark:border-[#262626]">{{ row.regionParent || '-' }}</td>
              <td class="px-3 py-1.5 text-[11px] text-gray-500 dark:text-[#878787] border-r border-b border-gray-200 dark:border-[#262626] capitalize">{{ row.regionType || '-' }}</td>
              <td class="px-3 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 border-r border-b border-gray-200 dark:border-[#262626]">{{ row.totalMember ?? 0 }}</td>
              <td class="px-3 py-1.5 border-b border-gray-200 dark:border-[#262626] text-right">
                <div class="flex items-center justify-end gap-1">
                  <button @click="openEdit(row)" class="p-1 rounded text-gray-400 hover:text-primary hover:bg-primary/10 cursor-pointer border-0 bg-transparent"><WikuIcon name="pencil" size="13" /></button>
                  <button @click="confirmDelete(row)" class="p-1 rounded text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 cursor-pointer border-0 bg-transparent"><WikuIcon name="trash-2" size="13" /></button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </template>

      <!-- Grid -->
      <template v-else-if="viewMode === 'grid'">
        <div v-if="loading" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-4">
          <div v-for="n in 8" :key="n" class="bg-white dark:bg-[#151515] border border-gray-200 dark:border-[#262626] rounded-xl p-4 space-y-2">
            <div class="h-4 bg-gray-200 dark:bg-[#333] rounded animate-pulse w-3/4" />
            <div class="h-3 bg-gray-200 dark:bg-[#333] rounded animate-pulse w-1/2" />
          </div>
        </div>
        <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-4">
          <div v-for="row in regionList.data" :key="row.id" class="bg-white dark:bg-[#151515] border border-gray-200 dark:border-[#262626] rounded-xl p-4 flex items-start justify-between hover:shadow-sm transition-shadow">
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5 mb-0.5">
                <WikuIcon name="map-pin" size="12" class="text-primary shrink-0" />
                <h6 class="text-xs font-semibold text-gray-900 dark:text-white truncate">{{ row.name }}</h6>
              </div>
              <p class="text-[10px] text-gray-500 dark:text-[#878787] truncate">{{ row.regionParent || row.regionType || '-' }}</p>
              <p class="text-[11px] text-gray-700 dark:text-zinc-300 mt-1">{{ row.totalMember ?? 0 }} Pelanggan</p>
            </div>
            <div class="flex gap-0.5 ml-2 shrink-0">
              <button @click="openEdit(row)" class="p-1 rounded text-gray-400 hover:text-primary hover:bg-primary/10 cursor-pointer border-0 bg-transparent"><WikuIcon name="pencil" size="12" /></button>
              <button @click="confirmDelete(row)" class="p-1 rounded text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 cursor-pointer border-0 bg-transparent"><WikuIcon name="trash-2" size="12" /></button>
            </div>
          </div>
        </div>
      </template>

      <!-- Map -->
      <div v-else class="p-4">
        <div id="regionMap" class="w-full rounded-xl" style="height: 72vh; min-height: 460px; z-index: 0;" />
        <div v-if="!mapLoading && mapRegionCount === 0" class="text-center text-[11px] text-gray-400 dark:text-[#878787] mt-2">
          Belum ada wilayah dengan batas peta
        </div>
      </div>

      <div v-if="!loading && regionList.data.length === 0 && viewMode !== 'map'" class="flex items-center justify-center py-16 text-[11px] text-gray-400 dark:text-[#878787]">
        <div class="text-center"><WikuIcon name="map-pin" size="24" class="mx-auto mb-2 text-gray-300 dark:text-[#555]" /><p>Belum ada wilayah</p></div>
      </div>

      <div v-if="viewMode !== 'map' && !loading && regionList.totalRows > 0" class="flex items-center justify-between px-4 py-2 border-t border-gray-200 dark:border-[#262626] text-[11px] text-gray-500 dark:text-[#878787]">
        <span>{{ regionList.totalRows }} wilayah</span>
        <div class="flex items-center gap-1">
          <button @click="goPage(regionList.page - 1)" :disabled="regionList.page === 1" class="px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-[#222] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer border-0 bg-transparent">&lsaquo;</button>
          <button v-for="p in totalPages" :key="p" @click="goPage(p)" :class="['px-2 py-1 rounded min-w-[24px] text-center cursor-pointer border-0', p === regionList.page ? 'bg-primary text-white' : 'bg-transparent text-gray-500 dark:text-[#878787] hover:bg-gray-100 dark:hover:bg-[#222]']">{{ p }}</button>
          <button @click="goPage(regionList.page + 1)" :disabled="regionList.page === totalPages" class="px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-[#222] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer border-0 bg-transparent">&rsaquo;</button>
        </div>
      </div>
    </div>

    <AddEdit v-model="modalAddEdit" :detail-data="detailData" @saved="getData(1)" />
  </div>
</template>
