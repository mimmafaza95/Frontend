<script setup>
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue'
import dayjs from 'dayjs'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import ApiService from '@/service/ApiService'
import WikuIcon from '@/components/WikuIcon.vue'
import { useMitraStore } from '@/store/modules/mitra'
import { formatCurrency } from '@/service/Helper'

const props = defineProps({ memberId: [String, Number], memberName: String, scope: { type: String, default: 'customer' } })
const emit = defineEmits(['close', 'edit'])

const mitraStore = useMitraStore()
const isMitra = computed(() => props.scope === 'mitra')

const loading = ref(true)
const detail = ref(null)
const tabIdx = ref(0)
const previewImage = ref('')

const tabs = ['Info', 'Dokumen', 'Lokasi', 'Transaksi']

const stats = computed(() => mitraStore.stats || {})

const tx = ref({ loading: false, loaded: false, rows: [], count: 0, page: 1, pageSize: 10, search: '' })

async function fetchTransactions() {
  tx.value.loading = true
  const url = isMitra.value
    ? `isp/mitra/payments/${props.memberId}`
    : `isp/history_payment/list_by_member/${props.memberId}`
  try {
    const res = await ApiService.query(url, {
      params: { page: tx.value.page, pageSize: tx.value.pageSize, search: tx.value.search },
    })
    if (res.data?.success) {
      tx.value.rows = res.data.data.rows || []
      tx.value.count = res.data.data.count || 0
    }
  } catch {}
  tx.value.loading = false
  tx.value.loaded = true
}

let txSearchTimer = null
function onTxSearch() {
  clearTimeout(txSearchTimer)
  txSearchTimer = setTimeout(() => { tx.value.page = 1; fetchTransactions() }, 400)
}

const txTotalPages = computed(() => Math.max(1, Math.ceil(tx.value.count / tx.value.pageSize)))
function txGoPage(p) {
  if (p < 1 || p > txTotalPages.value || p === tx.value.page) return
  tx.value.page = p
  fetchTransactions()
}

const txStatus = (s) => ({
  PENDING: { text: 'Pending', cls: 'text-gray-600 bg-gray-100 border-gray-200 dark:bg-transparent dark:text-zinc-400 dark:border-zinc-700' },
  SUCCESS: { text: 'Berhasil', cls: 'text-green-700 bg-green-100 border-green-200 dark:bg-green-500/10 dark:text-green-400 dark:border-green-700' },
  CANCEL: { text: 'Dibatalkan', cls: 'text-amber-700 bg-amber-100 border-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-700' },
  FAILED: { text: 'Gagal', cls: 'text-red-700 bg-red-100 border-red-200 dark:bg-red-500/10 dark:text-red-400 dark:border-red-700' },
  PARTIAL: { text: 'Partial', cls: 'text-amber-700 bg-amber-100 border-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-700' },
}[s] || { text: s || '-', cls: 'text-gray-600 bg-gray-100 border-gray-200' })

const fmtDateTime = (v) => {
  if (!v) return '-'
  const d = new Date(v)
  if (isNaN(d.getTime())) return '-'
  return d.toLocaleString('id-ID', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

const IMAGE_TYPES = ['jpg', 'jpeg', 'png', 'image', 'webp']
const docs = computed(() => isMitra.value
  ? (detail.value?.attachments || [])
  : (detail.value?.member_attachments || []))
const imageDocs = computed(() =>
  docs.value.filter(a => IMAGE_TYPES.includes(String(a.previewDocumentType || '').toLowerCase()))
)
const fileDocs = computed(() =>
  docs.value.filter(a => !IMAGE_TYPES.includes(String(a.previewDocumentType || '').toLowerCase()))
)
const hasLatLng = computed(() => detail.value?.latitude && detail.value?.longitude)
const mapsLink = computed(() =>
  hasLatLng.value ? `https://www.google.com/maps?q=${detail.value.latitude},${detail.value.longitude}` : ''
)

function openImage(src) {
  if (src) previewImage.value = src
}

let mapInstance = null
function initLocationMap() {
  const el = document.getElementById('detailLocMap')
  if (!el || !hasLatLng.value) return
  if (mapInstance) { mapInstance.remove(); mapInstance = null }
  const lat = Number(detail.value.latitude)
  const lng = Number(detail.value.longitude)
  mapInstance = L.map('detailLocMap', { zoomControl: true, attributionControl: false }).setView([lat, lng], 16)
  L.tileLayer('https://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', { subdomains: ['mt0', 'mt1', 'mt2', 'mt3'], maxZoom: 22 }).addTo(mapInstance)
  L.marker([lat, lng]).addTo(mapInstance)
  setTimeout(() => mapInstance && mapInstance.invalidateSize(), 250)
}

watch(tabIdx, (i) => {
  if (i === 2) nextTick(() => initLocationMap())
  if (i === 3 && !tx.value.loaded && !tx.value.loading) fetchTransactions()
})
onUnmounted(() => { if (mapInstance) { mapInstance.remove(); mapInstance = null } })

onMounted(async () => {
  if (isMitra.value) {
    await Promise.all([mitraStore.fetchDetail(props.memberId), mitraStore.fetchStats(props.memberId)])
    detail.value = mitraStore.detail
  } else {
    try {
      const res = await ApiService.get('isp/customer/detail', props.memberId)
      if (res.data?.success) detail.value = res.data.data
    } catch {}
  }
  loading.value = false
})

const status = computed(() => {
  const d = detail.value
  if (!d) return { text: '-', cls: '' }
  if (isMitra.value) {
    if (Number(d.status) === 0) return { text: 'SUSPEND', cls: 'text-gray-500 border-gray-300 bg-gray-100 dark:bg-transparent dark:text-zinc-400 dark:border-zinc-700' }
    if (d.isolir) return { text: 'ISOLIR', cls: 'text-red-600 border-red-300 bg-red-50 dark:text-red-400 dark:border-red-800 dark:bg-red-500/10' }
    return { text: 'AKTIF', cls: 'text-green-700 border-green-300 bg-green-100 dark:text-green-400 dark:border-green-700 dark:bg-green-500/10' }
  }
  if (d.status === 0) return { text: 'DISABLE', cls: 'text-gray-500 border-gray-300 bg-gray-100 dark:bg-transparent dark:text-zinc-400 dark:border-zinc-700' }
  if (d.isolir) return { text: 'ISOLIR', cls: 'text-red-600 border-red-300 bg-red-50 dark:text-red-400 dark:border-red-800 dark:bg-red-500/10' }
  if (!d.isConnected) return { text: 'OFFLINE', cls: 'text-gray-500 border-gray-300 bg-gray-100 dark:bg-transparent dark:text-zinc-400 dark:border-zinc-700' }
  return { text: 'ONLINE', cls: 'text-green-700 border-green-300 bg-green-100 dark:text-green-400 dark:border-green-700 dark:bg-green-500/10' }
})

const headerName = computed(() => detail.value?.user?.name || detail.value?.name || props.memberName || '-')
const headerSub = computed(() => detail.value?.customerCode || detail.value?.vendorCode || '-')
const headerAvatar = computed(() => detail.value?.user?.imageProfile || detail.value?.vendorLogo || '')

function dateFromBilling(extraDays) {
  const d = detail.value
  if (!d) return '-'
  const billing = Number(d.billingDate) || 1
  const base = dayjs().startOf('month')
  const clamped = Math.min(billing, base.daysInMonth())
  return base.date(clamped).add(extraDays, 'day').format('DD MMM YYYY')
}

const dueDate = computed(() => dateFromBilling(Number(detail.value?.dueDateInterval) || 0))
const suspendDate = computed(() =>
  dateFromBilling((Number(detail.value?.dueDateInterval) || 0) + (Number(detail.value?.isolirInterval) || 0))
)

const customerTypeLabel = (v) => ({
  perorangan: 'Perorangan', personal: 'Perorangan',
  bisnis: 'Bisnis', business: 'Bisnis',
  korporat: 'Korporat', corporate: 'Korporat',
  pemerintah: 'Pemerintah', government: 'Pemerintah',
}[v] || val(v))

const fmtPrice = (v) => v != null ? 'Rp ' + Number(v).toLocaleString('id-ID') : '-'
const fmtDate = (v) => {
  if (!v || v === '0000-00-00') return '-'
  const d = new Date(v)
  if (isNaN(d.getTime())) return v
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
}
const val = (v) => (v === null || v === undefined || v === '') ? '-' : v
</script>

<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-[9995] flex items-center justify-center p-3 sm:p-4">
      <div class="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      <div class="relative bg-white dark:bg-[#1a1a1a] border border-gray-200 dark:border-[#262626] rounded-xl shadow-xl w-full max-h-[calc(100dvh-1.5rem)] sm:max-h-[92vh] flex flex-col" :class="isMitra ? 'max-w-4xl' : 'max-w-2xl'">

        <div class="flex items-center justify-between px-5 py-3 border-b border-gray-200 dark:border-[#262626] shrink-0">
          <h3 class="text-sm font-bold text-gray-800 dark:text-zinc-200">{{ isMitra ? 'Detail Mitra' : 'Detail Pelanggan' }}</h3>
          <button @click="emit('close')" class="text-gray-400 hover:text-gray-600 dark:hover:text-zinc-300 cursor-pointer"><WikuIcon name="x" size="16" /></button>
        </div>

        <div v-if="loading" class="flex-1 flex items-center justify-center py-16 text-xs text-gray-400">
          Memuat...
        </div>

        <template v-else-if="detail">
          <div class="px-5 py-4 border-b border-gray-200 dark:border-[#262626] flex items-center gap-3 shrink-0">
            <div class="w-12 h-12 rounded-full overflow-hidden bg-primary/10 flex items-center justify-center shrink-0">
              <img v-if="headerAvatar" :src="headerAvatar" class="w-full h-full object-cover" />
              <span v-else class="text-lg font-bold text-primary">{{ (headerName || '?').charAt(0).toUpperCase() }}</span>
            </div>
            <div class="min-w-0 flex-1">
              <p class="text-sm font-bold text-gray-800 dark:text-zinc-200 truncate">{{ headerName }}</p>
              <p class="text-[11px] text-gray-400 truncate font-mono">{{ headerSub }}</p>
            </div>
            <span class="inline-flex items-center px-2 py-0.5 border rounded text-[9px] font-bold shrink-0" :class="status.cls">{{ status.text }}</span>
          </div>

          <div v-if="isMitra" class="px-5 py-3 border-b border-gray-200 dark:border-[#262626] grid grid-cols-2 sm:grid-cols-4 gap-2 shrink-0">
            <div class="bg-gray-50 dark:bg-slate-800/50 rounded-lg border border-gray-100 dark:border-slate-700 p-2">
              <p class="text-[9px] text-gray-400 uppercase font-bold">Total Pelanggan</p>
              <p class="text-base font-bold text-gray-800 dark:text-zinc-200 leading-none mt-1">{{ stats.memberCount || 0 }}</p>
            </div>
            <div class="bg-gray-50 dark:bg-slate-800/50 rounded-lg border border-gray-100 dark:border-slate-700 p-2">
              <p class="text-[9px] text-gray-400 uppercase font-bold">Aktif</p>
              <p class="text-base font-bold text-green-600 dark:text-green-400 leading-none mt-1">{{ stats.activeCount || 0 }}</p>
            </div>
            <div class="bg-gray-50 dark:bg-slate-800/50 rounded-lg border border-gray-100 dark:border-slate-700 p-2">
              <p class="text-[9px] text-gray-400 uppercase font-bold">Isolir</p>
              <p class="text-base font-bold text-red-600 dark:text-red-400 leading-none mt-1">{{ stats.isolirCount || 0 }}</p>
            </div>
            <div class="bg-gray-50 dark:bg-slate-800/50 rounded-lg border border-gray-100 dark:border-slate-700 p-2">
              <p class="text-[9px] text-gray-400 uppercase font-bold">Pendapatan Bulan Ini</p>
              <p class="text-[13px] font-bold text-gray-800 dark:text-zinc-200 leading-none mt-1 truncate">{{ formatCurrency(stats.monthlyRevenue || 0) }}</p>
            </div>
          </div>

          <div class="flex items-center gap-0.5 px-3 sm:px-5 pt-3 pb-0 border-b border-gray-200 dark:border-[#262626] overflow-x-auto no-scrollbar shrink-0">
            <button v-for="(t, i) in tabs" :key="i" @click="tabIdx = i"
              class="shrink-0 whitespace-nowrap px-3 py-1.5 text-[11px] font-medium rounded-t-lg transition-colors cursor-pointer border-0 bg-transparent"
              :class="tabIdx === i ? 'bg-white dark:bg-slate-800 text-primary border border-b-0 border-gray-200 dark:border-slate-700 -mb-px' : 'text-gray-400 hover:text-gray-600'">
              {{ t }}
            </button>
          </div>

          <div class="flex-1 overflow-y-auto p-5">
            <div v-if="isMitra && tabIdx === 0" class="grid grid-cols-2 gap-x-4 gap-y-3 text-[11px]">
              <div><p class="text-gray-400 uppercase text-[9px] font-bold">Nama Pelanggan</p><p class="text-gray-700 dark:text-zinc-300">{{ val(detail.name) }}</p></div>
              <div><p class="text-gray-400 uppercase text-[9px] font-bold">Kode Mitra</p><p class="text-gray-700 dark:text-zinc-300 font-mono">{{ val(detail.vendorCode) }}</p></div>
              <div><p class="text-gray-400 uppercase text-[9px] font-bold">Email</p><p class="text-gray-700 dark:text-zinc-300 truncate">{{ val(detail.email) }}</p></div>
              <div><p class="text-gray-400 uppercase text-[9px] font-bold">No. WhatsApp</p><p class="text-gray-700 dark:text-zinc-300">{{ val(detail.whatsappNo) }}</p></div>
              <div><p class="text-gray-400 uppercase text-[9px] font-bold">Zona Waktu</p><p class="text-gray-700 dark:text-zinc-300">{{ val(detail.timeZone) }}</p></div>
              <div><p class="text-gray-400 uppercase text-[9px] font-bold">Total Pelanggan</p><p class="text-gray-700 dark:text-zinc-300">{{ stats.memberCount || 0 }}</p></div>
              <div><p class="text-gray-400 uppercase text-[9px] font-bold">Pelanggan Aktif</p><p class="text-gray-700 dark:text-zinc-300">{{ stats.activeCount || 0 }}</p></div>
              <div><p class="text-gray-400 uppercase text-[9px] font-bold">Isolir</p><p class="text-gray-700 dark:text-zinc-300">{{ stats.isolirCount || 0 }}</p></div>
              <div><p class="text-gray-400 uppercase text-[9px] font-bold">Pendapatan Bulan Ini</p><p class="text-gray-700 dark:text-zinc-300">{{ formatCurrency(stats.monthlyRevenue || 0) }}</p></div>
              <div><p class="text-gray-400 uppercase text-[9px] font-bold">Total Pendapatan</p><p class="text-gray-700 dark:text-zinc-300">{{ formatCurrency(stats.totalRevenue || 0) }}</p></div>
              <div><p class="text-gray-400 uppercase text-[9px] font-bold">Dibuat Pada</p><p class="text-gray-700 dark:text-zinc-300">{{ fmtDate(detail.createdAt) }}</p></div>
              <div class="col-span-2"><p class="text-gray-400 uppercase text-[9px] font-bold">Alamat</p><p class="text-gray-700 dark:text-zinc-300">{{ val(detail.address) }}</p></div>
            </div>

            <div v-else-if="!isMitra && tabIdx === 0" class="grid grid-cols-2 gap-x-4 gap-y-3 text-[11px]">
              <div><p class="text-gray-400 uppercase text-[9px] font-bold">No. WhatsApp</p><p class="text-gray-700 dark:text-zinc-300">{{ val(detail.whatsappNo) }}</p></div>
              <div><p class="text-gray-400 uppercase text-[9px] font-bold">Email</p><p class="text-gray-700 dark:text-zinc-300 truncate">{{ val(detail.user?.email) }}</p></div>
              <div><p class="text-gray-400 uppercase text-[9px] font-bold">NIK</p><p class="text-gray-700 dark:text-zinc-300">{{ val(detail.nik) }}</p></div>
              <div><p class="text-gray-400 uppercase text-[9px] font-bold">Tipe Servis</p><p class="text-gray-700 dark:text-zinc-300 capitalize">{{ val(detail.memberType) }}</p></div>
              <div><p class="text-gray-400 uppercase text-[9px] font-bold">Paket</p><p class="text-gray-700 dark:text-zinc-300">{{ val(detail.vendor_package?.name) }}</p></div>
              <div><p class="text-gray-400 uppercase text-[9px] font-bold">Harga</p><p class="text-gray-700 dark:text-zinc-300">{{ fmtPrice(detail.price) }}</p></div>
              <div><p class="text-gray-400 uppercase text-[9px] font-bold">Username</p><p class="text-gray-700 dark:text-zinc-300 font-mono">{{ val(detail.username) }}</p></div>
              <div v-if="detail.memberType !== 'static'"><p class="text-gray-400 uppercase text-[9px] font-bold">Password</p><p class="text-gray-700 dark:text-zinc-300 font-mono">{{ val(detail.password) }}</p></div>
              <div><p class="text-gray-400 uppercase text-[9px] font-bold">Profile</p><p class="text-gray-700 dark:text-zinc-300">{{ val(detail.profile) }}</p></div>
              <div><p class="text-gray-400 uppercase text-[9px] font-bold">Tipe Pelanggan</p><p class="text-gray-700 dark:text-zinc-300">{{ customerTypeLabel(detail.customerType) }}</p></div>
              <div><p class="text-gray-400 uppercase text-[9px] font-bold">Tanggal Daftar</p><p class="text-gray-700 dark:text-zinc-300">{{ fmtDate(detail.registeredDate) }}</p></div>
              <div><p class="text-gray-400 uppercase text-[9px] font-bold">Tanggal Instalasi</p><p class="text-gray-700 dark:text-zinc-300">{{ fmtDate(detail.installationDate) }}</p></div>
              <div><p class="text-gray-400 uppercase text-[9px] font-bold">Tgl Penagihan</p><p class="text-gray-700 dark:text-zinc-300">{{ val(detail.billingDate) }}</p></div>
              <div><p class="text-gray-400 uppercase text-[9px] font-bold">Tipe Penagihan</p><p class="text-gray-700 dark:text-zinc-300">{{ detail.billingType === 'fixed' ? 'Siklus Tetap' : 'Masa Aktif' }}</p></div>
              <div><p class="text-gray-400 uppercase text-[9px] font-bold">Jatuh Tempo</p><p class="text-gray-700 dark:text-zinc-300">{{ dueDate }} <span class="text-gray-400">(H+{{ val(detail.dueDateInterval) }})</span></p></div>
              <div><p class="text-gray-400 uppercase text-[9px] font-bold">Isolir</p><p class="text-gray-700 dark:text-zinc-300">{{ suspendDate }} <span class="text-gray-400">(H+{{ val(detail.isolirInterval) }})</span></p></div>
              <div><p class="text-gray-400 uppercase text-[9px] font-bold">Dibuat Pada</p><p class="text-gray-700 dark:text-zinc-300">{{ fmtDate(detail.createdAt) }}</p></div>
              <div><p class="text-gray-400 uppercase text-[9px] font-bold">Wilayah</p><p class="text-gray-700 dark:text-zinc-300">{{ val(detail.vendorRegion?.name) }}</p></div>
              <div><p class="text-gray-400 uppercase text-[9px] font-bold">Lokasi Server</p><p class="text-gray-700 dark:text-zinc-300">{{ val(detail.routerName) }}</p></div>
              <div><p class="text-gray-400 uppercase text-[9px] font-bold">Sales Referal</p><p class="text-gray-700 dark:text-zinc-300">{{ val(detail.sales?.name) }}</p></div>
              <div><p class="text-gray-400 uppercase text-[9px] font-bold">Biaya Pasang</p><p class="text-gray-700 dark:text-zinc-300">{{ fmtPrice(detail.installationFee) }}</p></div>
              <div><p class="text-gray-400 uppercase text-[9px] font-bold">User Radius</p><p class="text-gray-700 dark:text-zinc-300">{{ detail.useRadius ? 'Ya' : 'Tidak' }}</p></div>
              <div class="col-span-2"><p class="text-gray-400 uppercase text-[9px] font-bold">Alamat</p><p class="text-gray-700 dark:text-zinc-300">{{ val(detail.address) }}</p></div>
            </div>

            <div v-else-if="tabIdx === 1" class="space-y-4">
              <div v-if="detail.imageHome" class="bg-white dark:bg-slate-800/50 rounded-lg p-3 border border-gray-100 dark:border-slate-700">
                <div class="flex items-center gap-2 mb-2">
                  <div class="w-7 h-7 bg-blue-100 dark:bg-blue-500/10 rounded-lg flex items-center justify-center shrink-0"><WikuIcon name="home" size="14" class="text-blue-500" /></div>
                  <div><p class="text-[11px] font-semibold text-gray-800 dark:text-zinc-200 leading-tight">Foto Rumah</p><p class="text-[9px] text-gray-400">Dokumentasi lokasi</p></div>
                </div>
                <div class="relative h-40 sm:h-48 rounded-lg overflow-hidden cursor-pointer group bg-gray-50 dark:bg-slate-800" @click="openImage(detail.imageHome)">
                  <img :src="detail.imageHome" class="w-full h-full object-cover" />
                  <div class="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center"><WikuIcon name="zoom-in" size="22" class="text-white opacity-0 group-hover:opacity-100 transition-opacity" /></div>
                </div>
                <span class="inline-flex items-center gap-1 mt-2 px-2 py-0.5 bg-blue-50 dark:bg-blue-500/10 rounded-full text-[9px] text-blue-600 font-medium"><WikuIcon name="badge-check" size="11" /> Foto Utama</span>
              </div>

              <div v-if="imageDocs.length" class="bg-white dark:bg-slate-800/50 rounded-lg p-3 border border-gray-100 dark:border-slate-700">
                <div class="flex items-center gap-2 mb-2">
                  <div class="w-7 h-7 bg-indigo-100 dark:bg-indigo-500/10 rounded-lg flex items-center justify-center shrink-0"><WikuIcon name="images" size="14" class="text-indigo-500" /></div>
                  <div><p class="text-[11px] font-semibold text-gray-800 dark:text-zinc-200 leading-tight">Galeri Dokumen</p><p class="text-[9px] text-gray-400">{{ imageDocs.length }} foto</p></div>
                </div>
                <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <div v-for="(a, i) in imageDocs" :key="i" class="rounded-lg overflow-hidden bg-gray-50 dark:bg-slate-800 border border-gray-100 dark:border-slate-700">
                    <div class="relative h-24 sm:h-28 cursor-pointer group" @click="openImage(a.imagePath || a.previewPath)">
                      <img :src="a.imagePath || a.previewPath" class="w-full h-full object-cover" />
                      <div class="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center"><WikuIcon name="zoom-in" size="18" class="text-white opacity-0 group-hover:opacity-100 transition-opacity" /></div>
                    </div>
                    <div class="p-1.5"><p class="text-[9px] font-medium text-gray-600 dark:text-zinc-300 truncate">{{ a.fileName }}</p><span class="text-[9px] text-gray-400">{{ a.fileSize }}</span></div>
                  </div>
                </div>
              </div>

              <div v-if="fileDocs.length" class="bg-white dark:bg-slate-800/50 rounded-lg p-3 border border-gray-100 dark:border-slate-700">
                <div class="flex items-center gap-2 mb-2">
                  <div class="w-7 h-7 bg-green-100 dark:bg-green-500/10 rounded-lg flex items-center justify-center shrink-0"><WikuIcon name="file-text" size="14" class="text-green-500" /></div>
                  <div><p class="text-[11px] font-semibold text-gray-800 dark:text-zinc-200 leading-tight">Berkas Dokumen</p><p class="text-[9px] text-gray-400">{{ fileDocs.length }} file</p></div>
                </div>
                <div class="flex flex-col gap-2">
                  <div v-for="(a, i) in fileDocs" :key="i" class="flex items-center gap-3 p-2 bg-gray-50 dark:bg-slate-800 border border-gray-100 dark:border-slate-700 rounded-lg">
                    <div class="w-9 h-9 rounded-lg bg-green-50 dark:bg-green-500/10 flex items-center justify-center shrink-0"><WikuIcon name="file-text" size="16" class="text-green-500" /></div>
                    <div class="flex-1 min-w-0">
                      <p class="text-[11px] font-medium text-gray-700 dark:text-zinc-200 truncate">{{ a.fileName }}</p>
                      <div class="flex items-center gap-1 text-[9px] text-gray-400"><span class="px-1 py-0.5 bg-gray-200 dark:bg-slate-700 rounded font-medium uppercase">{{ a.previewDocumentType }}</span><span>•</span><span>{{ a.fileSize }}</span></div>
                    </div>
                    <a :href="a.imagePath || a.previewPath" :download="a.fileName" target="_blank" class="w-8 h-8 bg-primary hover:bg-primary-hover rounded-lg flex items-center justify-center text-white shrink-0 cursor-pointer"><WikuIcon name="download" size="14" /></a>
                  </div>
                </div>
              </div>

              <div v-if="!detail.imageHome && !docs.length" class="py-10 text-center">
                <div class="w-14 h-14 bg-amber-100 dark:bg-amber-500/10 rounded-full flex items-center justify-center mx-auto mb-3"><WikuIcon name="inbox" size="24" class="text-amber-500" /></div>
                <p class="text-sm font-semibold text-gray-800 dark:text-zinc-200">Tidak Ada Dokumen</p>
                <p class="text-[11px] text-gray-500 max-w-xs mx-auto">Belum ada dokumen yang ditambahkan untuk pelanggan ini.</p>
              </div>
            </div>

            <div v-else-if="tabIdx === 2">
              <div v-if="!hasLatLng" class="py-10 text-center">
                <div class="w-14 h-14 bg-indigo-100 dark:bg-indigo-500/10 rounded-full flex items-center justify-center mx-auto mb-3"><WikuIcon name="map-pin" size="24" class="text-indigo-500" /></div>
                <p class="text-sm font-semibold text-gray-800 dark:text-zinc-200">Lokasi Belum Ditentukan</p>
                <p class="text-[11px] text-gray-500 max-w-xs mx-auto">Titik lokasi rumah pelanggan belum diatur. Silakan atur melalui menu edit pelanggan.</p>
              </div>
              <div v-else class="space-y-3">
                <div class="flex items-center gap-2">
                  <div class="w-8 h-8 bg-indigo-100 dark:bg-indigo-500/10 rounded-lg flex items-center justify-center shrink-0"><WikuIcon name="map-pin" size="16" class="text-indigo-500" /></div>
                  <div class="min-w-0"><p class="text-[11px] font-semibold text-gray-800 dark:text-zinc-200 leading-tight">Lokasi Rumah Pelanggan</p><p class="text-[9px] text-gray-400 truncate font-mono">{{ detail.latitude }}, {{ detail.longitude }}</p></div>
                </div>
                <div id="detailLocMap" class="w-full h-64 sm:h-80 rounded-lg overflow-hidden border border-gray-200 dark:border-slate-700 z-0"></div>
                <a :href="mapsLink" target="_blank" class="flex items-center justify-center gap-2 w-full py-2 bg-primary hover:bg-primary-hover text-white text-[11px] font-bold rounded-lg cursor-pointer"><WikuIcon name="navigation" size="14" /> BUKA DI GOOGLE MAPS</a>
              </div>
            </div>

            <div v-else class="space-y-3">
              <div class="flex items-center gap-2">
                <div class="relative flex-1 min-w-0">
                  <WikuIcon name="search" size="14" class="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input v-model="tx.search" @input="onTxSearch" :placeholder="isMitra ? 'Cari invoice / pelanggan / metode...' : 'Cari invoice / metode / jumlah...'"
                    class="w-full pl-8 pr-3 py-1.5 text-[11px] rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-700 dark:text-zinc-200 outline-none focus:border-primary" />
                </div>
              </div>

              <div v-if="tx.loading" class="py-10 text-center text-[11px] text-gray-400">Memuat...</div>

              <div v-else-if="!tx.rows.length" class="py-10 text-center">
                <div class="w-14 h-14 bg-gray-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-3"><WikuIcon name="receipt" size="24" class="text-gray-400" /></div>
                <p class="text-sm font-semibold text-gray-800 dark:text-zinc-200">Belum Ada Riwayat</p>
                <p class="text-[11px] text-gray-500">Belum ada transaksi untuk pelanggan ini.</p>
              </div>

              <div v-else class="border border-gray-200 dark:border-[#262626] rounded-lg overflow-hidden">
                <div v-for="t in tx.rows" :key="t.id" class="p-3 border-b border-gray-100 dark:border-[#262626] last:border-b-0 bg-white dark:bg-slate-800/50">
                  <div class="flex items-start justify-between gap-2">
                    <div class="min-w-0">
                      <p class="text-[11px] font-semibold text-primary truncate">{{ t.invoiceId }}</p>
                      <p class="text-[10px] text-gray-500 dark:text-zinc-400">{{ (isMitra && t.member?.user?.name) ? t.member.user.name + ' · ' : '' }}{{ t.lasmMonthYearView ? `${t.lasmMonthYearView} - ${t.monthYearView}` : t.monthYearView }}</p>
                    </div>
                    <span class="shrink-0 px-2 py-0.5 border rounded text-[9px] font-bold" :class="txStatus(t.status).cls">{{ txStatus(t.status).text }}</span>
                  </div>
                  <div class="mt-2 flex items-end justify-between gap-2">
                    <div>
                      <p class="text-[9px] text-gray-400 uppercase font-bold">Jumlah</p>
                      <p class="text-[12px] font-bold text-gray-800 dark:text-zinc-200">{{ fmtPrice(t.totalAmount || t.amount) }}</p>
                    </div>
                    <div class="text-right">
                      <p class="text-[9px] text-gray-400 uppercase font-bold">Tgl Pembayaran</p>
                      <p class="text-[10px] text-gray-600 dark:text-zinc-300">{{ ['SUCCESS', 'PARTIAL'].includes(t.status) ? fmtDateTime(t.approveDate || t.updatedAt) : '-' }}</p>
                    </div>
                  </div>
                </div>

                <div class="flex items-center justify-between px-4 py-2 border-t border-gray-200 dark:border-[#262626] text-[11px] text-gray-500 dark:text-[#878787]">
                  <span>{{ tx.count }} transaksi</span>
                  <div class="flex items-center gap-1">
                    <button @click="txGoPage(tx.page - 1)" :disabled="tx.page === 1" class="px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-[#222] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer border-0 bg-transparent">&lsaquo;</button>
                    <button v-for="p in txTotalPages" :key="p" @click="txGoPage(p)" :class="['px-2 py-1 rounded min-w-[24px] text-center cursor-pointer border-0', p === tx.page ? 'bg-primary text-white' : 'bg-transparent text-gray-500 dark:text-[#878787] hover:bg-gray-100 dark:hover:bg-[#222]']">{{ p }}</button>
                    <button @click="txGoPage(tx.page + 1)" :disabled="tx.page === txTotalPages" class="px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-[#222] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer border-0 bg-transparent">&rsaquo;</button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="flex justify-end gap-2 px-5 py-3 border-t border-gray-200 dark:border-[#262626] shrink-0">
            <button @click="emit('close')" class="px-4 py-2 text-[11px] font-medium text-gray-600 dark:text-gray-400 bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded-lg hover:bg-gray-200 dark:hover:bg-[#2a2a2a] cursor-pointer">Tutup</button>
            <button @click="emit('edit', detail)" class="px-4 py-2 text-[11px] font-medium text-white bg-primary rounded-lg hover:bg-primary-hover cursor-pointer">Edit</button>
          </div>
        </template>

        <div v-else class="flex-1 flex items-center justify-center py-16 text-xs text-gray-400">
          Data tidak ditemukan
        </div>
      </div>

      <div v-if="previewImage" class="fixed inset-0 z-[60] bg-black/85 flex items-center justify-center p-4" @click="previewImage = ''">
        <button class="absolute top-4 right-4 text-white/80 hover:text-white cursor-pointer" @click.stop="previewImage = ''"><WikuIcon name="x" size="26" /></button>
        <img :src="previewImage" class="max-w-full max-h-full object-contain rounded-lg" @click.stop />
      </div>
    </div>
  </Teleport>
</template>
