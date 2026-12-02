<script setup>
import { ref, computed } from 'vue'
import { useToastStore } from '@/stores/toast'
import ApiService from '@/service/ApiService'
import WikuIcon from '@/components/WikuIcon.vue'

const props = defineProps({
  visible: Boolean,
  selectedOdp: Object,
})

const emit = defineEmits(['update:visible', 'refresh'])

const toast = useToastStore()
const loading = ref(false)

const isOpen = computed({
  get: () => props.visible,
  set: v => emit('update:visible', v),
})

const members = computed(() => props.selectedOdp?.members || [])

function close() {
  emit('update:visible', false)
}

function removeMapping(member) {
  loading.value = true
  ApiService.put('isp/member/assign-odp', {
    customerCode: member.customerCode,
    vendorOdpId: null,
    odpPort: null,
  }, { headers: { 'Content-Type': 'application/json' } })
    .then(res => {
      if (res.data?.success) {
        toast.success('Berhasil', 'Pelanggan telah dilepas dari ODP', 3000)
        emit('refresh')
      } else {
        toast.error('Gagal', res.data?.message || 'Gagal menghapus', 3000)
      }
    })
    .catch(() => toast.error('Error', 'Gagal menghapus mapping', 3000))
    .finally(() => loading.value = false)
}
</script>

<template>
  <Teleport to="body">
    <div v-if="isOpen" class="fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-0">
      <div class="fixed inset-0 bg-black/60 backdrop-blur-sm"></div>
      <div class="relative bg-white dark:bg-[#181818] border border-gray-200 dark:border-[#262626] rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div class="p-4 sm:p-5">
          <div class="flex items-center justify-between mb-4">
            <h2 class="text-sm font-bold text-gray-900 dark:text-white">Manajemen Pelanggan - {{ props.selectedOdp?.name }}</h2>
            <button @click="close" class="text-gray-500 dark:text-[#878787] hover:text-gray-900 dark:hover:text-white transition-colors cursor-pointer border-none bg-transparent p-0.5">
              <WikuIcon name="x" size="16" />
            </button>
          </div>

          <div class="space-y-1">
            <div v-if="members.length === 0" class="text-center py-8 text-[11px] text-gray-500 dark:text-[#878787]">
              Belum ada pelanggan terdaftar di ODP ini
            </div>
            <div v-for="(m, i) in members" :key="m.id || i"
              class="flex items-center justify-between bg-white dark:bg-[#0c0c0c] border border-gray-200 dark:border-[#262626] rounded-lg p-3">
              <div class="flex items-center gap-3 min-w-0">
                <div class="w-7 h-7 rounded-full flex items-center justify-center text-[9px] font-bold flex-shrink-0"
                  :class="m.isConnected ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'">
                  <WikuIcon :name="m.isConnected ? 'wifi' : 'wifi-off'" size="12" />
                </div>
                <div class="min-w-0">
                  <p class="text-xs font-semibold text-gray-900 dark:text-white truncate">{{ m.user?.name || m.customerCode }}</p>
                  <p class="text-[10px] text-gray-500 dark:text-[#878787]">{{ m.customerCode }} · Port {{ m.odpPort || '-' }}</p>
                </div>
              </div>
              <button @click="removeMapping(m)" :disabled="loading"
                class="p-1.5 rounded text-gray-500 dark:text-[#878787] hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer border-none bg-transparent disabled:opacity-50">
                <WikuIcon name="trash-2" size="13" />
              </button>
            </div>
          </div>

          <div class="flex justify-end pt-4 mt-4 border-t border-gray-200 dark:border-[#262626]">
            <button @click="close" class="px-3 py-1.5 text-xs font-medium text-gray-500 dark:text-[#878787] hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 rounded-lg transition-colors cursor-pointer border-none bg-transparent">Tutup</button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
