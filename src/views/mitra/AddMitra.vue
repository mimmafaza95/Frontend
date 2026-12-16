<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import ApiService from '@/service/ApiService'
import { useToastStore } from '@/stores/toast'
import { useMikrotikStore } from '@/store/modules/mikrotik'
import { usePackageStore } from '@/store/modules/package'
import { useRegionStore } from '@/store/modules/region'
import AppIcon from '@/components/AppIcon.vue'
import TabBilling from '../customer/components/TabBilling.vue'
import TabTax from '../customer/components/TabTax.vue'
import DocumentForm from '../customer/components/DocumentForm.vue'

const props = defineProps({ initialData: { type: Object, default: null } })
const emit = defineEmits(['close', 'saved'])
const toast = useToastStore()
const mikrotikStore = useMikrotikStore()
const packageStore = usePackageStore()
const regionStore = useRegionStore()

const tabIdx = ref(0)
const loading = ref(false)
const showPass = ref(false)
const showAccountPass = ref(false)
const errors = ref({})

const accountList = ref([])
const loadingAccounts = ref(false)
const acctSearch = ref('')
const acctOpen = ref(false)
const acctInput = ref(null)

const coaList = ref([])
const coaAssetList = computed(() => (coaList.value || []).filter(a => a.accountType === 'Aset'))
const odpList = ref([])

const routerList = computed(() => mikrotikStore.list)
const packageList = computed(() => packageStore.list)
const regionList = computed(() => regionStore.list)

const filteredPackages = computed(() => {
  const list = packageList.value || []
  if (!form.value.memberType) return list
  return list.filter(p => !p.packageType || p.packageType === form.value.memberType || p.packageType === 'all')
})

const filteredAccountList = computed(() => {
  if (!acctSearch.value) return accountList.value
  const q = acctSearch.value.toLowerCase()
  return accountList.value.filter(a => (a.name || a.user || a.address || '').toLowerCase().includes(q))
})

const form = ref({
  name: '', email: '', whatsappNo: '', password: '', address: '', status: 1,
  mikrotikId: '', memberType: 'ppoe', vendorPackageId: '', price: '',
  username: '', accountPassword: '', profile: '', account: null, isNewUser: true,
  vendorRegionId: '', autoSuspend: false, useRadius: false,
  useIspMikrotik: false, ispMikrotikIds: [],
  vendorOdpId: '', odpPort: '',
  billingDate: 15, billingType: 'fixed', dueDateInterval: 5, isolirInterval: 3,
  createInvoice: true, uniqueCodes: null,
  taxable: false, inclusiveTax: false, taxMasterId: null, discountMasterId: null,
  installationFee: "", coaAccountId: null,
  nik: '', customerType: 'mitra', registeredDate: '', installationDate: '',
  imageHome: '', imageHomeFile: null, documentList: [],
  vendorLogo: '', vendorLogoFile: null,
})

watch(
  () => props.initialData,
  (data) => {
    if (!data) return;
    form.value.name = data.name || "";
    form.value.email = data.email || "";
    form.value.whatsappNo = data.whatsappNo || "";
    form.value.password = data.password || data.accountPassword || "";
    form.value.address = data.address || "";
    form.value.memberType = data.memberType || "ppoe";
    if (data.vendorMikrotikId) form.value.mikrotikId = Number(data.vendorMikrotikId);
  },
  { immediate: true }
)

const tabs = ['Biodata', 'Dokumen', 'Tagihan', 'Pajak & Diskon', 'Instalasi']

onMounted(async () => {
  await Promise.all([
    mikrotikStore.fetchMikrotik(),
    packageStore.fetchList({ pageSize: 100 }),
    regionStore.fetchList(),
  ])
  loadReferenceData()
  document.addEventListener('click', onClickOutside)
})

onUnmounted(() => document.removeEventListener('click', onClickOutside))

async function loadReferenceData() {
  try {
    const resCoa = await ApiService.query('isp/chart_of_account/list', { params: { pageSize: 100 } })
    if (resCoa.data?.success) coaList.value = resCoa.data.data?.rows || []
  } catch {}
  try {
    const resOdp = await ApiService.query('isp/odp/list', { params: { type: 'odp' } })
    if (resOdp.data?.success) odpList.value = resOdp.data.data?.rows || []
  } catch {}
}

watch(() => form.value.memberType, () => {
  form.value.vendorPackageId = ''
  form.value.price = ''
})

watch(() => form.value.vendorPackageId, async (id) => {
  acctSearch.value = ''; acctOpen.value = false; form.value.account = null
  if (!id) { form.value.price = ''; accountList.value = []; return }
  const pkg = packageList.value.find(p => p.id === id)
  if (pkg?.price) form.value.price = pkg.price
  if (!form.value.isNewUser && pkg?.mapping_profiles?.length) {
    const mp = pkg.mapping_profiles[0]
    loadingAccounts.value = true; accountList.value = []
    try {
      const res = await ApiService.query('isp/mikrotik/list_users', { params: { mikrotikId: mp.vendorMikrotikId, type: form.value.memberType } })
      if (res.data.success) accountList.value = res.data.data || []
    } catch {}
    loadingAccounts.value = false
  }
})

function selectAccount(a) {
  form.value.account = a
  form.value.username = a.name || a.user || ''
  form.value.accountPassword = a.password || ''
  acctSearch.value = a.name || a.user || a.address || ''
  acctOpen.value = false
}

function onClickOutside(e) {
  if (acctInput.value && !acctInput.value.parentElement?.contains(e.target)) acctOpen.value = false
}

function updateBilling(d) { Object.assign(form.value, d) }
function updateTax(d) {
  form.value.taxable = d.taxable
  form.value.inclusiveTax = d.inclusiveTax
  form.value.taxMasterId = d.taxMasterId
  form.value.discountMasterId = d.discountMasterId
}
function updateDocs(d) {
  form.value.imageHomeFile = d.file instanceof Blob ? d.file : null
  form.value.documentList = d.documentList || []
  form.value.nik = d.nik
  form.value.registeredDate = d.registeredDate
  form.value.installationDate = d.installationDate
  form.value.customerType = d.customerType
}

function onLogoFile(e) {
  const file = e.target.files?.[0]
  if (!file) return
  form.value.vendorLogoFile = file
  form.value.vendorLogo = URL.createObjectURL(file)
}

function toggleIspMikrotik(id) {
  const ids = form.value.ispMikrotikIds
  const idx = ids.findIndex((v) => v === id)
  if (idx >= 0) ids.splice(idx, 1)
  else ids.push(id)
}

watch(() => form.value.useIspMikrotik, (checked) => {
  if (!checked) form.value.ispMikrotikIds = []
})

function formatDateToISO(val) {
  if (!val || val === '0000-00-00' || val === 'Invalid Date') return ''
  try {
    const d = new Date(val)
    if (isNaN(d.getTime())) return val
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  } catch { return val }
}

function resolveAccount() {
  let username = form.value.isNewUser ? (form.value.username || '') : (form.value.account?.name || form.value.account?.user || '')
  let password = form.value.isNewUser ? (form.value.accountPassword || '') : (form.value.account?.password ?? '')
  if (form.value.memberType === 'static') password = form.value.accountPassword || '1234'
  let profile = form.value.account?.profile || ''
  if (form.value.isNewUser && form.value.vendorPackageId) {
    const pkg = packageList.value.find(p => p.id === form.value.vendorPackageId)
    const mp = pkg?.mapping_profiles?.find(v => v.vendorMikrotikId == form.value.mikrotikId)
    profile = mp?.profile || ''
  }
  return { username, password, profile }
}

function buildBody() {
  const { username, password, profile } = resolveAccount()
  return {
    name: form.value.name,
    email: form.value.email || '',
    password: form.value.password || '',
    whatsappNo: form.value.whatsappNo,
    address: form.value.address,
    status: Number(form.value.status),
    mikrotikId: form.value.mikrotikId ? Number(form.value.mikrotikId) : null,
    useIspMikrotik: !!form.value.useIspMikrotik,
    ispMikrotikIds: form.value.useIspMikrotik ? form.value.ispMikrotikIds.map(Number) : [],
    memberType: form.value.memberType,
    vendorPackageId: form.value.vendorPackageId ? Number(form.value.vendorPackageId) : null,
    price: Number(form.value.price) || 0,
    username,
    accountPassword: password,
    profile,
    vendorRegionId: form.value.vendorRegionId ? Number(form.value.vendorRegionId) : null,
    isNewUser: !!form.value.isNewUser,
    autoSuspend: !!form.value.autoSuspend,
    useRadius: !!form.value.useRadius,
    vendorOdpId: form.value.vendorOdpId ? Number(form.value.vendorOdpId) : null,
    odpPort: form.value.odpPort !== '' && form.value.odpPort != null ? Number(form.value.odpPort) : null,
    billingDate: Number(form.value.billingDate) || 15,
    billingType: form.value.billingType || 'fixed',
    dueDateInterval: Number(form.value.dueDateInterval) || 5,
    isolirInterval: Number(form.value.isolirInterval) ?? 3,
    createInvoice: !!form.value.createInvoice,
    uniqueCodes: form.value.uniqueCodes != null ? Number(form.value.uniqueCodes) : null,
    taxable: !!form.value.taxable,
    inclusiveTax: !!form.value.inclusiveTax,
    taxMasterId: form.value.taxable ? (form.value.taxMasterId || null) : null,
    discountMasterId: form.value.discountMasterId || null,
    installationFee: Number(form.value.installationFee) || 0,
    coaAccountId: form.value.coaAccountId ? Number(form.value.coaAccountId) : null,
    nik: form.value.nik || '',
    customerType: form.value.customerType || 'mitra',
    registeredDate: formatDateToISO(form.value.registeredDate),
    installationDate: formatDateToISO(form.value.installationDate),
    imageHome: typeof form.value.imageHome === 'string' && form.value.imageHome.startsWith('http') ? form.value.imageHome : '',
    vendorLogo: typeof form.value.vendorLogo === 'string' && form.value.vendorLogo.startsWith('http') ? form.value.vendorLogo : '',
    documentList: (form.value.documentList || []).map(doc => ({
      id: doc.id ?? '',
      fileName: doc.fileName ?? '',
      fileSize: doc.fileSize ?? '',
      previewDocumentType: doc.previewDocumentType ?? '',
      image: typeof doc.image === 'string' && doc.image.startsWith('http') ? doc.image : '',
    })),
  }
}

function buildPayload(body) {
  const hasImageFile = form.value.imageHomeFile instanceof Blob
  const hasLogoFile = form.value.vendorLogoFile instanceof Blob
  const docList = form.value.documentList || []
  const hasDocFiles = docList.some(doc => doc.file instanceof Blob)
  if (!hasImageFile && !hasLogoFile && !hasDocFiles) return body

  const fd = new FormData()
  Object.entries(body).forEach(([key, value]) => {
    if (key === 'documentList') return
    if (value !== undefined && value !== null) fd.append(key, value)
  })
  if (hasImageFile) fd.append('imageHomeFile', form.value.imageHomeFile)
  if (hasLogoFile) fd.append('vendorLogoFile', form.value.vendorLogoFile)
  docList.forEach((doc, i) => {
    fd.append(`documentList[${i}][id]`, doc.id ?? '')
    fd.append(`documentList[${i}][fileName]`, doc.fileName ?? '')
    fd.append(`documentList[${i}][fileSize]`, doc.fileSize ?? '')
    fd.append(`documentList[${i}][previewDocumentType]`, doc.previewDocumentType ?? '')
    if (typeof doc.image === 'string' && doc.image.startsWith('http')) {
      fd.append(`documentList[${i}][image]`, doc.image)
    }
    if (doc.file instanceof Blob) fd.append(`documentList[${i}]`, doc.file)
  })
  return fd
}

function mapApiErrors(data) {
  const list = data?.error
  if (Array.isArray(list)) list.forEach(e => { if (e?.path) errors.value[e.path] = e.message })
}

function friendlyMessage(msg) {
  let m = msg || ''
  if (m === 'SequelizeValidationError') m = 'Validasi gagal, periksa kembali isian formulir'
  return m
}

async function submit() {
  errors.value = {}
  if (!form.value.name) { errors.value.name = 'Nama pelanggan wajib diisi'; tabIdx.value = 0; return }
  if (!form.value.whatsappNo) { errors.value.whatsappNo = 'Nomor WhatsApp wajib diisi'; tabIdx.value = 0; return }
  if (!form.value.email) { errors.value.email = 'Email wajib diisi'; tabIdx.value = 0; return }
  if (!form.value.password) { errors.value.password = 'Password wajib diisi'; tabIdx.value = 0; return }
  if (form.value.useIspMikrotik && !form.value.ispMikrotikIds.length) {
    errors.value.ispMikrotikIds = 'Pilih minimal 1 MikroTik ISP'
    tabIdx.value = 0
    return
  }

  loading.value = true
  try {
    const res = await ApiService.post('isp/mitra/create', buildPayload(buildBody()))
    if (res.data.success) {
      toast.success('Berhasil', res.data.message || 'Mitra berhasil ditambahkan', 3000)
      emit('saved')
      emit('close')
    } else {
      mapApiErrors(res.data)
      toast.error('Gagal', friendlyMessage(res.data.message), 3000)
    }
  } catch (e) {
    const d = e.response?.data
    mapApiErrors(d)
    toast.error('Gagal', friendlyMessage(d?.message || e.message), 3000)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-[9995] flex items-center justify-center p-3 sm:p-4">
      <div class="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      <div class="relative bg-white dark:bg-[#1a1a1a] border border-gray-200 dark:border-[#262626] rounded-xl shadow-xl w-full max-w-2xl max-h-[calc(100dvh-1.5rem)] sm:max-h-[92vh] flex flex-col">

        <div class="flex items-center justify-between px-5 py-3 border-b border-gray-200 dark:border-[#262626] shrink-0">
          <h3 class="text-sm font-bold text-gray-800 dark:text-zinc-200">Tambah Mitra</h3>
          <button @click="emit('close')" class="text-gray-400 hover:text-gray-600 dark:hover:text-zinc-300 cursor-pointer"><AppIcon name="x" size="16" /></button>
        </div>

        <div class="flex items-center gap-0.5 px-3 sm:px-5 pt-3 pb-0 border-b border-gray-200 dark:border-[#262626] overflow-x-auto no-scrollbar shrink-0">
          <button v-for="(t, i) in tabs" :key="i" @click="tabIdx = i"
            class="shrink-0 whitespace-nowrap px-3 py-1.5 text-[11px] font-medium rounded-t-lg transition-colors cursor-pointer border-0 bg-transparent"
            :class="tabIdx === i ? 'bg-white dark:bg-slate-800 text-primary border border-b-0 border-gray-200 dark:border-slate-700 -mb-px' : 'text-gray-400 hover:text-gray-600'">
            {{ t }}
          </button>
        </div>

        <div class="flex-1 overflow-y-auto p-5">
          <!-- Tab 0: Biodata -->
          <div v-if="tabIdx === 0" class="space-y-4">
            <div class="flex items-center gap-3">
              <div class="relative shrink-0">
                <div class="w-[70px] h-[70px] rounded-full overflow-hidden border-2 border-gray-200 dark:border-slate-700 bg-gray-100 dark:bg-slate-800 flex items-center justify-center">
                  <img v-if="form.vendorLogo" :src="form.vendorLogo" class="w-full h-full object-cover" />
                  <span v-else class="text-2xl font-bold text-primary">{{ (form.name || '?').charAt(0).toUpperCase() }}</span>
                </div>
                <label class="absolute -bottom-1 -right-1 w-6 h-6 bg-primary rounded-full flex items-center justify-center cursor-pointer shadow-sm">
                  <AppIcon name="pencil" size="11" class="text-white" />
                  <input type="file" accept=".jpg,.jpeg,.png" class="hidden" @change="onLogoFile" />
                </label>
              </div>
              <div>
                <p class="text-xs font-bold text-gray-700 dark:text-zinc-300">Foto Perusahaan</p>
                <p class="text-[10px] text-gray-400">Klik ikon pensil untuk mengubah</p>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div class="space-y-0.5">
                <label class="text-[10px] font-bold text-gray-500 uppercase">Nama Pelanggan</label>
                <input v-model="form.name" placeholder="Nama" class="w-full rounded-lg border px-3 py-2 text-xs outline-none focus:border-primary" :class="errors.name ? 'border-red-400' : 'border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-700 dark:text-slate-300'" />
                <p v-if="errors.name" class="text-[10px] text-red-500">{{ errors.name }}</p>
              </div>
              <div class="space-y-0.5">
                <label class="text-[10px] font-bold text-gray-500 uppercase">No. WhatsApp</label>
                <input v-model="form.whatsappNo" placeholder="08123456789" class="w-full rounded-lg border px-3 py-2 text-xs outline-none focus:border-primary" :class="errors.whatsappNo ? 'border-red-400' : 'border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-700 dark:text-slate-300'" />
                <p v-if="errors.whatsappNo" class="text-[10px] text-red-500">{{ errors.whatsappNo }}</p>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div class="space-y-0.5">
                <label class="text-[10px] font-bold text-gray-500 uppercase">Email</label>
                <input v-model="form.email" type="email" placeholder="email@example.com" class="w-full rounded-lg border px-3 py-2 text-xs outline-none focus:border-primary" :class="errors.email ? 'border-red-400' : 'border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-700 dark:text-slate-300'" />
                <p v-if="errors.email" class="text-[10px] text-red-500">{{ errors.email }}</p>
              </div>
              <div class="space-y-0.5">
                <label class="text-[10px] font-bold text-gray-500 uppercase">Password Portal</label>
                <div class="relative">
                  <input :type="showPass ? 'text' : 'password'" v-model="form.password" placeholder="******" class="w-full rounded-lg border px-3 py-2 pr-8 text-xs outline-none focus:border-primary" :class="errors.password ? 'border-red-400' : 'border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-700 dark:text-slate-300'" />
                  <button type="button" @click="showPass = !showPass" class="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 cursor-pointer border-0 bg-transparent">
                    <AppIcon :name="showPass ? 'eye' : 'eye-off'" size="13" />
                  </button>
                </div>
                <p v-if="errors.password" class="text-[10px] text-red-500">{{ errors.password }}</p>
              </div>
            </div>

            <div class="border-t border-gray-100 dark:border-slate-800 pt-3">
              <p class="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-3">Layanan</p>
              <div class="space-y-0.5 mb-3">
                <div class="space-y-0.5">
                  <label class="text-[10px] font-bold text-gray-500 uppercase">Server</label>
                  <WSelect v-model="form.mikrotikId" :options="routerList" option-label="name" option-value="id" placeholder="Pilih Server" class="w-full" :error="!!errors.mikrotikId" />
                  <p v-if="errors.mikrotikId" class="text-[10px] text-red-500">{{ errors.mikrotikId }}</p>
                </div>
              </div>

              <div class="mb-3 space-y-2">
                <label class="flex items-center gap-1.5 text-[11px] text-gray-600 dark:text-gray-400 cursor-pointer">
                  <input type="checkbox" v-model="form.useIspMikrotik" class="w-3.5 h-3.5" />
                  Gunakan MikroTik ISP
                </label>
                <div v-if="form.useIspMikrotik" class="rounded-lg border border-gray-200 dark:border-slate-700 p-2.5 space-y-1.5">
                  <p class="text-[10px] text-gray-400">Pilih MikroTik ISP yang boleh diakses mitra</p>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    <label v-for="mt in routerList" :key="mt.id"
                      class="flex items-center gap-2 px-2 py-1.5 rounded-md border text-xs cursor-pointer transition-colors"
                      :class="form.ispMikrotikIds.includes(mt.id)
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-gray-200 dark:border-slate-700 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-800'">
                      <input type="checkbox" :checked="form.ispMikrotikIds.includes(mt.id)" @change="toggleIspMikrotik(mt.id)" class="w-3.5 h-3.5" />
                      <span class="truncate flex-1">{{ mt.name }}</span>
                      <span class="shrink-0 w-1.5 h-1.5 rounded-full" :class="mt.isActive ? 'bg-green-500' : 'bg-gray-300'"></span>
                    </label>
                  </div>
                  <p v-if="!routerList.length" class="text-[10px] text-gray-400">Tidak ada MikroTik ISP</p>
                  <p v-if="errors.ispMikrotikIds" class="text-[10px] text-red-500">{{ errors.ispMikrotikIds }}</p>
                </div>
              </div>

              <div class="space-y-0.5 mb-3">
                <label class="text-[10px] font-bold text-gray-500 uppercase">Tipe Servis</label>
                <div class="flex items-center gap-3 mt-1">
                  <label class="flex items-center gap-1 text-xs cursor-pointer"><input type="radio" v-model="form.memberType" value="hotspot" /> Hotspot</label>
                  <label class="flex items-center gap-1 text-xs cursor-pointer"><input type="radio" v-model="form.memberType" value="ppoe" /> PPPoE</label>
                  <label class="flex items-center gap-1 text-xs cursor-pointer"><input type="radio" v-model="form.memberType" value="static" /> Static</label>
                </div>
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div class="space-y-0.5">
                  <label class="text-[10px] font-bold text-gray-500 uppercase">Paket</label>
                  <WSelect v-model="form.vendorPackageId" :options="filteredPackages" :option-label="(p) => p.name + ' — Rp ' + (p.price || 0).toLocaleString('id-ID')" option-value="id" placeholder="Pilih Paket" class="w-full" :error="!!errors.vendorPackageId" />
                  <p v-if="errors.vendorPackageId" class="text-[10px] text-red-500">{{ errors.vendorPackageId }}</p>
                </div>
                <div class="space-y-0.5">
                  <label class="text-[10px] font-bold text-gray-500 uppercase">Harga</label>
                  <input v-model="form.price" type="number" placeholder="0" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary text-gray-700 dark:text-slate-300" />
                </div>
              </div>

              <div class="flex items-center gap-4 mt-3">
                <label class="flex items-center gap-1.5 text-[11px] text-gray-600 cursor-pointer"><input type="checkbox" v-model="form.isNewUser" class="w-3.5 h-3.5" /> Buat akun baru</label>
                <label class="flex items-center gap-1.5 text-[11px] text-gray-600 cursor-pointer"><input type="checkbox" v-model="form.autoSuspend" class="w-3.5 h-3.5" /> Auto Isolir</label>
                <label class="flex items-center gap-1.5 text-[11px] text-gray-600 cursor-pointer"><input type="checkbox" v-model="form.useRadius" class="w-3.5 h-3.5" /> User Radius</label>
              </div>

              <div v-if="!form.isNewUser && form.vendorPackageId" class="mt-3 space-y-0.5">
                <label class="text-[10px] font-bold text-gray-500 uppercase">{{ form.memberType === 'static' ? 'Alamat IP' : form.memberType === 'ppoe' ? 'Secret PPP' : 'Username Hotspot' }}</label>
                <div class="relative">
                  <input ref="acctInput" v-model="acctSearch" @focus="acctOpen = true" @input="acctOpen = true" :placeholder="'Cari ' + (form.memberType === 'static' ? 'IP' : 'akun') + '...'" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 pr-8 text-xs outline-none focus:border-primary" :disabled="loadingAccounts" />
                  <AppIcon name="chevron-down" size="12" class="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                  <div v-if="acctOpen && filteredAccountList.length" class="absolute z-10 top-full mt-1 left-0 right-0 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                    <button v-for="a in filteredAccountList" :key="a['.id']" @click="selectAccount(a)" class="w-full text-left px-3 py-1.5 text-xs hover:bg-gray-50 dark:hover:bg-slate-700 border-0 bg-transparent cursor-pointer truncate" :class="form.account?.['.id'] === a['.id'] ? 'bg-primary/10 text-primary' : 'text-gray-700 dark:text-slate-300'">{{ a.name || a.user || a.address || '-' }}</button>
                  </div>
                </div>
              </div>

              <div v-if="form.isNewUser" class="grid grid-cols-2 gap-3 mt-3">
                <div class="space-y-0.5">
                  <label class="text-[10px] font-bold text-gray-500 uppercase">{{ form.memberType === 'static' ? 'Alamat IP' : 'Username' }}</label>
                  <input v-model="form.username" :placeholder="form.memberType === 'static' ? '123.456.789.1' : 'Username'" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary text-gray-700 dark:text-slate-300" />
                </div>
                <div v-if="form.memberType !== 'static'" class="space-y-0.5">
                  <label class="text-[10px] font-bold text-gray-500 uppercase">Password</label>
                  <div class="relative">
                    <input :type="showAccountPass ? 'text' : 'password'" v-model="form.accountPassword" placeholder="******" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 pr-8 text-xs outline-none focus:border-primary text-gray-700 dark:text-slate-300" />
                    <button type="button" @click="showAccountPass = !showAccountPass" class="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 cursor-pointer border-0 bg-transparent">
                      <AppIcon :name="showAccountPass ? 'eye' : 'eye-off'" size="13" />
                    </button>
                  </div>
                </div>
              </div>

              <div class="grid grid-cols-3 gap-3 mt-3">
                <div class="space-y-0.5 col-span-2">
                  <label class="text-[10px] font-bold text-gray-500 uppercase">ODP</label>
                  <WSelect v-model="form.vendorOdpId" :options="odpList" option-label="name" option-value="id" placeholder="Pilih ODP" class="w-full" />
                </div>
                <div class="space-y-0.5">
                  <label class="text-[10px] font-bold text-gray-500 uppercase">Port</label>
                  <input v-model="form.odpPort" type="number" min="0" placeholder="0" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary text-gray-700 dark:text-slate-300" />
                </div>
              </div>
            </div>

            <div class="border-t border-gray-100 dark:border-slate-800 pt-3">
              <div class="space-y-0.5">
                <label class="text-[10px] font-bold text-gray-500 uppercase">Wilayah</label>
                <WSelect v-model="form.vendorRegionId" :options="regionList" option-label="name" option-value="id" placeholder="Pilih Wilayah" class="w-full" />
              </div>
              <div class="space-y-0.5 mt-3">
                <label class="text-[10px] font-bold text-gray-500 uppercase">Alamat</label>
                <textarea v-model="form.address" rows="2" placeholder="Alamat lengkap" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary resize-none text-gray-700 dark:text-slate-300"></textarea>
              </div>
            </div>
          </div>

          <!-- Tab 1: Dokumen -->
          <div v-if="tabIdx === 1">
            <DocumentForm :detail-data="{}" :tab-selected="tabIdx" :customer-type="'mitra'" @update-data="updateDocs" />
          </div>

          <!-- Tab 2: Tagihan -->
          <div v-if="tabIdx === 2">
            <TabBilling
              :billing-date="form.billingDate"
              :billing-type="form.billingType"
              :due-date-interval="form.dueDateInterval"
              :isolir-interval="form.isolirInterval"
              :create-invoice="form.createInvoice"
              :unique-codes="form.uniqueCodes"
              @update="updateBilling" />
          </div>

          <!-- Tab 3: Pajak & Diskon -->
          <div v-if="tabIdx === 3">
            <TabTax :member-data="form" :validate="errors" @update-tax-data="updateTax" />
          </div>

          <!-- Tab 4: Instalasi -->
          <div v-if="tabIdx === 4" class="space-y-4">
            <div>
              <label class="text-[10px] font-bold text-gray-500 uppercase">Biaya Pasang / Aktivasi (Rp)</label>
              <input v-model="form.installationFee" type="number" min="0" placeholder="0" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary mt-1" />
            </div>

            <div v-show="Number(form.installationFee) > 0">
              <label class="text-[10px] font-bold text-gray-500 uppercase">Sumber Dana (Masuk Ke)</label>
              <WSelect v-model="form.coaAccountId" :options="coaAssetList" :option-label="(acc) => acc.accountName + ' (' + acc.accountNo + ')'" option-value="id" placeholder="Pilih Akun Kas/Bank (Aset)" clearable class="w-full mt-1" />
            </div>
          </div>
        </div>

        <div class="flex justify-end gap-2 px-5 py-3 border-t border-gray-200 dark:border-[#262626] shrink-0">
          <button @click="emit('close')" class="px-4 py-2 text-[11px] font-medium text-gray-600 dark:text-gray-400 bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded-lg hover:bg-gray-200 dark:hover:bg-[#2a2a2a] cursor-pointer">Batal</button>
          <button @click="submit" :disabled="loading" class="px-4 py-2 text-[11px] font-medium text-white bg-primary rounded-lg hover:bg-primary-hover disabled:opacity-50 cursor-pointer">
            {{ loading ? 'Menyimpan...' : 'Simpan' }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
