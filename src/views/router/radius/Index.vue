<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import ApiService from '@/service/ApiService'
import { useToastStore } from '@/stores/toast'
import { useConfirmStore } from '@/stores/confirm'
import { useAuthStore } from '@/store/auth'
import WikuIcon from '@/components/WikuIcon.vue'
import AddEdit from './components/AddEdit.vue'
import ModalScript from './components/ModalScript.vue'

const toast = useToastStore()
const confirm = useConfirmStore()
const auth = useAuthStore()

const loading = ref(true)
const radiusList = ref([])

const serverIps = ref([])
const loadingIps = ref(false)
const newIp = ref('')
const editingIpId = ref(null)
const editingIpValue = ref('')
const savingIp = ref(false)

const logs = ref([])
const loadingLogs = ref(false)
const totalLogs = ref(0)
const logPage = ref(1)
const logSearch = ref('')
const pageSize = 10

const openEdit = ref(false)
const openScript = ref(false)
const detailData = ref(null)
const editing = ref(false)
const showSecretIdx = ref(-1)

let searchTimeout = null

async function fetchServers() {
  loading.value = true
  try {
    const res = await ApiService.query('isp/radius/get')
    radiusList.value = res.data?.success ? (res.data.data || []) : []
  } catch {
    radiusList.value = []
  } finally {
    loading.value = false
  }
}

async function fetchLogs() {
  loadingLogs.value = true
  try {
    const res = await ApiService.query('isp/radius/logs', {
      params: {
        limit: pageSize,
        offset: (logPage.value - 1) * pageSize,
        search: logSearch.value,
      },
    })
    if (res.data?.success) {
      logs.value = res.data.data || []
      totalLogs.value = res.data.total || 0
    } else {
      logs.value = []
      totalLogs.value = 0
    }
  } catch {
    logs.value = []
    totalLogs.value = 0
  } finally {
    loadingLogs.value = false
  }
}

watch(logSearch, () => {
  if (searchTimeout) clearTimeout(searchTimeout)
  searchTimeout = setTimeout(() => {
    logPage.value = 1
    fetchLogs()
  }, 500)
})

const totalLogPages = computed(() => Math.max(1, Math.ceil(totalLogs.value / pageSize)))

function goLogPage(p) {
  if (p >= 1 && p <= totalLogPages.value) {
    logPage.value = p
    fetchLogs()
  }
}

function refreshAll() {
  fetchServers()
  fetchLogs()
}

const canManageIps = computed(() => auth.isIsp)
const defaultIp = computed(() => serverIps.value.find((row) => row.isDefault)?.ip || '')

async function fetchIps() {
  loadingIps.value = true
  try {
    const res = await ApiService.query('isp/radius/server_ips')
    serverIps.value = res.data?.success ? (res.data.data || []) : []
  } catch (e) {
    serverIps.value = []
    toast.error('Gagal', e.response?.data?.message || 'Gagal memuat IP server radius', 3000)
  } finally {
    loadingIps.value = false
  }
}

async function addIp() {
  const ip = newIp.value.trim()
  if (!ip) return
  savingIp.value = true
  try {
    const res = await ApiService.post('isp/radius/server_ips', { ip })
    if (res.data?.success) {
      toast.success('Berhasil', res.data.message, 3000)
      newIp.value = ''
      await fetchIps()
    } else {
      toast.error('Gagal', res.data?.message || 'Gagal menambah IP', 3000)
    }
  } catch (e) {
    toast.error('Gagal', e.response?.data?.message || 'Gagal menambah IP', 3000)
  } finally {
    savingIp.value = false
  }
}

function startEditIp(row) {
  editingIpId.value = row.id
  editingIpValue.value = row.ip
}

function cancelEditIp() {
  editingIpId.value = null
  editingIpValue.value = ''
}

async function saveEditIp() {
  const ip = editingIpValue.value.trim()
  if (!ip) return
  try {
    const res = await ApiService.put(`isp/radius/server_ips/${editingIpId.value}`, { ip })
    if (res.data?.success) {
      toast.success('Berhasil', res.data.message, 3000)
      cancelEditIp()
      await fetchIps()
    } else {
      toast.error('Gagal', res.data?.message || 'Gagal memperbarui IP', 3000)
    }
  } catch (e) {
    toast.error('Gagal', e.response?.data?.message || 'Gagal memperbarui IP', 3000)
  }
}

async function makeDefault(row) {
  try {
    const res = await ApiService.put(`isp/radius/server_ips/${row.id}/default`)
    if (res.data?.success) {
      toast.success('Berhasil', res.data.message, 3000)
      await fetchIps()
    } else {
      toast.error('Gagal', res.data?.message || 'Gagal mengatur IP default', 3000)
    }
  } catch (e) {
    toast.error('Gagal', e.response?.data?.message || 'Gagal mengatur IP default', 3000)
  }
}

function removeIp(row) {
  confirm.show({
    title: 'Hapus IP Server Radius',
    message: `Hapus IP "${row.ip}"?`,
    acceptLabel: 'Hapus',
    rejectLabel: 'Batal',
    onAccept: async () => {
      try {
        const res = await ApiService.delete(`isp/radius/server_ips/${row.id}`)
        if (res.data?.success) {
          toast.success('Berhasil', res.data.message, 3000)
          await fetchIps()
        } else {
          toast.error('Gagal', res.data?.message || 'Gagal menghapus IP', 3000)
        }
      } catch (e) {
        toast.error('Gagal', e.response?.data?.message || 'Gagal menghapus IP', 3000)
      }
    },
  })
}

function toggleSecret(idx) {
  showSecretIdx.value = showSecretIdx.value === idx ? -1 : idx
}

function openEditData(item) {
  detailData.value = item
  editing.value = !!item.id
  openEdit.value = true
}

function openModalScript(item) {
  detailData.value = item
  openScript.value = true
}

onMounted(() => {
  fetchIps()
  refreshAll()
})
</script>

<template>
  <div class="h-full flex flex-col bg-white dark:bg-[#0c0c0c]">
    <div class="h-10 flex items-center justify-between px-4 border-b border-gray-200 dark:border-[#262626] flex-shrink-0">
      <h1 class="text-sm font-bold text-gray-900 dark:text-white">Radius Server</h1>
      <button @click="refreshAll" class="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-gray-500 dark:text-[#878787] hover:text-primary hover:bg-primary/10 rounded-lg transition-colors cursor-pointer border-none bg-transparent">
        <WikuIcon name="refresh-cw" size="12" /> Muat ulang
      </button>
    </div>

    <div class="flex-1 overflow-auto p-4 space-y-4">
      <div class="bg-white dark:bg-[#151515] border border-gray-200 dark:border-[#262626] rounded-lg p-3 sm:p-4">
        <div class="flex items-start justify-between gap-2 flex-wrap">
          <div class="min-w-0">
            <h2 class="text-xs font-bold text-gray-900 dark:text-white">IP Server Radius <span v-if="serverIps.length" class="font-normal text-gray-400 dark:text-[#878787]">({{ serverIps.length }} IP)</span></h2>
            <p class="text-[10px] text-gray-500 dark:text-[#878787] mt-0.5">IP yang dipakai Mikrotik untuk terhubung ke server Radius. IP <span class="font-semibold text-primary">Default</span> yang digunakan pada script.</p>
          </div>
          <button @click="fetchIps" class="p-1.5 rounded text-gray-400 hover:text-primary hover:bg-primary/10 cursor-pointer border-none bg-transparent" title="Muat ulang">
            <WikuIcon name="refresh-cw" size="12" :class="loadingIps ? 'animate-spin' : ''" />
          </button>
        </div>

        <div class="mt-2.5 max-h-72 overflow-y-auto pr-0.5">
          <div v-if="loadingIps" class="text-[11px] text-gray-500 dark:text-[#878787] py-1">Memuat IP...</div>
          <div v-else-if="serverIps.length === 0" class="text-[11px] text-gray-500 dark:text-[#878787] py-1">Belum ada IP server radius{{ canManageIps ? ', tambahkan di bawah' : '' }}.</div>
          <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            <div v-for="row in serverIps" :key="row.id" class="bg-gray-50 dark:bg-[#1a1a1a] border border-gray-100 dark:border-[#262626] rounded-lg p-2.5">
              <div class="flex items-center justify-between gap-2 mb-2">
                <div class="flex items-center gap-1.5 min-w-0">
                  <WikuIcon name="globe" size="12" class="text-gray-400 dark:text-[#878787] flex-shrink-0" />
                  <span class="text-xs font-mono font-semibold text-gray-800 dark:text-zinc-200 truncate">{{ row.ip }}</span>
                </div>
                <span class="text-[9px] font-bold px-1.5 py-0.5 rounded flex-shrink-0" :class="row.isDefault ? 'bg-primary/10 text-primary' : 'bg-gray-200 dark:bg-[#333] text-gray-500 dark:text-[#878787]'">
                  {{ row.isDefault ? 'Default' : 'Backup' }}
                </span>
              </div>

              <div v-if="canManageIps && editingIpId === row.id" class="flex items-center gap-1.5">
                <input v-model="editingIpValue" @keyup.enter="saveEditIp" class="flex-1 min-w-0 rounded-md border border-gray-300 dark:border-[#333] bg-white dark:bg-[#0c0c0c] px-2 py-1 text-[11px] font-mono text-gray-900 dark:text-white outline-none focus:border-primary" />
                <button @click="saveEditIp" class="p-1 rounded text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 cursor-pointer border-none bg-transparent" title="Simpan">
                  <WikuIcon name="check" size="13" />
                </button>
                <button @click="cancelEditIp" class="p-1 rounded text-gray-400 hover:text-gray-600 dark:hover:text-white cursor-pointer border-none bg-transparent" title="Batal">
                  <WikuIcon name="x" size="13" />
                </button>
              </div>

              <div v-else-if="canManageIps" class="flex items-center gap-1 justify-end">
                <button v-if="!row.isDefault" @click="makeDefault(row)" class="p-1 rounded text-gray-400 hover:text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 cursor-pointer border-none bg-transparent" title="Jadikan default">
                  <WikuIcon name="check-circle" size="13" />
                </button>
                <button @click="startEditIp(row)" class="p-1 rounded text-gray-400 hover:text-primary hover:bg-primary/10 cursor-pointer border-none bg-transparent" title="Edit">
                  <WikuIcon name="pencil" size="13" />
                </button>
                <button @click="removeIp(row)" class="p-1 rounded text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 cursor-pointer border-none bg-transparent" title="Hapus">
                  <WikuIcon name="trash-2" size="13" />
                </button>
              </div>
            </div>
          </div>
        </div>

        <div v-if="canManageIps" class="flex items-center gap-2 mt-2.5 flex-wrap">
          <input v-model="newIp" @keyup.enter="addIp" placeholder="Tambah IP baru (contoh: 103.197.189.20)" class="flex-1 min-w-[180px] rounded-md border border-gray-300 dark:border-[#333] bg-gray-50 dark:bg-[#0c0c0c] px-2.5 py-1.5 text-[11px] font-mono text-gray-900 dark:text-white outline-none focus:border-primary" />
          <button @click="addIp" :disabled="savingIp || !newIp.trim()" class="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-white bg-primary hover:bg-primary-hover disabled:opacity-50 rounded-lg transition-colors cursor-pointer border-none">
            <WikuIcon name="plus" size="12" /> Tambah
          </button>
        </div>
      </div>

      <div v-if="loading" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <div v-for="n in 3" :key="n" class="bg-white dark:bg-[#151515] border border-gray-200 dark:border-[#262626] rounded-lg p-4 space-y-3">
          <div class="h-4 bg-gray-200 dark:bg-[#333] rounded animate-pulse w-3/4" />
          <div class="h-3 bg-gray-200 dark:bg-[#333] rounded animate-pulse w-1/2" />
          <div class="h-3 bg-gray-200 dark:bg-[#333] rounded animate-pulse w-2/3" />
        </div>
      </div>

      <div v-else-if="radiusList.length === 0" class="flex flex-col items-center justify-center py-16 text-gray-500 dark:text-[#878787]">
        <WikuIcon name="server" size="24" class="mb-2 opacity-50" />
        <p class="text-sm font-medium">Belum ada Radius Server</p>
        <p class="text-xs mt-1 text-center px-4">Tambahkan Mikrotik di menu Core Network → Mikrotik, lalu konfigurasi Radius-nya di sini</p>
      </div>

      <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <div v-for="(item, idx) in radiusList" :key="item.vendor?.id || idx"
          class="bg-white dark:bg-[#151515] border border-gray-200 dark:border-[#262626] rounded-lg p-4 hover:shadow-sm transition-shadow">
          <div class="flex items-start justify-between mb-3 gap-2">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                <WikuIcon name="server" size="15" class="text-primary" />
              </div>
              <div class="min-w-0">
                <p class="text-xs font-semibold text-gray-900 dark:text-white truncate">{{ item.vendor?.vendor_mikrotik?.name || item.serverName || item.vendor?.name || '-' }}</p>
                <span class="text-[10px] text-gray-500 dark:text-[#878787] truncate block">{{ item.serverName ? (item.vendor?.name || '') : 'Belum dikonfigurasi' }}</span>
              </div>
            </div>
            <button @click="openEditData(item)" class="p-1 rounded text-gray-400 hover:text-primary hover:bg-primary/10 cursor-pointer border-none bg-transparent flex-shrink-0" title="Konfigurasi">
              <WikuIcon name="pencil" size="12" />
            </button>
          </div>

          <template v-if="item.serverName">
            <div class="grid grid-cols-1 gap-2 text-xs mb-3">
              <div class="bg-gray-50 dark:bg-[#1a1a1a] rounded-md px-2.5 py-1.5">
                <p class="text-[9px] text-gray-400 dark:text-[#878787] uppercase">NAS IP</p>
                <p class="font-semibold text-gray-700 dark:text-zinc-300 font-mono truncate">{{ item.mikrotikIp || '-' }}</p>
              </div>
            </div>

            <div class="flex items-center gap-2 text-xs mb-3 flex-wrap">
              <span class="text-gray-400 dark:text-[#878787]">Secret:</span>
              <span class="font-mono font-bold text-gray-700 dark:text-zinc-300">
                {{ showSecretIdx === idx ? item.secret : '••••••••' }}
              </span>
              <button @click="toggleSecret(idx)" class="p-0.5 rounded text-gray-400 hover:text-gray-600 dark:hover:text-white cursor-pointer border-none bg-transparent">
                <WikuIcon :name="showSecretIdx === idx ? 'eye-off' : 'eye'" size="12" />
              </button>
            </div>

            <div class="pt-2.5 border-t border-gray-100 dark:border-[#262626]">
              <button @click="openModalScript(item)" class="w-full inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[10px] font-medium text-gray-500 dark:text-[#878787] bg-gray-50 dark:bg-[#1a1a1a] hover:bg-primary/10 hover:text-primary rounded-lg transition-colors cursor-pointer border-none">
                <WikuIcon name="terminal" size="11" /> Script
              </button>
            </div>
          </template>

          <div v-else class="flex flex-col items-center justify-center py-4 text-gray-500 dark:text-[#878787]">
            <WikuIcon name="alert-circle" size="18" class="mb-1.5 opacity-60" />
            <p class="text-[11px] font-medium">Secret belum diatur</p>
            <p class="text-[10px] mt-0.5">Klik ikon pensil untuk konfigurasi</p>
          </div>
        </div>
      </div>

      <div>
        <div class="flex items-center justify-between gap-2 mb-2 flex-wrap">
          <h2 class="text-xs font-bold text-gray-900 dark:text-white">Log Autentikasi Terbaru</h2>
          <div class="flex items-center gap-1.5">
            <div class="flex items-center gap-1.5 bg-gray-100 dark:bg-[#222] border border-gray-300 dark:border-[#333] rounded px-2 py-1">
              <WikuIcon name="search" size="10" class="text-gray-400 dark:text-[#878787]" />
              <input v-model="logSearch" placeholder="Cari username/IP/MAC..." class="bg-transparent border-none outline-none text-[10px] w-32 sm:w-44 text-gray-700 dark:text-zinc-300 placeholder-gray-400 dark:placeholder-[#878787]" />
            </div>
            <button @click="fetchLogs" class="p-1.5 rounded text-gray-400 hover:text-primary hover:bg-primary/10 cursor-pointer border-none bg-transparent" title="Muat ulang log">
              <WikuIcon name="refresh-cw" size="12" :class="loadingLogs ? 'animate-spin' : ''" />
            </button>
          </div>
        </div>

        <div class="border border-gray-200 dark:border-[#262626] rounded-lg overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full border-collapse min-w-[760px]">
              <thead>
                <tr class="bg-gray-50 dark:bg-[#151515]">
                  <th class="text-[10px] text-gray-400 dark:text-[#878787] font-medium px-2 py-1.5 text-left border-b border-gray-200 dark:border-[#262626]">Waktu</th>
                  <th class="text-[10px] text-gray-400 dark:text-[#878787] font-medium px-2 py-1.5 text-left border-b border-gray-200 dark:border-[#262626]">Username</th>
                  <th class="text-[10px] text-gray-400 dark:text-[#878787] font-medium px-2 py-1.5 text-left border-b border-gray-200 dark:border-[#262626]">Status</th>
                  <th class="text-[10px] text-gray-400 dark:text-[#878787] font-medium px-2 py-1.5 text-left border-b border-gray-200 dark:border-[#262626]">Keterangan</th>
                  <th class="text-[10px] text-gray-400 dark:text-[#878787] font-medium px-2 py-1.5 text-left border-b border-gray-200 dark:border-[#262626]">NAS IP</th>
                  <th class="text-[10px] text-gray-400 dark:text-[#878787] font-medium px-2 py-1.5 text-left border-b border-gray-200 dark:border-[#262626]">MAC/ID</th>
                  <th class="text-[10px] text-gray-400 dark:text-[#878787] font-medium px-2 py-1.5 text-left border-b border-gray-200 dark:border-[#262626]">Type</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="loadingLogs">
                  <td colspan="7" class="text-[11px] text-gray-500 dark:text-[#878787] px-2 py-4 text-center">Memuat log...</td>
                </tr>
                <tr v-else>
                  <td colspan="7" class="text-[11px] text-gray-500 dark:text-[#878787] px-2 py-4 text-center">Belum ada aktivitas autentikasi.</td>
                </tr>
                <template v-if="!loadingLogs && logs.length > 0">
                  <tr v-for="log in logs" :key="log.id" class="hover:bg-gray-50 dark:hover:bg-white/[0.02]">
                    <td class="text-[10px] text-gray-700 dark:text-zinc-300 px-2 py-1.5 border-b border-gray-100 dark:border-[#262626]/50 whitespace-nowrap">{{ new Date(log.createdAt).toLocaleString('id-ID') }}</td>
                    <td class="text-[11px] text-gray-700 dark:text-zinc-300 px-2 py-1.5 border-b border-gray-100 dark:border-[#262626]/50">{{ log.username }}</td>
                    <td class="px-2 py-1.5 border-b border-gray-100 dark:border-[#262626]/50">
                      <span class="inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-bold rounded" :class="log.status === 'Accept' ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400' : 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400'">
                        {{ log.status }}
                      </span>
                    </td>
                    <td class="text-[11px] text-gray-500 dark:text-zinc-500 px-2 py-1.5 border-b border-gray-100 dark:border-[#262626]/50">{{ log.reason || '-' }}</td>
                    <td class="text-[11px] text-gray-600 dark:text-zinc-400 px-2 py-1.5 border-b border-gray-100 dark:border-[#262626]/50 font-mono">{{ log.nasIp }}</td>
                    <td class="text-[11px] text-gray-600 dark:text-zinc-400 px-2 py-1.5 border-b border-gray-100 dark:border-[#262626]/50 font-mono">{{ log.callingStationId || '-' }}</td>
                    <td class="text-[11px] text-gray-600 dark:text-zinc-400 px-2 py-1.5 border-b border-gray-100 dark:border-[#262626]/50">{{ log.authType || '-' }}</td>
                  </tr>
                </template>
              </tbody>
            </table>
          </div>
          <div class="flex items-center justify-between px-2 py-1.5 border-t border-gray-200 dark:border-[#262626]/50 text-[10px] text-gray-400 dark:text-[#878787] flex-wrap gap-1">
            <span>{{ totalLogs }} log</span>
            <div class="flex items-center gap-1">
              <button @click="goLogPage(logPage - 1)" :disabled="logPage === 1 || loadingLogs" class="px-1.5 py-0.5 rounded hover:bg-gray-100 dark:hover:bg-[#222] disabled:opacity-30 cursor-pointer border-none bg-transparent text-gray-400 dark:text-[#878787]">&lsaquo;</button>
              <span>{{ logPage }} / {{ totalLogPages }}</span>
              <button @click="goLogPage(logPage + 1)" :disabled="logPage === totalLogPages || loadingLogs" class="px-1.5 py-0.5 rounded hover:bg-gray-100 dark:hover:bg-[#222] disabled:opacity-30 cursor-pointer border-none bg-transparent text-gray-400 dark:text-[#878787]">&rsaquo;</button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <AddEdit v-model:open-edit="openEdit" :detail-data="detailData" :editing="editing" @refresh="refreshAll" />
    <ModalScript v-model:open-script="openScript" :detail-data="detailData" :radius-ip="defaultIp" />
  </div>
</template>
