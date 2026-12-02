<script setup>
import { ref, computed, watch } from 'vue'
import ApiService from '@/service/ApiService'
import WikuIcon from '@/components/WikuIcon.vue'

const props = defineProps({
  item: { type: Object, required: true },
})

const emit = defineEmits(['close'])

const loading = ref(true)
const summary = ref(null)
const healthData = ref(null)
const aiAnalysis = ref(null)
const systemLogs = ref([])
const displayedAiText = ref("")
const isTyping = ref(false)
const error = ref(null)
const showDetailList = ref(false)
const detailTitle = ref('')
const detailList = ref([])
const detailType = ref('')

const formattedAi = computed(() => {
  if (!displayedAiText.value) return ''
  return displayedAiText.value
    .replace(/\*\*(.*?)\*\*/g, '<b class="text-primary dark:text-primary-light">$1</b>')
    .replace(/\n/g, '<br>')
})

function typeEffect(text) {
  displayedAiText.value = ""
  isTyping.value = true
  let i = 0
  const timer = setInterval(() => {
    if (i < text.length) {
      displayedAiText.value += text.substring(i, i + 3)
      i += 3
    } else {
      clearInterval(timer)
      isTyping.value = false
    }
  }, 5)
}

async function fetchData() {
  loading.value = true
  error.value = null
  try {
    const [summaryRes, healthRes] = await Promise.all([
      ApiService.get("isp/mikrotik/summary", props.item.id),
      ApiService.get("isp/mikrotik/health", props.item.id),
    ])
    if (summaryRes.data.success) {
      const d = summaryRes.data.data
      summary.value = {
        system: {
          identity: d.identity || '-',
          model: d.board || '-',
          version: d.version || '-',
          uptime: d.uptime || '-',
          cpuLoad: d.cpuLoad,
        },
        memory: {
          percentage: d.totalMemory ? Math.round(((d.totalMemory - (d.freeMemory || 0)) / d.totalMemory) * 100) : 0,
          used: (d.totalMemory || 0) - (d.freeMemory || 0),
          total: d.totalMemory || 0,
        },
        ppp: {
          activeConnections: d.activePppoe || 0,
          totalSecrets: d.totalPppSecrets || 0,
        },
        hotspot: {
          activeUsers: d.activeHotspot || 0,
          totalUsers: d.totalHotspotUsers || 0,
        },
        network: {
          activeInterfaces: d.activeInterfaces || 0,
          activeDhcpLeases: d.activeDhcpLeases || 0,
          simpleQueues: d.simpleQueues || 0,
          firewallRules: d.firewallRules || 0,
        },
      }
    }
    if (healthRes.data.success) {
      healthData.value = healthRes.data.data
      systemLogs.value = healthRes.data.logs || []
      aiAnalysis.value = healthRes.data.aiAnalysis || null
      if (aiAnalysis.value) typeEffect(aiAnalysis.value)
    }
  } catch {
    error.value = "Gagal terhubung ke MikroTik"
  } finally {
    loading.value = false
  }
}

fetchData()

function refresh() { fetchData() }

function formatBytes(b) {
  if (!b && b !== 0) return '-'
  const u = ['B', 'KB', 'MB', 'GB', 'TB']
  let i = 0
  let v = b
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++ }
  return `${v.toFixed(1)} ${u[i]}`
}

function getProgressClass(p) {
  if (p >= 90) return 'bg-red-500'
  if (p >= 75) return 'bg-amber-500'
  return 'bg-primary'
}

function getHealthScore() {
  if (!healthData?.value?.issues) return 100
  const issues = healthData.value.issues
  let score = 100
  score -= issues.filter(i => i.severity === 'critical').length * 15
  score -= issues.filter(i => i.severity === 'warning').length * 5
  return Math.max(0, score)
}

function openDetailList(type, title, list) {
  detailType.value = type
  detailTitle.value = title
  detailList.value = list || []
  showDetailList.value = true
}
</script>

<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-[9995] flex items-center justify-center p-2 sm:p-0">
      <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" />
      <div class="relative bg-white dark:bg-slate-900 rounded-xl shadow-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        <div class="p-4 sm:p-6">
          <!-- Header -->
          <div class="flex items-center gap-2 mb-4">
            <WikuIcon name="bar-chart-3" size="15" class="text-primary" />
            <span class="text-sm font-bold text-gray-900 dark:text-white">Summary: {{ item.name }}</span>
            <button @click="emit('close')" class="ml-auto text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 cursor-pointer border-0 bg-transparent">
              <WikuIcon name="x" size="16" />
            </button>
          </div>

          <!-- Loading -->
          <div v-if="loading" class="space-y-3 py-8">
            <div v-for="n in 4" :key="n" class="h-6 w-full bg-gray-200 dark:bg-[#333] rounded animate-pulse" />
          </div>

          <!-- Error -->
          <div v-else-if="error" class="text-center py-8">
            <WikuIcon name="wifi-off" size="24" class="text-gray-300 dark:text-slate-600 mx-auto mb-2" />
            <p class="text-sm text-gray-400 dark:text-slate-500 mb-3">{{ error }}</p>
            <button @click="refresh" class="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-primary border border-primary/30 rounded-lg hover:bg-primary/5 cursor-pointer bg-transparent">
              <WikuIcon name="refresh-cw" size="12" /> Coba Lagi
            </button>
          </div>

          <!-- Data -->
          <div v-else-if="summary" class="space-y-4">
            <!-- Refresh & Status -->
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-1.5">
                <span class="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                <span class="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Live</span>
              </div>
              <button @click="refresh" class="flex items-center gap-1 text-[11px] font-medium text-primary hover:opacity-80 cursor-pointer border-0 bg-transparent">
                <WikuIcon name="refresh-cw" size="11" /> Refresh
              </button>
            </div>

            <!-- Two Column Layout -->
            <div class="grid grid-cols-1 lg:grid-cols-5 gap-4">
              <!-- Left: Technical -->
              <div class="lg:col-span-3 space-y-4">
                <!-- System Info -->
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div class="bg-gray-50 dark:bg-slate-800/50 rounded-lg p-2.5 border border-gray-100 dark:border-slate-800">
                    <p class="text-[9px] font-bold text-gray-400 uppercase">Identity</p>
                    <p class="text-xs font-semibold text-gray-700 dark:text-slate-300 truncate">{{ summary.system?.identity || '-' }}</p>
                  </div>
                  <div class="bg-gray-50 dark:bg-slate-800/50 rounded-lg p-2.5 border border-gray-100 dark:border-slate-800">
                    <p class="text-[9px] font-bold text-gray-400 uppercase">Model</p>
                    <p class="text-xs font-semibold text-gray-700 dark:text-slate-300 truncate">{{ summary.system?.model || '-' }}</p>
                  </div>
                  <div class="bg-gray-50 dark:bg-slate-800/50 rounded-lg p-2.5 border border-gray-100 dark:border-slate-800">
                    <p class="text-[9px] font-bold text-gray-400 uppercase">Version</p>
                    <p class="text-xs font-semibold text-gray-700 dark:text-slate-300">{{ summary.system?.version || '-' }}</p>
                  </div>
                  <div class="bg-gray-50 dark:bg-slate-800/50 rounded-lg p-2.5 border border-gray-100 dark:border-slate-800">
                    <p class="text-[9px] font-bold text-gray-400 uppercase">Uptime</p>
                    <p class="text-xs font-semibold text-primary">{{ summary.system?.uptime || '-' }}</p>
                  </div>
                </div>

                <!-- Resources & Health -->
                <div class="bg-white dark:bg-slate-800/30 border border-gray-100 dark:border-slate-800 rounded-xl p-4">
                  <div class="flex items-center justify-between mb-4">
                    <h3 class="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Resources & Health</h3>
                    <div v-if="healthData" class="flex items-center gap-2">
                      <span class="text-lg font-black" :class="getHealthScore() >= 80 ? 'text-green-500' : getHealthScore() >= 60 ? 'text-amber-500' : 'text-red-500'">{{ getHealthScore() }}%</span>
                      <span class="text-[9px] px-1.5 py-0.5 rounded font-bold uppercase" :class="getHealthScore() >= 80 ? 'bg-green-100 text-green-700' : getHealthScore() >= 60 ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'">{{ getHealthScore() >= 80 ? 'Sehat' : 'Warning' }}</span>
                    </div>
                  </div>
                  <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <div class="flex items-center justify-between mb-1">
                        <span class="text-xs font-semibold text-gray-600 dark:text-slate-400">CPU</span>
                        <span class="text-xs font-bold text-gray-800 dark:text-slate-200">{{ summary.system?.cpuLoad || '0' }}%</span>
                      </div>
                      <div class="w-full h-2 bg-gray-100 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div class="h-full rounded-full transition-all" :class="getProgressClass(parseInt(summary.system?.cpuLoad || 0))" :style="{ width: (summary.system?.cpuLoad || 0) + '%' }" />
                      </div>
                    </div>
                    <div>
                      <div class="flex items-center justify-between mb-1">
                        <span class="text-xs font-semibold text-gray-600 dark:text-slate-400">Memory</span>
                        <span class="text-xs font-bold text-gray-800 dark:text-slate-200">{{ healthData?.memory?.percentage || summary.memory?.percentage || 0 }}%</span>
                      </div>
                      <div class="w-full h-2 bg-gray-100 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div class="h-full rounded-full transition-all" :class="getProgressClass(healthData?.memory?.percentage || summary.memory?.percentage || 0)" :style="{ width: (healthData?.memory?.percentage || summary.memory?.percentage || 0) + '%' }" />
                      </div>
                    </div>
                    <div>
                      <div class="flex items-center justify-between mb-1">
                        <span class="text-xs font-semibold text-gray-600 dark:text-slate-400">Storage</span>
                        <span class="text-xs font-bold text-gray-800 dark:text-slate-200">{{ healthData?.storage?.percentage || 0 }}%</span>
                      </div>
                      <div class="w-full h-2 bg-gray-100 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div class="h-full rounded-full transition-all" :class="getProgressClass(healthData?.storage?.percentage || 0)" :style="{ width: (healthData?.storage?.percentage || 0) + '%' }" />
                      </div>
                    </div>
                  </div>
                  <!-- Issues -->
                  <div v-if="healthData?.issues?.length" class="mt-4 pt-3 border-t border-gray-100 dark:border-slate-700">
                    <p class="text-[9px] font-bold text-gray-400 uppercase mb-2">Issues ({{ healthData.issues.length }})</p>
                    <div class="flex flex-wrap gap-1.5">
                      <span v-for="(iss, i) in healthData.issues" :key="i" class="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium rounded-md" :class="iss.severity === 'critical' ? 'bg-red-50 dark:bg-red-900/20 text-red-600' : 'bg-amber-50 dark:bg-amber-900/20 text-amber-600'">
                        <WikuIcon name="alert-triangle" size="10" /> {{ iss.title }}
                      </span>
                    </div>
                  </div>
                </div>

                <!-- Stats: PPP, Hotspot, Network -->
                <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div class="bg-white dark:bg-slate-800/30 border border-gray-100 dark:border-slate-800 rounded-xl p-3.5">
                    <div class="flex items-center gap-2 mb-2">
                      <WikuIcon name="users" size="12" class="text-primary" />
                      <span class="text-[10px] font-bold text-gray-500 uppercase">PPP</span>
                    </div>
                    <div class="flex items-center justify-between">
                      <span class="text-lg font-black text-gray-800 dark:text-slate-200">{{ summary.ppp?.activeConnections || 0 }}</span>
                      <span class="text-xs text-gray-400">/ {{ summary.ppp?.totalSecrets || 0 }}</span>
                    </div>
                    <button v-if="summary.ppp?.activeConnections > 0" @click="openDetailList('ppp', 'PPP Aktif', [])" class="text-[10px] text-primary hover:underline mt-1 cursor-pointer border-0 bg-transparent p-0">Detail</button>
                  </div>
                  <div class="bg-white dark:bg-slate-800/30 border border-gray-100 dark:border-slate-800 rounded-xl p-3.5">
                    <div class="flex items-center gap-2 mb-2">
                      <WikuIcon name="wifi" size="12" class="text-primary" />
                      <span class="text-[10px] font-bold text-gray-500 uppercase">Hotspot</span>
                    </div>
                    <div class="flex items-center justify-between">
                      <span class="text-lg font-black text-gray-800 dark:text-slate-200">{{ summary.hotspot?.activeUsers || 0 }}</span>
                      <span class="text-xs text-gray-400">/ {{ summary.hotspot?.totalUsers || 0 }}</span>
                    </div>
                  </div>
                  <div class="bg-white dark:bg-slate-800/30 border border-gray-100 dark:border-slate-800 rounded-xl p-3.5">
                    <div class="flex items-center gap-2 mb-2">
                      <WikuIcon name="activity" size="12" class="text-primary" />
                      <span class="text-[10px] font-bold text-gray-500 uppercase">Network</span>
                    </div>
                    <div class="grid grid-cols-2 gap-1 text-[10px]">
                      <span class="text-gray-500">IFace:</span> <b class="text-gray-800 dark:text-slate-200">{{ summary.network?.activeInterfaces || 0 }}</b>
                      <span class="text-gray-500">DHCP:</span> <b class="text-gray-800 dark:text-slate-200">{{ summary.network?.activeDhcpLeases || 0 }}</b>
                      <span class="text-gray-500">Queue:</span> <b class="text-gray-800 dark:text-slate-200">{{ summary.network?.simpleQueues || 0 }}</b>
                      <span class="text-gray-500">FW:</span> <b class="text-gray-800 dark:text-slate-200">{{ summary.network?.firewallRules || 0 }}</b>
                    </div>
                  </div>
                </div>

                <!-- Hardware Sensors + Logs -->
                <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div v-if="healthData?.hardware?.some(h => h.value !== 'Not Supported')" class="bg-white dark:bg-slate-800/30 border border-gray-100 dark:border-slate-800 rounded-xl p-3.5">
                    <div class="flex items-center gap-2 mb-2">
                      <WikuIcon name="thermometer" size="12" class="text-amber-500" />
                      <span class="text-[10px] font-bold text-gray-500 uppercase">Sensors</span>
                    </div>
                    <div class="space-y-1.5">
                      <div v-for="(h, i) in healthData.hardware.filter(h => h.value !== 'Not Supported')" :key="i" class="flex items-center justify-between py-1 px-2 bg-gray-50 dark:bg-slate-800/50 rounded text-[11px]">
                        <span class="text-gray-500 font-medium capitalize">{{ h.name }}</span>
                        <span class="font-bold text-gray-700 dark:text-slate-300">{{ h.value }}{{ h.unit }}</span>
                      </div>
                    </div>
                  </div>
                  <div :class="healthData?.hardware?.some(h => h.value !== 'Not Supported') ? 'md:col-span-2' : 'md:col-span-3'" class="bg-white dark:bg-slate-800/30 border border-gray-100 dark:border-slate-800 rounded-xl p-3.5">
                    <div class="flex items-center gap-2 mb-2">
                      <WikuIcon name="file-text" size="12" class="text-indigo-500" />
                      <span class="text-[10px] font-bold text-gray-500 uppercase">System Logs</span>
                      <span class="ml-auto text-[9px] text-gray-400">Last {{ systemLogs.length }}</span>
                    </div>
                    <div class="max-h-[120px] overflow-y-auto space-y-0.5 pr-1">
                      <div v-for="(log, i) in systemLogs" :key="i" class="text-[10px] py-0.5 flex gap-2 border-b border-gray-50 dark:border-slate-800 last:border-0">
                        <span class="text-gray-400 font-mono shrink-0">{{ log.time }}</span>
                        <span class="text-gray-600 dark:text-slate-400 truncate">{{ log.message }}</span>
                      </div>
                      <div v-if="!systemLogs.length" class="text-center py-6 text-[10px] text-gray-400">Waiting for logs...</div>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Right: AI Analysis -->
              <div class="lg:col-span-2">
                <div class="bg-gradient-to-br from-indigo-50 to-white dark:from-indigo-950/30 dark:to-slate-900 border border-indigo-100 dark:border-indigo-900/30 rounded-xl p-4 sticky top-0">
                  <div class="flex items-center gap-2 mb-3">
                    <div class="w-8 h-8 rounded-lg bg-indigo-500 flex items-center justify-center">
                      <WikuIcon name="sparkles" size="14" class="text-white" />
                    </div>
                    <div>
                      <h4 class="text-sm font-bold text-indigo-900 dark:text-indigo-200">Analisa AI</h4>
                      <p class="text-[9px] font-bold text-indigo-400 uppercase tracking-wider">Diagnosa Otomatis</p>
                    </div>
                  </div>
                  <div class="bg-white/60 dark:bg-slate-800/40 backdrop-blur rounded-lg p-3 border border-indigo-50 dark:border-indigo-900/20 max-h-[400px] overflow-y-auto">
                    <div class="text-sm text-gray-700 dark:text-slate-300 leading-relaxed">
                      <span v-html="formattedAi" />
                      <span v-if="isTyping" class="inline-block w-1.5 h-4 bg-indigo-500 ml-0.5 animate-pulse" />
                    </div>
                    <div v-if="!aiAnalysis && !loading" class="text-center py-8 text-xs text-gray-400">
                      <WikuIcon name="bot" size="20" class="mx-auto mb-2 text-gray-300" />
                      AI analysis tidak tersedia
                    </div>
                  </div>
                  <p class="text-[9px] text-indigo-400 mt-3 flex items-center gap-1"><WikuIcon name="info" size="10" /> Analisa berdasarkan resource, log, dan sensor terbaru.</p>
                </div>
              </div>
            </div>
          </div>

          <!-- Close -->
          <div class="flex justify-end pt-4 mt-4 border-t border-gray-100 dark:border-slate-800">
            <button @click="emit('close')" class="px-3 py-1.5 text-xs font-medium text-gray-600 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer border-0 bg-transparent">Tutup</button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
