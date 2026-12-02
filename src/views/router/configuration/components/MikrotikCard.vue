<script setup>
import { ref } from 'vue'
import { useMikrotikStore } from '@/store/modules/mikrotik'
import { useToastStore } from '@/stores/toast'
import WikuIcon from '@/components/WikuIcon.vue'
import MikrotikSummary from './MikrotikSummary.vue'

const props = defineProps({
  item: { type: Object, required: true },
})

const emit = defineEmits(['edit', 'delete'])

const toast = useToastStore()
const mikrotik = useMikrotikStore()

const showSummary = ref(false)
const testing = ref(false)

const statusTag = {
  online: { label: 'Online' },
  offline: { label: 'Offline' },
  unknown: { label: '?' },
}

function getStatus(s) {
  return statusTag[s] || statusTag.unknown
}

async function testConnection() {
  testing.value = true
  try {
    const res = await mikrotik.testConnection(props.item.id)
    if (res?.success) {
      toast.success('Koneksi Berhasil', res.message || 'Perangkat terhubung', 3000)
      await mikrotik.fetchMikrotik()
    } else {
      toast.error('Koneksi Gagal', res?.message || 'Tidak dapat terhubung', 3000)
    }
  } catch {
    toast.error('Error', 'Gagal menghubungi server', 3000)
  } finally {
    testing.value = false
  }
}
</script>

<template>
  <div class="bg-white dark:bg-slate-900 rounded-xl border border-gray-100 dark:border-slate-800 p-4 flex flex-col gap-3 hover:shadow-sm transition-shadow">
    <div class="flex items-center justify-between gap-2">
      <div class="flex items-center gap-2.5 min-w-0">
        <div class="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
          <WikuIcon name="router" size="15" class="text-primary" />
        </div>
        <div class="min-w-0">
          <h3 class="text-[13px] font-bold text-gray-900 dark:text-white truncate leading-tight">{{ item.name }}</h3>
          <p class="text-[10px] text-gray-400 dark:text-slate-500 font-mono truncate">{{ item.host || 'VPN Remote' }}{{ item.port ? `:${item.port}` : '' }}</p>
        </div>
      </div>
      <span :class="getStatus(item.status).label === 'Online' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : getStatus(item.status).label === 'Offline' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' : 'bg-gray-100 text-gray-600 dark:bg-[#222] dark:text-[#8e8e8e]'" class="inline-flex items-center px-1.5 py-0 text-[9px] font-medium rounded flex-shrink-0">{{ getStatus(item.status).label }}</span>
    </div>

    <div v-if="item.vendorName" class="flex items-center gap-1.5 text-[10px] text-gray-500 dark:text-slate-400">
      <WikuIcon name="building-2" size="11" />
      <span class="truncate">{{ item.vendorName }}</span>
    </div>

    <div class="grid grid-cols-2 gap-1.5 text-[10px]">
      <div class="bg-gray-50 dark:bg-slate-800/50 rounded-md px-2.5 py-1.5">
        <p class="text-gray-400 dark:text-slate-500">Akses</p>
        <p class="font-semibold text-gray-700 dark:text-slate-300 capitalize">{{ item.accessType === 'privat' ? 'VPN' : 'Public' }}</p>
      </div>
      <div class="bg-gray-50 dark:bg-slate-800/50 rounded-md px-2.5 py-1.5">
        <p class="text-gray-400 dark:text-slate-500">Pelanggan</p>
        <p class="font-semibold text-gray-700 dark:text-slate-300">{{ item.totalCustomer ?? 0 }}</p>
      </div>
    </div>

    <div class="flex items-center gap-1 pt-2 border-t border-gray-50 dark:border-slate-800">
      <button @click="emit('edit', item)" class="flex-1 compact-btn inline-flex items-center justify-center gap-1 rounded-lg text-gray-500 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors">
        <WikuIcon name="pencil" size="12" />
        <span>Edit</span>
      </button>
      <button @click="testConnection" :disabled="testing" class="flex-1 compact-btn inline-flex items-center justify-center gap-1 rounded-lg text-gray-500 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors">
        <WikuIcon name="plug" size="12" />
        <span>{{ testing ? 'Testing...' : 'Test' }}</span>
      </button>
      <button @click="showSummary = true" class="flex-1 compact-btn inline-flex items-center justify-center gap-1 rounded-lg text-gray-500 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors">
        <WikuIcon name="bar-chart-3" size="12" />
        <span>Info</span>
      </button>
      <button @click="emit('delete', item)" class="compact-btn-icon inline-flex items-center justify-center rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">
        <WikuIcon name="trash-2" size="12" />
      </button>
    </div>
  </div>

  <MikrotikSummary v-if="showSummary" :item="item" @close="showSummary = false" />
</template>

<style scoped>
.compact-btn {
  padding: 0.25rem 0.5rem;
  font-size: 0.6875rem;
  gap: 0.25rem;
}
.compact-btn-icon {
  padding: 0.25rem;
}
</style>
