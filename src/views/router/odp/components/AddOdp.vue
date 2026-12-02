<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { useToastStore } from '@/stores/toast'
import { useMikrotikStore } from '@/store/modules/mikrotik'
import ApiService from '@/service/ApiService'
import WikuIcon from '@/components/WikuIcon.vue'
import LocationPickerDialog from '@/components/LocationPickerDialog.vue'

const props = defineProps({
  openCreate: Boolean,
  formCreate: Object,
  odpId: [String, Number],
  addType: String,
  actions: String,
  listAllOdp: Array,
})

const emit = defineEmits(['update:openCreate', 'update:formCreate', 'update:odpId', 'update-data', 'modalCreate'])

const toast = useToastStore()
const mikrotikStore = useMikrotikStore()
const loadingSubmit = ref(false)
const errors = ref({})
const imageInput = ref(null)
const showPicker = ref(false)

const localForm = computed(() => props.formCreate)

const isOpen = computed({
  get: () => props.openCreate,
  set: v => emit('update:openCreate', v),
})

const mikrotikList = computed(() => mikrotikStore.list || [])

watch(isOpen, async (v) => {
  if (!v) return
  if (!mikrotikList.value.length) await mikrotikStore.fetchMikrotik()
  if (props.actions === 'create' && !localForm.value.mikrotikId && mikrotikList.value.length === 1) {
    localForm.value.mikrotikId = mikrotikList.value[0].id
  }
})

onMounted(() => {
  if (!mikrotikList.value.length) mikrotikStore.fetchMikrotik()
})

function close() {
  emit('modalCreate', false)
}

const hasOdpLocation = computed(() =>
  localForm.value.latitude != null && localForm.value.latitude !== '' &&
  localForm.value.longitude != null && localForm.value.longitude !== '' &&
  !isNaN(parseFloat(localForm.value.latitude)) && !isNaN(parseFloat(localForm.value.longitude)),
)

function setPickedLocation(pos) {
  localForm.value.latitude = String(pos.lat)
  localForm.value.longitude = String(pos.lng)
}

function validate() {
  errors.value = {}
  if (!localForm.value.name) errors.value.name = 'Nama wajib diisi'
  if (!localForm.value.mikrotikId) errors.value.mikrotikId = 'Server wajib dipilih'
  if (localForm.value.portUsed > localForm.value.totalPort) errors.value.portUsed = 'Melebihi total port'
  return Object.keys(errors.value).length === 0
}

function changeImage(e) {
  const file = e.target.files[0]
  if (!file) return
  if (file.size > 5 * 1024 * 1024) {
    toast.error('Gagal', 'Ukuran gambar maksimal 5MB', 3000)
    return
  }
  localForm.value.imageOdp = URL.createObjectURL(file)
  localForm.value.imageOdpFile = file
}

function removeImage() {
  localForm.value.imageOdp = localForm.value._originalImageOdp || ''
  localForm.value.imageOdpFile = ''
  if (imageInput.value) imageInput.value.value = ''
}

async function save() {
  if (!validate()) return
  loadingSubmit.value = true
  try {
    const payload = {
      name: localForm.value.name,
      totalPort: Number(localForm.value.totalPort) || 0,
      portUsed: Number(localForm.value.portUsed) || 0,
      portAvailable: (Number(localForm.value.totalPort) || 0) - (Number(localForm.value.portUsed) || 0),
      latitude: String(localForm.value.latitude || ''),
      longitude: String(localForm.value.longitude || ''),
      mikrotikId: localForm.value.mikrotikId || null,
      type: props.addType,
      vendorOdpId: localForm.value.vendorOdpId || null,
      imageOdp: localForm.value._originalImageOdp || localForm.value.imageOdp || undefined,
    }

    const hasFile = localForm.value.imageOdpFile instanceof Blob
    let body = payload
    let config = { headers: { 'Content-Type': 'application/json' } }
    if (hasFile) {
      const fd = new FormData()
      Object.entries(payload).forEach(([k, v]) => { if (v !== undefined && v !== null) fd.append(k, v) })
      fd.append('imageOdpFile', localForm.value.imageOdpFile)
      body = fd
      config = undefined
    }

    const endpoint = props.actions === 'create' ? 'isp/odp/create' : `isp/odp/update/${props.odpId}`
    const method = props.actions === 'create' ? 'post' : 'put'
    const res = await ApiService[method](endpoint, body, config)

    if (res.data?.success) {
      toast.success('Berhasil', res.data.message, 3000)
      emit('update-data')
      close()
    } else {
      toast.error('Gagal', res.data?.message || 'Validasi gagal', 3000)
    }
  } catch (e) {
    if (e?.response?.data?.message === 'SequelizeValidationError') {
      e.response.data.error?.forEach(item => { errors.value[item.path] = item.message })
    }
    toast.error('Gagal', e.response?.data?.message || 'Gagal menyimpan', 3000)
  } finally {
    loadingSubmit.value = false
  }
}

const isEdit = computed(() => props.actions === 'update')
const label = computed(() => `${isEdit.value ? 'Ubah' : 'Tambah'} ${props.addType === 'odc' ? 'ODC' : 'ODP'}`)

const moduleDisplay = computed(() => {
  const types = {
    odc: { name: 'ODC', icon: 'box', color: '#4F46E5' },
    odp: { name: 'ODP', icon: 'git-branch', color: '#769cfb' },
    customer: { name: 'Pelanggan', icon: 'user', color: '#10B981' },
    server: { name: 'Server', icon: 'server', color: '#F59E0B' },
  }
  return types[props.addType] || { name: props.addType, icon: 'map-pin', color: '#a855f7' }
})

const parentOptions = computed(() => {
  if (props.addType === 'odc') return []
  return (props.listAllOdp || []).filter(o => (o.type === 'odc' || o.type === 'odp') && o.id !== props.odpId)
})
</script>

<template>
  <Teleport to="body">
    <div v-if="isOpen" class="fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-0">
      <div class="fixed inset-0 bg-black/60 backdrop-blur-sm"></div>
      <div class="relative bg-white dark:bg-[#181818] border border-gray-200 dark:border-[#262626] rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div class="p-4 sm:p-5">
          <div class="flex items-center justify-between mb-4">
            <div class="flex items-center gap-2">
              <div class="w-7 h-7 rounded-lg flex items-center justify-center" :style="{ backgroundColor: moduleDisplay.color + '20' }">
                <WikuIcon :name="moduleDisplay.icon" size="14" :color="moduleDisplay.color" />
              </div>
              <h2 class="text-sm font-bold text-gray-900 dark:text-white">{{ isEdit ? 'Ubah' : 'Tambah' }} {{ moduleDisplay.name }}</h2>
            </div>
            <button @click="close" class="text-gray-500 dark:text-[#878787] hover:text-gray-900 dark:hover:text-white transition-colors cursor-pointer border-none bg-transparent p-0.5">
              <WikuIcon name="x" size="16" />
            </button>
          </div>

          <form @submit.prevent="save" class="space-y-3">
            <div class="space-y-1">
              <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">Foto</label>
              <div class="relative border-2 border-dashed border-gray-300 dark:border-[#333] rounded-lg p-2 text-center cursor-pointer bg-gray-50 dark:bg-[#0c0c0c]" @click="imageInput?.click()">
                <input ref="imageInput" type="file" accept=".jpg,.jpeg,.png" class="hidden" @change="changeImage" />
                <img v-if="localForm.imageOdp" :src="localForm.imageOdp" class="w-full h-28 object-contain rounded bg-gray-50 dark:bg-[#0c0c0c]" />
                <button v-if="localForm.imageOdp" type="button" @click.stop="removeImage"
                  class="absolute top-1 right-1 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center cursor-pointer border-none text-[10px] z-10">
                  <WikuIcon name="x" size="10" />
                </button>
                <div v-if="!localForm.imageOdp">
                  <WikuIcon name="image" size="18" class="text-gray-400 dark:text-[#555] mx-auto" />
                  <p class="text-[10px] text-gray-400 mt-1">Upload Foto (maks 5MB)</p>
                </div>
              </div>
            </div>

            <div class="space-y-1">
              <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">Nama / Label</label>
              <input v-model="localForm.name" :placeholder="`Contoh: ${addType === 'odc' ? 'ODC-JKT-01' : 'ODP-GRN-01'}`"
                class="w-full rounded-lg border border-gray-300 dark:border-[#333] bg-gray-50 dark:bg-[#0c0c0c] px-3 py-2 text-xs text-gray-900 dark:text-white outline-none focus:border-primary transition-colors" />
              <p v-if="errors.name" class="text-[10px] text-red-500">{{ errors.name }}</p>
            </div>

            <div class="space-y-1">
              <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">Server</label>
              <WSelect v-model="localForm.mikrotikId" :options="mikrotikList" option-value="id" option-label="name"
                placeholder="Pilih Server" class="w-full" />
              <p v-if="errors.mikrotikId" class="text-[10px] text-red-500">{{ errors.mikrotikId }}</p>
            </div>

            <div class="grid grid-cols-3 gap-3">
              <div class="space-y-1">
                <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">Total Port</label>
                <input v-model.number="localForm.totalPort" type="number" placeholder="8"
                  class="w-full rounded-lg border border-gray-300 dark:border-[#333] bg-gray-50 dark:bg-[#0c0c0c] px-3 py-2 text-xs text-gray-900 dark:text-white outline-none focus:border-primary transition-colors" />
              </div>
              <div class="space-y-1">
                <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">Terpakai</label>
                <input v-model.number="localForm.portUsed" type="number" placeholder="0"
                  class="w-full rounded-lg border border-gray-300 dark:border-[#333] bg-gray-50 dark:bg-[#0c0c0c] px-3 py-2 text-xs text-gray-900 dark:text-white outline-none focus:border-primary transition-colors" />
                <p v-if="errors.portUsed" class="text-[10px] text-red-500">{{ errors.portUsed }}</p>
              </div>
              <div class="space-y-1">
                <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">Sisa</label>
                <input :value="(localForm.totalPort || 0) - (localForm.portUsed || 0)" disabled
                  class="w-full rounded-lg border border-gray-300 dark:border-[#333] bg-gray-50 dark:bg-[#0c0c0c] px-3 py-2 text-xs text-green-400 outline-none opacity-60" />
              </div>
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div class="space-y-1">
                <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">Latitude</label>
                <input v-model="localForm.latitude" type="number" step="any" placeholder="-6.123"
                  class="w-full rounded-lg border border-gray-300 dark:border-[#333] bg-gray-50 dark:bg-[#0c0c0c] px-3 py-2 text-xs text-gray-900 dark:text-white outline-none focus:border-primary transition-colors" />
              </div>
              <div class="space-y-1">
                <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">Longitude</label>
                <input v-model="localForm.longitude" type="number" step="any" placeholder="106.123"
                  class="w-full rounded-lg border border-gray-300 dark:border-[#333] bg-gray-50 dark:bg-[#0c0c0c] px-3 py-2 text-xs text-gray-900 dark:text-white outline-none focus:border-primary transition-colors" />
              </div>
            </div>
            <div class="flex items-center gap-2">
              <span class="flex-1 min-w-0 text-[11px] truncate" :class="hasOdpLocation ? 'text-primary font-medium' : 'text-gray-400 dark:text-[#555]'">
                <template v-if="hasOdpLocation">Lokasi terpilih: {{ Number(localForm.latitude).toFixed(6) }}, {{ Number(localForm.longitude).toFixed(6) }}</template>
                <template v-else>Belum ada titik lokasi — bisa isi manual atau pilih di peta</template>
              </span>
              <button type="button" @click="showPicker = true"
                class="flex-shrink-0 px-2.5 py-1.5 text-[11px] font-medium text-primary bg-primary/10 hover:bg-primary/20 rounded-lg transition-colors cursor-pointer border border-primary/20 flex items-center gap-1">
                <WikuIcon name="map-pin" size="11" /> Pilih di Peta
              </button>
            </div>

            <div v-if="addType === 'odp'" class="space-y-1">
              <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">Induk (ODC/ODP)</label>
              <WSelect v-model="localForm.vendorOdpId" :options="parentOptions" :option-label="(p) => p.name + ' (' + (p.type || '').toUpperCase() + ')'" option-value="id" placeholder="Tanpa Induk" clearable class="w-full" />
            </div>

            <div class="flex justify-end gap-2 pt-3 border-t border-gray-200 dark:border-[#262626]">
              <button type="button" @click="close" class="px-3 py-1.5 text-xs font-medium text-gray-500 dark:text-[#878787] hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 rounded-lg transition-colors cursor-pointer border-none bg-transparent">Batal</button>
              <button type="submit" :disabled="loadingSubmit" class="px-4 py-1.5 text-xs font-medium text-white bg-primary hover:bg-primary-hover disabled:opacity-50 rounded-lg transition-colors cursor-pointer border-none flex items-center gap-1.5">
                <WikuIcon v-if="loadingSubmit" name="loader" size="12" class="animate-spin" />
                <span>{{ isEdit ? 'Simpan Perubahan' : 'Simpan Baru' }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  </Teleport>

  <LocationPickerDialog v-model:visible="showPicker" :latitude="localForm.latitude" :longitude="localForm.longitude"
    z-index-class="z-[10010]" @confirm="setPickedLocation" />
</template>
