import { ref, computed } from 'vue'
import railsConfig from '@/assets/data/sidebarIsp.json'
import ApiService from '@/service/ApiService'

const odpRail = railsConfig.find(r => r.id === 'odp')
const defaultModules = odpRail?.mapModules || []

// Cadangan awal = module bawaan sidebarIsp.json; diganti data server saat fetchMapModules().
const allMapModules = ref(defaultModules.map(m => ({ ...m, isCustom: false })))
const enabledMapModules = ref(defaultModules.map(m => m.name))
const customModules = ref([])

// Fitur module pindah ke database — bersihkan key lama di localStorage
try {
  localStorage.removeItem('mapCustomModules')
  localStorage.removeItem('mapModulesEnabled')
} catch {}

function slugify(name) {
  return String(name || '').trim().toLowerCase().replace(/\s+/g, '_')
}

function toLocal(row) {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    icon: row.icon,
    color: row.color,
    isCustom: !row.isDefault,
    enabled: !!row.enabled,
  }
}

function applyRows(rows) {
  const list = rows.map(toLocal)
  allMapModules.value = list
  customModules.value = list.filter(m => m.isCustom)
  enabledMapModules.value = list.filter(m => m.enabled).map(m => m.name)
}

let fetching = null

function fetchMapModules() {
  if (fetching) return fetching
  fetching = ApiService.query('isp/map_modules/list')
    .then(res => {
      if (res.data?.success && Array.isArray(res.data.data)) {
        applyRows(res.data.data)
      }
      return true
    })
    .catch(() => false)
    .finally(() => { fetching = null })
  return fetching
}

async function addCustomModule(name, icon = 'map-pin', color = '#a855f7') {
  const trimmed = String(name || '').trim()
  if (!trimmed) return { ok: false, message: 'Nama module wajib diisi' }
  if (allMapModules.value.some(m => m.name === trimmed || m.type === 'custom_' + slugify(trimmed))) {
    return { ok: false, message: 'Module sudah ada' }
  }
  try {
    const res = await ApiService.post('isp/map_modules/create', { name: trimmed, icon, color })
    if (res.data?.success && res.data.data) {
      const row = toLocal(res.data.data)
      allMapModules.value = [...allMapModules.value, row]
      customModules.value = [...customModules.value, row]
      if (row.enabled && !enabledMapModules.value.includes(row.name)) {
        enabledMapModules.value = [...enabledMapModules.value, row.name]
      }
      return { ok: true, message: res.data.message }
    }
    return { ok: false, message: res.data?.message || 'Gagal menambahkan module' }
  } catch (e) {
    return { ok: false, message: e.response?.data?.message || 'Gagal menambahkan module' }
  }
}

async function updateCustomModule(targetName, payload) {
  const row = allMapModules.value.find(m => m.name === targetName)
  if (!row) return { ok: false, message: 'Module tidak ditemukan' }
  if (row.isCustom === false) return { ok: false, message: 'Module bawaan tidak bisa diubah' }
  try {
    const res = await ApiService.put(`isp/map_modules/update/${row.id}`, payload)
    if (res.data?.success && res.data.data) {
      const updated = toLocal(res.data.data)
      allMapModules.value = allMapModules.value.map(m => (m.id === row.id ? updated : m))
      customModules.value = customModules.value.map(m => (m.id === row.id ? updated : m))
      if (row.name !== updated.name) {
        enabledMapModules.value = enabledMapModules.value.map(n => (n === row.name ? updated.name : n))
      }
      return { ok: true, message: res.data.message }
    }
    return { ok: false, message: res.data?.message || 'Gagal mengubah module' }
  } catch (e) {
    return { ok: false, message: e.response?.data?.message || 'Gagal mengubah module' }
  }
}

async function removeCustomModule(name) {
  const row = allMapModules.value.find(m => m.name === name)
  if (!row) return { ok: false, message: 'Module tidak ditemukan' }
  if (row.isCustom === false) return { ok: false, message: 'Module bawaan tidak bisa dihapus' }
  try {
    const res = await ApiService.delete(`isp/map_modules/delete/${row.id}`)
    if (res.data?.success) {
      allMapModules.value = allMapModules.value.filter(m => m.id !== row.id)
      customModules.value = customModules.value.filter(m => m.id !== row.id)
      enabledMapModules.value = enabledMapModules.value.filter(n => n !== name)
      return { ok: true, message: res.data.message }
    }
    return { ok: false, message: res.data?.message || 'Gagal menghapus module' }
  } catch (e) {
    return { ok: false, message: e.response?.data?.message || 'Gagal menghapus module' }
  }
}

async function toggleModule(name) {
  const row = allMapModules.value.find(m => m.name === name)
  if (!row) return
  const idx = enabledMapModules.value.indexOf(name)
  if (idx > -1) enabledMapModules.value.splice(idx, 1)
  else enabledMapModules.value.push(name)
  try {
    await ApiService.put(`isp/map_modules/toggle/${row.id}`)
  } catch {}
}

/* ============ Data (item) di dalam module ============ */

const moduleItems = ref([])

function toLocalItem(row) {
  return {
    ...row,
    type: row.moduleType,
    _moduleItem: true,
  }
}

function fetchMapModuleItems() {
  return ApiService.query('isp/map_module_items/list')
    .then(res => {
      if (res.data?.success && Array.isArray(res.data.data)) {
        moduleItems.value = res.data.data.map(toLocalItem)
      }
      return true
    })
    .catch(() => false)
}

function toFormData(payload, file) {
  const fd = new FormData()
  Object.entries(payload).forEach(([k, v]) => {
    if (v === undefined || v === null) return
    fd.append(k, v)
  })
  if (file) fd.append('imageFile', file)
  return fd
}

async function createMapModuleItem(payload, file) {
  try {
    const body = file ? toFormData(payload, file) : payload
    const config = file ? undefined : { headers: { 'Content-Type': 'application/json' } }
    const res = await ApiService.post('isp/map_module_items/create', body, config)
    if (res.data?.success) {
      await fetchMapModuleItems()
      return { ok: true, message: res.data.message, data: res.data.data }
    }
    return { ok: false, message: res.data?.message || 'Gagal menyimpan data' }
  } catch (e) {
    return { ok: false, message: e.response?.data?.message || 'Gagal menyimpan data' }
  }
}

async function updateMapModuleItem(id, payload, file, removeImage) {
  try {
    const body = { ...payload }
    if (removeImage) body.removeImage = '1'
    const useForm = file || removeImage
    const finalBody = useForm ? toFormData(body, file) : body
    const config = useForm ? undefined : { headers: { 'Content-Type': 'application/json' } }
    const res = await ApiService.put(`isp/map_module_items/update/${id}`, finalBody, config)
    if (res.data?.success) {
      await fetchMapModuleItems()
      return { ok: true, message: res.data.message, data: res.data.data }
    }
    return { ok: false, message: res.data?.message || 'Gagal menyimpan data' }
  } catch (e) {
    return { ok: false, message: e.response?.data?.message || 'Gagal menyimpan data' }
  }
}

async function deleteMapModuleItem(id) {
  try {
    const res = await ApiService.delete(`isp/map_module_items/delete/${id}`)
    if (res.data?.success) {
      await fetchMapModuleItems()
      return { ok: true, message: res.data.message }
    }
    return { ok: false, message: res.data?.message || 'Gagal menghapus data' }
  } catch (e) {
    return { ok: false, message: e.response?.data?.message || 'Gagal menghapus data' }
  }
}

function getModuleData(type) {
  return moduleItems.value.filter(i => i.moduleType === type)
}

// Baris data peta (ODC/ODP/pelanggan) dari halaman /master/odp — dipakai sidebar
// untuk menampilkan list data di layar kecil (drill-down module).
const mapListRows = ref([])

function setMapListRows(rows) {
  mapListRows.value = rows || []
}

function isEnabled(name) {
  return enabledMapModules.value.includes(name)
}

function getModuleConfig(type) {
  return allMapModules.value.find(m => m.type === type)
}

function getModuleConfigByName(name) {
  return allMapModules.value.find(m => m.name === name)
}

const getEnabledConfigs = computed(() =>
  allMapModules.value.filter(m => enabledMapModules.value.includes(m.name)),
)

export {
  allMapModules,
  defaultModules,
  customModules,
  enabledMapModules,
  moduleItems,
  mapListRows,
  setMapListRows,
  fetchMapModules,
  fetchMapModuleItems,
  createMapModuleItem,
  updateMapModuleItem,
  deleteMapModuleItem,
  toggleModule,
  isEnabled,
  getModuleConfig,
  getModuleConfigByName,
  getEnabledConfigs,
  getModuleData,
  addCustomModule,
  updateCustomModule,
  removeCustomModule,
}
