<script setup>
import { ref, computed, onMounted } from 'vue'
import ApiService from '@/service/ApiService'
import { useToastStore } from '@/stores/toast'
import WikuIcon from '@/components/WikuIcon.vue'

const props = defineProps(['member'])
const emit = defineEmits(['close', 'sent'])

const toast = useToastStore()
const loadingSubmit = ref(false)
const listWhatsapp = ref([])
const templates = ref([])
const billingConfig = ref({})
const selectedTemplateId = ref(null)

const form = ref({
  whatsappDeviceId: '',
  type: 'more',
  message: '',
})

const messageType = [
  { value: 'register', label: 'Pendaftaran' },
  { value: 'billing', label: 'Tagihan' },
  { value: 'account', label: 'Informasi Akun' },
  { value: 'more', label: 'Lainnya' },
]

const deviceToPlatform = {
  apico: 'apico',
  official: 'meta',
  wiku: 'wiku',
  fonnte: 'wiku',
  wiku_official: 'wiku_official',
}

const selectedDeviceType = computed(() => {
  const d = listWhatsapp.value.find(x => x.id === form.value.whatsappDeviceId)
  return d?.deviceType || null
})

const filteredTemplates = computed(() => {
  let result = templates.value
  if (form.value.type) {
    const typeMap = { register: 'CUSTOM', billing: 'PENDING', account: 'CUSTOM', more: 'CUSTOM' }
    const tt = typeMap[form.value.type] || 'CUSTOM'
    result = result.filter(t => t.type === tt || t.type === 'CUSTOM')
  }
  const expected = deviceToPlatform[selectedDeviceType.value]
  if (expected) result = result.filter(t => t.platformType === expected || !t.platformType)

  const billingOptions = []
  if (['apico', 'official', 'wiku_official'].includes(selectedDeviceType.value) && billingConfig.value.messageWhatsapp) {
    if (form.value.type === 'billing') {
      billingOptions.push({ id: 'billing_tagihan', name: 'Tagihan (Billing)', content: billingConfig.value.messageWhatsapp })
      if (billingConfig.value.messageWhatsappDueDate) billingOptions.push({ id: 'billing_duedate', name: 'Jatuh Tempo (Billing)', content: billingConfig.value.messageWhatsappDueDate })
      if (billingConfig.value.messageWhatsappIsolir) billingOptions.push({ id: 'billing_isolir', name: 'Isolir (Billing)', content: billingConfig.value.messageWhatsappIsolir })
      if (billingConfig.value.messageWhatsappSuccess) billingOptions.push({ id: 'billing_success', name: 'Berhasil (Billing)', content: billingConfig.value.messageWhatsappSuccess })
    }
  }
  return [...billingOptions, ...result]
})

function fmt(v) { return 'Rp ' + Number(v || 0).toLocaleString('id-ID') }

function parseTemplate(content) {
  if (!content) return ''
  const m = props.member || {}
  const user = m.user || {}
  const pkg = m.vendor_package || {}
  const c = billingConfig.value || {}
  const map = {
    '[nama_pelanggan]': user.name || m.name || '',
    '[id_pelanggan]': m.customerCode || '',
    '[username]': m.username || '',
    '[password]': m.password || '',
    '[paket]': pkg.name || '',
    '[harga_paket]': fmt(m.price || pkg.price),
    '[total]': fmt(m.price || pkg.price),
    '[jumlah_tagihan]': fmt(m.price || pkg.price),
    '[ppn]': '-',
    '[company_name]': c.name || '',
    '[company_email]': c.email || '',
    '[company_whatsapp]': c.whatsappNo || '',
    '[contact]': c.whatsappNo || '',
    '[alamat]': m.address || '',
    '[wilayah]': '-',
    '[odp]': '-',
    '[tanggal_tagihan]': '-',
    '[jatuh_tempo]': '-',
    '[payment_link]': '',
  }
  let out = content
  Object.entries(map).forEach(([k, v]) => { out = out.split(k).join(v) })
  return out
}

function onTemplateChange(id) {
  selectedTemplateId.value = id
  const tpl = filteredTemplates.value.find(t => t.id === id)
  if (tpl) form.value.message = parseTemplate(tpl.content)
}

onMounted(async () => {
  try {
    const res = await ApiService.query('isp/whatsapp/list', { params: { pageSize: 100 } })
    if (res.data.success) listWhatsapp.value = res.data.data?.rows || res.data.data || []
  } catch {}
  try {
    const res = await ApiService.query('isp/message_template/list', { params: { isActive: 'true' } })
    if (res.data.success) templates.value = res.data.data?.rows || res.data.data || []
  } catch {}
  try {
    const res = await ApiService.query('isp/billing/list', {})
    if (res.data.success && res.data.data) billingConfig.value = res.data.data
  } catch {}
})

async function submit() {
  if (!form.value.whatsappDeviceId) { toast.error('Validasi', 'Pilih device WhatsApp', 3000); return }
  if (!form.value.message) { toast.error('Validasi', 'Pesan wajib diisi', 3000); return }
  loadingSubmit.value = true
  try {
    const res = await ApiService.post('isp/whatsapp/send_message', {
      memberId: props.member?.id,
      message: form.value.message,
      whatsappDeviceId: form.value.whatsappDeviceId,
      type: form.value.type,
      selectedTemplateId: selectedTemplateId.value,
    })
    if (res.data.success) {
      toast.success('Berhasil', res.data.message || 'Pesan sedang dikirim', 3000)
      emit('sent')
      emit('close')
    } else {
      toast.error('Gagal', res.data.message || 'Gagal mengirim pesan', 3000)
    }
  } catch (e) {
    toast.error('Gagal', e.response?.data?.message || e.message, 3000)
  } finally {
    loadingSubmit.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-[9995] flex items-center justify-center p-3 sm:p-4">
      <div class="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      <div class="relative bg-white dark:bg-[#1a1a1a] border border-gray-200 dark:border-[#262626] rounded-xl shadow-xl w-full max-w-lg max-h-[calc(100dvh-1.5rem)] flex flex-col">

        <div class="flex items-center justify-between px-5 py-3 border-b border-gray-200 dark:border-[#262626] shrink-0">
          <div class="min-w-0">
            <h3 class="text-sm font-bold text-gray-800 dark:text-zinc-200">Kirim Pesan</h3>
            <p class="text-[11px] text-gray-400 truncate">{{ member?.user?.name || member?.name }} — {{ member?.whatsappNo }}</p>
          </div>
          <button @click="emit('close')" class="text-gray-400 hover:text-gray-600 dark:hover:text-zinc-300 cursor-pointer"><WikuIcon name="x" size="16" /></button>
        </div>

        <div class="flex-1 overflow-y-auto p-5 space-y-4">
          <div v-if="!listWhatsapp.length" class="text-[11px] text-red-500 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-800 rounded-lg px-3 py-2">
            Belum ada device WhatsApp. Tambahkan device terlebih dahulu di pengaturan.
          </div>

          <div class="space-y-0.5">
            <label class="text-[10px] font-bold text-gray-500 uppercase">Device WhatsApp</label>
            <WSelect v-model="form.whatsappDeviceId" :options="listWhatsapp" option-label="name" option-value="id" placeholder="Pilih Device" class="w-full" />
          </div>

          <div class="space-y-0.5">
            <label class="text-[10px] font-bold text-gray-500 uppercase">Tipe Pesan</label>
            <WSelect v-model="form.type" :options="messageType" placeholder="Pilih Tipe" class="w-full" />
          </div>

          <div class="space-y-0.5">
            <label class="text-[10px] font-bold text-gray-500 uppercase">Template</label>
            <WSelect :model-value="selectedTemplateId" :options="filteredTemplates" option-label="name" option-value="id" placeholder="Pilih Template (Opsional)" clearable @change="onTemplateChange" class="w-full" />
          </div>

          <div class="space-y-0.5">
            <label class="text-[10px] font-bold text-gray-500 uppercase">Pesan</label>
            <textarea v-model="form.message" rows="6" placeholder="Tulis pesan..." class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary resize-none text-gray-700 dark:text-slate-300"></textarea>
          </div>
        </div>

        <div class="flex justify-end gap-2 px-5 py-3 border-t border-gray-200 dark:border-[#262626] shrink-0">
          <button @click="emit('close')" class="px-4 py-2 text-[11px] font-medium text-gray-600 dark:text-gray-400 bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded-lg hover:bg-gray-200 dark:hover:bg-[#2a2a2a] cursor-pointer">Batal</button>
          <button @click="submit" :disabled="loadingSubmit" class="flex items-center gap-1 px-4 py-2 text-[11px] font-medium text-white bg-green-600 rounded-lg hover:bg-green-700 disabled:opacity-50 cursor-pointer">
            <WikuIcon name="send" size="12" />
            {{ loadingSubmit ? 'Mengirim...' : 'Kirim' }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
