<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue'
import { useToastStore } from '@/stores/toast'
import { useConfirmStore } from '@/stores/confirm'
import { useAuthStore } from '@/store/auth'
import AppIcon from '@/components/AppIcon.vue'
import ApiService from '@/service/ApiService'

const toast = useToastStore()
const confirm = useConfirmStore()
const auth = useAuthStore()

const canCreateStaff = computed(() => auth.hasPermission('user_manager_create'))
const canUpdateStaff = computed(() => auth.hasPermission('user_manager_update'))
const canDeleteStaff = computed(() => auth.hasPermission('user_manager_delete'))

const staffList = ref([])
const loading = ref(true)
const search = ref('')
const roleFilter = ref('')
const page = ref(1)
const pageSize = ref(10)
const total = ref(0)
const grandTotal = ref(0)
const roles = ref([])
const mikrotiks = ref([])
const regions = ref([])
let searchTimer = null

const showForm = ref(false)
const formMode = ref('add')
const submitting = ref(false)
const formData = reactive({
  id: null,
  name: '',
  email: '',
  password: '',
  whatsappNo: '',
  roleName: '',
  mikrotikList: [],
  regionList: [],
  salaryType: 'commission',
  feeAmount: 0,
  canSendWa: false,
})
const formErrors = ref({})

const roleOptions = computed(() =>
  roles.value.map(r => ({ name: r.name, value: r.name }))
)

const stats = computed(() => ({
  total: grandTotal.value,
  online: staffList.value.filter(s => s.isOnline).length,
  role: new Set(staffList.value.map(s => s.roleName).filter(Boolean)).size,
}))

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize.value)))

const isPenagih = computed(() => formData.roleName === 'Penagih')

onMounted(() => {
  fetchStaff()
  fetchGrandTotal()
  fetchRoles()
  fetchMikrotik()
  fetchRegions()
})

function fetchGrandTotal() {
  ApiService.query('isp/user/list', { params: { page: 1, pageSize: 1 } })
    .then(res => {
      if (res.data?.success) {
        const data = res.data.data
        grandTotal.value = Array.isArray(data) ? data.length : (data?.count || 0)
      }
    })
    .catch(() => {})
}

watch(search, () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => { page.value = 1; fetchStaff() }, 400)
})

watch(roleFilter, () => {
  page.value = 1
  fetchStaff()
})

function fetchStaff() {
  loading.value = true
  ApiService.query('isp/user/list', {
    params: {
      page: page.value,
      pageSize: pageSize.value,
      search: search.value || undefined,
      roleName: roleFilter.value || undefined,
    },
  })
    .then(res => {
      if (res.data?.success) {
        const data = res.data.data
        staffList.value = Array.isArray(data) ? data : (data?.rows || [])
        total.value = Array.isArray(data) ? data.length : (data?.count || 0)
      } else {
        staffList.value = []
        total.value = 0
      }
    })
    .catch(() => { staffList.value = []; total.value = 0 })
    .finally(() => { loading.value = false })
}

function goTo(p) {
  if (p < 1 || p > totalPages.value) return
  page.value = p
  fetchStaff()
}

function fetchRoles() {
  ApiService.query('isp/role/list', { params: { pageSize: 100 } })
    .then(res => {
      if (res.data?.success) {
        const data = res.data.data
        roles.value = Array.isArray(data) ? data : (data?.rows || [])
      }
    })
    .catch(() => {})
}

function fetchMikrotik() {
  ApiService.query('isp/mikrotik/list')
    .then(res => {
      if (res.data?.success) mikrotiks.value = res.data.data || []
    })
    .catch(() => {})
}

function fetchRegions() {
  ApiService.query('isp/region/list')
    .then(res => {
      if (res.data?.success) {
        const data = res.data.data
        regions.value = Array.isArray(data) ? data : (data?.rows || [])
      }
    })
    .catch(() => {})
}

function resetForm() {
  formData.id = null
  formData.name = ''
  formData.email = ''
  formData.password = ''
  formData.whatsappNo = ''
  formData.roleName = ''
  formData.mikrotikList = []
  formData.regionList = []
  formData.salaryType = 'commission'
  formData.feeAmount = 0
  formData.canSendWa = false
  formErrors.value = {}
}

function openAdd() {
  if (!canCreateStaff.value) return
  formMode.value = 'add'
  resetForm()
  showForm.value = true
}

function openEdit(staff) {
  if (!canUpdateStaff.value) return
  formMode.value = 'edit'
  resetForm()
  const up = staff.user_permissions || staff.user_permission || staff.UserPermissions || {}
  formData.id = staff.id
  formData.name = staff.name || ''
  formData.email = staff.email || ''
  formData.whatsappNo = up.whatsappNo || ''
  formData.roleName = staff.roleName || ''
  formData.mikrotikList = up.mikrotikAccessList
    ? String(up.mikrotikAccessList).split(',').map(v => Number(v.trim())).filter(Boolean)
    : []
  formData.regionList = up.regionAccessList
    ? String(up.regionAccessList).split(',').map(v => Number(v.trim())).filter(Boolean)
    : []
  formData.salaryType = up.salaryType || 'commission'
  formData.feeAmount = up.feeAmount || 0
  formData.canSendWa = !!up.canSendWa
  showForm.value = true
}

function toggleMikrotik(id) {
  const i = formData.mikrotikList.indexOf(id)
  if (i >= 0) formData.mikrotikList.splice(i, 1)
  else formData.mikrotikList.push(id)
}

function toggleRegion(id) {
  const i = formData.regionList.indexOf(id)
  if (i >= 0) formData.regionList.splice(i, 1)
  else formData.regionList.push(id)
}

function mapErrors(data) {
  const list = data?.error
  if (Array.isArray(list)) {
    list.forEach(e => { if (e?.path) formErrors.value[e.path] = e.message })
  }
}

function submitForm() {
  formErrors.value = {}
  if (!formData.name.trim()) { formErrors.value.name = 'Nama wajib diisi'; return }
  if (!formData.email.trim()) { formErrors.value.email = 'Email wajib diisi'; return }
  if (formMode.value === 'add' && !formData.password) { formErrors.value.password = 'Password wajib diisi'; return }
  if (!formData.roleName) { formErrors.value.roleName = 'Role wajib dipilih'; return }
  if (formData.roleName !== 'Full Admin' && formData.mikrotikList.length === 0) {
    formErrors.value.mikrotikList = 'Pilih minimal 1 akses mikrotik'
    return
  }
  submitting.value = true
  const payload = {
    name: formData.name,
    email: formData.email,
    whatsappNo: formData.whatsappNo,
    roleName: formData.roleName,
    permissions: [],
    mikrotikList: formData.mikrotikList,
    regionList: formData.regionList,
    salaryType: formData.salaryType,
    feeAmount: formData.feeAmount,
  }
  if (formData.password) payload.password = formData.password
  const call = formMode.value === 'add'
    ? ApiService.post('isp/user/create', payload)
    : ApiService.put(`isp/user/update/${formData.id}`, payload)

  call
    .then(res => {
      if (res.data?.success) {
        toast.success('Berhasil', res.data.message || (formMode.value === 'add' ? 'Staff ditambahkan' : 'Staff diperbarui'), 3000)
        showForm.value = false
        if (formMode.value === 'add') page.value = 1
        fetchStaff()
        fetchGrandTotal()
      } else {
        mapErrors(res.data)
        toast.error('Gagal', res.data?.message || 'Terjadi kesalahan', 3000)
      }
    })
    .catch(e => {
      mapErrors(e.response?.data)
      toast.error('Error', e.response?.data?.message || 'Gagal menghubungi server', 3000)
    })
    .finally(() => { submitting.value = false })
}

function confirmDelete(staff) {
  if (!canDeleteStaff.value) return
  confirm.show({
    message: `Hapus staff "${staff.name || staff.email}"?`,
    title: 'Hapus Staff',
    acceptLabel: 'Hapus',
    rejectLabel: 'Batal',
    onAccept: () => {
      ApiService.delete(`isp/user/delete/${staff.id}`)
        .then(res => {
          if (res.data?.success) {
            toast.success('Berhasil', res.data.message || 'Staff dihapus', 3000)
            fetchStaff()
            fetchGrandTotal()
          } else {
            toast.error('Gagal', res.data?.message || 'Gagal menghapus', 3000)
          }
        })
        .catch(() => { toast.error('Error', 'Gagal menghubungi server', 3000) })
    },
  })
}

function initials(name) {
  return (name || '?').trim().charAt(0).toUpperCase()
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <h1 class="text-sm font-bold text-gray-900 dark:text-white">Daftar Staff</h1>
        <p class="text-[10px] text-gray-500 dark:text-[#8e8e8e]">Kelola pengguna dan staff ISP</p>
      </div>
      <button v-if="canCreateStaff" @click="openAdd" class="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-primary hover:bg-primary-hover rounded-lg transition-colors">
        <AppIcon name="plus" size="13" />
        <span>Tambah Staff</span>
      </button>
    </div>

    <div class="grid grid-cols-3 gap-2 sm:gap-3">
      <div class="bg-white dark:bg-[#151515] rounded-lg border border-gray-100 dark:border-[#2a2a2a] p-2 sm:p-3">
        <div class="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <div class="w-6 h-6 sm:w-8 sm:h-8 rounded-md sm:rounded-lg bg-primary/10 flex items-center justify-center shrink-0"><AppIcon name="users" size="13" class="text-primary" /></div>
          <div class="min-w-0">
            <p class="text-xs sm:text-base font-bold text-gray-900 dark:text-white leading-none">{{ stats.total }}</p>
            <p class="text-[8px] sm:text-[10px] text-gray-500 dark:text-[#8e8e8e] leading-tight mt-0.5">Total Staff</p>
          </div>
        </div>
      </div>
      <div class="bg-white dark:bg-[#151515] rounded-lg border border-gray-100 dark:border-[#2a2a2a] p-2 sm:p-3">
        <div class="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <div class="w-6 h-6 sm:w-8 sm:h-8 rounded-md sm:rounded-lg bg-green-500/10 flex items-center justify-center shrink-0"><AppIcon name="wifi" size="13" class="text-green-500" /></div>
          <div class="min-w-0">
            <p class="text-xs sm:text-base font-bold text-gray-900 dark:text-white leading-none">{{ stats.online }}</p>
            <p class="text-[8px] sm:text-[10px] text-gray-500 dark:text-[#8e8e8e] leading-tight mt-0.5">Online</p>
          </div>
        </div>
      </div>
      <div class="bg-white dark:bg-[#151515] rounded-lg border border-gray-100 dark:border-[#2a2a2a] p-2 sm:p-3">
        <div class="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <div class="w-6 h-6 sm:w-8 sm:h-8 rounded-md sm:rounded-lg bg-primary/10 flex items-center justify-center shrink-0"><AppIcon name="shield" size="13" class="text-primary" /></div>
          <div class="min-w-0">
            <p class="text-xs sm:text-base font-bold text-gray-900 dark:text-white leading-none">{{ stats.role }}</p>
            <p class="text-[8px] sm:text-[10px] text-gray-500 dark:text-[#8e8e8e] leading-tight mt-0.5">Role</p>
          </div>
        </div>
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <div class="relative flex-1 min-w-[180px]">
        <AppIcon name="search" size="13" class="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
        <input v-model="search" placeholder="Cari nama, email, atau role..."
          class="w-full rounded-lg border border-gray-300 dark:border-[#333] bg-white dark:bg-[#222] pl-8 pr-3 py-1.5 text-xs text-gray-700 dark:text-[#a3a3a3] outline-none focus:border-primary transition-colors" />
      </div>
      <WSelect v-model="roleFilter" :options="roleOptions" option-label="name" option-value="value" placeholder="Semua Role" clearable size="sm" class="w-40" />
      <button @click="fetchStaff" title="Muat ulang" class="flex-shrink-0 inline-flex items-center justify-center rounded-lg p-1.5 text-gray-500 dark:text-[#8e8e8e] hover:bg-gray-100 dark:hover:bg-[#222] transition-colors">
        <AppIcon name="refresh-cw" size="13" />
      </button>
    </div>

    <div v-if="loading" class="bg-white dark:bg-[#151515] rounded-xl border border-gray-100 dark:border-[#2a2a2a] divide-y divide-gray-100 dark:divide-[#2a2a2a]">
      <div v-for="n in 5" :key="n" class="flex items-center gap-3 p-3">
        <div class="w-9 h-9 rounded-full bg-gray-100 dark:bg-[#222] animate-pulse" />
        <div class="flex-1 space-y-1.5">
          <div class="h-3.5 w-32 bg-gray-100 dark:bg-[#222] rounded animate-pulse" />
          <div class="h-3 w-48 bg-gray-100 dark:bg-[#222] rounded animate-pulse" />
        </div>
      </div>
    </div>

    <div v-else-if="staffList.length === 0"
      class="flex flex-col items-center py-16 bg-white dark:bg-[#151515] rounded-2xl border-2 border-dashed border-gray-200 dark:border-[#333]">
      <div class="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center mb-2">
        <AppIcon name="users" size="20" class="text-primary" />
      </div>
      <p class="text-xs text-gray-500 dark:text-[#8e8e8e]">{{ (search || roleFilter) ? 'Staff tidak ditemukan' : 'Belum ada staff' }}</p>
    </div>

    <div v-else class="bg-white dark:bg-[#151515] rounded-xl border border-gray-100 dark:border-[#2a2a2a] overflow-hidden">
      <div class="hidden sm:grid grid-cols-12 gap-3 px-4 py-2 bg-gray-50 dark:bg-[#1c1c1c] border-b border-gray-100 dark:border-[#2a2a2a] text-[10px] font-bold uppercase tracking-wider text-gray-400">
        <div class="col-span-5">Staff</div>
        <div class="col-span-3">Role</div>
        <div class="col-span-2">WhatsApp</div>
        <div class="col-span-2 text-right">Aksi</div>
      </div>
      <div v-for="staff in staffList" :key="staff.id"
        class="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-3 items-center px-4 py-3 border-b border-gray-100 dark:border-[#2a2a2a] last:border-0 hover:bg-gray-50/60 dark:hover:bg-[#1a1a1a] transition-colors">
        <div class="col-span-5 flex items-center gap-3 min-w-0">
          <div class="relative shrink-0">
            <div class="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-[12px] font-bold text-primary">
              {{ initials(staff.name) }}
            </div>
            <span class="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white dark:border-[#151515]" :class="staff.isOnline ? 'bg-green-500' : 'bg-gray-300 dark:bg-[#444]'" />
          </div>
          <div class="min-w-0">
            <p class="text-[13px] font-semibold text-gray-900 dark:text-white truncate">{{ staff.name || '-' }}</p>
            <p class="text-[11px] text-gray-500 dark:text-[#8e8e8e] truncate">{{ staff.email }}</p>
          </div>
        </div>
        <div class="col-span-3">
          <span v-if="staff.roleName" class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-primary/10 text-primary">{{ staff.roleName }}</span>
          <span v-else class="text-[11px] text-gray-400">-</span>
        </div>
        <div class="col-span-2 text-[11px] text-gray-500 dark:text-[#8e8e8e]">{{ (staff.user_permissions || staff.user_permission || {}).whatsappNo || '-' }}</div>
        <div class="col-span-2 flex sm:justify-end items-center gap-1">
          <button v-if="canUpdateStaff" @click="openEdit(staff)" title="Edit" class="p-1.5 rounded-lg text-gray-500 dark:text-[#8e8e8e] hover:bg-gray-100 dark:hover:bg-[#222] transition-colors">
            <AppIcon name="pencil" size="13" />
          </button>
          <button v-if="canDeleteStaff" @click="confirmDelete(staff)" title="Hapus" class="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">
            <AppIcon name="trash-2" size="13" />
          </button>
        </div>
      </div>
      <div v-if="!loading && total > 0" class="flex items-center justify-between px-4 py-2 border-t border-gray-200 dark:border-[#262626] text-[11px] text-gray-500 dark:text-[#878787]">
        <span>{{ total }} staff</span>
        <div class="flex items-center gap-1">
          <button @click="goTo(page - 1)" :disabled="page === 1" class="px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-[#222] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer border-0 bg-transparent">&lsaquo;</button>
          <button v-for="p in totalPages" :key="p" @click="goTo(p)" :class="['px-2 py-1 rounded min-w-[24px] text-center cursor-pointer border-0', p === page ? 'bg-primary text-white' : 'bg-transparent text-gray-500 dark:text-[#878787] hover:bg-gray-100 dark:hover:bg-[#222]']">{{ p }}</button>
          <button @click="goTo(page + 1)" :disabled="page === totalPages" class="px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-[#222] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer border-0 bg-transparent">&rsaquo;</button>
        </div>
      </div>
    </div>

    <Teleport to="body">
      <div v-if="showForm" class="fixed inset-0 z-[9995] flex items-center justify-center p-3 sm:p-4">
        <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" />
        <div class="relative bg-white dark:bg-[#151515] rounded-xl shadow-xl w-full max-w-2xl max-h-[calc(100dvh-1.5rem)] sm:max-h-[92vh] flex flex-col">
          <div class="flex items-center justify-between px-5 py-3 border-b border-gray-100 dark:border-[#2a2a2a] shrink-0">
            <h2 class="text-sm font-bold text-gray-900 dark:text-white">{{ formMode === 'add' ? 'Tambah Staff' : 'Edit Staff' }}</h2>
            <button @click="showForm = false" class="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"><AppIcon name="x" size="16" /></button>
          </div>

          <div class="flex-1 overflow-y-auto p-5 space-y-4">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div class="space-y-1">
                <label class="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-[#8e8e8e]">Nama Lengkap</label>
                <input v-model="formData.name" placeholder="Nama staff"
                  class="w-full rounded-lg border px-3 py-2 text-xs bg-white dark:bg-[#222] text-gray-700 dark:text-[#a3a3a3] outline-none focus:border-primary transition-colors" :class="formErrors.name ? 'border-red-400' : 'border-gray-300 dark:border-[#333]'" />
                <p v-if="formErrors.name" class="text-[10px] text-red-500">{{ formErrors.name }}</p>
              </div>
              <div class="space-y-1">
                <label class="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-[#8e8e8e]">Email</label>
                <input v-model="formData.email" type="email" placeholder="email@contoh.com"
                  class="w-full rounded-lg border px-3 py-2 text-xs bg-white dark:bg-[#222] text-gray-700 dark:text-[#a3a3a3] outline-none focus:border-primary transition-colors" :class="formErrors.email ? 'border-red-400' : 'border-gray-300 dark:border-[#333]'" />
                <p v-if="formErrors.email" class="text-[10px] text-red-500">{{ formErrors.email }}</p>
              </div>
              <div class="space-y-1">
                <label class="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-[#8e8e8e]">Password {{ formMode === 'edit' ? '(kosongkan jika tidak diubah)' : '' }}</label>
                <input v-model="formData.password" type="password" :placeholder="formMode === 'edit' ? '••••••' : 'Password'"
                  class="w-full rounded-lg border px-3 py-2 text-xs bg-white dark:bg-[#222] text-gray-700 dark:text-[#a3a3a3] outline-none focus:border-primary transition-colors" :class="formErrors.password ? 'border-red-400' : 'border-gray-300 dark:border-[#333]'" />
                <p v-if="formErrors.password" class="text-[10px] text-red-500">{{ formErrors.password }}</p>
              </div>
              <div class="space-y-1">
                <label class="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-[#8e8e8e]">No. WhatsApp</label>
                <input v-model="formData.whatsappNo" placeholder="08123456789"
                  class="w-full rounded-lg border border-gray-300 dark:border-[#333] px-3 py-2 text-xs bg-white dark:bg-[#222] text-gray-700 dark:text-[#a3a3a3] outline-none focus:border-primary transition-colors" />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div class="space-y-1">
                <label class="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-[#8e8e8e]">Role</label>
                <WSelect v-model="formData.roleName" :options="roleOptions" option-label="name" option-value="value" placeholder="Pilih Role" class="w-full" :error="!!formErrors.roleName" />
                <p v-if="formErrors.roleName" class="text-[10px] text-red-500">{{ formErrors.roleName }}</p>
              </div>
              <div v-if="isPenagih" class="space-y-1">
                <label class="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-[#8e8e8e]">Tipe Gaji</label>
                <WSelect v-model="formData.salaryType" :options="[{ label: 'Komisi', value: 'commission' }, { label: 'Tetap', value: 'fixed' }]" class="w-full" />
              </div>
              <div v-if="isPenagih" class="space-y-1">
                <label class="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-[#8e8e8e]">Nominal Gaji/Komisi (Rp)</label>
                <input v-model.number="formData.feeAmount" type="number" min="0" placeholder="0"
                  class="w-full rounded-lg border border-gray-300 dark:border-[#333] px-3 py-2 text-xs bg-white dark:bg-[#222] text-gray-700 dark:text-[#a3a3a3] outline-none focus:border-primary transition-colors" />
              </div>
            </div>

            <div class="space-y-2">
              <label class="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-[#8e8e8e]">Akses Mikrotik</label>
              <div v-if="mikrotiks.length" class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-44 overflow-y-auto pr-1">
                <label v-for="m in mikrotiks" :key="m.id" class="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-[#333] bg-gray-50/50 dark:bg-[#222]/40 cursor-pointer">
                  <input type="checkbox" :checked="formData.mikrotikList.includes(m.id)" @change="toggleMikrotik(m.id)" class="rounded border-gray-300 dark:border-[#555]" />
                  <span class="text-xs text-gray-700 dark:text-[#a3a3a3] truncate">{{ m.name }}</span>
                </label>
              </div>
              <p v-else class="text-[11px] text-gray-400">Belum ada mikrotik</p>
              <p v-if="formErrors.mikrotikList" class="text-[10px] text-red-500">{{ formErrors.mikrotikList }}</p>
            </div>

            <div v-if="regions.length" class="space-y-2">
              <label class="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-[#8e8e8e]">Akses Wilayah <span class="text-gray-400 normal-case font-normal">(opsional)</span></label>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-44 overflow-y-auto pr-1">
                <label v-for="r in regions" :key="r.id" class="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-[#333] bg-gray-50/50 dark:bg-[#222]/40 cursor-pointer">
                  <input type="checkbox" :checked="formData.regionList.includes(r.id)" @change="toggleRegion(r.id)" class="rounded border-gray-300 dark:border-[#555]" />
                  <span class="text-xs text-gray-700 dark:text-[#a3a3a3] truncate">{{ r.name }}</span>
                </label>
              </div>
            </div>

          </div>

          <div class="flex justify-end gap-2 px-5 py-3 border-t border-gray-100 dark:border-[#2a2a2a] shrink-0">
            <button @click="showForm = false" class="px-4 py-2 text-[11px] font-medium text-gray-600 dark:text-gray-400 bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded-lg hover:bg-gray-200 dark:hover:bg-[#2a2a2a] transition-colors">Batal</button>
            <button @click="submitForm" :disabled="submitting" class="px-4 py-2 text-[11px] font-medium text-white bg-primary hover:bg-primary-hover disabled:opacity-50 rounded-lg transition-colors">{{ submitting ? 'Menyimpan...' : 'Simpan' }}</button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
