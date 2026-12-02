<script setup>
import { ref, computed, onMounted } from 'vue'
import { useMikrotikStore } from '@/store/modules/mikrotik'
import { useToastStore } from '@/stores/toast'
import { useConfirmStore } from '@/stores/confirm'
import WikuIcon from '@/components/WikuIcon.vue'
import MikrotikSummary from './components/MikrotikSummary.vue'

const toast = useToastStore()
const confirm = useConfirmStore()
const mikrotik = useMikrotikStore()

const viewMode = ref('grid')
const searchQuery = ref('')

const openForm = ref(false)
const typeOpen = ref('')
const idMikrotik = ref(null)
const showEye = ref(false)

const summaryItem = ref(null)
const showSummary = ref(false)
const testingIdx = ref(-1)
const loadingSubmit = ref(false)

const pageSize = 9
const page = ref(1)

const form = ref({
  name: '',
  host: '',
  port: null,
  username: '',
  password: '',
})

const validateData = ref({
  name: '',
  host: '',
  port: '',
  username: '',
  password: '',
})

const displayList = computed(() => mikrotik.list)

const filteredList = computed(() => {
  if (!searchQuery.value) return displayList.value
  const q = searchQuery.value.toLowerCase()
  return displayList.value.filter(item =>
    item.name?.toLowerCase().includes(q) ||
    item.host?.toLowerCase().includes(q) ||
    item.accessType?.toLowerCase().includes(q)
  )
})

const totalPages = computed(() => Math.max(1, Math.ceil(filteredList.value.length / pageSize)))

const paginatedList = computed(() => {
  const start = (page.value - 1) * pageSize
  return filteredList.value.slice(start, start + pageSize)
})

const statusTag = {
  online: { label: 'Online', class: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' },
  offline: { label: 'Offline', class: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' },
  unknown: { label: '?', class: 'bg-gray-100 text-gray-600 dark:bg-[#222] dark:text-[#8e8e8e]' },
}

function getStatus(s) {
  return statusTag[s] || statusTag.unknown
}

function goPage(p) {
  if (p >= 1 && p <= totalPages.value) page.value = p
}

const isLoading = computed(() => mikrotik.loading && mikrotik.list.length === 0)

onMounted(() => {
  mikrotik.fetchMikrotik()
})

function openDetail(values, type) {
  typeOpen.value = type
  form.value = {
    name: values.name || '',
    host: values.port ? `${values.host}:${values.port}` : (values.host || ''),
    port: values.port ?? null,
    username: '',
    password: '',
  }
  validateData.value = { name: '', host: '', port: '', username: '', password: '' }
  openForm.value = true
}

function openAdd() {
  idMikrotik.value = null
  openDetail({ name: '', host: '', port: null, username: '', password: '' }, 'Tambah Konfigurasi')
}

function openEdit(item) {
  idMikrotik.value = item.id
  openDetail(item, 'Edit Konfigurasi')
}

function closeForm() {
  openForm.value = false
}

async function updateDatas() {
  await mikrotik.fetchMikrotik()
}

async function submitForm() {
  Object.keys(form.value).forEach(key => {
    if (form.value[key]) validateData.value[key] = ''
  })

  let bodySend = {
    name: form.value.name,
    host: form.value.host || '',
    username: form.value.username || '',
    password: form.value.password || '',
    port: form.value.port,
    accessType: 'public',
  }

  if (form.value.host) {
    const splitPort = form.value.host.split(':')
    if (splitPort.length > 1) {
      bodySend.host = splitPort[0]
      bodySend.port = splitPort[1]
    }
  }

  loadingSubmit.value = true

  if (typeOpen.value === 'Tambah Konfigurasi') {
    const saveData = await mikrotik.createMikrotik(bodySend)
    if (saveData?.success) {
      toast.success('Berhasil', saveData.message, 3000)
      openForm.value = false
      loadingSubmit.value = false
      if (saveData.sessionToken) {
        localStorage.setItem('sessionToken', saveData.sessionToken)
        setTimeout(() => { window.location.reload() }, 400)
      } else {
        await updateDatas()
      }
    } else {
      loadingSubmit.value = false
      toast.error('Error', saveData?.message ?? 'Validasi Gagal', 3000)
      if (saveData?.error?.length) {
        setTimeout(() => {
          saveData.error.forEach(e => { validateData.value[e.path] = e.message })
        }, 500)
      }
    }
  } else {
    const updateData = await mikrotik.updateMikrotik(idMikrotik.value, bodySend)
    if (updateData?.success) {
      toast.success('Berhasil', updateData.message, 3000)
      openForm.value = false
      loadingSubmit.value = false
      await updateDatas()
    } else {
      loadingSubmit.value = false
      toast.error('Gagal', updateData?.message || 'Validasi gagal', 3000)
      if (updateData?.error?.length) {
        setTimeout(() => {
          updateData.error.forEach(e => { validateData.value[e.path] = e.message })
        }, 500)
      }
    }
  }
}

function confirmDelete(item) {
  confirm.show({
    message: `Hapus perangkat "${item.name}"? Semua data pelanggan yang terhubung akan terhapus.`,
    title: 'Hapus Perangkat',
    acceptLabel: 'Hapus',
    rejectLabel: 'Batal',
    onAccept: async () => {
      const res = await mikrotik.deleteMikrotik(item.id)
      if (res?.success) {
        toast.success('Berhasil', res.message, 3000)
        await updateDatas()
      } else {
        toast.error('Gagal', res?.message || 'Gagal menghapus', 3000)
      }
    },
  })
}

async function testConnection(item, idx) {
  testingIdx.value = idx
  const res = await mikrotik.testConnection(item.id)
  if (res?.success) {
    toast.success('Koneksi Berhasil', res.message || 'Perangkat terhubung', 3000)
    await updateDatas()
  } else {
    toast.error('Koneksi Gagal', res?.message || 'Tidak dapat terhubung', 3000)
  }
  testingIdx.value = -1
}

function openSummary(item) {
  summaryItem.value = item
  showSummary.value = true
}

function closeSummary() {
  showSummary.value = false
  summaryItem.value = null
}
</script>

<template>
  <div class="h-full flex flex-col">
    <!-- Toolbar -->
    <div class="h-10 flex items-center justify-between px-4 border-b border-gray-200 dark:border-[#262626] flex-shrink-0">
      <div class="flex items-center gap-2">
        <div class="flex items-center gap-0.5 bg-gray-100 dark:bg-[#151515] border border-gray-200 dark:border-[#262626] rounded-lg p-0.5">
          <button
            @click="viewMode = 'table'"
            class="flex items-center justify-center w-7 h-7 rounded text-[11px] transition-all cursor-pointer border-0"
            :class="viewMode === 'table' ? 'bg-white dark:bg-[#222] text-gray-900 dark:text-white shadow-xs' : 'text-gray-400 dark:text-[#878787] hover:text-gray-700 dark:hover:text-zinc-300'"
          >
            <WikuIcon name="list" size="13" />
          </button>
          <button
            @click="viewMode = 'grid'"
            class="flex items-center justify-center w-7 h-7 rounded text-[11px] transition-all cursor-pointer border-0"
            :class="viewMode === 'grid' ? 'bg-white dark:bg-[#222] text-gray-900 dark:text-white shadow-xs' : 'text-gray-400 dark:text-[#878787] hover:text-gray-700 dark:hover:text-zinc-300'"
          >
            <WikuIcon name="grid" size="13" />
          </button>
        </div>
      </div>
      <div class="flex items-center gap-3 text-gray-500 dark:text-[#878787]">
        <div class="flex items-center gap-1.5 bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded px-2 py-0.5 text-[11px] min-w-[160px]">
          <WikuIcon name="search" size="11" />
          <input
            v-model="searchQuery"
            placeholder="Cari perangkat..."
            class="bg-transparent border-0 outline-none text-gray-700 dark:text-zinc-300 placeholder-gray-400 dark:placeholder-[#878787] w-full text-[11px]"
          />
        </div>
        <button @click="openAdd" class="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-white bg-primary hover:bg-primary-hover rounded-lg transition-colors cursor-pointer border-0">
          <WikuIcon name="plus" size="11" />
          <span>Tambah</span>
        </button>
      </div>
    </div>

    <!-- Info Banner -->
    <div class="px-4 pt-3 pb-1 flex-shrink-0">
      <div class="bg-primary/5 border border-primary/15 rounded-lg px-3 py-2 flex items-center gap-2">
        <div class="w-6 h-6 rounded-full bg-primary flex items-center justify-center flex-shrink-0">
          <WikuIcon name="shield-check" size="13" class="text-white" />
        </div>
        <p class="text-[11px] text-gray-600 dark:text-slate-300">Data login disimpan dengan enkripsi. Klik <b>Summary</b> untuk statistik performa real-time.</p>
      </div>
    </div>

    <!-- Content -->
    <div class="flex-1 overflow-auto">
      <!-- TABLE VIEW -->
      <template v-if="viewMode === 'table'">
        <table class="w-full border-collapse">
          <thead>
            <tr class="bg-gray-50 dark:bg-[#151515]">
              <th class="text-gray-400 dark:text-[#878787] font-normal text-[11px] px-2 py-1.5 border-r border-b border-gray-200 dark:border-[#262626] w-10 text-center">
                <WikuIcon name="square" size="11" class="mx-auto" />
              </th>
              <th class="text-gray-400 dark:text-[#878787] font-normal text-[11px] px-2 py-1.5 border-r border-b border-gray-200 dark:border-[#262626] text-left">Nama</th>
              <th class="text-gray-400 dark:text-[#878787] font-normal text-[11px] px-2 py-1.5 border-r border-b border-gray-200 dark:border-[#262626] text-left">Host / IP</th>
              <th class="text-gray-400 dark:text-[#878787] font-normal text-[11px] px-2 py-1.5 border-r border-b border-gray-200 dark:border-[#262626] text-left">Port</th>
              <th class="text-gray-400 dark:text-[#878787] font-normal text-[11px] px-2 py-1.5 border-r border-b border-gray-200 dark:border-[#262626] text-left">Akses</th>
              <th class="text-gray-400 dark:text-[#878787] font-normal text-[11px] px-2 py-1.5 border-r border-b border-gray-200 dark:border-[#262626] text-left">Status</th>
              <th class="text-gray-400 dark:text-[#878787] font-normal text-[11px] px-2 py-1.5 border-b border-gray-200 dark:border-[#262626] w-24 text-center">Aksi</th>
            </tr>
          </thead>
          <tbody v-if="isLoading">
            <tr v-for="n in 5" :key="n" class="border-0">
              <td v-for="c in 7" :key="c" class="px-2 py-2 border-r border-b border-gray-200 dark:border-[#262626] last:border-r-0">
                <div class="h-3 bg-gray-200 dark:bg-[#333] rounded animate-pulse" :style="{ width: c === 1 ? '16px' : c === 7 ? '60px' : '80%' }" />
              </td>
            </tr>
          </tbody>
          <tbody v-else>
            <tr
              v-for="(item, idx) in paginatedList"
              :key="item.id"
              class="border-0 hover:bg-white/[0.05] group"
            >
              <td class="px-2 py-1.5 text-[11px] text-gray-400 dark:text-[#878787] border-r border-b border-gray-200 dark:border-[#262626] text-center">
                {{ (page - 1) * pageSize + idx + 1 }}
              </td>
              <td class="px-2 py-1.5 text-[11px] text-gray-700 dark:text-zinc-300 border-r border-b border-gray-200 dark:border-[#262626]">
                <div class="flex items-center gap-2">
                  <div class="w-6 h-6 rounded bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <WikuIcon name="router" size="11" class="text-primary" />
                  </div>
                  <span class="font-medium truncate max-w-[160px]">{{ item.name }}</span>
                </div>
              </td>
              <td class="px-2 py-1.5 text-[11px] font-mono text-gray-600 dark:text-zinc-400 border-r border-b border-gray-200 dark:border-[#262626]">{{ item.host || '-' }}</td>
              <td class="px-2 py-1.5 text-[11px] text-gray-600 dark:text-zinc-400 border-r border-b border-gray-200 dark:border-[#262626]">{{ item.port || '-' }}</td>
              <td class="px-2 py-1.5 text-[11px] border-r border-b border-gray-200 dark:border-[#262626]">
                <span class="capitalize text-gray-600 dark:text-zinc-400">{{ item.accessType === 'privat' ? 'VPN' : 'Public' }}</span>
              </td>
              <td class="px-2 py-1.5 border-r border-b border-gray-200 dark:border-[#262626]">
                <span :class="getStatus(item.status).class" class="inline-flex items-center px-1.5 py-0.5 text-[9px] font-medium rounded">{{ getStatus(item.status).label }}</span>
              </td>
              <td class="px-2 py-1.5 border-b border-gray-200 dark:border-[#262626] text-center">
                <div class="flex items-center justify-center gap-0.5">
                  <button @click="openEdit(item)" class="cursor-pointer border-0 bg-transparent p-1 rounded text-gray-400 dark:text-[#878787] hover:text-primary hover:bg-primary/10">
                    <WikuIcon name="pencil" size="12" />
                  </button>
                  <button @click="testConnection(item, idx)" :disabled="testingIdx === idx" class="cursor-pointer border-0 bg-transparent p-1 rounded text-gray-400 dark:text-[#878787] hover:text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-900/20 disabled:opacity-50">
                    <WikuIcon name="plug" size="12" />
                  </button>
                  <button @click="openSummary(item)" class="cursor-pointer border-0 bg-transparent p-1 rounded text-gray-400 dark:text-[#878787] hover:text-sky-500 hover:bg-sky-50 dark:hover:bg-sky-900/20">
                    <WikuIcon name="bar-chart-3" size="12" />
                  </button>
                  <button @click="confirmDelete(item)" class="cursor-pointer border-0 bg-transparent p-1 rounded text-gray-400 dark:text-[#878787] hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20">
                    <WikuIcon name="trash-2" size="12" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
        <div v-if="!isLoading && filteredList.length > 0" class="hover:bg-white/[0.02]">
          <div @click="openAdd" class="flex items-center gap-2 px-2 py-1.5 text-gray-400 dark:text-[#878787] cursor-pointer hover:text-gray-600 dark:hover:text-zinc-300">
            <WikuIcon name="plus" size="13" class="mx-2.5" />
            <span class="text-[11px]">Tambah perangkat baru</span>
          </div>
        </div>
      </template>

      <!-- GRID VIEW -->
      <template v-if="viewMode === 'grid'">
        <div v-if="isLoading" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4">
          <div v-for="n in 6" :key="n" class="bg-white dark:bg-[#151515] border border-gray-200 dark:border-[#262626] rounded-lg p-4 space-y-3">
            <div class="flex items-center justify-between">
              <div class="h-4 bg-gray-200 dark:bg-[#333] rounded animate-pulse w-3/4" />
              <div class="h-4 w-12 bg-gray-200 dark:bg-[#333] rounded animate-pulse" />
            </div>
            <div class="grid grid-cols-2 gap-2">
              <div class="h-8 bg-gray-200 dark:bg-[#333] rounded animate-pulse" />
              <div class="h-8 bg-gray-200 dark:bg-[#333] rounded animate-pulse" />
            </div>
            <div class="flex gap-2">
              <div class="h-7 flex-1 bg-gray-200 dark:bg-[#333] rounded animate-pulse" />
              <div class="h-7 flex-1 bg-gray-200 dark:bg-[#333] rounded animate-pulse" />
              <div class="h-7 w-7 bg-gray-200 dark:bg-[#333] rounded animate-pulse" />
            </div>
          </div>
        </div>
        <div v-else-if="paginatedList.length > 0" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4">
          <div
            v-for="(item, idx) in paginatedList"
            :key="item.id"
            class="bg-white dark:bg-[#151515] border border-gray-200 dark:border-[#262626] rounded-lg p-4 hover:shadow-md dark:hover:shadow-[#111] transition-shadow group"
          >
            <!-- Card Header -->
            <div class="flex items-start justify-between mb-3">
              <div class="flex items-center gap-2.5 min-w-0">
                <div class="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <WikuIcon name="router" size="14" class="text-primary" />
                </div>
                <div class="min-w-0">
                  <p class="text-xs font-semibold text-gray-900 dark:text-white truncate max-w-[140px]">{{ item.name }}</p>
                  <span :class="getStatus(item.status).class" class="inline-flex items-center px-1.5 py-0 text-[9px] font-medium rounded mt-0.5">{{ getStatus(item.status).label }}</span>
                </div>
              </div>
              <button @click="openEdit(item)" class="cursor-pointer border-0 bg-transparent p-1 rounded text-gray-400 dark:text-[#878787] hover:text-primary hover:bg-primary/10">
                <WikuIcon name="pencil" size="13" />
              </button>
            </div>

            <!-- Card Body -->
            <div class="grid grid-cols-2 gap-2 mb-3">
              <div class="bg-gray-50 dark:bg-[#1a1a1a] rounded-md px-2.5 py-1.5">
                <p class="text-[9px] text-gray-400 dark:text-[#878787] uppercase tracking-wider font-medium">Host / IP</p>
                <p class="text-[11px] font-semibold text-gray-700 dark:text-zinc-300 truncate font-mono">{{ item.host || '-' }}</p>
              </div>
              <div class="bg-gray-50 dark:bg-[#1a1a1a] rounded-md px-2.5 py-1.5">
                <p class="text-[9px] text-gray-400 dark:text-[#878787] uppercase tracking-wider font-medium">Akses</p>
                <p class="text-[11px] font-semibold text-gray-700 dark:text-zinc-300 capitalize">{{ item.accessType === 'privat' ? 'VPN' : 'Public' }}</p>
              </div>
            </div>

            <!-- Card Actions -->
            <div class="flex items-center gap-1.5 pt-2.5 border-t border-gray-100 dark:border-[#262626]">
              <button @click="openSummary(item)" class="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 text-[10px] font-medium text-gray-500 dark:text-[#878787] bg-gray-50 dark:bg-[#1a1a1a] hover:bg-primary/10 hover:text-primary rounded-lg transition-colors cursor-pointer border-0">
                <WikuIcon name="bar-chart-3" size="11" />
                <span>Summary</span>
              </button>
              <button @click="testConnection(item, idx)" :disabled="testingIdx === idx" class="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 text-[10px] font-medium text-gray-500 dark:text-[#878787] bg-gray-50 dark:bg-[#1a1a1a] hover:bg-amber-50 dark:hover:bg-amber-900/20 hover:text-amber-600 dark:hover:text-amber-400 rounded-lg transition-colors cursor-pointer border-0 disabled:opacity-50">
                <WikuIcon name="plug" size="11" />
                <span>{{ testingIdx === idx ? 'Test...' : 'Test' }}</span>
              </button>
              <button @click="confirmDelete(item)" class="inline-flex items-center justify-center w-7 h-7 text-gray-400 dark:text-[#878787] bg-gray-50 dark:bg-[#1a1a1a] hover:bg-red-50 dark:hover:bg-red-900/20 hover:text-red-500 rounded-lg transition-colors cursor-pointer border-0">
                <WikuIcon name="trash-2" size="11" />
              </button>
            </div>
          </div>
        </div>
      </template>

      <!-- Empty State -->
      <div v-if="!isLoading && filteredList.length === 0" class="flex items-center justify-center py-16 text-[11px] text-gray-400 dark:text-[#878787]">
        <div class="text-center">
          <div class="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-3">
            <WikuIcon name="router" size="24" class="text-primary" />
          </div>
          <p class="text-sm font-semibold text-gray-500 dark:text-zinc-400 mb-0.5">Belum Ada Perangkat</p>
          <p class="mb-3">Tambahkan konfigurasi MikroTik pertama Anda</p>
          <button @click="openAdd" class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-primary hover:bg-primary-hover rounded-lg transition-colors cursor-pointer border-0">
            <WikuIcon name="plus" size="13" />
            <span>Tambah Perangkat</span>
          </button>
        </div>
      </div>

      <!-- Pagination -->
      <div v-if="!isLoading && filteredList.length > 0" class="flex items-center justify-between px-4 py-2 border-t border-gray-200 dark:border-[#262626] text-[11px] text-gray-500 dark:text-[#878787]">
        <span>{{ filteredList.length }} perangkat</span>
        <div class="flex items-center gap-1">
          <button @click="goPage(page - 1)" :disabled="page === 1" class="px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-[#222] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer border-0 bg-transparent text-gray-500 dark:text-[#878787]">&lsaquo;</button>
          <button v-for="p in totalPages" :key="p" @click="goPage(p)" :class="['px-2 py-1 rounded min-w-[24px] text-center cursor-pointer border-0', p === page ? 'bg-primary text-white' : 'bg-transparent text-gray-500 dark:text-[#878787] hover:bg-gray-100 dark:hover:bg-[#222]']">{{ p }}</button>
          <button @click="goPage(page + 1)" :disabled="page === totalPages" class="px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-[#222] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer border-0 bg-transparent text-gray-500 dark:text-[#878787]">&rsaquo;</button>
        </div>
      </div>
    </div>

    <!-- Add/Edit Dialog -->
    <Teleport to="body">
      <div v-if="openForm" class="fixed inset-0 z-[9995] flex items-center justify-center p-2 sm:p-0">
        <div class="fixed inset-0 bg-black/50 backdrop-blur-sm"></div>
        <div class="relative bg-white dark:bg-slate-900 rounded-xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
          <div class="p-4 sm:p-6">
            <div class="flex items-center justify-between mb-4">
              <h2 class="text-sm font-bold text-gray-900 dark:text-white">{{ typeOpen }}</h2>
              <button @click="closeForm" class="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 cursor-pointer border-0 bg-transparent">
                <WikuIcon name="x" size="16" />
              </button>
            </div>

            <form @submit.prevent="submitForm" class="space-y-3">
              <!-- Nama Perangkat -->
              <div class="space-y-0.5">
                <label class="block text-[10px] font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider">Nama Perangkat</label>
                <input v-model="form.name" placeholder="Contoh: Router Pusat"
                  class="w-full rounded-lg border border-gray-300 dark:border-[#333] bg-white dark:bg-slate-800 px-3 py-2 text-xs text-gray-700 dark:text-slate-300 outline-none focus:border-primary transition-colors" />
                <p v-if="validateData.name" class="text-[10px] text-red-500">{{ validateData.name }}</p>
              </div>

              <!-- Host / IP -->
              <div class="space-y-0.5">
                <label class="block text-[10px] font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider">Host / IP</label>
                <input v-model="form.host" placeholder="103.x.x.x atau domain (via VPN eksternal)"
                  class="w-full rounded-lg border border-gray-300 dark:border-[#333] bg-white dark:bg-slate-800 px-3 py-2 text-xs text-gray-700 dark:text-slate-300 outline-none focus:border-primary transition-colors" />
                <p v-if="validateData.host" class="text-[10px] text-red-500">{{ validateData.host }}</p>
              </div>

              <!-- Port -->
              <div class="space-y-0.5">
                <label class="block text-[10px] font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider">Port API MikroTik</label>
                <input v-model="form.port" placeholder="Default: 8728"
                  class="w-full rounded-lg border border-gray-300 dark:border-[#333] bg-white dark:bg-slate-800 px-3 py-2 text-xs text-gray-700 dark:text-slate-300 outline-none focus:border-primary transition-colors" />
                <p v-if="validateData.port" class="text-[10px] text-red-500">{{ validateData.port }}</p>
              </div>

              <!-- Username & Password -->
              <div class="grid grid-cols-2 gap-3">
                <div class="space-y-0.5">
                  <label class="block text-[10px] font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider">Username MikroTik</label>
                  <input v-model="form.username" placeholder="admin"
                    class="w-full rounded-lg border border-gray-300 dark:border-[#333] bg-white dark:bg-slate-800 px-3 py-2 text-xs text-gray-700 dark:text-slate-300 outline-none focus:border-primary transition-colors" />
                  <p v-if="validateData.username" class="text-[10px] text-red-500">{{ validateData.username }}</p>
                </div>
                <div class="space-y-0.5">
                  <label class="block text-[10px] font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider">Password</label>
                  <div class="relative">
                    <input :type="showEye ? 'text' : 'password'" v-model="form.password" placeholder="******"
                      class="w-full rounded-lg border border-gray-300 dark:border-[#333] bg-white dark:bg-slate-800 px-3 py-2 pr-8 text-xs text-gray-700 dark:text-slate-300 outline-none focus:border-primary transition-colors" />
                    <button type="button" @click="showEye = !showEye" class="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 cursor-pointer border-0 bg-transparent">
                      <WikuIcon :name="showEye ? 'eye' : 'eye-off'" size="13" />
                    </button>
                  </div>
                  <p v-if="validateData.password" class="text-[10px] text-red-500">{{ validateData.password }}</p>
                </div>
              </div>

              <!-- Actions -->
              <div class="flex justify-end gap-2 pt-3 border-t border-gray-100 dark:border-slate-800">
                <button type="button" @click="closeForm" class="px-3 py-1.5 text-xs font-medium text-gray-600 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg transition-colors">Batal</button>
                <button type="submit" :disabled="loadingSubmit" class="px-3 py-1.5 text-xs font-medium text-white bg-primary hover:bg-primary-dark disabled:opacity-50 rounded-lg transition-colors">{{ loadingSubmit ? 'Menyimpan...' : 'Simpan Konfigurasi' }}</button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Summary Modal -->
    <MikrotikSummary v-if="showSummary" :item="summaryItem" @close="closeSummary" />
  </div>
</template>
