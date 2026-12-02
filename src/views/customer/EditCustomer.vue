<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import ApiService from '@/service/ApiService'
import { useToastStore } from '@/stores/toast'
import { useMikrotikStore } from '@/store/modules/mikrotik'
import { usePackageStore } from '@/store/modules/package'
import { useRegionStore } from '@/store/modules/region'
import WikuIcon from '@/components/WikuIcon.vue'
import TabBilling from './components/TabBilling.vue'
import TabTax from './components/TabTax.vue'
import DocumentForm from './components/DocumentForm.vue'

const props = defineProps(['customer'])
const emit = defineEmits(['close', 'saved'])
const toast = useToastStore()
const mikrotikStore = useMikrotikStore()
const packageStore = usePackageStore()
const regionStore = useRegionStore()

const tabIdx = ref(0)
const loading = ref(false)
const showPass = ref(false)
const errors = ref({})
const accountList = ref([])
const loadingAccounts = ref(false)
const acctSearch = ref('')
const acctOpen = ref(false)
const acctInput = ref(null)

const moveAccount = ref(false)
const isNewUser = ref(false)
const isLoadingData = ref(false)

const technicianList = ref([])
const coaList = ref([])
const loadingTechnicians = ref(false)

const routerList = computed(() => mikrotikStore.list)
const packageList = computed(() => packageStore.list)
const regionList = computed(() => regionStore.list)

const filteredPackages = computed(() => {
  const list = packageList.value || []
  if (!form.memberType) return list
  return list.filter(p => !p.packageType || p.packageType === form.memberType || p.packageType === 'all')
})

const filteredAccountList = computed(() => {
  if (!acctSearch.value) return accountList.value
  const q = acctSearch.value.toLowerCase()
  return accountList.value.filter(a => (a.name || a.user || a.address || '').toLowerCase().includes(q))
})

const coaAssetList = computed(() => (coaList.value || []).filter(a => a.accountType === 'Aset'))

const form = ref({
  name: '', email: '', password: '', whatsappNo: '',
  customerCode: '',
  username: '', accountPassword: '', address: '',
  memberType: 'ppoe', mikrotikId: '', profile: '',
  vendorPackageId: '', vendorRegionId: '',
  price: 0, installationFee: 0, autoSuspend: true, useRadius: false,
  billingDate: 15, billingType: 'fixed', dueDateInterval: 5, isolirInterval: 3, createInvoice: true,
  uniqueCodes: null,
  taxable: false, inclusiveTax: false, taxMasterId: null, discountMasterId: null,
  nik: '', registeredDate: '', installationDate: '',
  customerType: 'perorangan', account: null,
  latitude: '', longitude: '',
  imageHomeFile: null, imageHome: '',
  imageProfile: '', imageProfileFile: null,
  coaAccountId: null,
  salesId: '',
  documentList: [],
})

onMounted(async () => {
  await Promise.all([
    mikrotikStore.fetchMikrotik(),
    packageStore.fetchList({ pageSize: 100 }),
    regionStore.fetchList(),
  ])
  let fresh = props.customer
  try {
    const res = await ApiService.get('isp/customer/detail', props.customer?.id)
    if (res.data?.success && res.data.data) fresh = res.data.data
  } catch {}
  console.log('EditCustomer loaded', { packages: packageList.value?.length, routers: routerList.value?.length, regions: regionList.value?.length })
  loadCustomerData(fresh)
  loadReference()
  document.addEventListener('click', onClickOutside)
})

onUnmounted(() => document.removeEventListener('click', onClickOutside))

function loadCustomerData(c) {
  if (!c) return
  isLoadingData.value = true
  console.log('loadCustomerData:', JSON.stringify({
    mikrotikSelect: c.mikrotikSelect,
    vendorPackageId: c.vendorPackageId,
    vendorRegionId: c.vendorRegionId,
    memberType: c.memberType,
    customerType: c.customerType,
    username: c.username,
  }))

  form.value.name = c.user?.name || c.name || ''
  form.value.customerCode = c.customerCode || ''
  form.value.email = c.user?.email || ''
  form.value.password = ''
  form.value.whatsappNo = c.whatsappNo || ''
  form.value.username = c.username || ''
  form.value.accountPassword = c.password || ''
  form.value.address = c.address || ''
  form.value.memberType = c.memberType || 'ppoe'
  form.value.profile = c.profile || ''
  form.value.salesId = c.salesId ? Number(c.salesId) : ''
  form.value.mikrotikId = c.mikrotikSelect ? Number(c.mikrotikSelect) : (c.Vendor?.vendorMikrotikId ? Number(c.Vendor.vendorMikrotikId) : '')
  form.value.vendorPackageId = c.vendorPackageId ? Number(c.vendorPackageId) : ''
  form.value.vendorRegionId = c.vendorRegionId ? Number(c.vendorRegionId) : ''
  form.value.price = c.price || 0
  form.value.installationFee = Number(c.installationFee) || ''
  form.value.autoSuspend = c.autoSuspend ?? true
  form.value.useRadius = c.useRadius ?? false
  form.value.billingDate = c.billingDate || 15
  form.value.billingType = c.billingType || 'fixed'
  form.value.dueDateInterval = c.dueDateInterval || 5
  form.value.isolirInterval = c.isolirInterval ?? 3
  form.value.createInvoice = c.createInvoice ?? true
  form.value.uniqueCodes = c.uniqueCodes || null
  form.value.taxable = c.taxable ?? false
  form.value.inclusiveTax = c.inclusiveTax ?? false
  form.value.taxMasterId = c.taxMasterId ? Number(c.taxMasterId) : null
  form.value.discountMasterId = c.discountMasterId ? Number(c.discountMasterId) : null
  form.value.coaAccountId = c.coaAccountId ? Number(c.coaAccountId) : null
  form.value.nik = c.nik || ''
  form.value.registeredDate = formatDateToISO(c.registeredDate)
  form.value.installationDate = formatDateToISO(c.installationDate)
  form.value.customerType = mapCustomerType(c.customerType || 'perorangan')
  form.value.latitude = c.latitude ?? ''
  form.value.longitude = c.longitude ?? ''
  form.value.imageHome = c.imageHome || ''
  form.value.imageProfile = c.user?.imageProfile || ''
  form.value.imageHomeFile = null
  form.value.imageProfileFile = null
  form.value.documentList = (c.member_attachments || []).map(a => ({
    id: a.id, fileName: a.fileName, fileSize: a.fileSize,
    previewDocumentType: a.previewDocumentType, image: a.imagePath || a.previewPath || '',
  }))
  acctSearch.value = c.username || ''
  isLoadingData.value = false
}

async function loadReference() {
  loadingTechnicians.value = true
  try {
    const res = await ApiService.query('isp/user/list', { params: { pageSize: 100, includeSelf: 'true' } })
    if (res.data?.success) technicianList.value = res.data.data?.rows || []
  } catch {}
  loadingTechnicians.value = false
  try {
    const resCoa = await ApiService.query('isp/chart_of_account/list', { params: { pageSize: 100 } })
    if (resCoa.data?.success) coaList.value = resCoa.data.data?.rows || []
  } catch {}
}

const packageOptionLabel = (p) => `${p.name} — Rp ${(p.price || 0).toLocaleString('id-ID')}`
const technicianOptionLabel = (t) => t.roleName ? `${t.name} — ${t.roleName}` : t.name
const coaOptionLabel = (a) => `${a.accountName} (${a.accountNo})`

function mapCustomerType(v) {
  if (!v) return 'perorangan'
  const t = String(v).toLowerCase()
  if (['personal', 'residential', 'home', 'perorangan'].includes(t)) return 'perorangan'
  if (['company', 'business', 'bisnis'].includes(t)) return 'bisnis'
  if (['corporate', 'korporat'].includes(t)) return 'korporat'
  if (['government', 'pemerintah'].includes(t)) return 'pemerintah'
  return t
}

function formatDateToISO(val) {
  if (!val || val === '0000-00-00' || val === 'Invalid Date') return ''
  try {
    const d = new Date(val)
    if (isNaN(d.getTime())) return val
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  } catch { return val }
}

function updateBilling(d) {
  form.value.billingDate = d.billingDate
  form.value.billingType = d.billingType
  form.value.dueDateInterval = d.dueDateInterval
  form.value.isolirInterval = d.isolirInterval
  form.value.createInvoice = d.createInvoice
  form.value.uniqueCodes = d.uniqueCodes
}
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
  form.value.latitude = d.latitude ?? ''
  form.value.longitude = d.longitude ?? ''
}

function onProfileFile(e) {
  const file = e.target.files?.[0]
  if (!file) return
  form.value.imageProfileFile = file
  form.value.imageProfile = URL.createObjectURL(file)
}

function onToggleMoveAccount() {
  moveAccount.value = true
  isNewUser.value = false
  form.value.account = null
}

function onToggleNewUser() {
  isNewUser.value = true
  moveAccount.value = false
  form.value.account = null
}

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

watch(() => form.value.memberType, () => {
  if (isLoadingData.value) return
  form.value.vendorPackageId = ''
  form.value.price = ''
}, { flush: 'sync' })

async function loadAccounts() {
  const pid = form.value.vendorPackageId
  if (!pid) { accountList.value = []; return }
  const pkg = packageList.value.find(p => p.id === pid)
  const mp = pkg?.mapping_profiles?.find(v => v.vendorMikrotikId == form.value.mikrotikId) || pkg?.mapping_profiles?.[0]
  if (!mp) { accountList.value = []; return }
  loadingAccounts.value = true
  accountList.value = []
  try {
    const res = await ApiService.query('isp/mikrotik/list_users', { params: { mikrotikId: mp.vendorMikrotikId, type: form.value.memberType } })
    if (res.data.success) accountList.value = res.data.data || []
  } catch {}
  loadingAccounts.value = false
}

watch(() => form.value.vendorPackageId, async (id) => {
  if (isLoadingData.value) return
  acctSearch.value = ''; acctOpen.value = false; form.value.account = null
  if (!id) { form.value.price = ''; accountList.value = []; return }
  const pkg = packageList.value.find(p => p.id === id)
  if (pkg?.price) form.value.price = pkg.price
  if (moveAccount.value) await loadAccounts()
})

watch(moveAccount, (val) => {
  if (val && !isLoadingData.value && form.value.vendorPackageId) loadAccounts()
})

watch(() => form.value.mikrotikId, () => {
  if (!isLoadingData.value && moveAccount.value && form.value.vendorPackageId) loadAccounts()
})

function resolveAccount() {
  let username = isNewUser.value ? (form.value.username || '') : (form.value.account?.name || form.value.username || '')
  let password = isNewUser.value ? (form.value.accountPassword || '') : ((form.value.account?.password ?? '') || form.value.accountPassword || '')
  if (form.value.memberType === 'static') password = form.value.accountPassword || '1234'
  let profile = form.value.account?.profile || form.value.profile || ''
  if (isNewUser.value && form.value.vendorPackageId) {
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
    customerCode: form.value.customerCode || '',
    email: form.value.email || '',
    password: form.value.password || '',
    whatsappNo: form.value.whatsappNo,
    username,
    accountPassword: password,
    profile,
    address: form.value.address,
    memberType: form.value.memberType,
    vendorPackageId: form.value.vendorPackageId ? Number(form.value.vendorPackageId) : null,
    mikrotikId: form.value.mikrotikId ? Number(form.value.mikrotikId) : null,
    vendorRegionId: form.value.vendorRegionId ? Number(form.value.vendorRegionId) : null,
    price: Number(form.value.price) || 0,
    installationFee: Number(form.value.installationFee) || 0,
    coaAccountId: form.value.coaAccountId ? Number(form.value.coaAccountId) : null,
    salesId: form.value.salesId ? Number(form.value.salesId) : null,
    uniqueCodes: form.value.uniqueCodes != null ? Number(form.value.uniqueCodes) : null,
    autoSuspend: !!form.value.autoSuspend,
    useRadius: !!form.value.useRadius,
    isNewUser: moveAccount.value || isNewUser.value,
    billingDate: Number(form.value.billingDate) || 15,
    billingType: form.value.billingType || 'fixed',
    dueDateInterval: Number(form.value.dueDateInterval) || 5,
    isolirInterval: Number(form.value.isolirInterval) ?? 3,
    createInvoice: !!form.value.createInvoice,
    taxable: !!form.value.taxable,
    inclusiveTax: !!form.value.inclusiveTax,
    taxMasterId: form.value.taxable ? (form.value.taxMasterId || null) : null,
    discountMasterId: form.value.discountMasterId || null,
    nik: form.value.nik || '',
    customerType: form.value.customerType || 'perorangan',
    registeredDate: formatDateToISO(form.value.registeredDate),
    installationDate: formatDateToISO(form.value.installationDate),
    latitude: form.value.latitude ?? '',
    longitude: form.value.longitude ?? '',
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
  const hasProfileFile = form.value.imageProfileFile instanceof Blob
  const docList = form.value.documentList || []
  const hasDocFiles = docList.some(doc => doc.file instanceof Blob)
  if (!hasImageFile && !hasProfileFile && !hasDocFiles) return body
  const fd = new FormData()
  Object.entries(body).forEach(([key, value]) => {
    if (key === 'documentList') return
    if (value !== undefined && value !== null) fd.append(key, value)
  })
  if (hasImageFile) fd.append('imageHomeFile', form.value.imageHomeFile)
  if (hasProfileFile) fd.append('imageProfile', form.value.imageProfileFile)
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
  if (/RosException|tidak terhubung|ETIMEDOUT|ECONNREFUSED|timeout/i.test(m)) {
    const r = routerList.value.find(x => x.id == form.value.mikrotikId)
    m = `Mikrotik ${r?.name || '-'} tidak terhubung, pastikan koneksi ke router berjalan dengan benar`
  }
  if (m === 'SequelizeValidationError') m = 'Validasi gagal, periksa kembali isian formulir'
  return m
}

async function submit() {
  console.log('EditCustomer submit clicked', { name: form.value.name, whatsappNo: form.value.whatsappNo, mikrotikId: form.value.mikrotikId, vendorPackageId: form.value.vendorPackageId })
  errors.value = {}
  if (!form.value.name) { errors.value.name = 'Nama wajib diisi'; toast.error('Validasi', 'Nama wajib diisi', 3000); tabIdx.value = 0; return }
  if (!form.value.whatsappNo) { errors.value.whatsappNo = 'Nomor WA wajib diisi'; toast.error('Validasi', 'Nomor WhatsApp wajib diisi', 3000); tabIdx.value = 0; return }
  if (!form.value.mikrotikId) { errors.value.mikrotikId = 'Server wajib dipilih'; toast.error('Validasi', 'Server wajib dipilih', 3000); tabIdx.value = 0; return }
  if (!form.value.vendorPackageId) { errors.value.vendorPackageId = 'Paket wajib dipilih'; toast.error('Validasi', 'Paket wajib dipilih', 3000); tabIdx.value = 0; return }
  loading.value = true
  try {
    const res = await ApiService.put(`isp/member/update/${props.customer.id}`, buildPayload(buildBody()))
    if (res.data.success) {
      toast.success('Berhasil', res.data.message || 'Pelanggan berhasil diperbarui', 3000)
      emit('saved')
      emit('close')
    } else {
      mapApiErrors(res.data)
      toast.error('Gagal', friendlyMessage(res.data.message), 3000)
    }
  } catch (e) {
    console.error('EditCustomer submit error:', e)
    mapApiErrors(e.response?.data)
    toast.error('Gagal', friendlyMessage(e.response?.data?.message || e.message), 3000)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-[9995] flex items-center justify-center p-3 sm:p-4">
      <div class="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      <div class="relative bg-white dark:bg-[#1a1a1a] border border-gray-200 dark:border-[#262626] rounded-xl shadow-xl w-full max-w-3xl max-h-[calc(100dvh-1.5rem)] sm:max-h-[92vh] flex flex-col">

        <div class="flex items-center justify-between px-5 py-3 border-b border-gray-200 dark:border-[#262626] shrink-0">
          <h3 class="text-sm font-bold text-gray-800 dark:text-zinc-200">Edit Pelanggan</h3>
          <button @click="emit('close')" class="text-gray-400 hover:text-gray-600 dark:hover:text-zinc-300 cursor-pointer"><WikuIcon name="x" size="16" /></button>
        </div>

        <div class="flex gap-0 border-b border-gray-200 dark:border-[#262626] px-3 sm:px-5 shrink-0 overflow-x-auto no-scrollbar">
          <button v-for="(t, i) in ['Biodata', 'Dokumen', 'Tagihan', 'Pajak & Diskon', 'Instalasi']" :key="i" @click="tabIdx = i"
            class="shrink-0 whitespace-nowrap px-3 py-2 text-[11px] font-medium border-b-2 transition-colors cursor-pointer"
            :class="tabIdx === i ? 'border-primary text-primary' : 'border-transparent text-gray-400 dark:text-[#878787] hover:text-gray-600 dark:hover:text-zinc-300'">
            {{ t }}
          </button>
        </div>

        <div class="flex-1 overflow-y-auto p-5 space-y-4">

          <!-- Tab 0: Biodata -->
          <template v-if="tabIdx === 0">
            <!-- Avatar + Info -->
            <div class="flex items-center gap-3 mb-4">
              <div class="relative shrink-0">
                <div class="w-[70px] h-[70px] rounded-full overflow-hidden border-2 border-gray-200 dark:border-slate-700 bg-gray-100 dark:bg-slate-800 flex items-center justify-center">
                  <img v-if="form.imageProfile" :src="form.imageProfile" class="w-full h-full object-cover" />
                  <span v-else class="text-2xl font-bold text-primary">{{ (form.name || '?').charAt(0).toUpperCase() }}</span>
                </div>
                <label class="absolute -bottom-1 -right-1 w-6 h-6 bg-primary rounded-full flex items-center justify-center cursor-pointer shadow-sm">
                  <WikuIcon name="pencil" size="11" class="text-white" />
                  <input type="file" accept=".jpg,.jpeg,.png" class="hidden" @change="onProfileFile" />
                </label>
              </div>
              <div>
                <p class="text-sm font-bold text-gray-800 dark:text-zinc-200">{{ form.name || '-' }}</p>
                <p class="text-[11px] text-gray-400 truncate max-w-[200px]">{{ form.email || '-' }}</p>
              </div>
            </div>

            <!-- Server -->
            <div class="space-y-0.5 mb-3">
              <label class="text-[10px] font-bold text-gray-500 uppercase">Server</label>
              <WSelect v-model="form.mikrotikId" :options="routerList" option-label="name" option-value="id" placeholder="Pilih Server" class="w-full" :error="!!errors.mikrotikId" />
              <p v-if="errors.mikrotikId" class="text-[10px] text-red-500">{{ errors.mikrotikId }}</p>
            </div>

            <!-- ID Pelanggan -->
            <div class="space-y-0.5 mb-3">
              <label class="text-[10px] font-bold text-gray-500 uppercase">ID Pelanggan</label>
              <input v-model="form.customerCode" placeholder="Otomatis jika kosong" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary" />
            </div>

            <!-- Nama -->
            <div class="space-y-0.5 mb-3">
              <label class="text-[10px] font-bold text-gray-500 uppercase">Nama</label>
              <input v-model="form.name" placeholder="Nama pelanggan" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary" :class="errors.name ? 'border-red-400' : ''" />
              <p v-if="errors.name" class="text-[10px] text-red-500">{{ errors.name }}</p>
            </div>

            <!-- Telepon / WA -->
            <div class="space-y-0.5 mb-3">
              <label class="text-[10px] font-bold text-gray-500 uppercase">Telepon / WA</label>
              <input v-model="form.whatsappNo" placeholder="08123456789" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary" :class="errors.whatsappNo ? 'border-red-400' : ''" />
              <p v-if="errors.whatsappNo" class="text-[10px] text-red-500">{{ errors.whatsappNo }}</p>
            </div>

            <!-- Email + Password Portal -->
            <div class="grid grid-cols-2 gap-3 mb-3">
              <div class="space-y-0.5">
                <label class="text-[10px] font-bold text-gray-500 uppercase">Email</label>
                <input v-model="form.email" type="email" placeholder="email@contoh.com" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary" />
                <p v-if="errors.email" class="text-[10px] text-red-500">{{ errors.email }}</p>
              </div>
              <div class="space-y-0.5">
                <label class="text-[10px] font-bold text-gray-500 uppercase">Password Portal</label>
                <div class="relative">
                  <input :type="showPass ? 'text' : 'password'" v-model="form.password" placeholder="Kosongkan jika tidak diubah" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 pr-8 text-xs outline-none focus:border-primary" />
                  <button type="button" @click="showPass = !showPass" class="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"><WikuIcon :name="showPass ? 'eye-off' : 'eye'" size="14" /></button>
                </div>
                <p class="text-[10px] text-primary mt-0.5">* Biarkan kosong jika tidak ingin merubah</p>
              </div>
            </div>

            <!-- Wilayah -->
            <div class="space-y-0.5 mb-3">
              <label class="text-[10px] font-bold text-gray-500 uppercase">Wilayah</label>
              <WSelect v-model="form.vendorRegionId" :options="regionList" option-label="name" option-value="id" placeholder="Pilih Wilayah" class="w-full" />
            </div>

            <!-- Ganti Akun + Ubah Akun -->
            <div class="grid grid-cols-2 gap-3 mb-3">
              <label class="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" :checked="moveAccount" @change="onToggleMoveAccount" class="rounded border-gray-300 dark:border-zinc-600" />
                <span class="text-xs text-gray-600 dark:text-gray-400">Ganti Akun</span>
              </label>
              <label class="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" :checked="isNewUser" @change="onToggleNewUser" class="rounded border-gray-300 dark:border-zinc-600" />
                <span class="text-xs text-gray-600 dark:text-gray-400">Ubah Akun</span>
              </label>
            </div>

            <!-- Auto Isolir + Radius -->
            <div class="flex items-center gap-4 mb-3">
              <label class="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" v-model="form.autoSuspend" class="rounded border-gray-300 dark:border-zinc-600" />
                <span class="text-xs text-gray-600 dark:text-gray-400">Auto Isolir</span>
              </label>
              <label class="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" v-model="form.useRadius" class="rounded border-gray-300 dark:border-zinc-600" />
                <span class="text-xs text-gray-600 dark:text-gray-400">User Radius</span>
              </label>
            </div>

            <!-- Tipe Servis -->
            <div class="space-y-0.5 mb-3">
              <label class="text-[10px] font-bold text-gray-500 uppercase">Tipe Servis</label>
              <div class="flex items-center gap-3 mt-1">
                <label class="flex items-center gap-1 text-xs cursor-pointer"><input type="radio" v-model="form.memberType" value="hotspot" /> Hotspot</label>
                <label class="flex items-center gap-1 text-xs cursor-pointer"><input type="radio" v-model="form.memberType" value="ppoe" /> PPPoE</label>
                <label class="flex items-center gap-1 text-xs cursor-pointer"><input type="radio" v-model="form.memberType" value="static" /> IP Static</label>
              </div>
            </div>

            <!-- Paket -->
            <div class="space-y-0.5 mb-3">
              <label class="text-[10px] font-bold text-gray-500 uppercase">Paket</label>
              <WSelect v-model="form.vendorPackageId" :options="filteredPackages" :option-label="packageOptionLabel" option-value="id" placeholder="Pilih Paket" class="w-full" :error="!!errors.vendorPackageId" />
              <p v-if="errors.vendorPackageId" class="text-[10px] text-red-500">{{ errors.vendorPackageId }}</p>
            </div>

            <!-- Akun (Ganti Akun) -->
            <div v-if="moveAccount && form.vendorPackageId" class="space-y-0.5 mb-3">
              <label class="text-[10px] font-bold text-gray-500 uppercase">{{ form.memberType === 'static' ? 'Alamat IP' : form.memberType === 'ppoe' ? 'Secret PPP' : 'Username Hotspot' }}</label>
              <div class="relative">
                <input ref="acctInput" v-model="acctSearch" @focus="acctOpen = true" @input="acctOpen = true" :placeholder="'Cari ' + (form.memberType === 'static' ? 'IP' : 'akun') + '...'" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 pr-8 text-xs outline-none focus:border-primary" :disabled="loadingAccounts" />
                <WikuIcon v-if="loadingAccounts" name="loader" size="12" class="absolute right-2 top-1/2 -translate-y-1/2 animate-spin text-gray-400" />
                <div v-if="acctOpen && filteredAccountList.length" class="absolute z-50 top-full mt-1 w-full bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg shadow-lg max-h-40 overflow-y-auto">
                  <div v-for="a in filteredAccountList" :key="a.id || a.name" @click="selectAccount(a)" class="px-3 py-2 text-xs cursor-pointer hover:bg-gray-100 dark:hover:bg-slate-700 border-b border-gray-100 dark:border-slate-700 last:border-0">
                    <p class="font-mono text-primary">{{ a.name || a.user }}</p>
                    <p class="text-[10px] text-gray-400">{{ a.address || a.profile || '' }}</p>
                  </div>
                </div>
              </div>
            </div>

            <!-- Username + Password (Ubah Akun) -->
            <div v-if="isNewUser" class="grid grid-cols-2 gap-3 mb-3">
              <div class="space-y-0.5">
                <label class="text-[10px] font-bold text-gray-500 uppercase">{{ form.memberType === 'static' ? 'Alamat IP' : form.memberType === 'ppoe' ? 'Secret PPP' : 'Username Hotspot' }}</label>
                <input v-model="form.username" :placeholder="form.memberType === 'static' ? '123.456.789.1' : 'Username'" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary" />
              </div>
              <div v-if="form.memberType !== 'static'" class="space-y-0.5">
                <label class="text-[10px] font-bold text-gray-500 uppercase">{{ form.memberType === 'ppoe' ? 'Password PPP' : 'Password Hotspot' }}</label>
                <input v-model="form.accountPassword" placeholder="Password" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary" />
              </div>
            </div>

            <!-- Harga -->
            <div class="space-y-0.5 mb-3">
              <label class="text-[10px] font-bold text-gray-500 uppercase">Harga</label>
              <p class="text-[10px] text-red-500 mb-1">* Jika ingin membedakan harga dengan paket, anda bisa merubahnya di sini</p>
              <input v-model="form.price" type="number" placeholder="Harga Pelanggan" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary" />
            </div>

            <!-- Alamat -->
            <div class="space-y-0.5 mb-3">
              <label class="text-[10px] font-bold text-gray-500 uppercase">Alamat</label>
              <textarea v-model="form.address" placeholder="Alamat pelanggan" rows="2" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary resize-none"></textarea>
            </div>
          </template>

          <!-- Tab 1: Dokumen -->
          <DocumentForm v-if="tabIdx === 1" :nik="form.nik" :registered-date="form.registeredDate" :installation-date="form.installationDate" :customer-type="form.customerType" :image-home="form.imageHome" :document-list="form.documentList" :latitude="form.latitude" :longitude="form.longitude" @update="updateDocs" />

          <!-- Tab 2: Tagihan -->
          <TabBilling v-if="tabIdx === 2" :billing-date="form.billingDate" :billing-type="form.billingType" :due-date-interval="form.dueDateInterval" :isolir-interval="form.isolirInterval" :create-invoice="form.createInvoice" :installation-fee="form.installationFee" :unique-codes="form.uniqueCodes" @update="updateBilling" />

          <!-- Tab 3: Pajak & Diskon -->
          <TabTax v-if="tabIdx === 3" :member-data="form" :validate="errors" @updateTaxData="updateTax" />

          <!-- Tab 4: Instalasi -->
          <div v-if="tabIdx === 4" class="space-y-4">
            <div class="space-y-0.5">
              <label class="text-[10px] font-bold text-gray-500 uppercase">Teknisi Pemasangan</label>
              <WSelect v-model="form.salesId" :options="technicianList" :option-label="technicianOptionLabel" option-value="id" :placeholder="loadingTechnicians ? 'Memuat...' : 'Pilih Teknisi'" :disabled="loadingTechnicians" class="w-full" />
            </div>

            <div class="space-y-0.5">
              <label class="text-[10px] font-bold text-gray-500 uppercase">Biaya Pasang / Aktivasi (Rp)</label>
              <input v-model="form.installationFee" type="number" min="0" placeholder="0" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary" />
            </div>

            <div v-show="Number(form.installationFee) > 0" class="space-y-0.5">
              <label class="text-[10px] font-bold text-gray-500 uppercase">Sumber Dana (Masuk Ke)</label>
              <WSelect v-model="form.coaAccountId" :options="coaAssetList" :option-label="coaOptionLabel" option-value="id" placeholder="Cari akun aset..." searchable clearable class="w-full" />
            </div>
          </div>
        </div>

        <div class="flex justify-end gap-2 px-5 py-3 border-t border-gray-200 dark:border-[#262626] shrink-0">
          <button @click="emit('close')" class="px-4 py-2 text-[11px] font-medium text-gray-600 dark:text-gray-400 bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded-lg hover:bg-gray-200 dark:hover:bg-[#2a2a2a] cursor-pointer">Batal</button>
          <button @click="submit" :disabled="loading" class="px-4 py-2 text-[11px] font-medium text-white bg-primary rounded-lg hover:bg-primary-hover disabled:opacity-50 cursor-pointer">
            {{ loading ? 'Loading...' : 'Simpan' }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
