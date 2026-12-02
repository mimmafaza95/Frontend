<script setup>
import { ref, computed, watch } from 'vue'
import { useToastStore } from '@/stores/toast'
import ApiService from '@/service/ApiService'
import WikuIcon from '@/components/WikuIcon.vue'

const props = defineProps({
  openEdit: Boolean,
  detailData: Object,
  editing: Boolean,
})

const emit = defineEmits(['update:openEdit', 'refresh'])

const toast = useToastStore()
const loading = ref(false)
const showEye = ref(false)
const errors = ref({})
const vendorId = ref(null)

const form = ref({ serverName: '', mikrotikIp: '', secret: '' })

const accessType = computed(() => props.detailData?.vendor?.vendor_mikrotik?.accessType || 'public')
const ipLabel = computed(() => (accessType.value === 'privat' ? 'IP local VPN' : 'IP Public ISP / Mikrotik Anda'))
const mikrotikName = computed(
  () => props.detailData?.vendor?.vendor_mikrotik?.name || props.detailData?.vendor?.name || '',
)

watch(() => props.openEdit, (val) => {
  if (val && props.detailData) {
    const d = JSON.parse(JSON.stringify(props.detailData))
    vendorId.value = d.vendor?.id ?? null
    let mikrotikIp = d.mikrotikIp || ''
    if (accessType.value === 'privat' && !mikrotikIp) {
      mikrotikIp = d.vendor?.vendor_mikrotik?.host || ''
    }
    form.value = { serverName: mikrotikName.value, mikrotikIp, secret: d.secret || '' }
    showEye.value = false
    errors.value = {}
  }
})

function close() {
  showEye.value = false
  emit('update:openEdit', false)
}

async function submit() {
  errors.value = {}
  if (!form.value.mikrotikIp || !form.value.secret) {
    toast.warn('Lengkapi', 'IP Mikrotik dan Secret wajib diisi', 3000)
    return
  }
  form.value.serverName = mikrotikName.value || form.value.serverName
  loading.value = true
  try {
    const res = await ApiService.post(
      'isp/radius/save',
      { ...form.value, vendorId: vendorId.value },
      { headers: { 'Content-Type': 'application/json' } },
    )
    if (res.data?.success) {
      toast.success('Berhasil', res.data.message, 3000)
      emit('refresh')
      close()
    } else {
      toast.error('Gagal', res.data?.message || 'Gagal menyimpan', 3000)
      if (res.data?.error?.length) {
        res.data.error.forEach((e) => { errors.value[e.path] = e.message })
      }
    }
  } catch (e) {
    const data = e.response?.data
    toast.error('Error', data?.message || 'Gagal menyimpan', 3000)
    if (data?.error?.length) {
      data.error.forEach((err) => { errors.value[err.path] = err.message })
    }
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <div v-if="openEdit" class="fixed inset-0 z-[9999] flex items-center justify-center p-2">
      <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" />
      <div class="relative bg-white dark:bg-[#181818] border border-gray-200 dark:border-[#262626] rounded-xl shadow-xl w-full max-w-sm max-h-[90vh] overflow-y-auto">
        <div class="p-4 sm:p-5">
          <div class="flex items-center justify-between mb-4">
            <h2 class="text-sm font-bold text-gray-900 dark:text-white">Konfigurasi Server Radius</h2>
            <button @click="close" class="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 border-none bg-transparent p-0.5 cursor-pointer"><WikuIcon name="x" size="16" /></button>
          </div>

          <div v-if="mikrotikName" class="mb-3 bg-gray-50 dark:bg-[#0c0c0c] border border-gray-200 dark:border-[#262626] rounded-lg px-3 py-2">
            <p class="text-[9px] text-gray-400 dark:text-[#878787] uppercase tracking-wider">Mikrotik</p>
            <p class="text-xs font-semibold text-gray-800 dark:text-zinc-200 truncate">{{ mikrotikName }}</p>
          </div>

          <form @submit.prevent="submit" class="space-y-3">
            <div class="space-y-1">
              <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">{{ ipLabel }}</label>
              <input v-model="form.mikrotikIp" placeholder="123.123.0.1" class="w-full rounded-lg border border-gray-300 dark:border-[#333] bg-gray-50 dark:bg-[#0c0c0c] px-3 py-2 text-xs text-gray-900 dark:text-white outline-none focus:border-primary transition-colors font-mono" />
              <p class="text-[10px] text-gray-400 dark:text-[#878787]">IP Mikrotik yang terlihat oleh server Radius</p>
              <p v-if="errors.mikrotikIp" class="text-[10px] text-red-500">{{ errors.mikrotikIp }}</p>
            </div>

            <div class="space-y-1">
              <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">Secret Radius</label>
              <div class="relative">
                <input :type="showEye ? 'text' : 'password'" v-model="form.secret" placeholder="secret123" class="w-full rounded-lg border border-gray-300 dark:border-[#333] bg-gray-50 dark:bg-[#0c0c0c] px-3 py-2 pr-8 text-xs text-gray-900 dark:text-white outline-none focus:border-primary transition-colors" />
                <button type="button" @click="showEye = !showEye" class="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer border-none bg-transparent p-0.5">
                  <WikuIcon :name="showEye ? 'eye-off' : 'eye'" size="13" />
                </button>
              </div>
              <p class="text-[10px] text-gray-400 dark:text-[#878787]">Diisi bebas dan bersifat rahasia</p>
              <p v-if="errors.secret" class="text-[10px] text-red-500">{{ errors.secret }}</p>
            </div>

            <div class="flex justify-end gap-2 pt-3 border-t border-gray-100 dark:border-[#262626]">
              <button type="button" @click="close" class="px-3 py-1.5 text-xs font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-[#222] rounded-lg transition-colors cursor-pointer border-none bg-transparent">Batal</button>
              <button type="submit" :disabled="loading" class="px-3 py-1.5 text-xs font-medium text-white bg-primary hover:bg-primary-hover disabled:opacity-50 rounded-lg transition-colors cursor-pointer border-none flex items-center gap-1.5">
                <WikuIcon v-if="loading" name="loader" size="12" class="animate-spin" />
                Simpan
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  </Teleport>
</template>
