<script setup>
import { computed } from 'vue'
import { useToastStore } from '@/stores/toast'
import WikuIcon from '@/components/WikuIcon.vue'

const props = defineProps({
  openScript: Boolean,
  detailData: Object,
  radiusIp: { type: String, default: '' },
})

const emit = defineEmits(['update:openScript'])

const toast = useToastStore()

const hasIp = computed(() => !!props.radiusIp.trim())

const commandText = computed(() => {
  const address = props.radiusIp.trim()
  const secret = props.detailData?.secret || ''
  if (!address) return ''
  return `/radius add service=ppp,hotspot address=${address} secret=${secret} authentication-port=1812 accounting-port=1813
/radius set [find address=${address}] timeout=3000ms`
})

function copyAll() {
  if (!hasIp.value) return
  navigator.clipboard.writeText(commandText.value)
  toast.success('Tersalin', 'Perintah berhasil disalin', 2000)
}

function download() {
  if (!hasIp.value) return
  const blob = new Blob([commandText.value], { type: 'text/plain' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'mikrotik-radius-commands.sh'
  a.click()
  URL.revokeObjectURL(a.href)
}
</script>

<template>
  <Teleport to="body">
    <div v-if="openScript" class="fixed inset-0 z-[9999] flex items-center justify-center p-2">
      <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" />
      <div class="relative bg-white dark:bg-[#181818] border border-gray-200 dark:border-[#262626] rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div class="p-4 sm:p-5">
          <div class="flex items-center justify-between mb-1">
            <h2 class="text-sm font-bold text-gray-900 dark:text-white">RADIUS Server</h2>
            <button @click="emit('update:openScript', false)" class="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 border-none bg-transparent p-0.5 cursor-pointer"><WikuIcon name="x" size="16" /></button>
          </div>
          <p class="text-xs text-gray-500 dark:text-[#878787] mb-3">Salin → buka terminal RouterOS → paste → Enter</p>

          <div class="space-y-1 mb-3">
            <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">IP Server Radius (Default)</label>
            <div v-if="hasIp" class="flex items-center gap-2 bg-gray-50 dark:bg-[#0c0c0c] border border-gray-200 dark:border-[#262626] rounded-lg px-3 py-2">
              <WikuIcon name="globe" size="13" class="text-gray-400 dark:text-[#878787]" />
              <span class="text-xs font-mono font-semibold text-gray-800 dark:text-zinc-200">{{ radiusIp }}</span>
            </div>
            <div v-else class="flex items-center gap-2 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/40 rounded-lg px-3 py-2">
              <WikuIcon name="alert-circle" size="13" class="text-amber-500 flex-shrink-0" />
              <span class="text-[11px] text-amber-700 dark:text-amber-400">Belum ada IP default. Tambahkan IP pada bagian <span class="font-semibold">IP Server Radius</span> di atas.</span>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
            <div class="bg-gray-50 dark:bg-[#0c0c0c] border border-gray-200 dark:border-[#262626] rounded-lg p-3">
              <p class="text-[11px] font-bold text-gray-900 dark:text-white mb-1">Hotspot</p>
              <p class="text-[10px] text-gray-500 dark:text-[#878787] leading-relaxed">Pilih server profile hotspot Anda untuk mengaktifkan radius dengan klik <span class="font-semibold text-gray-700 dark:text-zinc-300">Use Radius</span>. Accounting dinonaktifkan.</p>
            </div>
            <div class="bg-gray-50 dark:bg-[#0c0c0c] border border-gray-200 dark:border-[#262626] rounded-lg p-3">
              <p class="text-[11px] font-bold text-gray-900 dark:text-white mb-1">PPPoE</p>
              <p class="text-[10px] text-gray-500 dark:text-[#878787] leading-relaxed">Pilih server PPP Anda untuk mengaktifkan radius dengan klik <span class="font-semibold text-gray-700 dark:text-zinc-300">Use Radius</span>. Accounting dinonaktifkan.</p>
            </div>
          </div>

          <pre class="bg-gray-900 text-green-400 text-[11px] p-4 rounded-lg overflow-x-auto font-mono leading-relaxed min-h-[72px]">{{ commandText || '— IP Server Radius belum diatur —' }}</pre>

          <div class="flex justify-end gap-2 mt-3">
            <button @click="download" :disabled="!hasIp" class="px-3 py-1.5 text-xs font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-[#222] disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer border-none bg-transparent flex items-center gap-1">
              <WikuIcon name="download" size="12" /> Download .sh
            </button>
            <button @click="copyAll" :disabled="!hasIp" class="px-3 py-1.5 text-xs font-medium text-white bg-primary hover:bg-primary-hover disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer border-none flex items-center gap-1">
              <WikuIcon name="copy" size="12" /> Copy Semua
            </button>
          </div>

          <p class="text-[10px] text-gray-400 dark:text-[#878787] mt-3 leading-relaxed">Catatan: Pastikan shared secret sama antara MikroTik &amp; RADIUS server. Gunakan perintah ini hanya pada lingkungan yang Anda kontrol.</p>
        </div>
      </div>
    </div>
  </Teleport>
</template>
