<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useToastStore } from '@/stores/toast'
import { useConfirmStore } from '@/stores/confirm'
import { useAuthStore } from '@/store/auth'
import ApiService from '@/service/ApiService'
import WikuIcon from '@/components/WikuIcon.vue'
import WDialog from '@/components/ui/WDialog.vue'
import WButton from '@/components/ui/WButton.vue'
import MapOdp from './components/MapOdp.vue'
import LeftSidebar from './components/LeftSidebar.vue'
import DetailPanel from './components/DetailPanel.vue'
import AddOdp from './components/AddOdp.vue'
import MemberList from './components/MemberList.vue'
import ModuleItemDialog from './components/ModuleItemDialog.vue'
import { allMapModules, moduleItems, fetchMapModuleItems, deleteMapModuleItem, setMapListRows } from '@/store/mapModuleStore'
import { useMikrotikStore } from '@/store/modules/mikrotik'

const toast = useToastStore()
const confirm = useConfirmStore()
const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const canCreate = computed(() => auth.hasPermission('odp_create'))

const activeModuleName = ref(route.query.module || 'ODC')
watch(() => route.query.module, (val) => { activeModuleName.value = val || 'ODC' })

const loading = ref(true)
const listAllOdp = ref([])
const independentMembers = ref([])
const relationCustomers = ref([])
const serverStore = useMikrotikStore()

const searchQuery = ref('')

const serverRows = computed(() =>
  (serverStore.list || []).map(s => ({ ...s, type: 'server', name: s.name || s.host || `Server #${s.id}` })),
)

const serverLocationOptions = computed(() => {
  const without = serverRows.value.filter(s => !s.latitude || !s.longitude || s.latitude === 'null' || s.longitude === 'null')
  return without.length ? without : serverRows.value
})

const moduleItemMarkers = computed(() => {
  const mods = allMapModules.value || []
  return moduleItems.value
    .filter(i =>
      i.latitude != null && i.latitude !== '' &&
      i.longitude != null && i.longitude !== '' &&
      !isNaN(parseFloat(i.latitude)) && !isNaN(parseFloat(i.longitude)),
    )
    .map(i => {
      const mod = mods.find(m => m.type === i.moduleType)
      return { ...i, color: mod?.color || '#64748B', icon: mod?.icon || 'layers' }
    })
})

function publishMapList() {
  setMapListRows([...listAllOdp.value, ...serverRows.value])
}

async function refreshData() {
  loading.value = true
  try {
    const [odpRes, memberRes] = await Promise.all([
      ApiService.query('isp/odp/list'),
      ApiService.query('isp/member/list', {
        params: { pageSize: 10000, field: 'id,customerCode,username,latitude,longitude,isConnected,odpPort,vendorOdpId,memberId,imageHome,user.name' }
      }).catch(() => null),
      fetchMapModuleItems(),
    ])

    const rows = odpRes.data?.success ? (odpRes.data.data?.rows || []) : []
    independentMembers.value = odpRes.data?.success ? (odpRes.data.independentMembers || []) : []
    const odc = rows.filter(i => i.type === 'odc')
    const odp = rows.filter(i => i.type === 'odp')

    let customers = []
    if (memberRes?.data?.success) {
      const memberRows = memberRes.data.data?.rows || []
      relationCustomers.value = memberRows
      customers = memberRows
        .filter(m => m.latitude && m.longitude)
        .map(m => ({ ...m, type: 'customer', name: m.name || m.user?.name || m.customerCode }))
    }

    listAllOdp.value = [...odc, ...odp, ...customers]
    publishMapList()
  } catch {
    toast.error('Gagal', 'Tidak bisa memuat data ODP', 3000)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  refreshData()
  serverStore.fetchMikrotik().then(() => publishMapList()).catch(() => {})
})

const openCreate = ref(false)
const addType = ref('odp')
const addModuleConfig = ref({ name: 'ODP', icon: 'git-branch', color: '#769cfb' })
const formCreate = ref({})
const odpId = ref(null)
const actions = ref('create')

const showMemberList = ref(false)
const selectedOdp = ref(null)
const selectedDetail = ref(null)
const flyToCoord = ref(null)

const editCustomerData = ref({})
const showEditCustomer = ref(false)
const savingCustomer = ref(false)
const custImagePreview = ref(null)
const custImageFile = ref(null)
const parentOptions = ref([])
const editRelType = ref('')
const editRelId = ref(null)
const custImgInput = ref(null)

const showAssignLocationDialog = ref(false)
const selectedLocationForAssign = ref(null)
const selectedCustomerToAssign = ref(null)
const loadingAssign = ref(false)
const showServerLocationDialog = ref(false)
const pendingServerLocation = ref(null)
const selectedServerToLocate = ref(null)
const savingServerLocation = ref(false)
const showServerLines = ref(localStorage.getItem('wiku_odp_show_server_lines') !== 'false')

watch(showServerLines, (v) => {
  localStorage.setItem('wiku_odp_show_server_lines', v)
})

const odpOptions = computed(() => listAllOdp.value.filter(o => (o.type === 'odp' || o.type === 'odc') && o.name))

const editRelTypeOptions = [
  { value: 'odc', label: 'ODC' },
  { value: 'odp', label: 'ODP' },
  { value: 'customer', label: 'Pelanggan' },
]

const editRelDataOptions = computed(() => {
  if (editRelType.value === 'odc') return listAllOdp.value.filter(o => o.type === 'odc' && o.name)
  if (editRelType.value === 'odp') return listAllOdp.value.filter(o => o.type === 'odp' && o.name)
  if (editRelType.value === 'customer') return parentOptions.value
  return []
})

const openItemDialog = ref(false)
const formItem = ref({})

const relationGroups = computed(() => {
  const groups = []
  const odcOpts = listAllOdp.value
    .filter(i => i.type === 'odc')
    .map(i => ({ value: String(i.id), label: i.name }))
  if (odcOpts.length) groups.push({ type: 'odc', label: 'ODC', options: odcOpts })

  const odpOpts = listAllOdp.value
    .filter(i => i.type === 'odp')
    .map(i => ({ value: String(i.id), label: i.name }))
  if (odpOpts.length) groups.push({ type: 'odp', label: 'ODP', options: odpOpts })

  const seenCustomer = new Set()
  const custOpts = []
  relationCustomers.value.forEach(c => {
    if (seenCustomer.has(c.id)) return
    seenCustomer.add(c.id)
    custOpts.push({ value: String(c.id), label: c.user?.name || c.customerCode || String(c.id) })
  })
  if (custOpts.length) groups.push({ type: 'customer', label: 'Pelanggan', options: custOpts })

  const serverOpts = (serverStore.list || []).map(s => ({ value: String(s.id), label: s.name || s.ipAddress || String(s.id) }))
  if (serverOpts.length) groups.push({ type: 'server', label: 'Server', options: serverOpts })

  allMapModules.value.filter(m => m.isCustom).forEach(m => {
    const opts = moduleItems.value
      .filter(i => i.moduleType === m.type && i.id !== formItem.value?.id)
      .map(i => ({ value: String(i.id), label: i.name }))
    groups.push({ type: m.type, label: m.name, options: opts })
  })

  return groups
})

function resolveRelationLabel(type, id) {
  if (!type || !id) return ''
  if (type === 'odc' || type === 'odp') {
    const r = listAllOdp.value.find(i => i.type === type && String(i.id) === String(id))
    return r ? `${type.toUpperCase()} - ${r.name}` : `${type.toUpperCase()} #${id}`
  }
  if (type === 'customer') {
    const c = relationCustomers.value.find(x => String(x.id) === String(id))
    return c ? `Pelanggan - ${c.user?.name || c.customerCode || c.id}` : `Pelanggan #${id}`
  }
  if (type === 'server') {
    const s = (serverStore.list || []).find(x => String(x.id) === String(id))
    return s ? `Server - ${s.name || s.ipAddress || s.id}` : `Server #${id}`
  }
  const it = moduleItems.value.find(x => String(x.id) === String(id) && x.moduleType === type)
  return it ? `${it.moduleName} - ${it.name}` : `Data #${id}`
}

function openItemForm(data) {
  formItem.value = data
  openItemDialog.value = true
}

function resetForm(data) {
  odpId.value = null; actions.value = 'create'
  formCreate.value = { name: '', portAvailable: 0, portUsed: 0, totalPort: 0, latitude: '', longitude: '', mikrotikId: '', vendorOdpId: null, imageOdp: '', imageOdpFile: '', _originalImageOdp: '', ...data }
}

function openAdd(type, modConfig, initialData) {
  addType.value = type
  if (modConfig) addModuleConfig.value = modConfig
  resetForm(initialData)
  openCreate.value = true
}

function onSidebarAdd(type, modConfig) {
  if (type && type.startsWith('custom_')) {
    const mod = allMapModules.value.find(m => m.type === type)
    openItemForm({
      id: null,
      mapModuleId: mod?.id,
      moduleType: type,
      moduleName: mod?.name || '',
      name: '',
      description: '',
      imagePath: '',
      relationValue: '',
    })
    return
  }
  openAdd(type || 'odp', modConfig)
}

function editNode(item) {
  if (item._moduleItem) {
    openItemForm({
      id: item.id,
      mapModuleId: item.mapModuleId,
      moduleType: item.moduleType,
      moduleName: item.moduleName,
      name: item.name,
      description: item.description || '',
      imagePath: item.imagePath || '',
      latitude: item.latitude ?? '',
      longitude: item.longitude ?? '',
      relationValue: item.relatedType && item.relatedId ? `${item.relatedType}:${item.relatedId}` : '',
    })
    return
  }
  if (item.type === 'server') return
  if (item.type === 'customer' || (!item.type && item.customerCode)) {
    const memberId = item.id
    if (!memberId) {
      toast.error('Gagal', 'ID pelanggan tidak valid', 3000)
      return
    }
    editCustomerData.value = {
      id: memberId,
      name: item.name || item.user?.name || '',
      latitude: item.latitude || '',
      longitude: item.longitude || '',
      customerCode: item.customerCode || '',
      parentMemberId: item.memberId || '',
      vendorOdpId: item.vendorOdpId || null,
      _originalOdpId: item.vendorOdpId || null,
      imageHome: item.imageHome || '',
    }
    editRelId.value = null
    editRelType.value = ''
    if (item.vendorOdpId) {
      const linked = listAllOdp.value.find(o => String(o.id) === String(item.vendorOdpId))
      if (linked && (linked.type === 'odc' || linked.type === 'odp')) {
        editRelType.value = linked.type
        editRelId.value = item.vendorOdpId
      }
    } else if (item.memberId) {
      editRelType.value = 'customer'
      editRelId.value = item.memberId
    }
    custImageFile.value = null
    custImagePreview.value = null
    if (custImgInput.value) custImgInput.value.value = ''
    showEditCustomer.value = true
    fetchParentOptions()
    return
  }
  odpId.value = item.id; addType.value = item.type; actions.value = 'update'
  formCreate.value = { name: item.name, portAvailable: item.portAvailable, portUsed: item.portUsed, totalPort: item.totalPort, latitude: item.latitude, longitude: item.longitude, mikrotikId: item.vendorMikrotikId, imageOdp: item.imageOdp, _originalImageOdp: item.imageOdp, imageOdpFile: '', type: item.type, vendorOdpId: item.vendorOdpId || null }
  openCreate.value = true
}

async function fetchParentOptions() {
  try {
    const res = await ApiService.query('isp/member/list', {
      params: { pageSize: 500, field: 'id,customerCode,user.name' }
    })
    if (res.data?.success) {
      parentOptions.value = (res.data.data?.rows || []).filter(m => m.id !== editCustomerData.value.id)
    }
  } catch {
    parentOptions.value = []
  }
}

function onCustImageChange(e) {
  const file = e.target.files[0]
  if (!file) return
  if (file.size > 5 * 1024 * 1024) {
    toast.error('Gagal', 'Ukuran gambar maksimal 5MB', 3000)
    return
  }
  custImageFile.value = file
  custImagePreview.value = URL.createObjectURL(file)
}

function removeCustomerImage() {
  custImageFile.value = null
  custImagePreview.value = null
  if (editCustomerData.value) editCustomerData.value.imageHome = ''
  if (custImgInput.value) custImgInput.value.value = ''
}

async function saveCustomer() {
  const data = editCustomerData.value
  if (!data) return
  savingCustomer.value = true
  try {
    let memberId = data.id
    if (data.customerCode) {
      const lookup = await ApiService.query('isp/member/list', {
        params: { pageSize: 1, search: data.customerCode, field: 'id,customerCode' }
      })
      if (lookup.data?.success && lookup.data.data?.rows?.length > 0) {
        memberId = lookup.data.data.rows[0].id
      }
    }

    const payload = {
      name: data.name || '',
      latitude: String(data.latitude || ''),
      longitude: String(data.longitude || ''),
    }
    const relType = editRelType.value
    const relId = editRelId.value
    if (relType === 'customer' && relId) payload.memberId = relId

    let res
    if (custImageFile.value) {
      const fd = new FormData()
      Object.entries(payload).forEach(([k, v]) => fd.append(k, v))
      fd.append('imageHomeFile', custImageFile.value)
      res = await ApiService.put(`isp/member/update-simple/${memberId}`, fd)
    } else {
      res = await ApiService.put(`isp/member/update-simple/${memberId}`, payload, { headers: { 'Content-Type': 'application/json' } })
    }

    if (res.data.success) {
      const newOdpId = (relType === 'odc' || relType === 'odp') ? relId : null
      if (newOdpId || data._originalOdpId) {
        try {
          const assignRes = await ApiService.put('isp/member/assign-odp', {
            customerCode: data.customerCode,
            vendorOdpId: newOdpId,
          })
          if (!assignRes.data.success) {
            toast.warn('Peringatan', 'Data disimpan tapi gagal assign ODP: ' + assignRes.data.message, 5000)
          }
        } catch (e) {
          toast.warn('Peringatan', 'Data disimpan tapi gagal assign ODP', 5000)
        }
      }
      toast.success('Berhasil', 'Data pelanggan diperbarui', 3000)
      showEditCustomer.value = false
      custImageFile.value = null
      custImagePreview.value = null
      if (selectedDetail.value && selectedDetail.value.type === 'customer') {
        const newImage = res.data.data?.imageHome || null
        if (newImage) selectedDetail.value.imageHome = newImage
        selectedDetail.value.vendorOdpId = (relType === 'odc' || relType === 'odp') ? relId : null
        selectedDetail.value.memberId = relType === 'customer' ? relId : null
        selectedDetail.value.name = data.name
      }
      await refreshData()
    } else {
      toast.error('Gagal', res.data.message || 'Gagal menyimpan', 3000)
    }
  } catch (e) {
    toast.error('Gagal', e.response?.data?.message || 'Terjadi kesalahan', 3000)
  } finally {
    savingCustomer.value = false
  }
}

function deleteNode(item) {
  if (item._moduleItem) {
    confirm.show({
      title: 'Hapus Data',
      message: `Apakah Anda yakin ingin menghapus data "${item.name}" secara permanen?`,
      acceptLabel: 'Hapus', rejectLabel: 'Batal',
      onAccept: async () => {
        const r = await deleteMapModuleItem(item.id)
        if (r.ok) {
          toast.success('Berhasil', r.message, 3000)
          if (selectedDetail.value?._moduleItem && selectedDetail.value.id === item.id) closeDetail()
        } else {
          toast.error('Gagal', r.message, 3000)
        }
      }
    })
    return
  }
  if (item.type !== 'odp' && item.type !== 'odc') return
  confirm.show({
    title: `Hapus ${(item.type || '').toUpperCase()}`,
    message: `Apakah Anda yakin ingin menghapus data "${item.name}" secara permanen?`,
    acceptLabel: 'Hapus', rejectLabel: 'Batal',
    onAccept: async () => {
      try {
        const res = await ApiService.delete(`isp/odp/delete/${item.id}`)
        if (res.data?.success) { toast.success('Berhasil', res.data.message, 3000); await refreshData() }
        else { toast.error('Gagal', res.data?.message || 'Gagal menghapus', 3000) }
      } catch (e) { toast.error('Gagal', e.response?.data?.message || 'Gagal menghapus', 3000) }
    }
  })
}

async function handleUpdateLocation(data) {
  try {
    const endpoint = data.type === 'server'
      ? 'isp/mikrotik/update-location'
      : data.type === 'odp' || data.type === 'odc'
        ? 'isp/odp/update-location'
        : 'isp/member/update-location'
    const res = await ApiService.put(`${endpoint}/${data.id}`, {
      latitude: String(data.lat),
      longitude: String(data.lng),
    }, { headers: { 'Content-Type': 'application/json' } })
    if (res.data?.success) {
      toast.success('Berhasil', 'Lokasi diperbarui', 3000)
      if (data.type === 'server') {
        await serverStore.fetchMikrotik()
        publishMapList()
      }
    } else {
      toast.error('Gagal', res.data?.message || 'Gagal update lokasi', 3000)
    }
  } catch (e) {
    toast.error('Gagal', e.response?.data?.message || 'Gagal update lokasi', 3000)
  }
  refreshData()
}

function handleUpdateServerLocation(data) {
  pendingServerLocation.value = { lat: data.lat, lng: data.lng }
  selectedServerToLocate.value = serverLocationOptions.value[0]?.id ?? null
  showServerLocationDialog.value = true
}

async function saveServerLocation() {
  if (!selectedServerToLocate.value || !pendingServerLocation.value) return
  savingServerLocation.value = true
  try {
    const res = await ApiService.put(`isp/mikrotik/update-location/${selectedServerToLocate.value}`, {
      latitude: String(pendingServerLocation.value.lat),
      longitude: String(pendingServerLocation.value.lng),
    }, { headers: { 'Content-Type': 'application/json' } })
    if (res.data?.success) {
      toast.success('Berhasil', 'Lokasi server diperbarui', 3000)
      showServerLocationDialog.value = false
      pendingServerLocation.value = null
      await serverStore.fetchMikrotik()
      publishMapList()
    } else {
      toast.error('Gagal', res.data?.message || 'Gagal update lokasi server', 3000)
    }
  } catch (e) {
    toast.error('Gagal', e.response?.data?.message || 'Gagal update lokasi server', 3000)
  } finally {
    savingServerLocation.value = false
  }
}

function handleAddAtLocation(data) {
  if (data.type === 'odp' || data.type === 'odc') {
    const cfg = data.type === 'odc' ? { name: 'ODC', icon: 'box', color: '#4F46E5' } : { name: 'ODP', icon: 'git-branch', color: '#769cfb' }
    const initial = { latitude: data.lat != null ? String(data.lat) : '', longitude: data.lng != null ? String(data.lng) : '' }
    openAdd(data.type, cfg, initial)
  } else if (data.type === 'customer') {
    selectedLocationForAssign.value = data.lat != null && data.lng != null ? { lat: data.lat, lng: data.lng } : null
    selectedCustomerToAssign.value = null
    showAssignLocationDialog.value = true
    fetchCustomersForAssign()
  }
}

async function fetchCustomersForAssign() {
  try {
    const res = await ApiService.query('isp/member/list', {
      params: { pageSize: 1000, field: 'id,customerCode,user.name' }
    })
    if (res.data?.success) {
      customersForAssign.value = res.data.data?.rows || []
    }
  } catch {
    customersForAssign.value = []
  }
}

async function assignLocationToCustomer() {
  if (!selectedCustomerToAssign.value) return
  loadingAssign.value = true
  try {
    const payload = {}
    if (selectedLocationForAssign.value) {
      payload.latitude = String(selectedLocationForAssign.value.lat)
      payload.longitude = String(selectedLocationForAssign.value.lng)
    }
    const res = await ApiService.put(`isp/member/update-location/${selectedCustomerToAssign.value}`, payload, { headers: { 'Content-Type': 'application/json' } })
    if (res.data?.success) {
      toast.success('Berhasil', 'Lokasi pelanggan berhasil diperbarui', 3000)
      showAssignLocationDialog.value = false
      selectedCustomerToAssign.value = null
      refreshData()
    } else {
      toast.error('Gagal', res.data?.message || 'Gagal memperbarui lokasi', 3000)
    }
  } catch (e) {
    toast.error('Gagal', e.response?.data?.message || 'Gagal memperbarui lokasi', 3000)
  } finally {
    loadingAssign.value = false
  }
}

function selectNode(item) {
  selectedDetail.value = item._moduleItem
    ? { ...item, relatedLabel: resolveRelationLabel(item.relatedType, item.relatedId) }
    : item
  if (item.latitude && item.longitude) {
    flyToCoord.value = { lat: parseFloat(item.latitude), lng: parseFloat(item.longitude) }
  }
}

watch(moduleItems, (rows) => {
  const d = selectedDetail.value
  if (d && d._moduleItem) {
    const fresh = rows.find(r => r.id === d.id)
    if (fresh) {
      selectedDetail.value = { ...fresh, relatedLabel: resolveRelationLabel(fresh.relatedType, fresh.relatedId) }
    } else {
      closeDetail()
    }
  }
})

// Dari sidebar: /master/odp?module=X&select=type:id → buka detail node tsb
watch(() => route.query.select, tryResolveSelect, { immediate: true })
watch(loading, (v) => { if (!v) tryResolveSelect() })

function tryResolveSelect() {
  const val = route.query.select
  if (!val || loading.value) return
  const [type, id] = String(val).split(':')
  let item = null
  if (type && type.startsWith('custom_')) {
    item = moduleItems.value.find(i => i.moduleType === type && String(i.id) === String(id))
  } else if (type === 'server') {
    item = serverRows.value.find(i => String(i.id) === String(id))
  } else {
    item = listAllOdp.value.find(i => i.type === type && String(i.id) === String(id))
  }
  if (item) {
    if (item.type === 'customer') selectMarker(item)
    else selectNode(item)
  }
  const q = { ...route.query }
  delete q.select
  router.replace({ query: q })
}

async function selectMarker(item) {
  if (item.type === 'customer' || (!item.type && item.customerCode)) {
    try {
      const res = await ApiService.query('isp/member/list', {
        params: { pageSize: 1, search: item.customerCode, field: 'id,customerCode,username,latitude,longitude,isConnected,odpPort,vendorOdpId,memberId,imageHome,user.name' }
      })
      if (res.data?.success && res.data.data?.rows?.length > 0) {
        selectedDetail.value = { ...res.data.data.rows[0], type: 'customer' }
        if (item.latitude && item.longitude) {
          flyToCoord.value = { lat: parseFloat(item.latitude), lng: parseFloat(item.longitude) }
        }
        return
      }
    } catch { /* fallback to item data */ }
  }
  selectNode(item)
}

function closeDetail() { selectedDetail.value = null }
</script>

<template>
  <div class="h-full flex flex-col bg-white dark:bg-[#0c0c0c] text-gray-900 dark:text-zinc-300">
    <!-- Top Bar -->
    <div class="h-12 border-b border-gray-200 dark:border-[#262626] flex items-center justify-between px-3 sm:px-4 bg-white dark:bg-[#0c0c0c] flex-shrink-0 gap-2">
      <div class="flex items-center gap-2 sm:gap-3 text-xs min-w-0">
        <span class="text-gray-500 dark:text-[#878787] hidden sm:inline">Master Data</span>
        <span class="text-gray-500 dark:text-[#878787] hidden sm:inline">/</span>
        <span class="text-gray-900 dark:text-white font-medium truncate">ODP Management</span>
      </div>
      <div class="flex items-center gap-2">
        <template v-if="canCreate">
          <button @click="openAdd('odp', { name: 'ODP', icon: 'git-branch', color: '#769cfb' })"
            class="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-white bg-primary hover:bg-primary-hover rounded-lg transition-colors cursor-pointer border-none">
            <WikuIcon name="plus" size="12" />
            <span class="hidden sm:inline">Tambah ODP</span>
          </button>
          <button @click="openAdd('odc', { name: 'ODC', icon: 'box', color: '#4F46E5' })"
            class="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-gray-700 dark:text-zinc-200 bg-gray-100 dark:bg-[#181818] hover:bg-gray-200 dark:hover:bg-[#222] border border-gray-200 dark:border-[#262626] rounded-lg transition-colors cursor-pointer">
            <WikuIcon name="plus" size="12" />
            <span class="hidden sm:inline">Tambah ODC</span>
          </button>
        </template>
        <div class="flex items-center gap-2 bg-gray-50 dark:bg-[#181818] border border-gray-200 dark:border-[#262626] rounded-md px-2 sm:px-3 py-1.5">
          <WikuIcon name="search" size="12" class="text-gray-500 dark:text-[#878787]" />
          <input v-model="searchQuery" placeholder="Cari..." class="bg-transparent border-none outline-none text-xs w-24 sm:w-36 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-[#878787]" />
        </div>
      </div>
    </div>

    <div class="flex-1 flex overflow-hidden">
      <LeftSidebar
        :list-all-odp="listAllOdp"
        :servers="serverRows"
        :search-query="searchQuery"
        :selected-id="selectedDetail?.id"
        :active-module-name="activeModuleName"
        @update:search-query="searchQuery = $event"
        @select="selectNode"
        @edit="editNode"
        @delete="deleteNode"
        @add="onSidebarAdd"
      />

      <div class="flex-1 flex flex-col overflow-hidden relative">
        <div v-if="loading" class="absolute top-0 left-0 right-0 h-0.5 bg-primary/60 animate-pulse z-[1001]"></div>
        <div class="flex-1 relative min-h-[300px]">
          <MapOdp
            :list-all-odp="listAllOdp"
            :independent-members="independentMembers"
            :servers="serverRows"
            :module-items="moduleItemMarkers"
            :show-server-lines="showServerLines"
            :fly-to="flyToCoord"
            @add-at-location="handleAddAtLocation"
            @select-node="selectMarker"
            @refresh="refreshData"
            @update-location="handleUpdateLocation"
            @update-server-location="handleUpdateServerLocation"
          />
        </div>
      </div>

      <DetailPanel
        :item="selectedDetail"
        :list-all-odp="listAllOdp"
        :show-server-lines="showServerLines"
        @close="closeDetail"
        @edit="editNode"
        @delete="deleteNode"
        @toggle-server-lines="showServerLines = !showServerLines"
      />
    </div>

    <AddOdp
      v-model:open-create="openCreate"
      v-model:form-create="formCreate"
      v-model:odp-id="odpId"
      :add-type="addType"
      :actions="actions"
      :list-all-odp="listAllOdp"
      @update-data="refreshData"
      @modal-create="openCreate = false"
    />
    <MemberList
      v-model:visible="showMemberList"
      :selected-odp="selectedOdp"
      @refresh="refreshData"
    />

    <ModuleItemDialog
      v-model:open-create="openItemDialog"
      :form-item="formItem"
      :relation-groups="relationGroups"
      :resolve-label="resolveRelationLabel"
    />

    <!-- Dialog Edit Pelanggan -->
    <WDialog v-model:visible="showEditCustomer" header="Edit Pelanggan" width="max-w-md">
      <form @submit.prevent="saveCustomer" class="space-y-3">
        <div class="space-y-1">
          <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">Nama Pelanggan</label>
          <input v-model="editCustomerData.name"
            class="w-full rounded-lg border border-gray-300 dark:border-[#333] bg-gray-50 dark:bg-[#0c0c0c] px-3 py-2 text-xs text-gray-900 dark:text-white outline-none focus:border-primary transition-colors" />
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div class="space-y-1">
            <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">Latitude</label>
            <input v-model="editCustomerData.latitude" type="number" step="any"
              class="w-full rounded-lg border border-gray-300 dark:border-[#333] bg-gray-50 dark:bg-[#0c0c0c] px-3 py-2 text-xs text-gray-900 dark:text-white outline-none focus:border-primary transition-colors" />
          </div>
          <div class="space-y-1">
            <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">Longitude</label>
            <input v-model="editCustomerData.longitude" type="number" step="any"
              class="w-full rounded-lg border border-gray-300 dark:border-[#333] bg-gray-50 dark:bg-[#0c0c0c] px-3 py-2 text-xs text-gray-900 dark:text-white outline-none focus:border-primary transition-colors" />
          </div>
        </div>
        <div class="space-y-1">
          <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">Relasi Ke</label>
          <WSelect v-model="editRelType" :options="editRelTypeOptions" option-value="value" option-label="label"
            placeholder="Pilih tipe relasi (opsional)" clearable class="w-full"
            @update:model-value="editRelId = null" />
        </div>
        <div v-if="editRelType" class="space-y-1">
          <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">
            {{ editRelType === 'customer' ? 'Pilih Pelanggan' : `Pilih ${editRelType.toUpperCase()}` }}
          </label>
          <WSelect v-if="editRelType === 'customer'" v-model="editRelId" :options="parentOptions" option-value="id"
            :option-label="(p) => p.user?.name || p.customerCode || 'ID: ' + p.id"
            placeholder="Cari pelanggan..." clearable searchable class="w-full" />
          <WSelect v-else v-model="editRelId" :options="editRelDataOptions" option-value="id"
            :option-label="(o) => o.name" :placeholder="`Cari ${editRelType.toUpperCase()}...`" clearable searchable class="w-full" />
        </div>
        <div class="space-y-1">
          <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">Foto Rumah</label>
          <div class="relative border-2 border-dashed border-gray-300 dark:border-[#333] rounded-lg p-2 text-center cursor-pointer bg-gray-50 dark:bg-[#0c0c0c]" @click="custImgInput?.click()">
            <input ref="custImgInput" type="file" accept=".jpg,.jpeg,.png" class="hidden" @change="onCustImageChange" />
            <img v-if="custImagePreview || editCustomerData.imageHome" :src="custImagePreview || editCustomerData.imageHome"
              class="w-full h-32 object-contain rounded bg-gray-50 dark:bg-[#0c0c0c]" />
            <button v-if="custImagePreview || editCustomerData.imageHome" type="button" @click.stop="removeCustomerImage"
              class="absolute top-1 right-1 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center cursor-pointer border-none text-[10px] z-10">
              <WikuIcon name="x" size="10" />
            </button>
            <div v-else>
              <WikuIcon name="image" size="18" class="text-gray-400 dark:text-[#555] mx-auto" />
              <p class="text-[10px] text-gray-400 mt-1">Upload Foto (maks 5MB)</p>
            </div>
          </div>
        </div>
      </form>
      <template #footer>
        <div class="flex justify-end gap-2">
          <WButton severity="secondary" @click="showEditCustomer = false">Batal</WButton>
          <WButton :loading="savingCustomer" @click="saveCustomer">Simpan</WButton>
        </div>
      </template>
    </WDialog>

    <!-- Dialog Atur Lokasi Pelanggan -->
    <WDialog v-model:visible="showAssignLocationDialog" header="Atur Lokasi Pelanggan" width="max-w-md">
      <div class="space-y-3">
        <div v-if="selectedLocationForAssign" class="bg-primary/10 text-primary rounded-lg p-2.5 text-xs flex items-center gap-1.5">
          <WikuIcon name="map-pin" size="12" />
          <span>Lat: {{ Number(selectedLocationForAssign.lat).toFixed(6) }}, Lng: {{ Number(selectedLocationForAssign.lng).toFixed(6) }}</span>
        </div>
        <div v-else class="bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-lg p-2.5 text-xs">
          Lokasi belum dipilih — pilih pelanggan lalu atur lokasinya lewat Edit Pelanggan.
        </div>
        <div class="space-y-1">
          <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">Pilih Pelanggan</label>
          <WSelect v-model="selectedCustomerToAssign" :options="customersForAssign" option-value="id"
            :option-label="(p) => `${p.user?.name || '-'} (${p.customerCode})`"
            placeholder="Cari pelanggan..." class="w-full" />
        </div>
      </div>
      <template #footer>
        <div class="flex justify-end gap-2">
          <WButton severity="secondary" @click="showAssignLocationDialog = false">Batal</WButton>
          <WButton :loading="loadingAssign" :disabled="!selectedCustomerToAssign || !selectedLocationForAssign" @click="assignLocationToCustomer">Simpan Lokasi</WButton>
        </div>
      </template>
    </WDialog>

    <!-- Dialog Atur Lokasi Server -->
    <WDialog v-model:visible="showServerLocationDialog" header="Atur Lokasi Server" width="max-w-md">
      <div class="space-y-3">
        <div v-if="pendingServerLocation" class="bg-primary/10 text-primary rounded-lg p-2.5 text-xs flex items-center gap-1.5">
          <WikuIcon name="map-pin" size="12" />
          <span>Lat: {{ Number(pendingServerLocation.lat).toFixed(6) }}, Lng: {{ Number(pendingServerLocation.lng).toFixed(6) }}</span>
        </div>
        <p class="text-[11px] text-gray-500 dark:text-[#878787]">Titik lokasi pada peta akan disimpan ke server yang dipilih.</p>
        <div class="space-y-1">
          <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">Pilih Server</label>
          <WSelect v-model="selectedServerToLocate" :options="serverLocationOptions" option-value="id"
            :option-label="(s) => s.name || s.host || `Server #${s.id}`"
            placeholder="Cari server..." class="w-full" />
        </div>
      </div>
      <template #footer>
        <div class="flex justify-end gap-2">
          <WButton severity="secondary" @click="showServerLocationDialog = false">Batal</WButton>
          <WButton :loading="savingServerLocation" :disabled="!selectedServerToLocate || !pendingServerLocation" @click="saveServerLocation">Simpan Lokasi</WButton>
        </div>
      </template>
    </WDialog>
  </div>
</template>
