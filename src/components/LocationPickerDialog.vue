<script setup>
import { ref, watch, nextTick, onUnmounted } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import WDialog from '@/components/ui/WDialog.vue'
import WButton from '@/components/ui/WButton.vue'
import WikuIcon from '@/components/WikuIcon.vue'

const props = defineProps({
  visible: { type: Boolean, default: false },
  latitude: { type: [String, Number], default: null },
  longitude: { type: [String, Number], default: null },
  zIndexClass: { type: String, default: 'z-[9995]' },
})

const emit = defineEmits(['update:visible', 'confirm'])

const el = ref(null)
let map = null
let marker = null
const picked = ref(null)
const searchQ = ref('')
const searching = ref(false)
const searchResults = ref([])
const searchError = ref('')

function hasValid(v) {
  return v != null && v !== '' && v !== 'null' && !isNaN(parseFloat(v))
}

function setMarker(lat, lng) {
  picked.value = { lat, lng }
  if (!map) return
  if (!marker) {
    marker = L.marker([lat, lng], { draggable: true }).addTo(map)
    marker.on('dragend', (e) => {
      const pos = e.target.getLatLng()
      picked.value = { lat: pos.lat, lng: pos.lng }
    })
  } else {
    marker.setLatLng([lat, lng])
  }
}

function initMap() {
  if (map || !el.value) return
  map = L.map(el.value, { zoomControl: false, attributionControl: false, maxZoom: 22 })
  L.tileLayer('https://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
    subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
    maxZoom: 22,
  }).addTo(map)
  map.on('click', (e) => setMarker(e.latlng.lat, e.latlng.lng))
  if (hasValid(props.latitude) && hasValid(props.longitude)) {
    const lat = parseFloat(props.latitude)
    const lng = parseFloat(props.longitude)
    map.setView([lat, lng], 17)
    setMarker(lat, lng)
  } else {
    map.setView([-6.2, 106.8], 11)
  }
}

function destroyMap() {
  if (map) {
    map.remove()
    map = null
    marker = null
  }
}

watch(() => props.visible, async (v) => {
  if (v) {
    picked.value = null
    searchQ.value = ''
    searchResults.value = []
    searchError.value = ''
    await nextTick()
    initMap()
    setTimeout(() => map?.invalidateSize(), 80)
  } else {
    destroyMap()
  }
})

onUnmounted(destroyMap)

function mapZoomIn() {
  map?.zoomIn()
}

function mapZoomOut() {
  map?.zoomOut()
}

async function doSearch() {
  const q = String(searchQ.value || '').trim()
  if (!q || searching.value) return
  searching.value = true
  searchError.value = ''
  searchResults.value = []
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=id&q=${encodeURIComponent(q)}`)
    const rows = await res.json()
    searchResults.value = (rows || []).map(r => ({
      lat: parseFloat(r.lat),
      lng: parseFloat(r.lon),
      label: r.display_name,
    }))
    if (searchResults.value.length === 0) {
      searchError.value = 'Lokasi tidak ditemukan'
    } else if (map) {
      map.setView([searchResults.value[0].lat, searchResults.value[0].lng], 15)
    }
  } catch {
    searchError.value = 'Gagal mencari lokasi — coba lagi'
  } finally {
    searching.value = false
  }
}

function pickResult(r) {
  if (map) map.setView([r.lat, r.lng], 17)
  setMarker(r.lat, r.lng)
  searchResults.value = []
  searchError.value = ''
}

function useMyLocation() {
  if (!navigator.geolocation) {
    searchError.value = 'Perangkat tidak mendukung geolokasi'
    return
  }
  searchError.value = ''
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude } = pos.coords
      if (map) map.setView([latitude, longitude], 17)
      setMarker(latitude, longitude)
    },
    () => { searchError.value = 'Tidak bisa mengakses lokasi perangkat' },
  )
}

function confirm() {
  if (!picked.value) return
  emit('confirm', picked.value)
  emit('update:visible', false)
}
</script>

<template>
  <WDialog :visible="visible" header="Pilih Lokasi di Peta" width="max-w-2xl" :z-index-class="zIndexClass"
    @update:visible="emit('update:visible', $event)">
    <div class="space-y-2">
      <p class="text-[11px] text-gray-500 dark:text-[#878787]">Cari alamat (Indonesia saja), klik peta, atau geser marker untuk menentukan titik lokasi.</p>
      <div class="flex gap-2">
        <input v-model="searchQ" @keyup.enter="doSearch"
          placeholder="Cari lokasi (contoh: Stunen, Bogor atau Jl. Sudirman Jakarta)"
          class="flex-1 min-w-0 rounded-lg border border-gray-300 dark:border-[#333] bg-gray-50 dark:bg-[#0c0c0c] px-3 py-2 text-xs text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-[#555] outline-none focus:border-primary transition-colors" />
        <WButton severity="secondary" class="flex-shrink-0" :loading="searching" @click="doSearch">
          <WikuIcon name="search" size="11" /> Cari
        </WButton>
      </div>
      <p v-if="searchError" class="text-[11px] text-amber-500 dark:text-amber-400">{{ searchError }}</p>
      <div v-if="searchResults.length" class="max-h-28 overflow-y-auto rounded-lg border border-gray-200 dark:border-[#262626] divide-y divide-gray-100 dark:divide-[#262626]">
        <button v-for="(r, idx) in searchResults" :key="idx" @click="pickResult(r)"
          class="w-full text-left px-2.5 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#222] cursor-pointer border-none bg-transparent leading-snug">
          {{ r.label }}
        </button>
      </div>
      <div class="relative">
        <div ref="el" class="h-64 sm:h-80 rounded-lg overflow-hidden border border-gray-200 dark:border-[#262626] relative z-0 bg-gray-100 dark:bg-[#0c0c0c]"></div>
        <div class="absolute top-2 right-2 z-[1000] bg-white/90 dark:bg-black/80 backdrop-blur-md border border-gray-200 dark:border-[#262626] p-1 rounded-xl flex flex-col gap-1 shadow-lg">
          <button @click="mapZoomIn" class="w-8 h-8 flex items-center justify-center rounded-lg text-gray-500 dark:text-[#878787] hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-white/10 transition-colors cursor-pointer border-none" title="Zoom In">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35M11 8v6M8 11h6"/></svg>
          </button>
          <button @click="mapZoomOut" class="w-8 h-8 flex items-center justify-center rounded-lg text-gray-500 dark:text-[#878787] hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-white/10 transition-colors cursor-pointer border-none" title="Zoom Out">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="M8 11h6"/></svg>
          </button>
          <button @click="useMyLocation" class="w-8 h-8 flex items-center justify-center rounded-lg text-gray-500 dark:text-[#878787] hover:text-primary hover:bg-primary/10 transition-colors cursor-pointer border-none" title="Lokasi saya saat ini">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="2" x2="5" y1="12" y2="12"/><line x1="19" x2="22" y1="12" y2="12"/><line x1="12" x2="12" y1="2" y2="5"/><line x1="12" x2="12" y1="19" y2="22"/><circle cx="12" cy="12" r="7"/></svg>
          </button>
        </div>
      </div>
      <div v-if="picked" class="bg-primary/10 text-primary rounded-lg p-2 text-xs flex items-center gap-1.5">
        <WikuIcon name="map-pin" size="12" />
        <span>Lat: {{ Number(picked.lat).toFixed(6) }}, Lng: {{ Number(picked.lng).toFixed(6) }}</span>
      </div>
    </div>
    <template #footer>
      <div class="flex justify-end gap-2">
        <WButton severity="secondary" @click="emit('update:visible', false)">Batal</WButton>
        <WButton :disabled="!picked" @click="confirm">Gunakan Lokasi Ini</WButton>
      </div>
    </template>
  </WDialog>
</template>
