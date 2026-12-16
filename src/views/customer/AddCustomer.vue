<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import ApiService from '@/service/ApiService'
import { useToastStore } from '@/stores/toast'
import { useMikrotikStore } from '@/store/modules/mikrotik'
import { usePackageStore } from '@/store/modules/package'
import { useRegionStore } from '@/store/modules/region'
import { useCustomerFormStore } from '@/store/modules/customerForm'
import AppIcon from '@/components/AppIcon.vue'
import TabBilling from './components/TabBilling.vue'
import TabTax from './components/TabTax.vue'
import DocumentForm from './components/DocumentForm.vue'

const emit = defineEmits(['close', 'saved'])
const toast = useToastStore()
const mikrotikStore = useMikrotikStore()
const packageStore = usePackageStore()
const regionStore = useRegionStore()
const formStore = useCustomerFormStore()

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

const form = formStore.data

const technicianList = ref([])
const coaList = ref([])
const loadingTechnicians = ref(false)

const packageOptionLabel = (p) => `${p.name} — Rp ${(p.price || 0).toLocaleString('id-ID')}`
const technicianOptionLabel = (t) => t.roleName ? `${t.name} — ${t.roleName}` : t.name
const coaOptionLabel = (a) => `${a.accountName} (${a.accountNo})`

onMounted(async () => {
  await Promise.all([
    mikrotikStore.fetchMikrotik(),
    packageStore.fetchList({ pageSize: 100 }),
    regionStore.fetchList(),
  ])
  loadReference()
  document.addEventListener('click', onClickOutside)
})

onUnmounted(() => document.removeEventListener('click', onClickOutside))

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

function updateBilling(d) { Object.assign(form, d) }
function updateTax(d) { Object.assign(form, d) }

function updateDocs(d) {
  form.imageHomeFile = d.file instanceof Blob ? d.file : null
  form.imageHome = (typeof d.image === 'string' && d.image.startsWith('http')) ? d.image : ''
  form.documentList = d.documentList || []
  form.nik = d.nik
  form.registeredDate = d.registeredDate
  form.installationDate = d.installationDate
  form.customerType = d.customerType
  form.latitude = d.latitude ?? ''
  form.longitude = d.longitude ?? ''
}

function selectAccount(a) {
  form.account = a
  form.username = a.name || a.user || ''
  form.accountPassword = a.password || ''
  acctSearch.value = a.name || a.user || a.address || ''
  acctOpen.value = false
}

function onClickOutside(e) {
  if (acctInput.value && !acctInput.value.parentElement?.contains(e.target)) acctOpen.value = false
}

watch(() => form.memberType, () => {
  form.vendorPackageId = ''
  form.price = ''
})

watch(() => form.vendorPackageId, async (id) => {
  acctSearch.value = ''; acctOpen.value = false; form.account = null
  if (!id) { form.price = ''; accountList.value = []; return }
  const pkg = packageList.value.find(p => p.id === id)
  if (pkg?.price) form.price = pkg.price
  if (!form.isNewUser && pkg?.mapping_profiles?.length) {
    const mp = pkg.mapping_profiles[0]
    loadingAccounts.value = true; accountList.value = []
    try {
      const res = await ApiService.query('isp/mikrotik/list_users', { params: { mikrotikId: mp.vendorMikrotikId, type: form.memberType } })
      if (res.data.success) accountList.value = res.data.data || []
    } catch {}
    loadingAccounts.value = false
  }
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
  let username = form.isNewUser ? (form.username || '') : (form.account?.name || form.account?.user || '')
  let password = form.isNewUser ? (form.accountPassword || '') : (form.account?.password ?? '')
  if (form.memberType === 'static') password = form.accountPassword || '1234'

  let profile = form.account?.profile || ''
  if (form.isNewUser && form.vendorPackageId) {
    const pkg = packageList.value.find(p => p.id === form.vendorPackageId)
    const mp = pkg?.mapping_profiles?.find(v => v.vendorMikrotikId == form.mikrotikId)
    profile = mp?.profile || ''
  }
  return { username, password, profile }
}

function buildBody() {
  const { username, password, profile } = resolveAccount()
  return {
    name: form.name,
    email: form.email || '',
    password: form.password || '',
    whatsappNo: form.whatsappNo,
    username,
    accountPassword: password,
    profile,
    address: form.address,
    memberType: form.memberType,
    vendorPackageId: form.vendorPackageId ? Number(form.vendorPackageId) : null,
    mikrotikId: form.mikrotikId ? Number(form.mikrotikId) : null,
    vendorRegionId: form.vendorRegionId ? Number(form.vendorRegionId) : null,
    price: Number(form.price) || 0,
    installationFee: Number(form.installationFee) || 0,
    coaAccountId: form.coaAccountId ? Number(form.coaAccountId) : null,
    salesId: form.salesId ? Number(form.salesId) : null,
    uniqueCodes: form.uniqueCodes != null ? Number(form.uniqueCodes) : null,
    autoSuspend: !!form.autoSuspend,
    isNewUser: !!form.isNewUser,
    useRadius: !!form.useRadius,
    billingDate: Number(form.billingDate) || 15,
    billingType: form.billingType || 'fixed',
    dueDateInterval: Number(form.dueDateInterval) || 5,
    isolirInterval: Number(form.isolirInterval) ?? 3,
    createInvoice: !!form.createInvoice,
    taxable: !!form.taxable,
    inclusiveTax: !!form.inclusiveTax,
    taxMasterId: form.taxable ? (form.taxMasterId || null) : null,
    discountMasterId: form.discountMasterId || null,
    nik: form.nik || '',
    customerType: form.customerType || 'perorangan',
    registeredDate: formatDateToISO(form.registeredDate),
    installationDate: formatDateToISO(form.installationDate),
    imageHome: typeof form.imageHome === 'string' && form.imageHome.startsWith('http') ? form.imageHome : '',
    latitude: form.latitude ?? '',
    longitude: form.longitude ?? '',
    documentList: (form.documentList || []).map(doc => ({
      id: doc.id ?? '',
      fileName: doc.fileName ?? '',
      fileSize: doc.fileSize ?? '',
      previewDocumentType: doc.previewDocumentType ?? '',
      image: typeof doc.image === 'string' && doc.image.startsWith('http') ? doc.image : '',
    })),
  }
}

function buildPayload(body) {
  const hasImageFile = form.imageHomeFile instanceof Blob
  const docList = form.documentList || []
  const hasDocFiles = docList.some(doc => doc.file instanceof Blob)
  if (!hasImageFile && !hasDocFiles) return body

  const fd = new FormData()
  Object.entries(body).forEach(([key, value]) => {
    if (key === 'documentList') return
    if (value !== undefined && value !== null) fd.append(key, value)
  })
  if (hasImageFile) fd.append('imageHomeFile', form.imageHomeFile)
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
    const r = routerList.value.find(x => x.id == form.mikrotikId)
    m = `Mikrotik ${r?.name || '-'} tidak terhubung, pastikan koneksi ke router berjalan dengan benar`
  }
  if (m === 'SequelizeValidationError') m = 'Validasi gagal, periksa kembali isian formulir'
  return m
}

async function submit() {
  errors.value = {}
  if (!form.name) { errors.value.name = 'Nama wajib diisi'; return }
  if (!form.whatsappNo) { errors.value.whatsappNo = 'Nomor WA wajib diisi'; return }
  if (!form.mikrotikId) { errors.value.mikrotikId = 'Server wajib dipilih'; tabIdx.value = 0; return }
  if (!form.vendorPackageId) { errors.value.vendorPackageId = 'Paket wajib dipilih'; tabIdx.value = 0; return }

  loading.value = true
  try {
    const res = await ApiService.post('isp/member/create', buildPayload(buildBody()))
    if (res.data.success) {
      toast.success('Berhasil', res.data.message || 'Pelanggan berhasil ditambahkan', 3000)
      formStore.reset()
      emit('saved')
      emit('close')
    } else {
      mapApiErrors(res.data)
      toast.error('Gagal', friendlyMessage(res.data.message), 3000)
    }
  } catch (e) {
    const d = e.response?.data
    mapApiErrors(d)
    toast.error('Error', friendlyMessage(d?.message), 3000)
  } finally { loading.value = false }
}
</script>

<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-[9995] flex items-center justify-center p-3 sm:p-4">
      <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" />
      <div class="relative bg-white dark:bg-slate-900 rounded-xl shadow-xl w-full max-w-2xl max-h-[calc(100dvh-1.5rem)] sm:max-h-[90vh] flex flex-col">
        <div class="flex items-center gap-2 px-5 pt-5 pb-0">
          <AppIcon name="user-plus" size="16" class="text-primary" />
          <span class="text-sm font-bold text-gray-900 dark:text-white">Tambah Pelanggan</span>
          <button @click="emit('close')" class="ml-auto text-gray-400 hover:text-gray-600 cursor-pointer border-0 bg-transparent">
            <AppIcon name="x" size="16" />
          </button>
        </div>

        <div class="flex items-center gap-0.5 px-3 sm:px-5 pt-4 pb-0 border-b border-gray-100 dark:border-slate-800 overflow-x-auto no-scrollbar shrink-0">
          <button v-for="(t, i) in ['Biodata', 'Dokumen', 'Tagihan', 'Pajak & Diskon', 'Instalasi']" :key="i" @click="tabIdx = i" class="shrink-0 whitespace-nowrap px-3 py-1.5 text-[11px] font-medium rounded-t-lg transition-colors cursor-pointer border-0" :class="tabIdx === i ? 'bg-white dark:bg-slate-800 text-primary border border-b-0 border-gray-200 dark:border-slate-700 -mb-px' : 'text-gray-400 hover:text-gray-600'">{{ t }}</button>
        </div>

        <div class="flex-1 overflow-y-auto p-5">
          <!-- Tab 0: Biodata -->
          <div v-if="tabIdx === 0" class="space-y-4">
            <div class="grid grid-cols-2 gap-3">
              <div class="space-y-0.5">
                <label class="text-[10px] font-bold text-gray-500 uppercase">Nama Pelanggan</label>
                <input v-model="form.name" placeholder="Nama" class="w-full rounded-lg border px-3 py-2 text-xs outline-none focus:border-primary" :class="errors.name ? 'border-red-400' : 'border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-700 dark:text-slate-300'" />
                <p v-if="errors.name" class="text-[10px] text-red-500">{{ errors.name }}</p>
              </div>
              <div class="space-y-0.5">
                <label class="text-[10px] font-bold text-gray-500 uppercase">No. WhatsApp</label>
                <input v-model="form.whatsappNo" placeholder="08123456789" class="w-full rounded-lg border px-3 py-2 text-xs outline-none focus:border-primary" :class="errors.whatsappNo ? 'border-red-400' : 'border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800'" />
                <p v-if="errors.whatsappNo" class="text-[10px] text-red-500">{{ errors.whatsappNo }}</p>
              </div>
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div class="space-y-0.5">
                <label class="text-[10px] font-bold text-gray-500 uppercase">Email</label>
                <input v-model="form.email" type="email" placeholder="email@example.com" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary" />
              </div>
              <div class="space-y-0.5">
                <label class="text-[10px] font-bold text-gray-500 uppercase">Password Portal</label>
                <div class="relative">
                  <input :type="showPass ? 'text' : 'password'" v-model="form.password" placeholder="******" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 pr-8 text-xs outline-none focus:border-primary" />
                  <button type="button" @click="showPass = !showPass" class="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 cursor-pointer border-0 bg-transparent">
                    <AppIcon :name="showPass ? 'eye' : 'eye-off'" size="13" />
                  </button>
                </div>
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
                  <WSelect v-model="form.vendorPackageId" :options="filteredPackages" :option-label="packageOptionLabel" option-value="id" placeholder="Pilih Paket" class="w-full" :error="!!errors.vendorPackageId" />
                  <p v-if="errors.vendorPackageId" class="text-[10px] text-red-500">{{ errors.vendorPackageId }}</p>
                </div>
                <div class="space-y-0.5">
                  <label class="text-[10px] font-bold text-gray-500 uppercase">Harga</label>
                  <input v-model="form.price" type="number" placeholder="0" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary" />
                </div>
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
                  <input v-model="form.username" :placeholder="form.memberType === 'static' ? '123.456.789.1' : 'Username'" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary" />
                </div>
                <div v-if="form.memberType !== 'static'" class="space-y-0.5">
                  <label class="text-[10px] font-bold text-gray-500 uppercase">Password</label>
                  <div class="relative">
                    <input :type="showAccountPass ? 'text' : 'password'" v-model="form.accountPassword" placeholder="******" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 pr-8 text-xs outline-none focus:border-primary" />
                    <button type="button" @click="showAccountPass = !showAccountPass" class="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 cursor-pointer border-0 bg-transparent">
                      <AppIcon :name="showAccountPass ? 'eye' : 'eye-off'" size="13" />
                    </button>
                  </div>
                </div>
              </div>

              <div class="flex items-center gap-4 mt-3">
                <label class="flex items-center gap-1.5 text-[11px] text-gray-600 cursor-pointer"><input type="checkbox" v-model="form.isNewUser" class="w-3.5 h-3.5" /> Buat akun baru</label>
                <label class="flex items-center gap-1.5 text-[11px] text-gray-600 cursor-pointer"><input type="checkbox" v-model="form.autoSuspend" class="w-3.5 h-3.5" /> Auto Isolir</label>
                <label class="flex items-center gap-1.5 text-[11px] text-gray-600 cursor-pointer"><input type="checkbox" v-model="form.useRadius" class="w-3.5 h-3.5" /> User Radius</label>
              </div>
            </div>

            <div class="border-t border-gray-100 dark:border-slate-800 pt-3">
              <div class="space-y-0.5">
                <label class="text-[10px] font-bold text-gray-500 uppercase">Wilayah</label>
                <WSelect v-model="form.vendorRegionId" :options="regionList" option-label="name" option-value="id" placeholder="Pilih Wilayah" class="w-full" />
              </div>
              <div class="space-y-0.5 mt-3">
                <label class="text-[10px] font-bold text-gray-500 uppercase">Alamat</label>
                <textarea v-model="form.address" rows="2" placeholder="Alamat lengkap" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary resize-none"></textarea>
              </div>
            </div>
          </div>

          <!-- Tab 1: Dokumen -->
          <div v-if="tabIdx === 1">
            <DocumentForm
              :tabSelected="tabIdx"
              :nik="form.nik"
              :registered-date="form.registeredDate"
              :installation-date="form.installationDate"
              :customer-type="form.customerType"
              :image-home="form.imageHome"
              :document-list="form.documentList"
              :latitude="form.latitude"
              :longitude="form.longitude"
              @updateData="updateDocs"
            />
          </div>

          <!-- Tab 2: Tagihan -->
          <div v-if="tabIdx === 2">
            <TabBilling :memberData="form" :validate="errors" @updateBillingData="updateBilling" />
          </div>

          <!-- Tab 3: Pajak & Diskon -->
          <div v-if="tabIdx === 3">
            <TabTax :memberData="form" :validate="errors" @updateTaxData="updateTax" />
          </div>

          <!-- Tab 4: Instalasi -->
          <div v-if="tabIdx === 4" class="space-y-4">
            <div>
              <label class="text-[10px] font-bold text-gray-500 uppercase">Teknisi Pemasangan</label>
              <WSelect v-model="form.salesId" :options="technicianList" :option-label="technicianOptionLabel" option-value="id" :placeholder="loadingTechnicians ? 'Memuat...' : 'Pilih Teknisi'" :disabled="loadingTechnicians" class="w-full mt-1" />
            </div>

            <div>
              <label class="text-[10px] font-bold text-gray-500 uppercase">Biaya Pasang / Aktivasi (Rp)</label>
              <input v-model="form.installationFee" type="number" placeholder="0" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary mt-1" />
            </div>

            <div v-show="Number(form.installationFee) > 0">
              <label class="text-[10px] font-bold text-gray-500 uppercase">Sumber Dana (Masuk Ke)</label>
              <WSelect v-model="form.coaAccountId" :options="coaAssetList" :option-label="coaOptionLabel" option-value="id" placeholder="Cari akun aset..." searchable clearable class="w-full mt-1" />
            </div>
          </div>
        </div>

        <div class="flex justify-end gap-2 px-5 py-3 border-t border-gray-100 dark:border-slate-800">
          <button type="button" @click="emit('close')" class="px-4 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer border-0 bg-transparent">Batal</button>
          <button :disabled="loading" @click="submit" class="px-4 py-1.5 text-xs font-medium text-white bg-primary hover:bg-primary-dark disabled:opacity-50 rounded-lg cursor-pointer border-0">{{ loading ? 'Menyimpan...' : 'Simpan' }}</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
