<script setup>
import { ref, computed, onMounted } from 'vue'
import ApiService from '@/service/ApiService'
import { useToastStore } from '@/stores/toast'
import { useMikrotikStore } from '@/store/modules/mikrotik'
import WikuIcon from '@/components/WikuIcon.vue'

const props = defineProps(['member'])
const emit = defineEmits(['close'])

const toast = useToastStore()
const mikrotikStore = useMikrotikStore()

const loading = ref(false)
const loadingSubmit = ref(false)
const showIframe = ref(false)
const errorMsg = ref('')

const hostModel = ref('')
const hostRemote = ref('')
const remoteAddress = ref('')
const dstPort = ref('6767')
const toPort = ref('80')
const useLocalNetwork = ref(localStorage.getItem('remoteUseLocalNetwork') === 'true')

const routerConfig = computed(() => {
  const id = props.member?.mikrotikSelect
  if (!id) return null
  return (mikrotikStore.list || []).find(r => r.id == id) || null
})

function stripProto(h) {
  return (h || '').replace(/^https?:\/\//, '').replace(/\/$/, '')
}

onMounted(async () => {
  if (!mikrotikStore.list?.length) {
    try { await mikrotikStore.fetchMikrotik() } catch {}
  }
  const cfg = routerConfig.value
  hostModel.value = stripProto(cfg?.host_remote_router)
  hostRemote.value = stripProto(cfg?.host_remote_router)
  if (cfg?.dstPort) dstPort.value = String(cfg.dstPort)
  toPort.value = props.member?.remotePort || '80'
  if (hostRemote.value) updateNatMember()
})

function updateNatMember() {
  loading.value = true
  errorMsg.value = ''
  ApiService.get('isp/member/remote_router', props.member?.id)
    .then(res => {
      if (res.data.success) {
        remoteAddress.value = res.data.address || ''
        showIframe.value = true
        window.open(directUrl.value, '_blank')
      } else {
        errorMsg.value = res.data.message
      }
    })
    .catch(e => { errorMsg.value = e.response?.data?.message || e.message })
    .finally(() => { loading.value = false })
}

function submitHost() {
  const cfg = routerConfig.value
  if (!cfg) { toast.error('Gagal', 'Router tidak ditemukan', 3000); return }
  loadingSubmit.value = true
  ApiService.put(`isp/mikrotik/update_remote/${cfg.id}`, {
    host: hostModel.value,
    dstPort: dstPort.value,
    remoteAddress: remoteAddress.value,
  }, { headers: { 'Content-Type': 'application/json' } })
    .then(res => {
      if (res.data.success) {
        hostRemote.value = hostModel.value
        updateNatMember()
      } else {
        toast.error('Gagal', res.data.message, 3000)
      }
    })
    .catch(e => toast.error('Gagal', e.response?.data?.message || e.message, 3000))
    .finally(() => { loadingSubmit.value = false })
}

function submitToPort() {
  loadingSubmit.value = true
  ApiService.put(`isp/member/update/${props.member?.id}`, {
    name: props.member?.user?.name || props.member?.name,
    email: props.member?.user?.email || '',
    whatsappNo: props.member?.whatsappNo,
    mikrotikSelect: props.member?.mikrotikSelect,
    remotePort: toPort.value,
  }, { headers: { 'Content-Type': 'application/json' } })
    .then(res => {
      if (res.data.success) { updateNatMember() }
      else toast.error('Gagal', res.data.message, 3000)
    })
    .catch(e => toast.error('Gagal', e.response?.data?.message || e.message, 3000))
    .finally(() => { loadingSubmit.value = false })
}

const directUrl = computed(() => {
  if (useLocalNetwork.value) {
    if (!remoteAddress.value) return ''
    let host = remoteAddress.value
    if (!/^https?:\/\//.test(host)) host = 'http://' + host
    try {
      const url = new URL(host)
      if (!url.port && toPort.value) url.port = toPort.value
      return url.toString()
    } catch {
      let clean = remoteAddress.value.replace(/^https?:\/\//, '')
      if (!clean.includes(':') && toPort.value) clean = `${clean}:${toPort.value}`
      return `http://${clean}`
    }
  }
  if (!hostModel.value) return ''
  let host = hostModel.value
  if (!/^https?:\/\//.test(host)) host = 'http://' + host
  try {
    const url = new URL(host)
    if (!url.port && dstPort.value) url.port = dstPort.value
    return url.toString()
  } catch {
    let clean = hostModel.value.replace(/^https?:\/\//, '')
    if (!clean.includes(':') && dstPort.value) clean = `${clean}:${dstPort.value}`
    return `http://${clean}`
  }
})

function openInNewTab() {
  if (directUrl.value) window.open(directUrl.value, '_blank')
}
</script>

<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-[9995] flex items-center justify-center p-3 sm:p-4">
      <div class="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      <div class="relative bg-white dark:bg-[#1a1a1a] border border-gray-200 dark:border-[#262626] rounded-xl shadow-xl w-full max-w-xl max-h-[calc(100dvh-1.5rem)] flex flex-col">

        <div class="flex items-center justify-between px-5 py-3 border-b border-gray-200 dark:border-[#262626] shrink-0">
          <div class="min-w-0">
            <h3 class="text-sm font-bold text-gray-800 dark:text-zinc-200">Remote Router Pelanggan</h3>
            <p class="text-[11px] text-gray-400 truncate">{{ member?.user?.name || member?.name }} — {{ member?.username }}</p>
          </div>
          <button @click="emit('close')" class="text-gray-400 hover:text-gray-600 dark:hover:text-zinc-300 cursor-pointer"><WikuIcon name="x" size="16" /></button>
        </div>

        <div class="flex-1 overflow-y-auto p-5 space-y-4">
          <!-- Config host -->
          <div class="space-y-3">
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div class="space-y-0.5 sm:col-span-2">
                <label class="text-[10px] font-bold text-gray-500 uppercase">Host / URL Remote</label>
                <input v-model="hostModel" placeholder="Contoh: vpn.industriquality.id atau 10.10.10.1" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary text-gray-700 dark:text-slate-300" />
              </div>
              <div class="space-y-0.5">
                <label class="text-[10px] font-bold text-gray-500 uppercase">Dst Port</label>
                <input v-model="dstPort" type="number" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary text-gray-700 dark:text-slate-300" />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div class="space-y-0.5">
                <label class="text-[10px] font-bold text-gray-500 uppercase">Port Remote</label>
                <input v-model="toPort" type="number" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary text-gray-700 dark:text-slate-300" />
              </div>
              <button @click="submitToPort" :disabled="loadingSubmit" class="px-3 py-2 text-[11px] font-medium text-gray-700 dark:text-zinc-300 bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded-lg hover:bg-gray-200 dark:hover:bg-[#2a2a2a] disabled:opacity-50 cursor-pointer">Simpan Port</button>
              <button @click="submitHost" :disabled="loadingSubmit || !hostModel" class="flex items-center justify-center gap-1 px-3 py-2 text-[11px] font-medium text-white bg-primary rounded-lg hover:bg-primary-hover disabled:opacity-50 cursor-pointer">
                <WikuIcon name="save" size="12" /> Simpan & Mulai
              </button>
            </div>
          </div>

          <div class="flex items-center justify-between border-t border-gray-100 dark:border-slate-800 pt-3">
            <div class="flex items-center gap-2">
              <WikuIcon name="home" size="14" class="text-gray-400" />
              <span class="text-[11px] font-semibold text-gray-600 dark:text-zinc-300">Local Network (satu jaringan)</span>
            </div>
            <input type="checkbox" v-model="useLocalNetwork" class="w-4 h-4 cursor-pointer" />
          </div>

          <!-- Status -->
          <div class="border border-gray-200 dark:border-slate-700 rounded-xl p-4">
            <div v-if="loading" class="flex items-center justify-center gap-2 py-6 text-xs text-gray-500">
              <WikuIcon name="loader" size="16" class="animate-spin text-primary" /> Menghubungkan ke router...
            </div>
            <div v-else-if="errorMsg" class="text-center py-4">
              <WikuIcon name="triangle-alert" size="24" class="mx-auto text-red-500 mb-2" />
              <p class="text-xs font-bold text-red-600">Gagal Terhubung</p>
              <p class="text-[11px] text-red-500 mt-1">{{ errorMsg }}</p>
              <button @click="updateNatMember" class="mt-3 px-3 py-1.5 text-[11px] text-white bg-red-600 rounded-lg cursor-pointer">Coba Lagi</button>
            </div>
            <div v-else-if="showIframe" class="text-center py-4">
              <WikuIcon name="circle-check" size="28" class="mx-auto text-green-500 mb-2" />
              <p class="text-xs font-bold text-gray-800 dark:text-zinc-200">Koneksi Berhasil</p>
              <p class="text-[11px] text-gray-500 mt-1 font-mono">{{ directUrl }}</p>
              <button @click="openInNewTab" class="mt-3 flex items-center gap-1 mx-auto px-3 py-1.5 text-[11px] text-white bg-primary rounded-lg cursor-pointer">
                <WikuIcon name="external-link" size="12" /> Buka Router Link
              </button>
            </div>
            <p v-else class="text-[11px] text-gray-500 text-center py-4">
              Isi Host/URL remote lalu klik <b>Simpan & Mulai</b> untuk mengakses GUI router pelanggan.
            </p>
          </div>
        </div>

        <div class="flex justify-end px-5 py-3 border-t border-gray-200 dark:border-[#262626] shrink-0">
          <button @click="emit('close')" class="px-4 py-2 text-[11px] font-medium text-gray-600 dark:text-gray-400 bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded-lg hover:bg-gray-200 dark:hover:bg-[#2a2a2a] cursor-pointer">Tutup</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
