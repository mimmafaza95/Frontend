<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useToastStore } from '@/stores/toast'
import { useConfirmStore } from '@/stores/confirm'
import { useAuthStore } from '@/store/auth'
import AppIcon from '@/components/AppIcon.vue'
import ApiService from '@/service/ApiService'
import permissionsData from '@/assets/data/permissions.json'

const toast = useToastStore()
const confirm = useConfirmStore()
const auth = useAuthStore()

const canCreateRole = computed(() => auth.hasPermission('user_manager_create'))
const canUpdateRole = computed(() => auth.hasPermission('user_manager_update'))
const canDeleteRole = computed(() => auth.hasPermission('user_manager_delete'))

const roleList = ref([])
const loading = ref(true)
const search = ref('')
const showForm = ref(false)
const formMode = ref('add')
const submitting = ref(false)
const formData = reactive({ id: null, name: '', description: '', permissions: [] })
const formErrors = ref({ name: '', permissions: '' })
const showDetail = ref(false)
const detailData = ref({})

const roleTemplates = [
  { name: 'Full Admin', value: 'Full Admin' },
  { name: 'Admin', value: 'Admin' },
  { name: 'Operator', value: 'Operator' },
  { name: 'Teknisi', value: 'Teknisi' },
  { name: 'CS', value: 'CS' },
  { name: 'Sales', value: 'Sales' },
]

const templateCategories = {
  Admin: ['Dashboard', 'Pelanggan', 'Mitra', 'Transaksi', 'Laporan', 'Mikrotik', 'Master Data Paket', 'Wilayah', 'ODP', 'SMTP Setup', 'Pengaturan', 'User Manajer'],
  Operator: ['Dashboard', 'Pelanggan', 'Transaksi', 'Laporan', 'Mikrotik', 'Master Data Paket', 'Wilayah'],
  Teknisi: ['Pelanggan', 'Mikrotik', 'ODP'],
  CS: ['Dashboard', 'Pelanggan', 'Transaksi'],
  Sales: ['Dashboard', 'Pelanggan', 'Wilayah', 'Master Data Paket'],
}

const allPermissionsSlug = computed(() => {
  const slugs = []
  Object.keys(permissionsData).forEach(cat => {
    permissionsData[cat].forEach(p => slugs.push(p.slug))
  })
  return slugs
})

// Permission yang wajib selalu aktif (tidak bisa di-uncheck), mis. "Tampil" Manajemen Tugas.
const LOCKED_PERMISSIONS = ['vendor_task_manajement_index']

function isLocked(slug) {
  return LOCKED_PERMISSIONS.includes(slug)
}

function ensureLocked() {
  LOCKED_PERMISSIONS.forEach((slug) => {
    if (!formData.permissions.includes(slug)) formData.permissions.push(slug)
  })
}

const defaultAdmin = computed(() => ({
  id: '__admin__',
  name: 'Admin',
  description: 'Akses penuh ke semua fitur sistem',
  isSystem: true,
  permissions: allPermissionsSlug.value.join(','),
}))

const selectedTemplate = ref('')

const filteredRoles = computed(() => {
  let list = [defaultAdmin.value, ...roleList.value.filter(r => r.name !== 'Admin')]
  if (!search.value) return list
  const q = search.value.toLowerCase()
  return list.filter(r =>
    r.name.toLowerCase().includes(q) || (r.description || '').toLowerCase().includes(q)
  )
})

const totalPermissions = computed(() => {
  const perms = formData.permissions || []
  return perms.length
})

const detailPermissions = computed(() => {
  if (!detailData.value.permissions) return {}
  const perms = detailData.value.permissions.split(',').map(p => p.trim()).filter(Boolean)
  const result = {}
  Object.keys(permissionsData).forEach(category => {
    const matching = permissionsData[category].filter(p => perms.includes(p.slug))
    if (matching.length > 0) result[category] = matching
  })
  return result
})

onMounted(() => {
  fetchRoles()
})

function fetchRoles() {
  loading.value = true
  ApiService.query('isp/role/list', { params: { search: search.value } })
    .then(res => {
      if (res.data?.success) {
        const data = res.data.data
        roleList.value = Array.isArray(data) ? data : (data?.rows || [])
      } else {
        roleList.value = []
      }
    })
    .catch(() => {
      roleList.value = []
    })
    .finally(() => {
      loading.value = false
    })
}

function openAdd() {
  if (!canCreateRole.value) return
  formMode.value = 'add'
  formData.id = null
  formData.name = ''
  formData.description = ''
  formData.permissions = []
  formErrors.value = { name: '', permissions: '' }
  selectedTemplate.value = ''
  ensureLocked()
  showForm.value = true
}

function openEdit(role) {
  if (!canUpdateRole.value) return
  formMode.value = 'edit'
  formData.id = role.id
  formData.name = role.name
  formData.description = role.description || ''
  formData.permissions = role.permissions ? role.permissions.split(',').map(p => p.trim()).filter(Boolean) : []
  formErrors.value = { name: '', permissions: '' }
  selectedTemplate.value = ''
  ensureLocked()
  showForm.value = true
}

function openDetail(role) {
  detailData.value = role
  showDetail.value = true
}

function applyTemplate() {
  const tpl = selectedTemplate.value
  let perms = []
  if (tpl === 'Full Admin') {
    Object.keys(permissionsData).forEach(cat => {
      permissionsData[cat].forEach(p => perms.push(p.slug))
    })
  } else if (templateCategories[tpl]) {
    templateCategories[tpl].forEach(cat => {
      if (permissionsData[cat]) {
        permissionsData[cat].forEach(p => perms.push(p.slug))
      }
    })
  }
  formData.permissions = perms
  ensureLocked()
}

function toggleParent(category) {
  const catPerms = permissionsData[category]
  if (!catPerms || catPerms.length === 0) return
  const mainSlug = catPerms[0].slug
  if (isLocked(mainSlug)) return
  const allSlugs = catPerms.map(p => p.slug)
  if (formData.permissions.includes(mainSlug)) {
    formData.permissions = formData.permissions.filter(s => !allSlugs.includes(s))
  } else {
    const next = [...formData.permissions]
    allSlugs.forEach(s => { if (!next.includes(s)) next.push(s) })
    formData.permissions = next
  }
}

function toggleChild(slug) {
  if (isLocked(slug)) return
  if (formData.permissions.includes(slug)) {
    formData.permissions = formData.permissions.filter(s => s !== slug)
  } else {
    formData.permissions = [...formData.permissions, slug]
  }
}

function submitForm() {
  if (formMode.value === 'add' && !canCreateRole.value) return
  if (formMode.value === 'edit' && !canUpdateRole.value) return
  formErrors.value = { name: '', permissions: '' }
  if (!formData.name.trim()) {
    formErrors.value.name = 'Nama role wajib diisi'
    return
  }
  if (formData.permissions.length === 0) {
    formErrors.value.permissions = 'Pilih minimal 1 hak akses'
    return
  }
  submitting.value = true
  const payload = {
    name: formData.name,
    description: formData.description,
    permissions: formData.permissions.join(','),
  }
  const apiCall = formMode.value === 'add'
    ? ApiService.post('isp/role/create', payload)
    : ApiService.put(`isp/role/update/${formData.id}`, payload)

  apiCall
    .then(res => {
      if (res.data?.success) {
        toast.success('Berhasil', res.data.message || (formMode.value === 'add' ? 'Role ditambahkan' : 'Role diperbarui'), 3000)
        showForm.value = false
        fetchRoles()
      } else {
        toast.error('Gagal', res.data?.message || 'Terjadi kesalahan', 3000)
        if (res.data?.errors) {
          Object.keys(res.data.errors).forEach(key => {
            if (formErrors.value[key] !== undefined) formErrors.value[key] = res.data.errors[key]
          })
        }
      }
    })
    .catch(() => {
      toast.error('Error', 'Gagal menghubungi server', 3000)
    })
    .finally(() => {
      submitting.value = false
    })
}

function confirmDelete(role) {
  if (!canDeleteRole.value) return
  confirm.show({
    message: `Hapus role "${role.name}"?`,
    title: 'Hapus Role',
    acceptLabel: 'Hapus',
    rejectLabel: 'Batal',
    onAccept: () => {
      ApiService.delete(`isp/role/delete/${role.id}`)
        .then(res => {
          if (res.data?.success) {
            toast.success('Berhasil', res.data.message || 'Role dihapus', 3000)
            fetchRoles()
          } else {
            toast.error('Gagal', res.data?.message || 'Gagal menghapus', 3000)
          }
        })
        .catch(() => {
          toast.error('Error', 'Gagal menghubungi server', 3000)
        })
    },
  })
}
</script>

<template>
  <div class="max-w-5xl mx-auto space-y-4">
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <h1 class="text-sm font-bold text-gray-900 dark:text-white">Manajemen Role</h1>
        <p class="text-[10px] text-gray-500 dark:text-[#8e8e8e]">Kelola role dan hak akses pengguna</p>
      </div>
      <button v-if="canCreateRole" @click="openAdd" class="w-full sm:w-auto inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-primary hover:bg-primary-dark rounded-lg transition-colors">
        <AppIcon name="plus" size="13" />
        <span>Tambah Role</span>
      </button>
    </div>

    <div class="flex items-center gap-3">
      <div class="relative flex-1">
        <AppIcon name="search" size="13" class="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
        <input v-model="search" placeholder="Cari role..."
          class="w-full rounded-lg border border-gray-300 dark:border-[#333] bg-white dark:bg-[#222] pl-8 pr-3 py-1.5 text-xs text-gray-700 dark:text-[#a3a3a3] outline-none focus:border-primary transition-colors" />
      </div>
      <button @click="fetchRoles" class="compact-btn-icon flex-shrink-0 inline-flex items-center justify-center rounded-lg text-gray-500 dark:text-[#8e8e8e] hover:bg-gray-100 dark:hover:bg-[#222] transition-colors">
        <AppIcon name="refresh-cw" size="13" />
      </button>
    </div>

    <div v-if="loading" class="grid gap-3">
      <div v-for="n in 4" :key="n" class="bg-white dark:bg-[#151515] rounded-xl border border-gray-100 dark:border-[#2a2a2a] p-4">
        <div class="flex items-center gap-3">
          <div class="w-9 h-9 rounded-lg bg-gray-100 dark:bg-[#222] animate-pulse" />
          <div class="flex-1 space-y-1.5">
            <div class="h-3.5 w-32 bg-gray-100 dark:bg-[#222] rounded animate-pulse" />
            <div class="h-3 w-48 bg-gray-100 dark:bg-[#222] rounded animate-pulse" />
          </div>
        </div>
      </div>
    </div>

    <div v-else-if="filteredRoles.length === 0" class="flex flex-col items-center py-16 bg-white dark:bg-[#151515] rounded-2xl border-2 border-dashed border-gray-200 dark:border-[#333]">
      <div class="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center mb-2">
        <AppIcon name="shield" size="20" class="text-primary" />
      </div>
      <p class="text-xs text-gray-500 dark:text-[#8e8e8e]">{{ search ? 'Role tidak ditemukan' : 'Belum ada role' }}</p>
    </div>

    <div v-else class="grid gap-3">
      <div v-for="role in filteredRoles" :key="role.id"
        class="bg-white dark:bg-[#151515] rounded-xl border border-gray-100 dark:border-[#2a2a2a] p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 hover:shadow-sm transition-shadow">
        <div class="flex items-center gap-3 min-w-0 flex-1">
          <div class="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
            <AppIcon name="shield" size="16" class="text-primary" />
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2 flex-wrap">
              <h3 class="text-[13px] font-semibold text-gray-900 dark:text-white">{{ role.name }}</h3>
              <span v-if="role.isSystem" class="inline-flex items-center px-1.5 py-0 text-[9px] font-medium rounded bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400">System</span>
              <span v-else class="inline-flex items-center px-1.5 py-0 text-[9px] font-medium rounded bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">Custom</span>
            </div>
            <p class="text-[11px] text-gray-500 dark:text-[#8e8e8e] truncate">{{ role.description || '-' }}</p>
          </div>
        </div>
        <div class="flex items-center gap-1 flex-shrink-0 self-end sm:self-auto">
          <button @click="openDetail(role)" title="Detail" class="compact-btn-icon inline-flex items-center justify-center rounded-lg text-gray-500 dark:text-[#8e8e8e] hover:bg-gray-100 dark:hover:bg-[#222] transition-colors">
            <AppIcon name="eye" size="12" />
          </button>
          <button v-if="canUpdateRole && !role.isSystem" @click="openEdit(role)" title="Edit" class="compact-btn-icon inline-flex items-center justify-center rounded-lg text-gray-500 dark:text-[#8e8e8e] hover:bg-gray-100 dark:hover:bg-[#222] transition-colors">
            <AppIcon name="pencil" size="12" />
          </button>
          <button v-if="canDeleteRole && !role.isSystem" @click="confirmDelete(role)" title="Hapus" class="compact-btn-icon inline-flex items-center justify-center rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">
            <AppIcon name="trash-2" size="12" />
          </button>
        </div>
      </div>
    </div>

    <Teleport to="body">
      <div v-if="showForm" class="fixed inset-0 z-[9995] flex items-center justify-center p-2 sm:p-0">
        <div class="fixed inset-0 bg-black/50 backdrop-blur-sm"></div>
        <div class="relative bg-white dark:bg-[#151515] rounded-xl shadow-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
          <div class="p-4 sm:p-6">
            <div class="flex items-center justify-between mb-4">
              <h2 class="text-sm font-bold text-gray-900 dark:text-white">{{ formMode === 'add' ? 'Tambah Role' : 'Edit Role' }}</h2>
              <button @click="showForm = false" class="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                <AppIcon name="x" size="16" />
              </button>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
              <div class="md:col-span-1 space-y-4">
                <div class="flex flex-col gap-1">
                  <label class="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-[#8e8e8e]">Nama Role</label>
                  <input v-model="formData.name" placeholder="Contoh: Admin Operasional"
                    class="w-full rounded-lg border border-gray-300 dark:border-[#333] bg-white dark:bg-[#222] px-3 py-2 text-xs text-gray-700 dark:text-[#a3a3a3] outline-none focus:border-primary transition-colors" />
                  <small v-if="formErrors.name" class="text-red-500 text-[10px]">{{ formErrors.name }}</small>
                </div>
                <div class="flex flex-col gap-1">
                  <label class="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-[#8e8e8e]">Deskripsi</label>
                  <textarea v-model="formData.description" placeholder="Jelaskan wewenang role ini..."
                    class="w-full rounded-lg border border-gray-300 dark:border-[#333] bg-white dark:bg-[#222] px-3 py-2 text-xs text-gray-700 dark:text-[#a3a3a3] outline-none focus:border-primary transition-colors resize-none"
                    rows="4"></textarea>
                </div>
                <div class="p-4 bg-primary/5 rounded-xl border border-primary/15">
                  <label class="text-xs font-bold text-primary-800 dark:text-primary-300 mb-2 block">Template Akses Cepat</label>
                  <WSelect v-model="selectedTemplate" :options="roleTemplates" option-label="name" option-value="value" placeholder="Pilih template..." class="w-full" @change="applyTemplate" />
                  <p class="text-[10px] text-primary-600 dark:text-primary-400 mt-2 leading-relaxed">Menggunakan template akan mengatur ulang pilihan izin halaman secara otomatis.</p>
                </div>
                <div class="flex items-center gap-2 p-3 bg-gray-50 dark:bg-[#222]/50 rounded-lg">
                  <AppIcon name="check-square" size="14" class="text-primary" />
                  <span class="text-xs text-gray-600 dark:text-[#8e8e8e]"><b class="text-gray-900 dark:text-white">{{ totalPermissions }}</b> hak akses dipilih</span>
                </div>
              </div>
              <div class="md:col-span-2">
                <div class="flex items-center justify-between mb-3">
                  <label class="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-[#8e8e8e]">Hak Akses Halaman</label>
                  <small v-if="formErrors.permissions" class="text-red-500 font-medium text-[10px]">{{ formErrors.permissions }}</small>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3 max-h-[320px] sm:max-h-[420px] overflow-y-auto pr-1 sm:pr-2">
                  <div v-for="(catPerms, category) in permissionsData" :key="category"
                    class="p-3 rounded-xl bg-gray-50/50 dark:bg-[#222]/30 border border-gray-200 dark:border-[#333]">
                    <div class="flex items-center gap-2 mb-2">
                      <input type="checkbox" :checked="formData.permissions.includes(catPerms[0].slug)" :disabled="isLocked(catPerms[0].slug)" @change="toggleParent(category)" :id="`perm-cat-${category}`" class="rounded border-gray-300 dark:border-[#555] text-primary focus:ring-primary/30 disabled:opacity-60" />
                      <label :for="`perm-cat-${category}`" class="font-semibold text-xs text-gray-800 dark:text-[#d4d4d4] cursor-pointer select-none">{{ category }}</label>
                    </div>
                    <div v-if="formData.permissions.includes(catPerms[0].slug)" class="pl-6 space-y-2 border-l-2 border-gray-100 dark:border-[#333] ml-2">
                      <div v-for="p in catPerms.slice(1)" :key="p.slug" class="flex items-center gap-2">
                        <input type="checkbox" :checked="formData.permissions.includes(p.slug)" :disabled="isLocked(p.slug)" @change="toggleChild(p.slug)" :id="`perm-${p.slug}`" class="rounded border-gray-300 dark:border-[#555] text-primary focus:ring-primary/30 disabled:opacity-60" />
                        <label :for="`perm-${p.slug}`" class="text-[10px] font-medium text-gray-600 dark:text-[#8e8e8e] cursor-pointer select-none">{{ p.label }} <AppIcon v-if="isLocked(p.slug)" name="lock" size="9" class="inline text-gray-400" /></label>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div class="flex justify-end gap-2 pt-4 mt-4 border-t border-gray-100 dark:border-[#333]">
              <button @click="showForm = false" class="px-3 py-1.5 text-xs font-medium text-gray-600 dark:text-[#8e8e8e] hover:bg-gray-100 dark:hover:bg-[#222] rounded-lg transition-colors">Batal</button>
              <button @click="submitForm" :disabled="submitting" class="px-3 py-1.5 text-xs font-medium text-white bg-primary hover:bg-primary-dark disabled:opacity-50 rounded-lg transition-colors">{{ submitting ? 'Menyimpan...' : (formMode === 'add' ? 'Simpan Role' : 'Perbarui Role') }}</button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <Teleport to="body">
      <div v-if="showDetail" class="fixed inset-0 z-[9995] flex items-center justify-center p-2 sm:p-0">
        <div class="fixed inset-0 bg-black/50 backdrop-blur-sm"></div>
        <div class="relative bg-white dark:bg-[#151515] rounded-xl shadow-xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
          <div class="p-4 sm:p-6">
            <div class="flex items-center justify-between mb-4">
              <h2 class="text-sm font-bold text-gray-900 dark:text-white">Detail Role</h2>
              <button @click="showDetail = false" class="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                <AppIcon name="x" size="16" />
              </button>
            </div>
            <div v-if="detailData.id" class="space-y-4">
              <div class="flex items-start gap-4 p-4 bg-gray-50 dark:bg-[#222]/50 rounded-xl border border-gray-100 dark:border-[#333]">
                <div class="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <AppIcon name="shield" size="18" class="text-primary" />
                </div>
                <div>
                  <div class="flex items-center gap-2">
                    <h3 class="text-sm font-bold text-gray-900 dark:text-white">{{ detailData.name }}</h3>
                    <span :class="detailData.isSystem ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400' : 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'" class="inline-flex items-center px-1.5 py-0.5 text-[10px] font-medium rounded">{{ detailData.isSystem ? 'System' : 'Custom' }}</span>
                  </div>
                  <p class="text-xs text-gray-500 dark:text-[#8e8e8e] mt-0.5">{{ detailData.description || 'Tidak ada deskripsi' }}</p>
                </div>
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div class="p-3 bg-white dark:bg-[#151515] border border-gray-100 dark:border-[#2a2a2a] rounded-xl text-center">
                  <p class="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">Total Izin</p>
                  <p class="text-lg font-bold text-primary">{{ detailData.permissions ? detailData.permissions.split(',').length : 0 }} Hak</p>
                </div>
                <div class="p-3 bg-white dark:bg-[#151515] border border-gray-100 dark:border-[#2a2a2a] rounded-xl text-center">
                  <p class="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">Kategori</p>
                  <p class="text-lg font-bold text-primary">{{ Object.keys(detailPermissions).length }} Grup</p>
                </div>
              </div>
              <div class="space-y-3">
                <div class="flex items-center gap-3">
                  <span class="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-[#8e8e8e]">Daftar Hak Akses Halaman</span>
                  <div class="h-px flex-1 bg-gray-100 dark:bg-[#222]" />
                </div>
                <div v-if="Object.keys(detailPermissions).length > 0" class="max-h-[300px] overflow-y-auto pr-1 space-y-2">
                  <div v-for="(perms, category) in detailPermissions" :key="category"
                    class="p-3 bg-white dark:bg-[#151515] border border-gray-100 dark:border-[#2a2a2a] rounded-xl">
                    <div class="flex items-center gap-2 mb-2">
                      <div class="w-1.5 h-1.5 rounded-full bg-primary" />
                      <span class="text-[11px] font-bold text-gray-800 dark:text-[#d4d4d4]">{{ category }}</span>
                    </div>
                    <div class="flex flex-wrap gap-1">
                      <span v-for="p in perms" :key="p.slug"
                        class="text-[10px] px-2 py-0.5 rounded-full bg-gray-50 dark:bg-[#222] text-gray-600 dark:text-[#8e8e8e] border border-gray-100 dark:border-[#333]">
                        {{ p.label }}
                      </span>
                    </div>
                  </div>
                </div>
                <div v-else class="flex flex-col items-center py-8 bg-gray-50 dark:bg-[#222]/50 rounded-xl border border-dashed border-gray-200 dark:border-[#333]">
                  <AppIcon name="info" size="16" class="text-gray-400 mb-1" />
                  <span class="text-xs text-gray-500">Tidak ada hak akses yang diatur.</span>
                </div>
              </div>
            </div>
            <div class="flex justify-end pt-4 mt-4 border-t border-gray-100 dark:border-[#333]">
              <button @click="showDetail = false" class="px-3 py-1.5 text-xs font-medium text-white bg-primary hover:bg-primary-dark rounded-lg transition-colors">Tutup</button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.compact-btn-icon {
  padding: 0.25rem;
}
</style>
