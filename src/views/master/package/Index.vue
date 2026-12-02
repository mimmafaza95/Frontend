<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ApiService from '@/service/ApiService'
import { useToastStore } from '@/stores/toast'
import { useConfirmStore } from '@/stores/confirm'
import { useAuthStore } from '@/store/auth'
import WikuIcon from '@/components/WikuIcon.vue'
import WDatePicker from '@/components/ui/WDatePicker.vue'

const toast = useToastStore()
const confirm = useConfirmStore()
const auth = useAuthStore()
const isIsp = computed(() => auth.isIsp)
const route = useRoute()
const router = useRouter()

const loading = ref(false)
const pageSize = 6
const viewMode = ref(localStorage.getItem('pkg_view_mode') || 'grid')
watch(viewMode, (v) => localStorage.setItem('pkg_view_mode', v))

const tabs = [
  { key: 'package', label: 'Paket', icon: 'box', routeName: 'master_package_package' },
  { key: 'tax', label: 'Pajak', icon: 'percent', routeName: 'master_package_tax' },
  { key: 'discount', label: 'Diskon', icon: 'tags', routeName: 'master_package_discount' },
]

const activeTab = computed(() => {
  const tab = tabs.find(t => t.routeName === route.name)
  return tab?.key || 'package'
})

function switchTab(tab) {
  router.push({ name: tab.routeName })
}

// --- Paket (server-side pagination) ---
const pkgSearch = ref('')
const pkgPage = ref(1)
const pkgList = ref([])
const pkgTotal = ref(0)

const filteredPkg = computed(() => pkgList.value)
const totalPkgPages = computed(() => Math.max(1, Math.ceil((pkgTotal.value || 0) / pageSize)))
const paginatedPkg = computed(() => pkgList.value)

async function fetchPackages() {
  loading.value = true
  try {
    const params = { page: pkgPage.value, pageSize }
    if (pkgSearch.value) params.search = pkgSearch.value
    const res = await ApiService.query('isp/package/list', { params })
    if (res.data.success) {
      pkgList.value = res.data.data.rows || []
      pkgTotal.value = res.data.data.count || 0
    }
  } catch { pkgList.value = []; pkgTotal.value = 0 }
  finally { loading.value = false }
}

const openPkgForm = ref(false)
const editPkgId = ref(null)
const pkgForm = ref({ name: '', price: null, packageType: 'ppoe', profile: '', profileId: '', rateLimit: '', resellerPrice: 0, type: 'monthly', mappingProfile: [], speed: '', description: '', features: [], isPopular: false, showOnLanding: true })
const pkgLoading = ref(false)
const routerList = ref([])
const allProfile = ref([])
const loadingProfile = ref(false)
const validatePkg = ref({ name: '', price: '', profile: '' })

function openPkgAdd() {
  lastType = ''
  editPkgId.value = null
  pkgForm.value = { name: '', price: null, packageType: 'ppoe', profile: '', profileId: '', rateLimit: '', resellerPrice: 0, type: 'monthly', mappingProfile: [], speed: '', description: '', features: [], isPopular: false, showOnLanding: true }
  openPkgForm.value = true
  loadMappingProfiles(null)
}

function openPkgEdit(item) {
  lastType = ''
  editPkgId.value = item.id
  let features = item.features || []
  if (typeof features === 'string') { try { features = JSON.parse(features) } catch { features = [] } }
  pkgForm.value = { name: item.name, price: Number(item.price), packageType: item.packageType || 'ppoe', profile: item.profile || '', profileId: item.profileId || '', rateLimit: item.rateLimit || '', resellerPrice: Number(item.resellerPrice || 0), type: item.type || 'monthly', mappingProfile: [], speed: item.speed || '', description: item.description || '', features: Array.isArray(features) ? features : [], isPopular: !!item.isPopular, showOnLanding: item.showOnLanding !== false }
  openPkgForm.value = true
  loadMappingProfiles(item)
}

const profileCache = ref({})

async function fetchRouterProfiles(r, type) {
  const mp = pkgForm.value.mappingProfile.find(m => String(m.vendorMikrotikId) === String(r.id))
  const key = `${r.id}_${type}`
  if (profileCache.value[key]) {
    allProfile.value = allProfile.value.concat(profileCache.value[key])
    if (mp) { mp.loading = false; mp.loadFailed = false }
    return
  }
  if (mp) mp.loading = true
  try {
    const pr = await ApiService.query('isp/mikrotik/list_profile', { params: { mikrotikId: r.id, type }, timeout: 20000 })
    const list = Array.isArray(pr.data?.data) ? pr.data.data : []
    list.forEach(p => { p['vendorMikrotikId'] = r.id })
    if (list.length) profileCache.value[key] = list
    allProfile.value = allProfile.value.concat(list)
    if (mp) mp.loadFailed = list.length === 0
  } catch {
    if (mp) mp.loadFailed = true
  } finally {
    if (mp) mp.loading = false
  }
}

async function loadMappingProfiles(item) {
  allProfile.value = []
  const profileType = pkgForm.value.packageType || 'ppoe'
  try {
    const res = await ApiService.query('isp/mikrotik/list')
    routerList.value = res.data.data || []
  } catch { routerList.value = [] }

  pkgForm.value.mappingProfile = routerList.value.map(r => {
    const saved = item?.mapping_profiles?.find(mp => String(mp.vendorMikrotikId) === String(r.id))
    return {
      vendorMikrotikId: r.id,
      name: r.name,
      profile: saved?.profile || '',
      profileId: saved?.profileId || '',
      loadFailed: false,
      loading: false,
    }
  })

  if (profileType === 'static') { loadingProfile.value = false; return }

  loadingProfile.value = true
  await Promise.all(routerList.value.map(r => fetchRouterProfiles(r, profileType)))
  loadingProfile.value = false
}

async function retryProfiles(mp) {
  const type = pkgForm.value.packageType || 'ppoe'
  const key = `${mp.vendorMikrotikId}_${type}`
  delete profileCache.value[key]
  mp.loadFailed = false
  mp.loading = true
  try {
    const pr = await ApiService.query('isp/mikrotik/list_profile', { params: { mikrotikId: mp.vendorMikrotikId, type }, timeout: 20000 })
    const list = Array.isArray(pr.data?.data) ? pr.data.data : []
    list.forEach(p => { p['vendorMikrotikId'] = mp.vendorMikrotikId })
    if (list.length) profileCache.value[key] = list
    allProfile.value = allProfile.value
      .filter(p => String(p.vendorMikrotikId) !== String(mp.vendorMikrotikId))
      .concat(list)
    if (list.length === 0) mp.loadFailed = true
  } catch {
    mp.loadFailed = true
  } finally {
    mp.loading = false
  }
}

function profileOptions(mp) {
  const list = allProfile.value.filter(p => String(p.vendorMikrotikId) === String(mp.vendorMikrotikId))
  if (mp.profile && !list.some(p => p.name === mp.profile)) {
    return [{ name: mp.profile, vendorMikrotikId: mp.vendorMikrotikId, _saved: true }, ...list]
  }
  return list
}

function onPkgProfileChange(e, mikrotikId) {
  const found = allProfile.value.find(p => p.name === e && String(p.vendorMikrotikId) === String(mikrotikId))
  const idx = pkgForm.value.mappingProfile.findIndex(m => String(m.vendorMikrotikId) === String(mikrotikId))
  if (found && idx !== -1) pkgForm.value.mappingProfile[idx].profileId = found['.id']
}

async function submitPkg() {
  pkgLoading.value = true
  validatePkg.value = { name: '', price: '', profile: '' }
  try {
    const payload = {
      name: pkgForm.value.name,
      packageType: pkgForm.value.packageType,
      price: pkgForm.value.price || 0,
      profile: pkgForm.value.profile || '',
      type: pkgForm.value.type || 'monthly',
      resellerPrice: pkgForm.value.resellerPrice || 0,
      mappingProfile: pkgForm.value.mappingProfile,
    }
    if (isIsp.value) {
      payload.speed = pkgForm.value.speed || null
      payload.description = pkgForm.value.description || null
      payload.features = (pkgForm.value.features || []).filter(f => f && f.trim())
      payload.isPopular = !!pkgForm.value.isPopular
      payload.showOnLanding = !!pkgForm.value.showOnLanding
    }
    const res = editPkgId.value
      ? await ApiService.put(`isp/package/update/${editPkgId.value}`, payload)
      : await ApiService.post('isp/package/create', payload)
    if (res.data.success) { toast.success('Berhasil', res.data.message, 3000); openPkgForm.value = false; await fetchPackages() }
    else {
      if (res.data.error?.length) res.data.error.forEach(e => { if (e.path in validatePkg.value) validatePkg.value[e.path] = e.message })
      toast.error('Gagal', res.data.message, 3000)
    }
  } catch (e) {
    if (e.response?.data?.error?.length) e.response.data.error.forEach(e => { if (e.path in validatePkg.value) validatePkg.value[e.path] = e.message })
    toast.error('Error', e.response?.data?.message || 'Gagal menyimpan', 3000)
  }
  finally { pkgLoading.value = false }
}

function addFeature() {
  pkgForm.value.features.push('')
}

function removeFeature(i) {
  pkgForm.value.features.splice(i, 1)
}

function confirmPkgDelete(item) {
  confirm.show({
    message: `Hapus paket "${item.name}"?`,
    title: 'Hapus Paket',
    acceptLabel: 'Hapus',
    rejectLabel: 'Batal',
    onAccept: async () => {
      try {
        const res = await ApiService.delete(`isp/package/delete/${item.id}`)
        if (res.data.success) { toast.success('Berhasil', res.data.message, 3000); await fetchPackages() }
        else toast.error('Gagal', res.data.message, 3000)
      } catch { toast.error('Error', 'Gagal menghapus', 3000) }
    },
  })
}

// --- Pajak ---
const taxSearch = ref('')
const taxPage = ref(1)
const taxList = ref([])
const taxTotal = ref(0)
const openTaxForm = ref(false)
const editTaxId = ref(null)
const taxFormLoading = ref(false)
const taxForm = ref({ description: '', percentage: 11, isBhpUso: false, bhpPercentage: 0.5, usoPercentage: 1.25, showBhpUso: false, isActive: true })

const filteredTax = computed(() => {
  if (!taxSearch.value) return taxList.value
  const q = taxSearch.value.toLowerCase()
  return taxList.value.filter(t => (t.description || '').toLowerCase().includes(q))
})
const totalTaxPages = computed(() => Math.max(1, Math.ceil((taxTotal.value || 0) / pageSize)))
const paginatedTax = computed(() => {
  const start = (taxPage.value - 1) * pageSize
  return filteredTax.value.slice(start, start + pageSize)
})

async function fetchTax() {
  try {
    const params = { page: taxPage.value, pageSize }
    if (taxSearch.value) params.search = taxSearch.value
    const res = await ApiService.query('isp/tax/list', { params })
    if (res.data.success) {
      taxList.value = res.data.data.rows || []
      taxTotal.value = res.data.data.count || 0
    }
  } catch { taxList.value = []; taxTotal.value = 0 }
}

function openTaxAdd() {
  editTaxId.value = null; taxForm.value = { description: '', percentage: 11, isBhpUso: false, bhpPercentage: 0.5, usoPercentage: 1.25, showBhpUso: false, isActive: true }; openTaxForm.value = true
}

function openTaxEdit(item) {
  editTaxId.value = item.id; taxForm.value = { description: item.description, percentage: Number(item.percentage), isBhpUso: item.isBhpUso, bhpPercentage: Number(item.bhpPercentage ?? 0.5), usoPercentage: Number(item.usoPercentage ?? 1.25), showBhpUso: item.showBhpUso, isActive: item.isActive }; openTaxForm.value = true
}

function onDecimalInput(e, obj, key) {
  let v = e.target.value.replace(/,/g, '.').replace(/[^0-9.]/g, '')
  const i = v.indexOf('.')
  if (i !== -1) v = v.slice(0, i + 1) + v.slice(i + 1).replace(/\./g, '')
  obj[key] = v
  e.target.value = v
}

async function submitTax() {
  taxFormLoading.value = true
  try {
    const payload = {
      ...taxForm.value,
      percentage: parseFloat(String(taxForm.value.percentage).replace(',', '.')) || 0,
      bhpPercentage: parseFloat(String(taxForm.value.bhpPercentage).replace(',', '.')) || 0,
      usoPercentage: parseFloat(String(taxForm.value.usoPercentage).replace(',', '.')) || 0,
    }
    const res = editTaxId.value ? await ApiService.put(`isp/tax/update/${editTaxId.value}`, payload) : await ApiService.post('isp/tax/create', payload)
    if (res.data.success) { toast.success('Berhasil', res.data.message, 3000); openTaxForm.value = false; await fetchTax() }
    else toast.error('Gagal', res.data.message, 3000)
  } catch (e) { toast.error('Error', e.response?.data?.message || 'Gagal menyimpan', 3000) }
  finally { taxFormLoading.value = false }
}

function confirmTaxDelete(item) {
  confirm.show({
    message: `Hapus pajak "${item.description || item.name}"?`,
    title: 'Hapus Pajak', acceptLabel: 'Hapus', rejectLabel: 'Batal',
    onAccept: async () => {
      try { const res = await ApiService.delete(`isp/tax/delete/${item.id}`)
        if (res.data.success) { toast.success('Berhasil', res.data.message, 3000); await fetchTax() }
        else toast.error('Gagal', res.data.message, 3000)
      } catch { toast.error('Error', 'Gagal menghapus', 3000) }
    },
  })
}

// --- Diskon ---
const discSearch = ref('')
const discPage = ref(1)
const discList = ref([])
const discTotal = ref(0)
const openDiscForm = ref(false)
const editDiscId = ref(null)
const discFormLoading = ref(false)
const discForm = ref({ name: '', description: '', discountType: 'percentage', discountValue: 0, startDate: null, endDate: null, durationMonths: null, isActive: true })

const filteredDisc = computed(() => {
  if (!discSearch.value) return discList.value
  const q = discSearch.value.toLowerCase()
  return discList.value.filter(d => (d.name || '').toLowerCase().includes(q))
})
const totalDiscPages = computed(() => Math.max(1, Math.ceil((discTotal.value || 0) / pageSize)))
const paginatedDisc = computed(() => {
  const start = (discPage.value - 1) * pageSize
  return filteredDisc.value.slice(start, start + pageSize)
})

async function fetchDiscount() {
  try {
    const params = { page: discPage.value, pageSize }
    if (discSearch.value) params.search = discSearch.value
    const res = await ApiService.query('isp/discount/list', { params })
    if (res.data.success) {
      discList.value = res.data.data.rows || []
      discTotal.value = res.data.data.count || 0
    }
  } catch { discList.value = []; discTotal.value = 0 }
}

function openDiscAdd() {
  editDiscId.value = null; discForm.value = { name: '', description: '', discountType: 'percentage', discountValue: 0, startDate: null, endDate: null, durationMonths: null, isActive: true }; openDiscForm.value = true
}

function openDiscEdit(item) {
  editDiscId.value = item.id; discForm.value = { name: item.name, description: item.description || '', discountType: item.discountType, discountValue: Number(item.discountValue), startDate: item.startDate, endDate: item.endDate, durationMonths: item.durationMonths, isActive: item.isActive }; openDiscForm.value = true
}

async function submitDisc() {
  discFormLoading.value = true
  try {
    const payload = {
      ...discForm.value,
      discountValue: parseFloat(String(discForm.value.discountValue).replace(',', '.')) || 0,
      durationMonths: discForm.value.durationMonths === '' || discForm.value.durationMonths == null
        ? null
        : Math.trunc(parseFloat(String(discForm.value.durationMonths).replace(',', '.'))),
    }
    if (payload.discountValue < 0 || (payload.discountType === 'percentage' && payload.discountValue > 100)) {
      toast.error('Gagal', payload.discountType === 'percentage' ? 'Persentase diskon harus 0–100' : 'Nilai diskon tidak valid', 3000)
      discFormLoading.value = false
      return
    }
    const res = editDiscId.value ? await ApiService.put(`isp/discount/update/${editDiscId.value}`, payload) : await ApiService.post('isp/discount/create', payload)
    if (res.data.success) { toast.success('Berhasil', res.data.message, 3000); openDiscForm.value = false; await fetchDiscount() }
    else toast.error('Gagal', res.data.message, 3000)
  } catch (e) { toast.error('Error', e.response?.data?.message || 'Gagal menyimpan', 3000) }
  finally { discFormLoading.value = false }
}

function confirmDiscDelete(item) {
  confirm.show({
    message: `Hapus diskon "${item.name}"?`, title: 'Hapus Diskon', acceptLabel: 'Hapus', rejectLabel: 'Batal',
    onAccept: async () => {
      try { const res = await ApiService.delete(`isp/discount/delete/${item.id}`)
        if (res.data.success) { toast.success('Berhasil', res.data.message, 3000); await fetchDiscount() }
        else toast.error('Gagal', res.data.message, 3000)
      } catch { toast.error('Error', 'Gagal menghapus', 3000) }
    },
  })
}

const currentTab = computed(() => activeTab.value)
const tabSearch = computed({
  get: () => currentTab.value === 'package' ? pkgSearch.value : currentTab.value === 'tax' ? taxSearch.value : discSearch.value,
  set: (val) => { if (currentTab.value === 'package') pkgSearch.value = val; else if (currentTab.value === 'tax') taxSearch.value = val; else discSearch.value = val },
})
const currentPage = computed(() => currentTab.value === 'package' ? pkgPage.value : currentTab.value === 'tax' ? taxPage.value : discPage.value)
const currentRows = computed(() => currentTab.value === 'package' ? paginatedPkg.value : currentTab.value === 'tax' ? paginatedTax.value : paginatedDisc.value)
const allRows = computed(() => currentTab.value === 'package' ? pkgList.value : currentTab.value === 'tax' ? filteredTax.value : filteredDisc.value || discList.value)
const totalPages = computed(() => currentTab.value === 'package' ? totalPkgPages.value : currentTab.value === 'tax' ? totalTaxPages.value : totalDiscPages.value)

function goPage(p) {
  if (p < 1 || p > totalPages.value) return
  if (currentTab.value === 'package') { pkgPage.value = p; fetchPackages() }
  else if (currentTab.value === 'tax') { taxPage.value = p; fetchTax() }
  else if (currentTab.value === 'discount') { discPage.value = p; fetchDiscount() }
}

const tableConfig = {
  package: {
    headers: ['Nama', 'Harga', 'Tipe', 'Aksi'],
    keys: ['name', 'price', 'packageType', '_actions'],
    format: (row, key) => {
      if (key === 'price') return 'Rp ' + Number(row.price).toLocaleString('id-ID')
      if (key === 'packageType') return row.packageType === 'ppoe' ? 'PPPoE' : row.packageType === 'hotspot' ? 'Hotspot' : row.packageType === 'static' ? 'IP Statis' : (row.packageType || '-')
      return row[key]
    },
  },
  tax: {
    headers: ['Deskripsi', 'PPN', 'BHP/USO', 'Status', 'Aksi'],
    keys: ['description', 'percentage', '_bhpUso', 'isActive', '_actions'],
    format: (row, key) => {
      if (key === 'percentage') return Number(row.percentage) + '%'
      return row[key]
    },
  },
  discount: {
    headers: ['Nama', 'Tipe', 'Nilai', 'Periode', 'Status', 'Aksi'],
    keys: ['name', 'discountType', 'discountValue', '_period', 'isActive', '_actions'],
    format: (row, key) => {
      if (key === 'discountType') return row.discountType === 'percentage' ? 'Persentase' : 'Nominal'
      if (key === 'discountValue') {
        const v = Number(row.discountValue)
        if (isNaN(v)) return '-'
        return row.discountType === 'percentage' ? v + '%' : 'Rp ' + v.toLocaleString('id-ID')
      }
      return row[key]
    },
  },
}

const cfg = computed(() => tableConfig[currentTab.value])

onMounted(() => {
  if (currentTab.value === 'package') fetchPackages()
  else if (currentTab.value === 'tax') { fetchTax(); loading.value = false }
  else if (currentTab.value === 'discount') { fetchDiscount(); loading.value = false }
  else loading.value = false
})

watch(activeTab, () => {
  loading.value = true
  if (activeTab.value === 'package') fetchPackages()
  else if (activeTab.value === 'tax') fetchTax()
  else if (activeTab.value === 'discount') fetchDiscount()
  loading.value = false
})

async function refreshProfiles(type) {
  allProfile.value = []
  pkgForm.value.mappingProfile.forEach(mp => { mp.profile = ''; mp.profileId = ''; mp.loadFailed = false })
  if (type === 'static') { loadingProfile.value = false; return }
  if (!routerList.value.length) {
    try {
      const res = await ApiService.query('isp/mikrotik/list')
      routerList.value = res.data.data || []
      pkgForm.value.mappingProfile = routerList.value.map(r => ({
        vendorMikrotikId: r.id,
        name: r.name,
        profile: '',
        profileId: '',
        loadFailed: false,
        loading: false,
      }))
    } catch {}
  }
  if (!routerList.value.length) return
  loadingProfile.value = true
  await Promise.all(routerList.value.map(r => fetchRouterProfiles(r, type)))
  loadingProfile.value = false
}

let lastType = ''
function onTypeChange(type) {
  if (type === lastType) return
  lastType = type
  if (type === 'hotspot') pkgForm.value.type = 'monthly'
  refreshProfiles(type)
}

watch(() => pkgForm.value.packageType, (type) => {
  if (!openPkgForm.value) return
  onTypeChange(type)
})
</script>

<template>
  <div class="h-full flex flex-col">
    <!-- Toolbar -->
    <div class="min-h-10 flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-1.5 border-b border-gray-200 dark:border-[#262626] flex-shrink-0">
      <div class="flex items-center gap-1 overflow-x-auto no-scrollbar">
        <button v-for="tab in tabs" :key="tab.key" @click="switchTab(tab)" class="px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer border-0 whitespace-nowrap" :class="activeTab === tab.key ? 'bg-primary text-white shadow-xs' : 'text-gray-500 dark:text-[#878787] hover:text-gray-700 dark:hover:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#222]'">
          <WikuIcon :name="tab.icon" size="12" class="inline mr-1" /> {{ tab.label }}
        </button>
      </div>
      <div class="flex items-center gap-2 flex-wrap">
        <div class="flex items-center gap-1 bg-gray-100 dark:bg-[#151515] border border-gray-200 dark:border-[#262626] rounded-lg p-0.5">
          <button @click="viewMode = 'table'" class="flex items-center justify-center w-7 h-7 rounded text-[11px] transition-all cursor-pointer border-0" :class="viewMode === 'table' ? 'bg-white dark:bg-[#222] text-gray-900 dark:text-white shadow-xs' : 'text-gray-400 dark:text-[#878787] hover:text-gray-700 dark:hover:text-zinc-300'">
            <WikuIcon name="list" size="13" />
          </button>
          <button @click="viewMode = 'grid'" class="flex items-center justify-center w-7 h-7 rounded text-[11px] transition-all cursor-pointer border-0" :class="viewMode === 'grid' ? 'bg-white dark:bg-[#222] text-gray-900 dark:text-white shadow-xs' : 'text-gray-400 dark:text-[#878787] hover:text-gray-700 dark:hover:text-zinc-300'">
            <WikuIcon name="grid" size="13" />
          </button>
        </div>
        <template v-if="activeTab === 'package'">
          <div class="flex items-center gap-1.5 bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded px-2 py-0.5 text-[11px] flex-1 min-w-0 sm:flex-none sm:min-w-[200px]">
            <WikuIcon name="search" size="11" />
            <input v-model="pkgSearch" @input="pkgPage = 1; fetchPackages()" placeholder="Cari paket..." class="bg-transparent border-0 outline-none text-gray-700 dark:text-zinc-300 placeholder-gray-400 dark:placeholder-[#878787] w-full text-[11px]" />
          </div>
          <button @click="openPkgAdd" class="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-white bg-primary hover:bg-primary-hover rounded-lg transition-colors cursor-pointer border-0">
            <WikuIcon name="plus" size="11" /> Tambah
          </button>
        </template>
        <template v-else>
          <div class="flex items-center gap-1.5 bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded px-2 py-0.5 text-[11px] flex-1 min-w-0 sm:flex-none sm:min-w-[200px]">
            <WikuIcon name="search" size="11" />
            <input v-model="tabSearch" @input="currentTab === 'tax' ? (taxPage = 1, fetchTax()) : (discPage = 1, fetchDiscount())" :placeholder="'Cari ' + (currentTab === 'tax' ? 'pajak' : 'diskon') + '...'" class="bg-transparent border-0 outline-none text-gray-700 dark:text-zinc-300 placeholder-gray-400 dark:placeholder-[#878787] w-full text-[11px]" />
          </div>
          <button v-if="currentTab === 'tax'" @click="openTaxAdd" class="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-white bg-primary hover:bg-primary-hover rounded-lg transition-colors cursor-pointer border-0">
            <WikuIcon name="plus" size="11" /> Tambah
          </button>
          <button v-if="currentTab === 'discount'" @click="openDiscAdd" class="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-white bg-primary hover:bg-primary-hover rounded-lg transition-colors cursor-pointer border-0">
            <WikuIcon name="plus" size="11" /> Tambah
          </button>
        </template>
      </div>
    </div>

    <!-- Content -->
    <div class="flex-1 overflow-auto">
      <!-- Grid View -->
      <template v-if="viewMode === 'grid'">
        <!-- Package Grid -->
        <template v-if="activeTab === 'package'">
          <div v-if="loading" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-4">
            <div v-for="n in 8" :key="n" class="bg-white dark:bg-[#151515] border border-gray-200 dark:border-[#262626] rounded-xl p-4 space-y-2">
              <div class="h-4 bg-gray-200 dark:bg-[#333] rounded animate-pulse w-3/4" />
              <div class="h-4 bg-gray-200 dark:bg-[#333] rounded animate-pulse w-1/2" />
            </div>
          </div>
          <div v-else-if="pkgTotal === 0" class="flex items-center justify-center py-16 text-[11px] text-gray-400">
            <div class="text-center"><WikuIcon name="box" size="24" class="mx-auto mb-2 text-gray-300" /><p>Belum ada paket</p></div>
          </div>
          <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-4">
            <div v-for="(row, i) in currentRows" :key="row.id || i" class="bg-white dark:bg-[#151515] border border-gray-200 dark:border-[#262626] rounded-xl p-4 flex items-center justify-between hover:shadow-sm transition-shadow group">
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5 mb-0.5">
                  <WikuIcon :name="row.packageType === 'hotspot' ? (row.type === 'voucher' ? 'ticket' : 'wifi') : 'router'" size="12" class="text-primary shrink-0" />
                  <h6 class="text-xs font-semibold text-gray-900 dark:text-white truncate">{{ row.name }}</h6>
                  <span v-if="isIsp && row.isPopular" class="inline-block text-[8px] font-bold px-1 py-0 rounded bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 shrink-0">POPULER</span>
                </div>
                <p v-if="isIsp && row.speed" class="text-[10px] text-gray-400 mb-0.5">{{ row.speed }}</p>
                <p class="text-[11px] font-mono text-gray-700 dark:text-zinc-300">{{ row.price != null ? 'Rp ' + Number(row.price).toLocaleString('id-ID') : '-' }}</p>
                <div class="flex items-center gap-1 mt-0.5 flex-wrap">
                  <span class="inline-block text-[9px] font-medium px-1.5 py-0 rounded" :class="row.packageType === 'hotspot' ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' : row.packageType === 'static' ? 'bg-cyan-100 text-cyan-700' : 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'">
                    {{ row.packageType === 'hotspot' ? (row.type === 'voucher' ? 'Voucher' : 'Hotspot') : row.packageType === 'ppoe' ? 'PPPoE' : row.packageType === 'static' ? 'IP Statis' : (row.packageType || '-') }}
                  </span>
                  <span v-if="isIsp" class="inline-block text-[9px] font-medium px-1.5 py-0 rounded" :class="row.showOnLanding !== false ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-gray-100 text-gray-500 dark:bg-slate-800'">
                    {{ row.showOnLanding !== false ? 'Landing' : 'Nonaktif' }}
                  </span>
                </div>
              </div>
              <div class="flex gap-1 ml-2 shrink-0">
                <button @click="openPkgEdit(row)" class="p-1.5 rounded text-gray-400 hover:text-primary hover:bg-primary/10 cursor-pointer border-0 bg-transparent">
                  <WikuIcon name="pencil" size="12" />
                </button>
                <button @click="confirmPkgDelete(row)" class="p-1.5 rounded text-gray-400 hover:text-red-500 hover:bg-red-50 cursor-pointer border-0 bg-transparent">
                  <WikuIcon name="trash-2" size="12" />
                </button>
              </div>
            </div>
          </div>
        </template>

        <!-- Tax Grid -->
        <template v-else-if="activeTab === 'tax'">
          <div v-if="loading" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4">
            <div v-for="n in 6" :key="n" class="bg-white dark:bg-[#151515] border border-gray-200 dark:border-[#262626] rounded-xl p-4 space-y-2">
              <div class="h-4 bg-gray-200 dark:bg-[#333] rounded animate-pulse w-3/4" />
              <div class="h-8 bg-gray-200 dark:bg-[#333] rounded animate-pulse w-1/3" />
              <div class="h-3 bg-gray-200 dark:bg-[#333] rounded animate-pulse w-1/2" />
            </div>
          </div>
          <div v-else-if="taxTotal === 0" class="flex items-center justify-center py-16 text-[11px] text-gray-400">
            <div class="text-center"><WikuIcon name="percent" size="24" class="mx-auto mb-2 text-gray-300" /><p>Belum ada pajak</p></div>
          </div>
          <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4">
            <div v-for="(row, i) in currentRows" :key="row.id || i" class="bg-white dark:bg-[#151515] border border-gray-200 dark:border-[#262626] rounded-xl p-4 hover:shadow-sm transition-shadow group">
              <div class="flex items-start justify-between mb-2">
                <div>
                  <h6 class="text-xs font-semibold text-gray-900 dark:text-white">{{ row.description || row.name }}</h6>
                  <span class="text-lg font-black text-primary">{{ Number(row.percentage) }}%</span>
                </div>
                <div class="flex gap-0.5">
                  <button @click="openTaxEdit(row)" class="p-1 rounded text-gray-400 hover:text-primary hover:bg-primary/10 cursor-pointer border-0 bg-transparent">
                    <WikuIcon name="pencil" size="12" />
                  </button>
                  <button @click="confirmTaxDelete(row)" class="p-1 rounded text-gray-400 hover:text-red-500 hover:bg-red-50 cursor-pointer border-0 bg-transparent">
                    <WikuIcon name="trash-2" size="12" />
                  </button>
                </div>
              </div>
              <div class="text-[11px] space-y-0.5">
                <div v-if="row.isBhpUso" class="text-gray-500">BHP {{ row.bhpPercentage }}% / USO {{ row.usoPercentage }}%</div>
                <span v-if="row.isActive" class="inline-flex items-center px-1.5 py-0.5 border border-green-300 bg-green-100 rounded text-[9px] font-bold text-green-700">AKTIF</span>
                <span v-else class="inline-flex items-center px-1.5 py-0.5 border border-gray-300 bg-gray-100 rounded text-[9px] font-bold text-gray-500">NONAKTIF</span>
              </div>
            </div>
          </div>
        </template>

        <!-- Discount Grid -->
        <template v-else-if="activeTab === 'discount'">
          <div v-if="loading" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4">
            <div v-for="n in 6" :key="n" class="bg-white dark:bg-[#151515] border border-gray-200 dark:border-[#262626] rounded-xl p-4 space-y-2">
              <div class="h-4 bg-gray-200 dark:bg-[#333] rounded animate-pulse w-3/4" />
              <div class="h-4 bg-gray-200 dark:bg-[#333] rounded animate-pulse w-1/2" />
              <div class="h-3 bg-gray-200 dark:bg-[#333] rounded animate-pulse w-1/3" />
            </div>
          </div>
          <div v-else-if="discTotal === 0" class="flex items-center justify-center py-16 text-[11px] text-gray-400">
            <div class="text-center"><WikuIcon name="tags" size="24" class="mx-auto mb-2 text-gray-300" /><p>Belum ada diskon</p></div>
          </div>
          <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4">
            <div v-for="(row, i) in currentRows" :key="row.id || i" class="bg-white dark:bg-[#151515] border border-gray-200 dark:border-[#262626] rounded-xl p-4 hover:shadow-sm transition-shadow group">
              <div class="flex items-start justify-between mb-1">
                <h6 class="text-xs font-semibold text-gray-900 dark:text-white">{{ row.name }}</h6>
                <div class="flex gap-0.5">
                  <button @click="openDiscEdit(row)" class="p-1 rounded text-gray-400 hover:text-primary hover:bg-primary/10 cursor-pointer border-0 bg-transparent">
                    <WikuIcon name="pencil" size="12" />
                  </button>
                  <button @click="confirmDiscDelete(row)" class="p-1 rounded text-gray-400 hover:text-red-500 hover:bg-red-50 cursor-pointer border-0 bg-transparent">
                    <WikuIcon name="trash-2" size="12" />
                  </button>
                </div>
              </div>
              <div class="text-[11px] space-y-0.5">
                <span class="text-lg font-black text-primary">{{ row.discountType === 'percentage' ? Number(row.discountValue) + '%' : isNaN(Number(row.discountValue)) ? '-' : 'Rp ' + Number(row.discountValue).toLocaleString('id-ID') }}</span>
                <div class="text-gray-500 capitalize">{{ row.discountType === 'percentage' ? 'Persentase' : 'Nominal' }}</div>
                <div class="text-gray-400 text-[10px]">{{ row.startDate ? row.startDate + (row.endDate ? ' → ' + row.endDate : ' → Seterusnya') : (row.endDate ? 'Sampai ' + row.endDate : 'Selamanya') }}</div>
                <span v-if="row.isActive" class="inline-flex items-center px-1.5 py-0.5 border border-green-300 bg-green-100 rounded text-[9px] font-bold text-green-700">AKTIF</span>
                <span v-else class="inline-flex items-center px-1.5 py-0.5 border border-gray-300 bg-gray-100 rounded text-[9px] font-bold text-gray-500">NONAKTIF</span>
              </div>
            </div>
          </div>
        </template>
      </template>

      <!-- Table View (package in table mode + tax + discount) -->
      <template v-else>
        <table class="w-full border-collapse min-w-[640px]">
          <thead>
            <tr class="border-0">
              <th v-for="h in cfg.headers" :key="h" class="bg-gray-50 dark:bg-[#151515] text-gray-500 dark:text-[#878787] font-normal text-[11px] px-2 py-1.5 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0 text-left">{{ h }}</th>
            </tr>
          </thead>
          <tbody v-if="loading">
            <tr v-for="n in 5" :key="n" class="border-0">
              <td v-for="c in cfg.headers.length" :key="c" class="px-2 py-2 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0">
                <div class="h-3 bg-gray-200 dark:bg-[#333] rounded animate-pulse" :style="{ width: c === 1 ? '60%' : '80%' }" />
              </td>
            </tr>
          </tbody>
          <tbody v-else>
            <tr v-for="(row, i) in currentRows" :key="row.id || i" class="border-0 hover:bg-white/[0.05] group">
              <td v-for="(key, ci) in cfg.keys" :key="ci" class="px-2 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0">
                <template v-if="key === 'name' && activeTab === 'package'">
                  <div class="flex items-center gap-2">
                    <div class="w-6 h-6 rounded bg-primary/10 flex items-center justify-center text-[9px] font-bold text-primary shrink-0">
                      <WikuIcon :name="row.packageType === 'hotspot' ? (row.type === 'voucher' ? 'ticket' : 'wifi') : 'router'" size="11" />
                    </div>
                    <span class="font-medium">{{ row.name }}</span>
                  </div>
                </template>
                <template v-else-if="key === 'price' && activeTab === 'package'">
                  <span class="font-mono">{{ cfg.format(row, key) }}</span>
                </template>
                <template v-else-if="key === 'status'">
                  <span v-if="row.status === 'active' || row.status === 1" class="inline-flex items-center gap-1 px-1.5 py-0.5 border border-green-300 bg-green-100 rounded text-[9px] font-bold text-green-700">AKTIF</span>
                  <span v-else class="inline-flex items-center gap-1 px-1.5 py-0.5 border border-gray-300 bg-gray-100 rounded text-[9px] font-bold text-gray-500">NONAKTIF</span>
                </template>
                <template v-else-if="key === '_actions' && activeTab === 'package'">
                  <div class="flex items-center gap-0.5">
                    <button @click="openPkgEdit(row)" class="p-1 rounded text-gray-400 hover:text-primary hover:bg-primary/10 cursor-pointer border-0 bg-transparent">
                      <WikuIcon name="pencil" size="12" />
                    </button>
                    <button @click="confirmPkgDelete(row)" class="p-1 rounded text-gray-400 hover:text-red-500 hover:bg-red-50 cursor-pointer border-0 bg-transparent">
                      <WikuIcon name="trash-2" size="12" />
                    </button>
                  </div>
                </template>
                <template v-else-if="key === '_bhpUso' && activeTab === 'tax'">
                  <span v-if="row.isBhpUso" class="text-[11px]">BHP {{ row.bhpPercentage }}% / USO {{ row.usoPercentage }}%</span>
                  <span v-else class="text-gray-400">-</span>
                </template>
                <template v-else-if="key === 'isActive' && activeTab === 'tax'">
                  <span v-if="row.isActive" class="inline-flex items-center gap-1 px-1.5 py-0.5 border border-green-300 bg-green-100 rounded text-[9px] font-bold text-green-700">AKTIF</span>
                  <span v-else class="inline-flex items-center gap-1 px-1.5 py-0.5 border border-gray-300 bg-gray-100 rounded text-[9px] font-bold text-gray-500">NONAKTIF</span>
                </template>
                <template v-else-if="key === '_actions' && activeTab === 'tax'">
                  <div class="flex items-center gap-0.5">
                    <button @click="openTaxEdit(row)" class="p-1 rounded text-gray-400 hover:text-primary hover:bg-primary/10 cursor-pointer border-0 bg-transparent">
                      <WikuIcon name="pencil" size="12" />
                    </button>
                    <button @click="confirmTaxDelete(row)" class="p-1 rounded text-gray-400 hover:text-red-500 hover:bg-red-50 cursor-pointer border-0 bg-transparent">
                      <WikuIcon name="trash-2" size="12" />
                    </button>
                  </div>
                </template>
                <template v-else-if="key === '_period' && activeTab === 'discount'">
                  <span class="text-[11px]">{{ row.startDate ? row.startDate + (row.endDate ? ' → ' + row.endDate : ' → Seterusnya') : (row.endDate ? 'Sampai ' + row.endDate : 'Selamanya') }}</span>
                </template>
                <template v-else-if="key === 'isActive' && activeTab === 'discount'">
                  <span v-if="row.isActive" class="inline-flex items-center gap-1 px-1.5 py-0.5 border border-green-300 bg-green-100 rounded text-[9px] font-bold text-green-700">AKTIF</span>
                  <span v-else class="inline-flex items-center gap-1 px-1.5 py-0.5 border border-gray-300 bg-gray-100 rounded text-[9px] font-bold text-gray-500">NONAKTIF</span>
                </template>
                <template v-else-if="key === '_actions' && activeTab === 'discount'">
                  <div class="flex items-center gap-0.5">
                    <button @click="openDiscEdit(row)" class="p-1 rounded text-gray-400 hover:text-primary hover:bg-primary/10 cursor-pointer border-0 bg-transparent">
                      <WikuIcon name="pencil" size="12" />
                    </button>
                    <button @click="confirmDiscDelete(row)" class="p-1 rounded text-gray-400 hover:text-red-500 hover:bg-red-50 cursor-pointer border-0 bg-transparent">
                      <WikuIcon name="trash-2" size="12" />
                    </button>
                  </div>
                </template>
              <template v-else>
                  {{ cfg.format ? cfg.format(row, key) : row[key] }}
                </template>
              </td>
            </tr>
          </tbody>
        </table>

        <div v-if="!loading && (activeTab === 'package' ? pkgTotal === 0 : activeTab === 'tax' ? taxTotal === 0 : activeTab === 'discount' ? discTotal === 0 : false)" class="flex items-center justify-center py-16 text-[11px] text-gray-400">
          <div class="text-center">
            <WikuIcon name="box" size="24" class="mx-auto mb-2 text-gray-300" />
            <p>{{ activeTab === 'package' ? 'Belum ada paket' : activeTab === 'tax' ? 'Belum ada pajak' : 'Belum ada diskon' }}</p>
          </div>
        </div>
      </template>

      <div v-if="activeTab === 'package' ? pkgTotal > 0 : activeTab === 'tax' ? taxTotal > 0 : activeTab === 'discount' ? discTotal > 0 : false" class="flex items-center justify-between px-4 py-2 border-t border-gray-200 dark:border-[#262626] text-[11px] text-gray-500">
        <span>{{ activeTab === 'package' ? pkgTotal : activeTab === 'tax' ? taxTotal : discTotal }} {{ activeTab === 'package' ? 'paket' : activeTab === 'tax' ? 'pajak' : 'diskon' }}</span>
        <div class="flex items-center gap-1">
          <button @click="goPage(currentPage - 1)" :disabled="currentPage === 1" class="px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-[#222] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer border-0 bg-transparent">&lsaquo;</button>
          <button v-for="p in totalPages" :key="p" @click="goPage(p)" :class="['px-2 py-1 rounded min-w-[24px] text-center cursor-pointer border-0', p === currentPage ? 'bg-primary text-white' : 'bg-transparent text-gray-500 hover:bg-gray-100 dark:hover:bg-[#222]']">{{ p }}</button>
          <button @click="goPage(currentPage + 1)" :disabled="currentPage === totalPages" class="px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-[#222] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer border-0 bg-transparent">&rsaquo;</button>
        </div>
      </div>
    </div>

    <!-- Package Form Dialog -->
    <Teleport to="body">
      <div v-if="openPkgForm" class="fixed inset-0 z-[9995] flex items-center justify-center p-2 sm:p-0">
        <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" />
        <div class="relative bg-white dark:bg-slate-900 rounded-xl shadow-xl w-full max-w-lg max-h-[calc(100dvh-1.5rem)] overflow-y-auto">
          <div class="p-5">
            <div class="flex items-center gap-2 mb-5">
              <WikuIcon name="box" size="15" class="text-primary" />
              <span class="text-sm font-bold text-gray-900 dark:text-white">{{ editPkgId ? 'Edit Paket' : 'Tambah Paket' }}</span>
              <button @click="openPkgForm = false" class="ml-auto text-gray-400 hover:text-gray-600 cursor-pointer border-0 bg-transparent"><WikuIcon name="x" size="16" /></button>
            </div>
            <form @submit.prevent="submitPkg" class="space-y-3">
              <div class="flex items-center gap-3">
                <label class="flex items-center gap-1.5 text-[11px] font-medium cursor-pointer" :class="pkgForm.packageType === 'ppoe' ? 'text-primary' : 'text-gray-500'">
                  <input type="radio" v-model="pkgForm.packageType" value="ppoe" class="w-3.5 h-3.5" @click="onTypeChange('ppoe')" /> PPPoE
                </label>
                <label class="flex items-center gap-1.5 text-[11px] font-medium cursor-pointer" :class="pkgForm.packageType === 'hotspot' ? 'text-primary' : 'text-gray-500'">
                  <input type="radio" v-model="pkgForm.packageType" value="hotspot" class="w-3.5 h-3.5" @click="onTypeChange('hotspot')" /> Hotspot
                </label>
                <label class="flex items-center gap-1.5 text-[11px] font-medium cursor-pointer" :class="pkgForm.packageType === 'static' ? 'text-primary' : 'text-gray-500'">
                  <input type="radio" v-model="pkgForm.packageType" value="static" class="w-3.5 h-3.5" @click="onTypeChange('static')" /> Static
                </label>
              </div>
              <div class="space-y-0.5">
                <label class="text-[10px] font-bold text-gray-500 uppercase">Nama Paket</label>
                <input v-model="pkgForm.name" placeholder="10 Mbps" class="w-full rounded-lg border px-3 py-2 text-xs outline-none focus:border-primary" :class="validatePkg.name ? 'border-red-400' : 'border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800'" />
                <p v-if="validatePkg.name" class="text-[10px] text-red-500">{{ validatePkg.name }}</p>
              </div>
              <div class="space-y-0.5">
                <label class="text-[10px] font-bold text-gray-500 uppercase">Harga Paket</label>
                <input v-model="pkgForm.price" type="number" placeholder="Harga" class="w-full rounded-lg border px-3 py-2 text-xs outline-none focus:border-primary" :class="validatePkg.price ? 'border-red-400' : 'border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800'" />
                <p v-if="validatePkg.price" class="text-[10px] text-red-500">{{ validatePkg.price }}</p>
              </div>

              <!-- Field landing: hanya untuk akun ISP -->
              <template v-if="isIsp">
                <div class="space-y-0.5">
                  <label class="text-[10px] font-bold text-gray-500 uppercase">Kecepatan</label>
                  <input v-model="pkgForm.speed" placeholder="Contoh: 10 Mbps / 10 Mbps 10 Mbps" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary" />
                </div>
                <div class="space-y-0.5">
                  <label class="text-[10px] font-bold text-gray-500 uppercase">Deskripsi</label>
                  <textarea v-model="pkgForm.description" rows="2" placeholder="Deskripsi singkat paket untuk landing page" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary resize-none" />
                </div>
                <div class="space-y-0.5">
                  <label class="text-[10px] font-bold text-gray-500 uppercase">Fitur</label>
                  <div class="space-y-1.5">
                    <div v-for="(f, i) in pkgForm.features" :key="i" class="flex items-center gap-1.5">
                      <input v-model="pkgForm.features[i]" placeholder="Contoh: Unlimited kuota" class="flex-1 rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary" />
                      <button type="button" @click="removeFeature(i)" class="p-1.5 rounded text-gray-400 hover:text-red-500 hover:bg-red-50 cursor-pointer border-0 bg-transparent"><WikuIcon name="trash-2" size="12" /></button>
                    </div>
                    <button type="button" @click="addFeature" class="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline cursor-pointer border-0 bg-transparent p-0"><WikuIcon name="plus" size="11" /> Tambah fitur</button>
                  </div>
                </div>
                <div class="flex flex-wrap gap-4 pt-1">
                  <label class="flex items-center gap-1.5 text-[11px] font-medium text-gray-600 dark:text-slate-300 cursor-pointer">
                    <input type="checkbox" v-model="pkgForm.isPopular" class="w-3.5 h-3.5 rounded border-gray-300" /> Populer
                  </label>
                  <label class="flex items-center gap-1.5 text-[11px] font-medium text-gray-600 dark:text-slate-300 cursor-pointer">
                    <input type="checkbox" v-model="pkgForm.showOnLanding" class="w-3.5 h-3.5 rounded border-gray-300" /> Tampilkan di landing page
                  </label>
                </div>
              </template>

              <!-- Hotspot: selalu Pelanggan Bulanan untuk ISP -->

              <!-- Mapping Profile (PPPoE & Hotspot) -->
              <template v-if="pkgForm.packageType !== 'static'">
                <div class="border-t border-gray-100 dark:border-slate-800 pt-3">
                  <p class="text-[10px] font-bold text-gray-400 uppercase text-center pb-2 border-b border-gray-100 dark:border-slate-800 mb-3">Mapping Profile</p>
                  <div class="space-y-3">
                    <div v-for="(mp, i) in pkgForm.mappingProfile" :key="i">
                      <p class="text-[11px] font-medium text-gray-500 mb-0.5">{{ mp.name }}</p>
                      <div v-if="mp.loading" class="flex items-center gap-2 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-gray-400">
                        <WikuIcon name="loader" size="13" class="animate-spin text-primary" /> Memuat profile...
                      </div>
                      <WSelect v-else v-model="mp.profile" :options="profileOptions(mp)" option-label="name" option-value="name" placeholder="Pilih Profile" class="w-full" @change="(v) => onPkgProfileChange(v, mp.vendorMikrotikId)" />
                      <div v-if="mp.loadFailed" class="flex items-center gap-2 mt-0.5">
                        <p class="text-[10px] text-amber-500">Router tidak terhubung — profile belum bisa dimuat</p>
                        <button type="button" @click="retryProfiles(mp)" class="text-[10px] font-medium text-primary hover:underline cursor-pointer border-0 bg-transparent p-0">Coba lagi</button>
                      </div>
                    </div>
                  </div>
                </div>
              </template>

              <div class="flex justify-end gap-2 pt-3 border-t border-gray-100 dark:border-slate-800">
                <button type="button" @click="openPkgForm = false" class="px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-100 rounded-lg cursor-pointer border-0 bg-transparent">Batal</button>
                <button type="submit" :disabled="pkgLoading" class="px-3 py-1.5 text-xs font-medium text-white bg-primary hover:bg-primary-dark disabled:opacity-50 rounded-lg cursor-pointer border-0">{{ pkgLoading ? 'Menyimpan...' : 'Simpan' }}</button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Tax Form Dialog -->
    <Teleport to="body">
      <div v-if="openTaxForm" class="fixed inset-0 z-[9995] flex items-center justify-center p-2 sm:p-0">
        <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" />
        <div class="relative bg-white dark:bg-slate-900 rounded-xl shadow-xl w-full max-w-lg max-h-[calc(100dvh-1.5rem)] overflow-y-auto">
          <div class="p-5">
            <div class="flex items-center gap-2 mb-5">
              <WikuIcon name="percent" size="15" class="text-primary" />
              <span class="text-sm font-bold text-gray-900 dark:text-white">{{ editTaxId ? 'Edit Pajak' : 'Tambah Pajak' }}</span>
              <button @click="openTaxForm = false" class="ml-auto text-gray-400 hover:text-gray-600 cursor-pointer border-0 bg-transparent"><WikuIcon name="x" size="16" /></button>
            </div>
            <form @submit.prevent="submitTax" class="space-y-3">
              <div class="space-y-0.5">
                <label class="text-[10px] font-bold text-gray-500 uppercase">Deskripsi</label>
                <input v-model="taxForm.description" placeholder="PPN 11%" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary" />
              </div>
              <div class="space-y-0.5">
                <label class="text-[10px] font-bold text-gray-500 uppercase">Persentase PPN (%)</label>
                <input :value="taxForm.percentage" @input="onDecimalInput($event, taxForm, 'percentage')" type="text" inputmode="decimal" placeholder="11" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary" />
              </div>
              <div class="flex items-center gap-2">
                <input type="checkbox" v-model="taxForm.isBhpUso" id="isBhpUso" class="w-3.5 h-3.5 rounded border-gray-300" />
                <label for="isBhpUso" class="text-[11px] font-medium text-gray-600 dark:text-slate-300 cursor-pointer">Aktifkan BHP & USO</label>
              </div>
              <template v-if="taxForm.isBhpUso">
                <div class="grid grid-cols-2 gap-3">
                  <div class="space-y-0.5">
                    <label class="text-[10px] font-bold text-gray-500 uppercase">BHP (%)</label>
                    <input :value="taxForm.bhpPercentage" @input="onDecimalInput($event, taxForm, 'bhpPercentage')" type="text" inputmode="decimal" placeholder="0.5" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary" />
                  </div>
                  <div class="space-y-0.5">
                    <label class="text-[10px] font-bold text-gray-500 uppercase">USO (%)</label>
                    <input :value="taxForm.usoPercentage" @input="onDecimalInput($event, taxForm, 'usoPercentage')" type="text" inputmode="decimal" placeholder="1.25" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary" />
                  </div>
                </div>
                <div class="flex items-center gap-2">
                  <input type="checkbox" v-model="taxForm.showBhpUso" id="showBhpUso" class="w-3.5 h-3.5 rounded border-gray-300" />
                  <label for="showBhpUso" class="text-[11px] font-medium text-gray-600 dark:text-slate-300 cursor-pointer">Tampilkan BHP & USO di Invoice</label>
                </div>
              </template>
              <div class="flex items-center gap-2" v-if="editTaxId">
                <input type="checkbox" v-model="taxForm.isActive" id="isActive" class="w-3.5 h-3.5 rounded border-gray-300" />
                <label for="isActive" class="text-[11px] font-medium text-gray-600 dark:text-slate-300 cursor-pointer">Aktif</label>
              </div>
              <div class="flex justify-end gap-2 pt-3 border-t border-gray-100 dark:border-slate-800">
                <button type="button" @click="openTaxForm = false" class="px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-100 rounded-lg cursor-pointer border-0 bg-transparent">Batal</button>
                <button type="submit" :disabled="taxFormLoading" class="px-3 py-1.5 text-xs font-medium text-white bg-primary hover:bg-primary-dark disabled:opacity-50 rounded-lg cursor-pointer border-0">{{ taxFormLoading ? 'Menyimpan...' : 'Simpan' }}</button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Discount Form Dialog -->
    <Teleport to="body">
      <div v-if="openDiscForm" class="fixed inset-0 z-[9995] flex items-center justify-center p-2 sm:p-0">
        <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" />
        <div class="relative bg-white dark:bg-slate-900 rounded-xl shadow-xl w-full max-w-lg max-h-[calc(100dvh-1.5rem)] overflow-y-auto">
          <div class="p-5">
            <div class="flex items-center gap-2 mb-5">
              <WikuIcon name="tags" size="15" class="text-primary" />
              <span class="text-sm font-bold text-gray-900 dark:text-white">{{ editDiscId ? 'Edit Diskon' : 'Tambah Diskon' }}</span>
              <button @click="openDiscForm = false" class="ml-auto text-gray-400 hover:text-gray-600 cursor-pointer border-0 bg-transparent"><WikuIcon name="x" size="16" /></button>
            </div>
            <form @submit.prevent="submitDisc" class="space-y-3">
              <div class="space-y-0.5">
                <label class="text-[10px] font-bold text-gray-500 uppercase">Nama Diskon</label>
                <input v-model="discForm.name" placeholder="Diskon" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary" required />
              </div>
              <div class="space-y-0.5">
                <label class="text-[10px] font-bold text-gray-500 uppercase">Deskripsi</label>
                <input v-model="discForm.description" placeholder="Deskripsi singkat" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary" />
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div class="space-y-0.5">
                  <label class="text-[10px] font-bold text-gray-500 uppercase">Tipe Diskon</label>
                  <WSelect v-model="discForm.discountType" :options="[{ label: 'Persentase', value: 'percentage' }, { label: 'Nominal Tetap', value: 'fixed' }]" class="w-full" />
                </div>
                <div class="space-y-0.5">
                  <label class="text-[10px] font-bold text-gray-500 uppercase">{{ discForm.discountType === 'percentage' ? 'Persentase (%)' : 'Nominal (Rp)' }}</label>
                  <input :value="discForm.discountValue" @input="onDecimalInput($event, discForm, 'discountValue')" type="text" inputmode="decimal" placeholder="0" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary" />
                </div>
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div class="space-y-0.5">
                  <label class="text-[10px] font-bold text-gray-500 uppercase">Mulai</label>
                  <WDatePicker v-model="discForm.startDate" placeholder="Pilih tanggal mulai" clearable />
                </div>
                <div class="space-y-0.5">
                  <label class="text-[10px] font-bold text-gray-500 uppercase">Sampai</label>
                  <WDatePicker v-model="discForm.endDate" placeholder="Pilih tanggal selesai" clearable />
                </div>
              </div>
              <div class="space-y-0.5">
                <label class="text-[10px] font-bold text-gray-500 uppercase">Durasi (bulan) — kosongkan untuk selamanya</label>
                <input :value="discForm.durationMonths" @input="onDecimalInput($event, discForm, 'durationMonths')" type="text" inputmode="numeric" placeholder="Kosongkan = selamanya" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary" />
              </div>
              <div class="flex items-center gap-2" v-if="editDiscId">
                <input type="checkbox" v-model="discForm.isActive" id="discIsActive" class="w-3.5 h-3.5 rounded border-gray-300" />
                <label for="discIsActive" class="text-[11px] font-medium text-gray-600 dark:text-slate-300 cursor-pointer">Aktif</label>
              </div>
              <div class="flex justify-end gap-2 pt-3 border-t border-gray-100 dark:border-slate-800">
                <button type="button" @click="openDiscForm = false" class="px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-100 rounded-lg cursor-pointer border-0 bg-transparent">Batal</button>
                <button type="submit" :disabled="discFormLoading" class="px-3 py-1.5 text-xs font-medium text-white bg-primary hover:bg-primary-dark disabled:opacity-50 rounded-lg cursor-pointer border-0">{{ discFormLoading ? 'Menyimpan...' : 'Simpan' }}</button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
