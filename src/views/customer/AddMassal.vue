<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import ApiService from '@/service/ApiService'
import { useToastStore } from '@/stores/toast'
import { useMikrotikStore } from '@/store/modules/mikrotik'
import WikuIcon from '@/components/WikuIcon.vue'

const props = defineProps({
  scope: { type: String, default: 'customer' },
})
const isMitra = computed(() => props.scope === 'mitra')
const emit = defineEmits(['close', 'saved'])
const toast = useToastStore()
const mikrotikStore = useMikrotikStore()

const step = ref(1)
const mikrotikId = ref('')
const memberType = ref('hotspot')
const selectedPackageIds = ref([])
const pkgOpen = ref(false)

const servers = computed(() => mikrotikStore.list || [])
const packages = ref([])
const allMapping = ref([])
const odpList = ref([])
const summary = ref([])

const loadingPackages = ref(false)
const loadingUsers = ref(false)
const loadingSubmit = ref(false)

function formatCurrency(v) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(v || 0)
}

function togglePackage(id) {
  const i = selectedPackageIds.value.indexOf(id)
  if (i > -1) selectedPackageIds.value.splice(i, 1)
  else selectedPackageIds.value.push(id)
}

async function loadPackages() {
  if (memberType.value === 'static') { packages.value = []; return }
  loadingPackages.value = true
  try {
    const res = await ApiService.query('isp/package/list', { params: { type: memberType.value, pageSize: 100 } })
    if (res.data?.success) packages.value = res.data.data.rows || []
  } catch { packages.value = [] } finally { loadingPackages.value = false }
}

async function loadMapping() {
  try {
    const res = await ApiService.query('isp/package/all_mapping')
    if (res.data?.success) allMapping.value = res.data.data || []
  } catch { allMapping.value = [] }
}

async function loadOdp() {
  try {
    const res = await ApiService.query('isp/odp/list', { params: {} })
    const rows = res.data?.success ? (res.data.data.rows || []) : []
    odpList.value = mikrotikId.value
      ? rows.filter(o => String(o.vendorMikrotikId) === String(mikrotikId.value))
      : rows
  } catch { odpList.value = [] }
}

async function loadExistingUsernames() {
  if (isMitra.value) return new Set()
  try {
    const res = await ApiService.query('isp/customer/list', { params: { pageSize: 1000 } })
    const rows = res.data?.success ? (res.data.data.rows || []) : []
    const filtered = rows.filter(r => String(r.vendor?.vendorMikrotikId) === String(mikrotikId.value))
    return new Set(filtered.map(r => r.username).filter(Boolean))
  } catch {}
  return new Set()
}

function newRow(model) {
  return {
    model: {
      name: '', email: '', whatsappNo: '', vendorPackageId: '', username: '',
      password: '', profile: null, price: '', vendorOdpId: '', billingDate: '15',
      dueDateInterval: 5, isolirInterval: 0, hotspotId: null, address: '',
      ...model,
    },
    validate: {},
  }
}

async function goToSummary() {
  if (!mikrotikId.value) {
    toast.error('Gagal', 'Pilih server terlebih dahulu', 3000)
    return
  }
  if (memberType.value !== 'static' && selectedPackageIds.value.length === 0) {
    toast.error('Gagal', 'Pilih paket terlebih dahulu', 3000)
    return
  }

  loadingUsers.value = true
  try {
    const [usersRes, existingUsernames] = await Promise.all([
      ApiService.query('isp/mikrotik/list_users', { params: { mikrotikId: mikrotikId.value, type: memberType.value } }),
      loadExistingUsernames(),
    ])

    const users = usersRes.data?.success ? (usersRes.data.data || []) : []
    let rows = []

    if (memberType.value === 'static') {
      rows = users.map(u => newRow({
        name: u.address || u.name || '',
        username: u.address || u.name || '',
        password: '1234',
        price: '',
      }))
    } else {
      const selectedMappings = allMapping.value.filter(
        m => selectedPackageIds.value.includes(m.vendorPackageId) && String(m.vendorMikrotikId) === String(mikrotikId.value)
      )
      const matched = users.filter(u =>
        selectedMappings.some(m => m.profile === u.profile) && !existingUsernames.has(u.name)
      )
      rows = matched.map(u => {
        const map = selectedMappings.find(m => m.profile === u.profile)
        const pkg = packages.value.find(p => p.id === map?.vendorPackageId)
        return newRow({
          name: u.name,
          username: u.name,
          password: u.password || '',
          profile: u.profile || null,
          vendorPackageId: pkg?.id ?? '',
          price: pkg?.price ?? '',
          hotspotId: u['.id'] ?? null,
        })
      })
    }

    if (rows.length === 0) {
      toast.warn('Info', 'Tidak ada akun baru yang bisa diimpor dari router ini', 4000)
      return
    }

    summary.value = rows
    step.value = 2
  } catch (e) {
    toast.error('Gagal', 'Gagal mengambil data dari router', 4000)
  } finally {
    loadingUsers.value = false
  }
}

function removeRow(index) {
  summary.value.splice(index, 1)
}

const SKIP_VALIDATE = ['vendorOdpId', 'address', 'email', 'whatsappNo', 'hotspotId', 'profile', 'billingDate', 'dueDateInterval', 'isolirInterval']

function validateAll() {
  let ok = true
  summary.value.forEach(row => {
    row.validate = {}
    Object.keys(row.model).forEach(field => {
      if (SKIP_VALIDATE.includes(field)) return
      if (field === 'vendorPackageId' && memberType.value === 'static') return
      const v = row.model[field]
      if (v === '' || v === null || v === undefined) {
        row.validate[field] = 'Wajib di isi'
        ok = false
      }
    })
  })
  return ok
}

async function submitBulk() {
  if (!validateAll()) {
    toast.error('Gagal', 'Beberapa kolom belum diisi', 4000)
    return
  }
  loadingSubmit.value = true
  try {
    const endpoint = isMitra.value ? 'isp/mitra/bulk_create' : 'isp/member/bulk_create'
    const res = await ApiService.post(endpoint, {
      memberType: memberType.value,
      mikrotikSelect: mikrotikId.value,
      data: summary.value.map(item => item.model),
    }, { headers: { 'Content-Type': 'application/json' } })

    if (res.data?.success) {
      toast.success('Berhasil', res.data.message || (isMitra.value ? 'Mitra berhasil ditambahkan' : 'Pelanggan berhasil ditambahkan'), 5000)
      emit('saved')
      emit('close')
    } else {
      toast.error('Gagal', res.data?.message || 'Gagal menambahkan pelanggan', 5000)
    }
  } catch (e) {
    const d = e.response?.data
    if (d?.message === 'Validasi Gagal' && Array.isArray(d.error)) {
      d.error.forEach(item => {
        if (summary.value[item.index]) {
          summary.value[item.index].validate[item.path] = item.message
        }
      })
      toast.error('Gagal', 'Ada data yang tidak valid', 4000)
    } else {
      toast.error('Error', d?.message || 'Terjadi kesalahan', 5000)
    }
  } finally {
    loadingSubmit.value = false
  }
}

watch(mikrotikId, () => {
  selectedPackageIds.value = []
  loadPackages()
  loadOdp()
})

onMounted(async () => {
  await Promise.all([mikrotikStore.fetchMikrotik(), loadMapping()])
  if (servers.value.length === 1) mikrotikId.value = servers.value[0].id
  else if (servers.value.length > 0) mikrotikId.value = servers.value[0].id
})
</script>

<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-[9995] flex items-center justify-center p-3 sm:p-4">
      <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" />
      <div class="relative bg-white dark:bg-slate-900 rounded-xl shadow-xl w-full flex flex-col"
        :class="step === 1 ? 'max-w-lg' : 'max-w-6xl'"
        :style="step === 1 ? '' : 'max-height: calc(100dvh - 1.5rem)'">
        <div class="flex items-center gap-2 px-5 pt-5 pb-3 border-b border-gray-100 dark:border-slate-800 shrink-0">
          <WikuIcon name="list-plus" size="16" class="text-primary" />
          <span class="text-sm font-bold text-gray-900 dark:text-white">Tambah {{ isMitra ? 'Mitra' : 'Pelanggan' }} Massal</span>
          <span v-if="step === 2" class="text-[11px] text-gray-400">— Total {{ summary.length }} User</span>
          <button @click="emit('close')" class="ml-auto text-gray-400 hover:text-gray-600 cursor-pointer border-0 bg-transparent">
            <WikuIcon name="x" size="16" />
          </button>
        </div>

        <!-- STEP 1 -->
        <div v-if="step === 1" class="px-5 py-4 space-y-4">
          <div class="space-y-0.5">
            <label class="text-[10px] font-bold text-gray-500 uppercase">Server</label>
            <WSelect v-model="mikrotikId" :options="servers" option-label="name" option-value="id" placeholder="Pilih Server" class="w-full" />
          </div>

          <div class="space-y-0.5">
            <label class="text-[10px] font-bold text-gray-500 uppercase">Tipe Service</label>
            <div class="flex items-center gap-4 mt-1">
              <label class="flex items-center gap-1 text-xs cursor-pointer"><input type="radio" v-model="memberType" value="hotspot" @change="selectedPackageIds = []; loadPackages()" /> Hotspot</label>
              <label class="flex items-center gap-1 text-xs cursor-pointer"><input type="radio" v-model="memberType" value="ppoe" @change="selectedPackageIds = []; loadPackages()" /> PPPoE</label>
              <label class="flex items-center gap-1 text-xs cursor-pointer"><input type="radio" v-model="memberType" value="static" @change="selectedPackageIds = []; loadPackages()" /> IP Static</label>
            </div>
          </div>

          <div v-if="memberType !== 'static'" class="space-y-0.5">
            <label class="text-[10px] font-bold text-gray-500 uppercase">Paket</label>
            <div class="relative mt-1">
              <button @click="pkgOpen = !pkgOpen" :disabled="loadingPackages" class="w-full flex items-center justify-between gap-2 rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-left outline-none focus:border-primary cursor-pointer disabled:opacity-50">
                <span :class="selectedPackageIds.length ? 'text-gray-800 dark:text-slate-200' : 'text-gray-400'">
                  {{ loadingPackages ? 'Memuat paket...' : (selectedPackageIds.length ? selectedPackageIds.length + ' paket dipilih' : 'Pilih Paket') }}
                </span>
                <WikuIcon name="chevron-down" size="12" class="text-gray-400" />
              </button>
              <div v-if="pkgOpen" @click="pkgOpen = false" class="fixed inset-0 z-10" />
              <div v-if="pkgOpen" class="absolute left-0 right-0 top-full mt-1 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg shadow-lg z-20 max-h-56 overflow-y-auto">
                <div v-if="packages.length === 0" class="px-3 py-3 text-xs text-gray-400">Belum ada paket untuk tipe ini</div>
                <label v-for="p in packages" :key="p.id" class="flex items-center gap-2 px-3 py-2 text-xs cursor-pointer hover:bg-gray-50 dark:hover:bg-slate-700">
                  <input type="checkbox" :checked="selectedPackageIds.includes(p.id)" @change="togglePackage(p.id)" class="w-3.5 h-3.5" />
                  <span class="text-gray-700 dark:text-slate-300">{{ p.name }}</span>
                  <span class="ml-auto text-gray-400">{{ formatCurrency(p.price) }}</span>
                </label>
              </div>
            </div>
          </div>

          <p class="text-[10px] text-gray-400">Akun yang sudah ada di router akan ditampilkan untuk diimpor sebagai pelanggan.</p>
        </div>

        <!-- STEP 2 -->
        <div v-else class="flex-1 overflow-auto px-3 sm:px-5 py-3">
          <div v-if="summary.length === 0" class="text-center text-gray-400 text-xs py-10">Tidak ada data</div>
          <div v-for="(row, i) in summary" :key="i" class="border border-gray-100 dark:border-slate-800 rounded-lg p-3 mb-2">
            <div class="flex flex-wrap gap-2">
              <div class="flex-1 min-w-[130px]">
                <label class="text-[10px] text-gray-400">Nama</label>
                <input v-model="row.model.name" class="w-full rounded border px-2 py-1 text-xs outline-none focus:border-primary" :class="row.validate.name ? 'border-red-400' : 'border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800'" />
                <p v-if="row.validate.name" class="text-[10px] text-red-500">{{ row.validate.name }}</p>
              </div>
              <div class="flex-1 min-w-[110px]">
                <label class="text-[10px] text-gray-400">No. WA</label>
                <input v-model="row.model.whatsappNo" class="w-full rounded border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs outline-none focus:border-primary" />
              </div>
              <div v-if="memberType !== 'static'" class="flex-1 min-w-[140px]">
                <label class="text-[10px] text-gray-400">Paket</label>
                <WSelect v-model="row.model.vendorPackageId" :options="packages" option-label="name" option-value="id" placeholder="Paket" size="xs" :error="!!row.validate.vendorPackageId" class="w-full" />
                <p v-if="row.validate.vendorPackageId" class="text-[10px] text-red-500">{{ row.validate.vendorPackageId }}</p>
              </div>
              <div class="flex-1 min-w-[110px]">
                <label class="text-[10px] text-gray-400">{{ memberType === 'static' ? 'IP' : 'Username' }}</label>
                <input v-model="row.model.username" disabled class="w-full rounded border border-gray-200 dark:border-slate-700 bg-gray-100 dark:bg-slate-800 px-2 py-1 text-xs text-gray-500 outline-none" />
                <p v-if="row.validate.username" class="text-[10px] text-red-500">{{ row.validate.username }}</p>
              </div>
              <div class="flex-0 min-w-[90px]">
                <label class="text-[10px] text-gray-400">Password</label>
                <input v-model="row.model.password" :disabled="memberType !== 'static'" class="w-full rounded border px-2 py-1 text-xs outline-none focus:border-primary" :class="[row.validate.password ? 'border-red-400' : 'border-gray-300 dark:border-slate-700', memberType !== 'static' ? 'bg-gray-100 dark:bg-slate-800 text-gray-500' : 'bg-white dark:bg-slate-800']" />
                <p v-if="row.validate.password" class="text-[10px] text-red-500">{{ row.validate.password }}</p>
              </div>
              <div v-if="memberType === 'ppoe' || memberType === 'static'" class="flex-1 min-w-[110px]">
                <label class="text-[10px] text-gray-400">ODP</label>
                <WSelect v-model="row.model.vendorOdpId" :options="odpList" option-label="name" option-value="id" placeholder="Pilih" size="xs" class="w-full" />
              </div>
              <div class="flex-0 min-w-[90px]">
                <label class="text-[10px] text-gray-400">Harga</label>
                <input v-model="row.model.price" type="number" class="w-full rounded border px-2 py-1 text-xs outline-none focus:border-primary" :class="row.validate.price ? 'border-red-400' : 'border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800'" />
                <p v-if="row.validate.price" class="text-[10px] text-red-500">{{ row.validate.price }}</p>
              </div>
              <div class="flex-0 min-w-[70px]">
                <label class="text-[10px] text-gray-400">Tagihan</label>
                <input v-model="row.model.billingDate" type="number" min="1" max="31" class="w-full rounded border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs outline-none focus:border-primary" />
              </div>
              <div class="flex-0 min-w-[70px]">
                <label class="text-[10px] text-gray-400">Jth Tempo</label>
                <input v-model="row.model.dueDateInterval" type="number" min="0" class="w-full rounded border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs outline-none focus:border-primary" />
              </div>
              <div class="flex-0 min-w-[70px]">
                <label class="text-[10px] text-gray-400">Isolir</label>
                <input v-model="row.model.isolirInterval" type="number" min="0" class="w-full rounded border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs outline-none focus:border-primary" />
              </div>
              <div class="flex items-end">
                <button @click="removeRow(i)" class="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded cursor-pointer border-0 bg-transparent" title="Hapus baris">
                  <WikuIcon name="trash-2" size="14" />
                </button>
              </div>
            </div>
          </div>
        </div>

        <div class="flex justify-between gap-2 px-5 py-3 border-t border-gray-100 dark:border-slate-800 shrink-0">
          <button v-if="step === 2" @click="step = 1" class="px-4 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer border-0 bg-transparent">Kembali</button>
          <span v-else />
          <div class="flex gap-2">
            <button @click="emit('close')" class="px-4 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer border-0 bg-transparent">Batal</button>
            <button v-if="step === 1" :disabled="loadingUsers" @click="goToSummary" class="px-4 py-1.5 text-xs font-medium text-white bg-primary hover:bg-primary-dark disabled:opacity-50 rounded-lg cursor-pointer border-0">
              {{ loadingUsers ? 'Memuat...' : 'Lanjutkan' }}
            </button>
            <button v-else :disabled="loadingSubmit" @click="submitBulk" class="px-4 py-1.5 text-xs font-medium text-white bg-primary hover:bg-primary-dark disabled:opacity-50 rounded-lg cursor-pointer border-0">
              {{ loadingSubmit ? 'Menyimpan...' : 'Simpan' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
