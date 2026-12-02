<script setup>
import { ref, computed, watch, onMounted, onUnmounted, h, createApp } from 'vue'
import L from 'leaflet'
window.L = L
import 'leaflet/dist/leaflet.css'
import 'leaflet-curve'
import * as lucideIcons from '@lucide/vue'

const props = defineProps({
  listAllOdp: { type: Array, default: () => [] },
  independentMembers: { type: Array, default: () => [] },
  servers: { type: Array, default: () => [] },
  moduleItems: { type: Array, default: () => [] },
  showServerLines: { type: Boolean, default: true },
  flyTo: { type: Object, default: null },
})

const emit = defineEmits(['add-at-location', 'select-node', 'refresh', 'update-location', 'update-server-location'])

const dataMap = ref(null)
const isEditMode = ref(false)
const sateliteMap = ref(localStorage.getItem('wiku_odp_satelite') === 'true')
const showLabel = ref(localStorage.getItem('wiku_odp_show_label') !== 'false')
const showLegend = ref(localStorage.getItem('wiku_odp_show_legend') !== 'false')
const lastCameraPos = ref(null)
const markerData = ref({})
const lineData = ref({})
const mapReady = ref(false)
const pendingRebuild = ref(false)
let serverLinesGroup = null
let baseTileLayer = null

const tileDark = ref(document.documentElement.classList.contains('dark'))
let _darkObs = null
onMounted(() => {
  _darkObs = new MutationObserver(() => {
    tileDark.value = document.documentElement.classList.contains('dark')
  })
  _darkObs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
})
onUnmounted(() => _darkObs?.disconnect())

const tileData = computed(() => {
  if (sateliteMap.value) {
    return showLabel.value
      ? "https://{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}"
      : "https://{s}.google.com/vt/lyrs=s&x={x}&y={y}&z={z}"
  }
  if (showLabel.value) {
    return "https://tile.openstreetmap.org/{z}/{x}/{y}.png"
  }
  return tileDark.value
    ? "https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
    : "https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}"
})

const tileSubdomains = computed(() => {
  if (sateliteMap.value || !showLabel.value) {
    return sateliteMap.value ? ['mt0', 'mt1', 'mt2', 'mt3'] : ['a', 'b', 'c', 'd']
  }
  return ['a', 'b', 'c']
})

const tileMaxNative = computed(() => {
  if (sateliteMap.value) return 22
  return showLabel.value ? 19 : 16
})

function toggleSatellite() {
  sateliteMap.value = !sateliteMap.value
  localStorage.setItem('wiku_odp_satelite', sateliteMap.value)
  rebuildMap()
}

function toggleLabel() {
  showLabel.value = !showLabel.value
  localStorage.setItem('wiku_odp_show_label', showLabel.value)
  rebuildMap()
}

function toggleLegend() {
  showLegend.value = !showLegend.value
  localStorage.setItem('wiku_odp_show_legend', showLegend.value)
}

function mapZoomIn() { dataMap.value?.zoomIn() }
function mapZoomOut() { dataMap.value?.zoomOut() }

function toggleEditMode() {
  isEditMode.value = !isEditMode.value
  rebuildMap()
}

function hasCoord(obj) {
  return obj && obj.latitude != null && obj.latitude !== '' &&
    obj.longitude != null && obj.longitude !== '' &&
    !isNaN(parseFloat(obj.latitude)) && !isNaN(parseFloat(obj.longitude))
}

const lucideSvgCache = new Map()
function lucideMarkerIcon(name, size = 10, color = 'white') {
  const key = `${name}:${size}:${color}`
  if (lucideSvgCache.has(key)) return lucideSvgCache.get(key)
  const pascal = String(name || 'layers').split('-').map(s => s.charAt(0).toUpperCase() + s.slice(1)).join('')
  const comp = lucideIcons[pascal] || lucideIcons.HelpCircle
  const div = document.createElement('div')
  const app = createApp({ render: () => h(comp, { size, color }) })
  app.mount(div)
  const html = div.innerHTML
  app.unmount()
  lucideSvgCache.set(key, html)
  return html
}

function rebuildMap() {
  if (!dataMap.value) return
  if (!mapReady.value) {
    pendingRebuild.value = true
    return
  }
  const center = dataMap.value.getCenter()
  const zoom = dataMap.value.getZoom()
  lastCameraPos.value = { center, zoom }
  dataMap.value.remove()
  dataMap.value = null
  mapReady.value = false
  serverLinesGroup = null
  baseTileLayer = null
  markerData.value = {}
  setTimeout(() => initMap(), 100)
}

watch(() => props.listAllOdp, () => {
  if (dataMap.value) rebuildMap()
}, { deep: true })

watch(() => props.servers, () => {
  if (dataMap.value) rebuildMap()
}, { deep: true })

watch(() => props.moduleItems, () => {
  if (dataMap.value) rebuildMap()
}, { deep: true })

watch(tileData, (url) => {
  if (!dataMap.value) return
  if (baseTileLayer) {
    dataMap.value.removeLayer(baseTileLayer)
    baseTileLayer = null
  }
  baseTileLayer = L.tileLayer(url, {
    subdomains: tileSubdomains.value,
    maxZoom: 22,
    maxNativeZoom: tileMaxNative.value,
    minZoom: 3,
  }).addTo(dataMap.value)
  baseTileLayer.setZIndex(0)
})

watch(() => props.showServerLines, (val) => {
  if (!dataMap.value || !serverLinesGroup) return
  if (val) dataMap.value.addLayer(serverLinesGroup)
  else dataMap.value.removeLayer(serverLinesGroup)
})

watch(() => props.flyTo, (coord) => {
  if (coord && dataMap.value) {
    dataMap.value.flyTo([coord.lat, coord.lng], 18, { duration: 0.8 })
  }
}, { deep: true })

onMounted(() => {
  setTimeout(() => initMap(), 300)
})

function initMap() {
  const currentCenter = lastCameraPos.value?.center || null
  const currentZoom = lastCameraPos.value?.zoom || null

  dataMap.value = L.map('odp-map', {
    zoomControl: false,
    attributionControl: false,
    maxZoom: 22,
    minZoom: 3,
  })

  baseTileLayer = L.tileLayer(tileData.value, {
    subdomains: tileSubdomains.value,
    maxZoom: 22,
    maxNativeZoom: tileMaxNative.value,
    minZoom: 3,
  }).addTo(dataMap.value)

  const bounds = L.latLngBounds()
  let pointsAdded = 0
  let firstLatLng = null
  serverLinesGroup = L.layerGroup()

  // Helper: render customer marker
  const renderMember = (member) => {
    if (!hasCoord(member)) return
    const lat = parseFloat(member.latitude)
    const lng = parseFloat(member.longitude)
    const latlng = [lat, lng]
    bounds.extend(latlng)
    pointsAdded++
    if (!firstLatLng) firstLatLng = latlng

    const color = member.isConnected ? '#22C55E' : '#EF4444'

    const icon = L.divIcon({
      html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;">
        <div style="width:18px;height:18px;border-radius:50%;background:${color};border:2px solid rgba(255,255,255,0.9);display:flex;align-items:center;justify-content:center;box-shadow:0 0 8px ${color}66;">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
        </div>
      </div>`,
      className: '',
      iconSize: [18, 18],
      iconAnchor: [9, 9],
    })

    const marker = L.marker(latlng, { icon, draggable: isEditMode.value }).addTo(dataMap.value)
    const name = member.user?.name || member.customerCode || member.name || 'Pelanggan'
    marker.bindTooltip(name, { direction: 'top', className: 'odp-tooltip', offset: [0, -6] })
    marker.on('click', () => emit('select-node', member))
    marker.on('dragend', (e) => {
      if (!isEditMode.value) return
      const pos = e.target.getLatLng()
      emit('update-location', { type: 'customer', id: member.id, lat: pos.lat, lng: pos.lng })
    })
  }

  // Render ODC, ODP, members
  props.listAllOdp.forEach(loc => {
    const members = Array.isArray(loc.members) ? loc.members : []
    members.forEach(m => renderMember(m))

    if (!hasCoord(loc)) return
    const lat = parseFloat(loc.latitude)
    const lng = parseFloat(loc.longitude)
    const latlng = [lat, lng]
    bounds.extend(latlng)
    pointsAdded++
    if (!firstLatLng) firstLatLng = latlng

    if (loc.type === 'customer') { renderMember(loc); return }
    const isOdc = loc.type === 'odc'
    const pinColor = isOdc ? '#4F46E5' : '#769cfb'
    const membersActive = members.filter(m => m.isConnected).length
    const color = isOdc ? pinColor : members.length === 0 ? '#64748B' : membersActive === 0 ? '#EF4444' : membersActive < members.length ? '#F59E0B' : '#22C55E'
    const svgIcon = isOdc
      ? `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>`
      : `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="6" y1="3" x2="6" y2="15"/><circle cx="18" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><line x1="8.21" y1="9.9" x2="15.8" y2="15.8"/><line x1="15.8" y1="8.2" x2="8.2" y2="14"/></svg>`
    const size = isOdc ? 24 : 20

    const icon = L.divIcon({
      html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;">
        <div style="position:absolute;inset:-4px;border-radius:6px;background:${color};opacity:0.15;animation:pulse-slow 2s infinite;"></div>
        <div style="width:${size}px;height:${size}px;border-radius:6px;background:${color};border:2px solid rgba(255,255,255,0.9);display:flex;align-items:center;justify-content:center;box-shadow:0 2px 12px ${color}66, 0 0 0 1px ${color}33;">${svgIcon}</div>
      </div>`,
      className: '',
      iconSize: [size + 8, size + 8],
      iconAnchor: [(size + 8) / 2, (size + 8) / 2],
    })

    const marker = L.marker(latlng, { icon, draggable: isEditMode.value }).addTo(dataMap.value)
    marker.bindTooltip(loc.name, { permanent: showLabel.value, direction: 'bottom', className: 'odp-tooltip', offset: [0, 6] })

    marker.on('click', () => emit('select-node', loc))
    marker.on('dragend', (e) => {
      if (!isEditMode.value) return
      const pos = e.target.getLatLng()
      emit('update-location', { type: loc.type, id: loc.id, lat: pos.lat, lng: pos.lng })
    })
  })

  // Render server (mikrotik) markers
  props.servers.forEach(server => {
    if (!hasCoord(server)) return
    const lat = parseFloat(server.latitude)
    const lng = parseFloat(server.longitude)
    const latlng = [lat, lng]
    bounds.extend(latlng)
    pointsAdded++
    if (!firstLatLng) firstLatLng = latlng

    const color = '#8B5CF6'
    const size = 22
    const svgIcon = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="8" x="2" y="2" rx="2" ry="2"/><rect width="20" height="8" x="2" y="14" rx="2" ry="2"/><line x1="6" x2="6.01" y1="6" y2="6"/><line x1="6" x2="6.01" y1="18" y2="18"/></svg>`

    const icon = L.divIcon({
      html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;">
        <div style="position:absolute;inset:-4px;border-radius:6px;background:${color};opacity:0.15;animation:pulse-slow 2s infinite;"></div>
        <div style="width:${size}px;height:${size}px;border-radius:6px;background:${color};border:2px solid rgba(255,255,255,0.9);display:flex;align-items:center;justify-content:center;box-shadow:0 2px 12px ${color}66, 0 0 0 1px ${color}33;">${svgIcon}</div>
      </div>`,
      className: '',
      iconSize: [size + 8, size + 8],
      iconAnchor: [(size + 8) / 2, (size + 8) / 2],
    })

    const marker = L.marker(latlng, { icon, draggable: isEditMode.value }).addTo(dataMap.value)
    marker.bindTooltip(server.name, { permanent: showLabel.value, direction: 'bottom', className: 'odp-tooltip', offset: [0, 6] })
    marker.on('click', () => emit('select-node', { ...server, type: 'server' }))
    marker.on('dragend', (e) => {
      if (!isEditMode.value) return
      const pos = e.target.getLatLng()
      emit('update-location', { type: 'server', id: server.id, lat: pos.lat, lng: pos.lng })
    })
  })

  // Render item module custom yang punya koordinat
  props.moduleItems.forEach(item => {
    if (!hasCoord(item)) return
    const lat = parseFloat(item.latitude)
    const lng = parseFloat(item.longitude)
    const latlng = [lat, lng]
    bounds.extend(latlng)
    pointsAdded++
    if (!firstLatLng) firstLatLng = latlng

    const color = item.color || '#64748B'
    const size = 18
    const svgIcon = lucideMarkerIcon(item.icon, 10, 'white')

    const icon = L.divIcon({
      html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;">
        <div style="position:absolute;inset:-4px;border-radius:6px;background:${color};opacity:0.15;animation:pulse-slow 2s infinite;"></div>
        <div style="width:${size}px;height:${size}px;border-radius:6px;background:${color};border:2px solid rgba(255,255,255,0.9);display:flex;align-items:center;justify-content:center;box-shadow:0 2px 12px ${color}66, 0 0 0 1px ${color}33;">${svgIcon}</div>
      </div>`,
      className: '',
      iconSize: [size + 8, size + 8],
      iconAnchor: [(size + 8) / 2, (size + 8) / 2],
    })

    const marker = L.marker(latlng, { icon }).addTo(dataMap.value)
    marker.bindTooltip(item.name, { permanent: showLabel.value, direction: 'bottom', className: 'odp-tooltip', offset: [0, 6] })
    marker.on('click', () => emit('select-node', { ...item, _moduleItem: true }))
  })

  // Draw lines from ODC to ODP
  props.listAllOdp.forEach(loc => {
    if (!hasCoord(loc) || loc.type !== 'odp' || !loc.vendorOdpId) return
    const parent = props.listAllOdp.find(o => o.id === loc.vendorOdpId)
    if (!parent || !hasCoord(parent)) return
    const from = [parseFloat(parent.latitude), parseFloat(parent.longitude)]
    const to = [parseFloat(loc.latitude), parseFloat(loc.longitude)]
    L.polyline([from, to], {
      color: '#F59E0B', weight: 2, opacity: 0.6, dashArray: '5, 5'
    }).addTo(dataMap.value)
  })

  // Draw lines from ODP to customers
  props.listAllOdp.forEach(odp => {
    if (odp.type !== 'odp' || !hasCoord(odp)) return
    const customers = [
      ...(odp.members || []),
      ...props.listAllOdp.filter(i => i.type === 'customer' && i.vendorOdpId === odp.id)
    ]
    customers.forEach(cust => {
      if (!hasCoord(cust)) return
      const from = [parseFloat(odp.latitude), parseFloat(odp.longitude)]
      const to = [parseFloat(cust.latitude), parseFloat(cust.longitude)]
      L.polyline([from, to], {
        color: cust.isConnected ? '#22C55E' : '#EF4444', weight: 1.5, opacity: 0.5, dashArray: '3, 4'
      }).addTo(dataMap.value)
    })
  })

  // Server→pelanggan fallback (pelanggan tanpa induk ODP) — layer toggle "Garis Koneksi"
  let serverLatLng = null
  const srvWithCoord = (props.servers || []).find(s => hasCoord(s))
  if (srvWithCoord) serverLatLng = [parseFloat(srvWithCoord.latitude), parseFloat(srvWithCoord.longitude)]

  if (serverLatLng) {
    const memberInOdp = new Set()
    props.listAllOdp.forEach(loc => {
      if (loc.type === 'odp' && loc.members) loc.members.forEach(m => memberInOdp.add(m.id || m.customerCode))
    })
    const addServerLine = (target, weight = 2) => {
      if (!hasCoord(target)) return
      const ll = [parseFloat(target.latitude), parseFloat(target.longitude)]
      serverLinesGroup.addLayer(L.polyline([serverLatLng, ll], {
        color: '#06B6D4', weight, opacity: 0.7, dashArray: '4, 4'
      }))
    }
    const relatedInModules = new Set(
      (props.moduleItems || []).filter(i => i.relatedType === 'odp' && i.relatedId).map(i => String(i.relatedId))
    )
    // Server → ODC top-level (lebar) & ODP tanpa relasi ke module apapun
    props.listAllOdp.forEach(loc => {
      if (loc.type === 'odc' && !loc.vendorOdpId) addServerLine(loc, 4)
      if (loc.type === 'odp' && !loc.vendorOdpId && !relatedInModules.has(String(loc.id))) addServerLine(loc, 2)
    })
    // Server → pelanggan yang belum punya relasi ke module (ODC/ODP)
    const orphanMembers = []
    props.listAllOdp.forEach(loc => {
      if (loc.type === 'customer' && !loc.vendorOdpId) orphanMembers.push(loc)
    })
    if (props.independentMembers) props.independentMembers.forEach(m => { if (!m.vendorOdpId) orphanMembers.push(m) })
    orphanMembers.forEach(m => {
      if (memberInOdp.has(m.id || m.customerCode)) return
      addServerLine(m)
    })
  }

  // Draw lines from module items to their related targets
  props.moduleItems.forEach(item => {
    if (!hasCoord(item) || !item.relatedType || !item.relatedId) return
    let target = null
    if (item.relatedType === 'odc' || item.relatedType === 'odp' || item.relatedType === 'customer') {
      target = props.listAllOdp.find(l => l.type === item.relatedType && String(l.id) === String(item.relatedId))
    } else if (item.relatedType === 'server') {
      target = props.servers.find(s => String(s.id) === String(item.relatedId))
    } else if (String(item.relatedType).startsWith('custom_')) {
      target = props.moduleItems.find(m => m.moduleType === item.relatedType && String(m.id) === String(item.relatedId))
    }
    if (!target || !hasCoord(target)) return
    const from = [parseFloat(item.latitude), parseFloat(item.longitude)]
    const to = [parseFloat(target.latitude), parseFloat(target.longitude)]
    L.polyline([from, to], {
      color: item.color || '#8B5CF6', weight: 2, opacity: 0.7, dashArray: '6, 6'
    }).addTo(dataMap.value)
  })

  // Render independent members
  if (props.independentMembers) {
    props.independentMembers.forEach(m => renderMember(m))
  }

  if (props.showServerLines) dataMap.value.addLayer(serverLinesGroup)

  // Map click
  dataMap.value.on('click', (e) => {
    const popupDiv = document.createElement('div')
    popupDiv.className = 'odp-popup-content'
    popupDiv.innerHTML = `<div style="padding:8px;min-width:175px;">
      <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px;" class="odp-popup-dim">Tambah Data Baru</div>
    </div>`

    const types = [
      { type: 'odp', label: 'Tambah ODP', svg: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="6" y1="3" x2="6" y2="15"/><circle cx="18" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><line x1="8.21" y1="9.9" x2="15.8" y2="15.8"/><line x1="15.8" y1="8.2" x2="8.2" y2="14"/></svg>` },
      { type: 'odc', label: 'Tambah ODC', svg: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>` },
      { type: 'customer', label: 'Atur Lokasi Pelanggan', svg: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/></svg>` },
    ]
    types.forEach(t => {
      const btn = document.createElement('button')
      btn.className = 'odp-map-add-btn'
      btn.innerHTML = `${t.svg} ${t.label}`
      btn.onclick = () => {
        emit('add-at-location', { type: t.type, lat: e.latlng.lat, lng: e.latlng.lng })
        dataMap.value.closePopup()
      }
      popupDiv.querySelector('div').appendChild(btn)
    })

    // Atur Lokasi Server — hanya bila ada server mikrotik tanpa koordinat
    const serversWithoutLocation = (props.servers || []).filter(
      s => !s.latitude || !s.longitude || s.latitude === 'null' || s.longitude === 'null',
    )
    if (serversWithoutLocation.length > 0) {
      const serverBtn = document.createElement('button')
      serverBtn.className = 'odp-map-add-btn'
      serverBtn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="8" x="2" y="2" rx="2" ry="2"/><rect width="20" height="8" x="2" y="14" rx="2" ry="2"/><line x1="6" x2="6.01" y1="6" y2="6"/><line x1="6" x2="6.01" y1="18" y2="18"/></svg> Atur Lokasi Server`
      serverBtn.onclick = () => {
        emit('update-server-location', { lat: e.latlng.lat, lng: e.latlng.lng })
        dataMap.value.closePopup()
      }
      popupDiv.querySelector('div').appendChild(serverBtn)
    }

    L.popup({ className: 'odp-popup' }).setLatLng(e.latlng).setContent(popupDiv).openOn(dataMap.value)
  })

  // Set view
  setTimeout(() => {
    if (!dataMap.value) return
    if (currentCenter && currentZoom) {
      dataMap.value.setView(currentCenter, currentZoom)
      lastCameraPos.value = null
    } else if (bounds.isValid() && pointsAdded > 0) {
      if (bounds.getSouthWest().equals(bounds.getNorthEast())) {
        dataMap.value.setView(firstLatLng || bounds.getCenter(), 16)
      } else {
        dataMap.value.fitBounds(bounds, { padding: [60, 60] })
      }
    } else {
      dataMap.value.setView([-6.2, 106.816666], 12)
    }
    mapReady.value = true
    if (pendingRebuild.value) {
      pendingRebuild.value = false
      rebuildMap()
    }
  }, 200)

  dataMap.value.on('moveend', () => {
    if (!dataMap.value) return
    lastCameraPos.value = { center: dataMap.value.getCenter(), zoom: dataMap.value.getZoom() }
  })
}
</script>

<template>
  <div class="relative w-full h-full">
    <div id="odp-map" class="w-full h-full bg-gray-100 dark:bg-[#111]" style="min-height:300px"></div>

    <!-- Edit mode indicator -->
    <div v-if="isEditMode"
      class="absolute top-3 left-1/2 -translate-x-1/2 z-[1000] flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-red-600 text-white text-[11px] font-semibold shadow-lg pointer-events-none">
      <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>
      Geser marker untuk edit
    </div>

    <!-- Controls -->
      <div class="absolute top-3 right-3 z-[1000] flex flex-col gap-2">
      <div class="bg-white/90 dark:bg-black/80 backdrop-blur-md border border-gray-200 dark:border-[#262626] p-1 rounded-xl flex flex-col gap-1 shadow-lg">
        <button @click="toggleEditMode" class="w-8 h-8 flex items-center justify-center rounded-lg transition-colors cursor-pointer border-none" :class="isEditMode ? 'bg-red-600 text-white' : 'text-gray-500 dark:text-[#878787] hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-white/10'" :title="isEditMode ? 'Selesai Edit Lokasi' : 'Edit Lokasi'">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>
        </button>
        <button @click="toggleSatellite" class="w-8 h-8 flex items-center justify-center rounded-lg transition-colors cursor-pointer border-none" :class="sateliteMap ? 'bg-indigo-600 text-white' : 'text-gray-500 dark:text-[#878787] hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-white/10'" title="Mode Satelit">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
        </button>
        <button @click="toggleLabel" class="w-8 h-8 flex items-center justify-center rounded-lg transition-colors cursor-pointer border-none" :class="showLabel ? 'bg-indigo-600 text-white' : 'text-gray-500 dark:text-[#878787] hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-white/10'" title="Tampilkan Label">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/></svg>
        </button>
      </div>
      <div class="bg-white/90 dark:bg-black/80 backdrop-blur-md border border-gray-200 dark:border-[#262626] p-1 rounded-xl flex flex-col gap-1 shadow-lg">
        <button @click="mapZoomIn" class="w-8 h-8 flex items-center justify-center rounded-lg text-gray-500 dark:text-[#878787] hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-white/10 transition-colors cursor-pointer border-none" title="Zoom In">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35M11 8v6M8 11h6"/></svg>
        </button>
        <button @click="mapZoomOut" class="w-8 h-8 flex items-center justify-center rounded-lg text-gray-500 dark:text-[#878787] hover:text-gray-900 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-white/10 transition-colors cursor-pointer border-none" title="Zoom Out">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35M8 11h6"/></svg>
        </button>
      </div>
    </div>

    <!-- Legend -->
    <div v-if="!showLegend" @click="toggleLegend" class="absolute bottom-4 left-4 z-[1000] bg-white/90 dark:bg-black/80 backdrop-blur-md border border-gray-200 dark:border-[#262626] p-2 rounded-xl shadow-lg cursor-pointer hover:bg-gray-200 dark:hover:bg-white/10 transition-colors">
      <div class="flex items-center gap-2 px-1">
        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#6366F1" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
        <span class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase">Legenda</span>
      </div>
    </div>

    <div v-if="showLegend" class="absolute bottom-4 left-4 z-[1000] bg-white/90 dark:bg-black/90 backdrop-blur-md border border-gray-200 dark:border-[#262626] p-3 rounded-2xl shadow-xl w-52">
      <div class="flex items-center justify-between mb-2.5">
        <span class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">Legenda Peta</span>
        <button @click="toggleLegend" class="text-gray-500 dark:text-[#878787] hover:text-gray-900 dark:hover:text-white transition-colors p-0.5 cursor-pointer border-none bg-transparent">
          <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
        </button>
      </div>
      <div class="grid grid-cols-2 gap-x-2 gap-y-2.5">
        <div class="flex items-center gap-2"><div class="w-3.5 h-3.5 rounded bg-[#4F46E5] border border-white/30"></div><span class="text-[10px] text-gray-500 dark:text-zinc-400">ODC</span></div>
        <div class="flex items-center gap-2"><div class="w-3 h-3 rounded-full bg-[#22C55E] border border-white/30"></div><span class="text-[10px] text-gray-500 dark:text-zinc-400">ODP (Online)</span></div>
        <div class="flex items-center gap-2"><div class="w-3 h-3 rounded-full bg-[#F59E0B] border border-white/30"></div><span class="text-[10px] text-gray-500 dark:text-zinc-400">ODP (Sebagian)</span></div>
        <div class="flex items-center gap-2"><div class="w-3 h-3 rounded-full bg-[#EF4444] border border-white/30"></div><span class="text-[10px] text-gray-500 dark:text-zinc-400">ODP (Offline)</span></div>
        <div class="flex items-center gap-2"><div class="w-3 h-3 rounded-full bg-[#64748B] border border-white/30"></div><span class="text-[10px] text-gray-500 dark:text-zinc-400">ODP (Kosong)</span></div>
        <div class="flex items-center gap-2"><div class="w-2.5 h-2.5 rotate-45 bg-[#10B981]"></div><span class="text-[10px] text-gray-500 dark:text-zinc-400">Pelanggan</span></div>
        <div class="flex items-center gap-2"><div class="w-3 h-3 rounded bg-[#8B5CF6] border border-white/30"></div><span class="text-[10px] text-gray-500 dark:text-zinc-400">Server</span></div>
      </div>
    </div>

    <!-- Branding -->
    <div class="absolute bottom-4 right-4 z-[1000] bg-white/90 dark:bg-black/80 backdrop-blur-md border border-gray-200 dark:border-[#262626] px-2.5 py-1.5 rounded-lg pointer-events-none">
      <span class="text-[9px] font-bold text-gray-500 dark:text-zinc-500">ODP</span>
    </div>
  </div>
</template>

<style>
.odp-tooltip {
  background: rgba(12,12,12,0.92) !important;
  border: 1px solid rgba(255,255,255,0.08) !important;
  color: #e4e4e7 !important;
  font-size: 10px !important;
  font-weight: 600 !important;
  padding: 3px 10px !important;
  border-radius: 6px !important;
  box-shadow: 0 4px 12px rgba(0,0,0,0.4) !important;
  backdrop-filter: blur(4px) !important;
}
.odp-tooltip::before { display: none !important; }

html:not(.dark) .odp-tooltip {
  background: rgba(255,255,255,0.95) !important;
  border-color: rgba(0,0,0,0.08) !important;
  color: #1e293b !important;
  box-shadow: 0 4px 12px rgba(0,0,0,0.1) !important;
}

.odp-popup .leaflet-popup-content-wrapper {
  border-radius: 8px !important;
  padding: 0 !important;
  overflow: hidden;
  background: #181818 !important;
  border: 1px solid rgba(255,255,255,0.06) !important;
  box-shadow: 0 8px 32px rgba(0,0,0,0.5) !important;
}
.odp-popup .leaflet-popup-content { margin: 0 !important; width: 100% !important; }
.odp-popup .leaflet-popup-tip { display: none !important; }

html:not(.dark) .odp-popup .leaflet-popup-content-wrapper {
  background: #ffffff !important;
  border-color: rgba(0,0,0,0.08) !important;
  box-shadow: 0 8px 32px rgba(0,0,0,0.1) !important;
}

.odp-popup-title { color: #e4e4e7; }
html:not(.dark) .odp-popup-title { color: #1e293b; }
.odp-popup-dim { color: #878787; }
html:not(.dark) .odp-popup-dim { color: #64748b; }
.odp-popup-value { color: #e4e4e7; }
html:not(.dark) .odp-popup-value { color: #1e293b; }
.odp-popup-stat { background: #181818; padding: 6px; border-radius: 6px; text-align: center; }
html:not(.dark) .odp-popup-stat { background: #f1f5f9; }

.odp-popup-btn {
  width: 100%; padding: 6px 0; font-size: 10px; font-weight: 600;
  background: var(--color-primary); color: white; border: none; border-radius: 6px;
  cursor: pointer; transition: background 0.15s;
}
.odp-popup-btn:hover { background: var(--color-primary-hover); }

.odp-map-add-btn {
  display: flex; align-items: center; gap: 6px; width: 100%; padding: 6px 8px; margin-top: 4px;
  font-size: 11px; font-weight: 600; border: none; border-radius: 6px; cursor: pointer;
  white-space: nowrap;
  background: #181818; color: #e4e4e7; transition: background 0.15s;
}
.odp-map-add-btn:hover { background: #1e1e1e; }
html:not(.dark) .odp-map-add-btn { background: #f1f5f9; color: #334155; }
html:not(.dark) .odp-map-add-btn:hover { background: #e2e8f0; }

@keyframes pulse-slow {
  0%, 100% { opacity: 0.15; transform: scale(1); }
  50% { opacity: 0.25; transform: scale(1.2); }
}
</style>
