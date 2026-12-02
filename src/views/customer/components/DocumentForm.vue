<script setup>
import { ref, watch, computed, onMounted, onUnmounted, nextTick } from 'vue'
import WikuIcon from '@/components/WikuIcon.vue'
import WDatePicker from '@/components/ui/WDatePicker.vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

const props = defineProps(['detailData', 'tabSelected', 'nik', 'registeredDate', 'installationDate', 'customerType', 'imageHome', 'documentList', 'latitude', 'longitude', 'hideCustomerType'])
const emit = defineEmits(['updateData', 'update'])

const docs = ref({
  file: null, image: null, fileName: null, fileSize: null,
  documentList: [], nik: '', registeredDate: '', installationDate: '',
  customerType: 'perorangan', salesId: null, latitude: '', longitude: '',
})

const showMap = ref(false)
const sateliteMap = ref(false)
const MapLocation = ref(null)
const markerData = ref(null)
let mapDebounce = null

const hasCoordinate = (val) => val !== null && val !== undefined && val !== ''

function fmtSize(bytes) {
  if (!bytes) return ''
  const u = ['B', 'KB', 'MB', 'GB']
  let i = 0
  let v = bytes
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++ }
  return v.toFixed(1) + ' ' + u[i]
}

function normDate(val) {
  if (!val || val === '0000-00-00' || val === 'Invalid Date') return ''
  const d = new Date(val)
  if (isNaN(d.getTime())) return val
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function initFromProps() {
  const n = props.detailData && Object.keys(props.detailData).length ? props.detailData : null
  docs.value.nik = props.nik || n?.nik || ''
  docs.value.registeredDate = normDate(props.registeredDate || n?.registeredDate)
  docs.value.installationDate = normDate(props.installationDate || n?.installationDate)
  docs.value.customerType = props.customerType || n?.customerType || 'perorangan'
  docs.value.salesId = n?.salesId || null
  docs.value.latitude = props.latitude ?? n?.latitude ?? ''
  docs.value.longitude = props.longitude ?? n?.longitude ?? ''
  if (hasCoordinate(docs.value.latitude)) showMap.value = true
  const home = props.imageHome || n?.imageHome
  if (home) { docs.value.image = home; docs.value.fileName = 'Foto Rumah' }
  const list = props.documentList?.length ? props.documentList : (n?.member_attachments || n?.documentList || [])
  docs.value.documentList = list.map(a => ({
    ...a,
    previewDocumentType: a.previewDocumentType,
    image: a.image || a.imagePath || a.previewPath || '',
  }))
}

initFromProps()

function onFile(e) {
  const f = e.target.files?.[0]
  if (!f) return
  if (f.size > 3 * 1024 * 1024) return alert('Maksimal 3MB')
  docs.value.fileName = f.name
  docs.value.fileSize = fmtSize(f.size)
  docs.value.file = f
  const r = new FileReader()
  r.onload = (ev) => { docs.value.image = ev.target.result }
  r.readAsDataURL(f)
}

function removeImage() {
  docs.value.file = null; docs.value.image = null; docs.value.fileName = null; docs.value.fileSize = null
}

function onDoc(e) {
  const f = e.target.files?.[0]
  if (!f) return
  if (f.size > 3 * 1024 * 1024) return alert('Maksimal 3MB')
  const ext = f.name.split('.').pop().toLowerCase()
  docs.value.documentList.push({
    file: f, image: URL.createObjectURL(f),
    previewDocumentType: ['jpg', 'jpeg', 'png'].includes(ext) ? 'image' : ext === 'pdf' ? 'pdf' : ext === 'xlsx' || ext === 'xls' ? 'excel' : null,
    fileName: f.name, fileSize: fmtSize(f.size),
  })
}

function removeDoc(i) { docs.value.documentList.splice(i, 1) }

function isPreviewImage(item) {
  return ['image', 'jpeg', 'jpg', 'png'].includes(item?.previewDocumentType)
}

const tileData = computed(() =>
  sateliteMap.value
    ? "https://{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}"
    : "https://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}"
)

function destroyMap() {
  if (MapLocation.value) {
    MapLocation.value.remove()
    MapLocation.value = null
    markerData.value = null
  }
}

function updateMarker(lat, lng) {
  if (!MapLocation.value) return
  if (markerData.value) MapLocation.value.removeLayer(markerData.value)
  const customIcon = L.divIcon({
    html: `<div class="isp-pin"><div class="isp-pin-head"><i class="bi bi-geo-alt-fill"></i></div></div>`,
    className: '',
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  })
  markerData.value = L.marker([lat, lng], { icon: customIcon }).addTo(MapLocation.value)
}

function setMapData() {
  destroyMap()
  const container = document.getElementById('mapMember')
  if (!container) return
  const lat = parseFloat(docs.value.latitude) || -6.200000
  const lng = parseFloat(docs.value.longitude) || 106.816666
  MapLocation.value = L.map('mapMember', { zoomControl: false, attributionControl: false, maxZoom: 22 }).setView([lat, lng], 16)
  L.tileLayer(tileData.value, { subdomains: ['mt0', 'mt1', 'mt2', 'mt3'], maxZoom: 22 }).addTo(MapLocation.value)
  updateMarker(lat, lng)
  setTimeout(() => { if (MapLocation.value) MapLocation.value.invalidateSize() }, 400)
  MapLocation.value.on('click', (e) => {
    docs.value.latitude = e.latlng.lat
    docs.value.longitude = e.latlng.lng
    updateMarker(e.latlng.lat, e.latlng.lng)
  })
}

function initLocation() {
  if (!navigator.geolocation) return
  navigator.geolocation.getCurrentPosition((position) => {
    if (!docs.value.latitude) docs.value.latitude = position.coords.latitude
    if (!docs.value.longitude) docs.value.longitude = position.coords.longitude
  }, () => {})
}

function toggleMap() {
  showMap.value = !showMap.value
  if (showMap.value) {
    if (!hasCoordinate(docs.value.latitude)) initLocation()
    setTimeout(() => setMapData(), 300)
  } else {
    docs.value.latitude = ''
    docs.value.longitude = ''
    destroyMap()
  }
}

function openMapSatelit() {
  sateliteMap.value = !sateliteMap.value
  setTimeout(() => { destroyMap(); setMapData() }, 200)
}

function mapZoomIn() { if (MapLocation.value) MapLocation.value.zoomIn() }
function mapZoomOut() { if (MapLocation.value) MapLocation.value.zoomOut() }

function goToLocation() {
  if (!navigator.geolocation) return
  navigator.geolocation.getCurrentPosition((position) => {
    const lat = position.coords.latitude
    const lng = position.coords.longitude
    docs.value.latitude = lat
    docs.value.longitude = lng
    if (MapLocation.value) {
      MapLocation.value.setView([lat, lng], 18)
      updateMarker(lat, lng)
    }
  })
}

watch(docs, (v) => { emit('updateData', v); emit('update', v) }, { deep: true })

watch(() => props.tabSelected, (val) => {
  if (val == 1) {
    if (showMap.value) setTimeout(() => setMapData(), 300)
  } else {
    destroyMap()
  }
})

onMounted(() => {
  if (showMap.value) nextTick(() => setTimeout(() => setMapData(), 300))
})

onUnmounted(destroyMap)
</script>

<template>
  <div class="space-y-4">
    <div class="grid grid-cols-2 gap-3">
      <div>
        <label class="text-[10px] font-bold text-gray-500 uppercase tracking-wider block mb-1">Tanggal Daftar</label>
        <WDatePicker v-model="docs.registeredDate" placeholder="Pilih tanggal daftar" clearable />
      </div>
      <div>
        <label class="text-[10px] font-bold text-gray-500 uppercase tracking-wider block mb-1">Tanggal Instalasi</label>
        <WDatePicker v-model="docs.installationDate" placeholder="Pilih tanggal instalasi" clearable />
      </div>
    </div>

    <div class="grid gap-3" :class="hideCustomerType ? 'grid-cols-1' : 'grid-cols-2'">
      <div v-if="!hideCustomerType">
        <label class="text-[10px] font-bold text-gray-500 uppercase tracking-wider block mb-1">Tipe Pelanggan</label>
        <WSelect
          v-model="docs.customerType"
          :options="[
            { label: 'Perorangan', value: 'perorangan' },
            { label: 'Bisnis', value: 'bisnis' },
            { label: 'Korporat', value: 'korporat' },
            { label: 'Pemerintah', value: 'pemerintah' },
          ]"
          placeholder="Pilih Tipe Pelanggan"
          class="w-full"
        />
      </div>
      <div>
        <label class="text-[10px] font-bold text-gray-500 uppercase tracking-wider block mb-1">NIK (Opsional)</label>
        <input v-model="docs.nik" placeholder="123456789" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary" />
      </div>
    </div>

    <div>
      <label class="text-[10px] font-bold text-gray-500 uppercase tracking-wider block mb-2">Foto Rumah</label>
      <div class="border-2 border-dashed border-gray-300 dark:border-slate-600 rounded-lg text-center py-8 cursor-pointer hover:border-primary transition-colors" @click="$refs.fileInput.click()">
        <input type="file" ref="fileInput" accept=".jpeg,.jpg,.png" class="hidden" @change="onFile" />
        <template v-if="!docs.image">
          <WikuIcon name="image" size="24" class="mx-auto mb-2 text-gray-300" />
          <p class="text-xs text-gray-400">Klik untuk upload foto rumah</p>
          <p class="text-[10px] text-gray-400">Maks 3MB</p>
        </template>
        <template v-else>
          <img :src="docs.image" class="max-h-32 mx-auto rounded" />
          <p class="text-xs text-gray-500 mt-1">{{ docs.fileName }}</p>
        </template>
      </div>
      <button v-if="docs.image" @click="removeImage" class="text-[10px] text-red-500 mt-1 cursor-pointer border-0 bg-transparent">Hapus</button>
    </div>

    <div>
      <label class="text-[10px] font-bold text-gray-500 uppercase tracking-wider block mb-2">Dokumen Lainnya</label>
      <div class="grid grid-cols-3 gap-2">
        <div v-for="(item, i) in docs.documentList" :key="i" class="relative border border-gray-200 dark:border-slate-700 rounded-lg h-20 flex items-center justify-center bg-gray-50 dark:bg-slate-800/50">
          <img v-if="isPreviewImage(item)" :src="item.image" class="w-full h-full object-cover rounded" />
          <WikuIcon v-else name="file-text" size="20" class="text-gray-400" />
          <button @click="removeDoc(i)" class="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-red-500 text-white flex items-center justify-center text-[8px] cursor-pointer border-0">&times;</button>
        </div>
        <label v-if="docs.documentList.length < 5" class="border-2 border-dashed border-gray-300 dark:border-slate-600 rounded-lg h-20 flex items-center justify-center cursor-pointer hover:border-primary transition-colors">
          <input type="file" accept=".jpg,.jpeg,.png,.pdf,.xlsx,.xls" class="hidden" @change="onDoc" />
          <div class="text-center">
            <WikuIcon name="plus" size="16" class="mx-auto text-gray-300" />
            <p class="text-[9px] text-gray-400">Upload</p>
          </div>
        </label>
      </div>
    </div>

    <!-- Atur Lokasi Rumah -->
    <div>
      <div class="flex items-center gap-2 mb-3">
        <button type="button" @click="toggleMap" class="relative w-9 h-5 rounded-full transition-colors cursor-pointer border-0" :class="showMap ? 'bg-primary' : 'bg-gray-300 dark:bg-slate-600'">
          <span class="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all" :class="showMap ? 'left-[18px]' : 'left-0.5'" />
        </button>
        <label class="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Atur Lokasi Rumah</label>
      </div>

      <template v-if="showMap">
        <div class="relative rounded-xl overflow-hidden border border-gray-200 dark:border-slate-700 mb-3">
          <div id="mapMember" class="bg-gray-100" style="height: 300px;"></div>

          <div class="absolute top-3 right-3 z-[1000] flex flex-col gap-2">
            <div class="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md p-1 rounded-xl shadow-lg flex flex-col gap-1 border border-white/20">
              <button type="button" @click="openMapSatelit" :title="sateliteMap ? 'Mode Jalan' : 'Mode Satelit'" class="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer border-0" :class="sateliteMap ? 'bg-indigo-600 text-white' : 'bg-transparent text-gray-500'">
                <WikuIcon name="map" size="14" />
              </button>
            </div>
            <div class="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md p-1 rounded-xl shadow-lg flex flex-col gap-1 border border-white/20">
              <button type="button" @click="mapZoomIn" title="Zoom In" class="w-8 h-8 flex items-center justify-center rounded-lg text-gray-700 dark:text-gray-200 bg-transparent cursor-pointer border-0">
                <WikuIcon name="plus" size="14" />
              </button>
              <button type="button" @click="mapZoomOut" title="Zoom Out" class="w-8 h-8 flex items-center justify-center rounded-lg text-gray-700 dark:text-gray-200 bg-transparent cursor-pointer border-0">
                <WikuIcon name="minus" size="14" />
              </button>
            </div>
            <div class="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md p-1 rounded-xl shadow-lg border border-white/20">
              <button type="button" @click="goToLocation" title="Ke Lokasi Saya" class="w-8 h-8 flex items-center justify-center rounded-lg text-gray-700 dark:text-gray-200 bg-transparent cursor-pointer border-0">
                <WikuIcon name="crosshair" size="14" />
              </button>
            </div>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="text-[10px] font-bold text-gray-500 uppercase tracking-wider block mb-1">Latitude</label>
            <input v-model="docs.latitude" readonly class="w-full rounded-lg border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 px-3 py-2 text-xs text-gray-600 dark:text-gray-300 outline-none" />
          </div>
          <div>
            <label class="text-[10px] font-bold text-gray-500 uppercase tracking-wider block mb-1">Longitude</label>
            <input v-model="docs.longitude" readonly class="w-full rounded-lg border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 px-3 py-2 text-xs text-gray-600 dark:text-gray-300 outline-none" />
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<style>
.isp-pin { position: relative; display: flex; flex-direction: column; align-items: center; }
.isp-pin-head {
  width: 20px; height: 20px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  background-color: #4F46E5; border: 1.5px solid white;
  box-shadow: 0 2px 8px rgba(0,0,0,0.2); color: #fff; font-size: 10px;
}
</style>
