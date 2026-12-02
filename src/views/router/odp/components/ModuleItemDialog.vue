<script setup>
import { ref, watch, computed } from 'vue'
import { useToastStore } from '@/stores/toast'
import WDialog from '@/components/ui/WDialog.vue'
import WButton from '@/components/ui/WButton.vue'
import WikuIcon from '@/components/WikuIcon.vue'
import LocationPickerDialog from '@/components/LocationPickerDialog.vue'
import { createMapModuleItem, updateMapModuleItem } from '@/store/mapModuleStore'

const props = defineProps({
  openCreate: { type: Boolean, default: false },
  formItem: { type: Object, default: () => ({}) },
  relationGroups: { type: Array, default: () => [] },
  resolveLabel: { type: Function, default: null },
})

const emit = defineEmits(['update:openCreate', 'saved'])

const toast = useToastStore()

const local = ref({})
const imageFile = ref(null)
const imagePreview = ref(null)
const removeImageFlag = ref(false)
const imgInput = ref(null)
const saving = ref(false)

const relModule = ref(null)
const relId = ref(null)
const showPicker = ref(false)

const hasLocation = computed(() =>
  local.value.latitude != null && local.value.latitude !== '' &&
  local.value.longitude != null && local.value.longitude !== '' &&
  !isNaN(parseFloat(local.value.latitude)) && !isNaN(parseFloat(local.value.longitude)),
)

const groups = computed(() => {
  const list = [...props.relationGroups]
  if (relModule.value && !list.some(g => g.type === relModule.value)) {
    const label = props.resolveLabel ? props.resolveLabel(relModule.value, relId.value) : `Data #${relId.value}`
    list.push({ type: relModule.value, label: String(relModule.value), options: relId.value ? [{ value: String(relId.value), label }] : [] })
  }
  return list
})

const groupSelectOptions = computed(() => groups.value.map(g => ({ value: g.type, label: g.label })))

const groupOptions = computed(() => {
  const g = groups.value.find(x => x.type === relModule.value)
  if (!g) return []
  if (relId.value && !g.options.some(o => String(o.value) === String(relId.value))) {
    const label = props.resolveLabel ? props.resolveLabel(relModule.value, relId.value) : `Data #${relId.value}`
    return [{ value: String(relId.value), label }, ...g.options]
  }
  return g.options
})

const headerText = computed(() => {
  const mod = local.value.moduleName || 'Module'
  return local.value.id ? `Edit Data — ${mod}` : `Tambah Data — ${mod}`
})

const previewSrc = computed(() => {
  if (imagePreview.value) return imagePreview.value
  if (removeImageFlag.value) return ''
  return local.value.imagePath || ''
})

watch(() => props.openCreate, (v) => {
  if (v) {
    local.value = { description: '', relationValue: '', imagePath: '', ...props.formItem }
    imageFile.value = null
    imagePreview.value = null
    removeImageFlag.value = false
    if (imgInput.value) imgInput.value.value = ''

    const rv = props.formItem.relationValue || ''
    const sep = String(rv).indexOf(':')
    relModule.value = sep > -1 ? rv.slice(0, sep) : null
    relId.value = sep > -1 ? rv.slice(sep + 1) : null
  }
})

function onImageChange(e) {
  const file = e.target.files[0]
  if (!file) return
  if (file.size > 5 * 1024 * 1024) {
    toast.error('Gagal', 'Ukuran gambar maksimal 5MB', 3000)
    return
  }
  imageFile.value = file
  removeImageFlag.value = false
  imagePreview.value = URL.createObjectURL(file)
}

function removeImage() {
  imageFile.value = null
  imagePreview.value = null
  if (local.value.imagePath) removeImageFlag.value = true
  local.value.imagePath = ''
  if (imgInput.value) imgInput.value.value = ''
}

function setPickedLocation(pos) {
  local.value.latitude = String(pos.lat)
  local.value.longitude = String(pos.lng)
}

function clearLocation() {
  local.value.latitude = ''
  local.value.longitude = ''
}

async function save() {
  const f = local.value
  const name = String(f.name || '').trim()
  if (!name) {
    toast.error('Gagal', 'Nama data wajib diisi', 3000)
    return
  }

  let relatedType = ''
  let relatedId = ''
  if (relModule.value && relId.value) {
    relatedType = relModule.value
    relatedId = relId.value
  }

  const payload = {
    name,
    description: f.description || '',
    relatedType,
    relatedId,
    latitude: f.latitude ?? '',
    longitude: f.longitude ?? '',
  }

  saving.value = true
  let res
  if (f.id) {
    res = await updateMapModuleItem(f.id, payload, imageFile.value, removeImageFlag.value)
  } else {
    res = await createMapModuleItem({ ...payload, mapModuleId: f.mapModuleId }, imageFile.value)
  }
  saving.value = false

  if (res.ok) {
    toast.success('Berhasil', res.message, 3000)
    emit('update:openCreate', false)
    emit('saved', res.data)
  } else {
    toast.error('Gagal', res.message, 3000)
  }
}
</script>

<template>
  <WDialog :visible="openCreate" :header="headerText" width="max-w-md"
    @update:visible="emit('update:openCreate', $event)">
    <div class="space-y-3">
      <div class="space-y-1">
        <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">Foto</label>
        <div class="relative border-2 border-dashed border-gray-300 dark:border-[#333] rounded-lg p-2 text-center cursor-pointer bg-gray-50 dark:bg-[#0c0c0c]" @click="imgInput?.click()">
          <input ref="imgInput" type="file" accept=".jpg,.jpeg,.png,.webp" class="hidden" @change="onImageChange" />
          <img v-if="previewSrc" :src="previewSrc"
            class="w-full h-32 object-contain rounded bg-gray-50 dark:bg-[#0c0c0c]" />
          <button v-if="previewSrc" type="button" @click.stop="removeImage"
            class="absolute top-1 right-1 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center cursor-pointer border-none text-[10px] z-10">
            <WikuIcon name="x" size="10" />
          </button>
          <div v-else>
            <WikuIcon name="image" size="18" class="text-gray-400 dark:text-[#555] mx-auto" />
            <p class="text-[10px] text-gray-400 mt-1">Upload Foto (maks 5MB)</p>
          </div>
        </div>
      </div>

      <div class="space-y-1">
        <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">Nama / Label</label>
        <input v-model="local.name"
          class="w-full rounded-lg border border-gray-300 dark:border-[#333] bg-gray-50 dark:bg-[#0c0c0c] px-3 py-2 text-xs text-gray-900 dark:text-white outline-none focus:border-primary transition-colors" />
      </div>

      <div class="space-y-1">
        <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">Deskripsi</label>
        <textarea v-model="local.description" rows="3" placeholder="Keterangan singkat (opsional)"
          class="w-full rounded-lg border border-gray-300 dark:border-[#333] bg-gray-50 dark:bg-[#0c0c0c] px-3 py-2 text-xs text-gray-900 dark:text-white outline-none focus:border-primary transition-colors resize-none" />
      </div>

      <div class="space-y-1">
        <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">Lokasi (opsional)</label>
        <div class="flex items-center gap-2">
          <div class="flex-1 min-w-0 rounded-lg border border-gray-300 dark:border-[#333] bg-gray-50 dark:bg-[#0c0c0c] px-3 py-2 text-xs truncate"
            :class="hasLocation ? 'text-gray-900 dark:text-white' : 'text-gray-400 dark:text-[#555]'">
            <template v-if="hasLocation">{{ Number(local.latitude).toFixed(6) }}, {{ Number(local.longitude).toFixed(6) }}</template>
            <template v-else>Belum ada titik lokasi</template>
          </div>
          <WButton severity="secondary" type="button" class="flex-shrink-0" @click="showPicker = true">
            <WikuIcon name="map-pin" size="11" /> Pilih di Peta
          </WButton>
          <button v-if="hasLocation" type="button" @click="clearLocation" title="Hapus lokasi"
            class="p-1.5 rounded-lg border border-gray-300 dark:border-[#333] text-gray-500 hover:text-red-500 hover:border-red-500/40 cursor-pointer bg-transparent flex-shrink-0">
            <WikuIcon name="x" size="11" />
          </button>
        </div>
      </div>

      <div class="space-y-1">
        <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">Relasi ke Module</label>
        <WSelect v-model="relModule" :options="groupSelectOptions"
          placeholder="Pilih module (opsional)" clearable class="w-full"
          @update:model-value="relId = null" />
        <p v-if="!relModule" class="text-[9px] text-gray-400 dark:text-[#666]">Pilih module dulu (ODC / ODP / Pelanggan / Server / module custom), lalu pilih datanya.</p>
      </div>

      <div v-if="relModule" class="space-y-1">
        <label class="text-[10px] font-bold text-gray-500 dark:text-[#878787] uppercase tracking-wider">Pilih Data</label>
        <WSelect v-model="relId" :options="groupOptions"
          placeholder="Cari data..." clearable class="w-full" />
        <p v-if="groupOptions.length === 0" class="text-[9px] text-amber-500 dark:text-amber-400">Belum ada data di module ini — tambah dulu lewat tombol + pada grupnya.</p>
      </div>
    </div>

    <template #footer>
      <div class="flex justify-end gap-2">
        <WButton severity="secondary" @click="emit('update:openCreate', false)">Batal</WButton>
        <WButton :loading="saving" @click="save">Simpan</WButton>
      </div>
    </template>
  </WDialog>

  <LocationPickerDialog v-model:visible="showPicker" :latitude="local.latitude" :longitude="local.longitude"
    @confirm="setPickedLocation" />
</template>
