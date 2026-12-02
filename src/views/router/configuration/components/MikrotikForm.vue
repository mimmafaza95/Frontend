<script setup>
import { ref, watch } from 'vue'
import { useToastStore } from '@/stores/toast'
import { useMikrotikStore } from '@/store/modules/mikrotik'

const props = defineProps({
  editMode: Boolean,
  editId: [String, Number],
  initialData: Object,
})

const emit = defineEmits(['saved', 'cancel'])

const toast = useToastStore()
const mikrotik = useMikrotikStore()

const form = ref({
  name: '',
  host: '',
  port: '',
  username: '',
  password: '',
  accessType: 'public',
})

const errors = ref({})
const saving = ref(false)
const useVpn = ref(false)

watch(() => props.initialData, (data) => {
  if (data) {
    form.value.name = data.name || ''
    form.value.host = data.host ? (data.port ? `${data.host}:${data.port}` : data.host) : ''
    form.value.port = data.port || ''
    form.value.username = ''
    form.value.password = ''
    useVpn.value = data.accessType === 'privat'
    form.value.accessType = data.accessType || 'public'
  } else {
    form.value = { name: '', host: '', port: '', username: '', password: '', accessType: 'public' }
    useVpn.value = false
  }
  errors.value = {}
}, { immediate: true })

watch(useVpn, (val) => {
  form.value.accessType = val ? 'privat' : 'public'
})

function validate() {
  errors.value = {}
  if (!form.value.name) errors.value.name = 'Nama perangkat wajib diisi'
  if (!useVpn.value && !form.value.host) errors.value.host = 'Host/IP wajib diisi'
  if (!form.value.username) errors.value.username = 'Username wajib diisi'
  if (!props.editMode && !form.value.password) errors.value.password = 'Password wajib diisi'
  return Object.keys(errors.value).length === 0
}

async function submit() {
  if (!validate()) return

  const payload = {
    name: form.value.name,
    host: '',
    port: '',
    username: form.value.username,
    password: form.value.password,
    accessType: useVpn.value ? 'privat' : 'public',
  }

  if (useVpn.value) {
    payload.host = ''
    payload.port = form.value.port || '8728'
  } else {
    const parts = form.value.host.split(':')
    payload.host = parts[0]
    payload.port = parts[1] || ''
  }

  saving.value = true
  try {
    const res = props.editMode
      ? await mikrotik.updateMikrotik(props.editId, payload)
      : await mikrotik.createMikrotik(payload)

    if (res?.success) {
      toast.success('Berhasil', res.message, 3000)
      emit('saved')
    } else {
      if (res?.error?.length) {
        res.error.forEach(e => { errors.value[e.path] = e.message })
      }
      toast.error('Gagal', res?.message || 'Validasi gagal', 3000)
    }
  } catch (e) {
    toast.error('Error', e.response?.data?.message || 'Gagal menyimpan', 3000)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <form @submit.prevent="submit" class="space-y-3">
    <div class="flex items-center gap-2.5 bg-gray-50 dark:bg-slate-800/50 px-3 py-2 rounded-lg">
      <label class="relative inline-flex items-center cursor-pointer">
        <input type="checkbox" v-model="useVpn" class="sr-only peer" />
        <div class="w-9 h-5 bg-gray-200 dark:bg-gray-700 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary/30 rounded-full peer peer-checked:after:translate-x-full peer-checked:bg-primary after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all"></div>
      </label>
      <label class="text-[11px] font-semibold text-gray-700 dark:text-slate-300" @click="useVpn = !useVpn">Gunakan VPN Remote</label>
    </div>

    <div class="space-y-0.5">
      <label class="block text-[10px] font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider">Nama Perangkat</label>
      <input v-model="form.name" placeholder="Contoh: Router Pusat"
        class="w-full rounded-lg border border-gray-300 dark:border-[#333] bg-white dark:bg-slate-800 px-3 py-2 text-xs text-gray-700 dark:text-slate-300 outline-none focus:border-primary transition-colors" />
      <p v-if="errors.name" class="text-[10px] text-red-500">{{ errors.name }}</p>
    </div>

    <div v-if="!useVpn" class="space-y-0.5">
      <label class="block text-[10px] font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider">Host / IP Public</label>
      <input v-model="form.host" placeholder="103.x.x.x atau vpn.remote"
        class="w-full rounded-lg border border-gray-300 dark:border-[#333] bg-white dark:bg-slate-800 px-3 py-2 text-xs text-gray-700 dark:text-slate-300 outline-none focus:border-primary transition-colors" />
      <p v-if="errors.host" class="text-[10px] text-red-500">{{ errors.host }}</p>
    </div>

    <div v-if="useVpn" class="space-y-0.5">
      <label class="block text-[10px] font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider">Port API MikroTik</label>
      <input v-model="form.port" placeholder="Default: 8728"
        class="w-full rounded-lg border border-gray-300 dark:border-[#333] bg-white dark:bg-slate-800 px-3 py-2 text-xs text-gray-700 dark:text-slate-300 outline-none focus:border-primary transition-colors" />
      <p v-if="errors.port" class="text-[10px] text-red-500">{{ errors.port }}</p>
    </div>

    <div class="grid grid-cols-2 gap-3">
      <div class="space-y-0.5">
        <label class="block text-[10px] font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider">Username</label>
        <input v-model="form.username" placeholder="admin"
          class="w-full rounded-lg border border-gray-300 dark:border-[#333] bg-white dark:bg-slate-800 px-3 py-2 text-xs text-gray-700 dark:text-slate-300 outline-none focus:border-primary transition-colors" />
        <p v-if="errors.username" class="text-[10px] text-red-500">{{ errors.username }}</p>
      </div>
      <div class="space-y-0.5">
        <label class="block text-[10px] font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider">Password</label>
        <input v-model="form.password" type="password" placeholder="******"
          class="w-full rounded-lg border border-gray-300 dark:border-[#333] bg-white dark:bg-slate-800 px-3 py-2 text-xs text-gray-700 dark:text-slate-300 outline-none focus:border-primary transition-colors" />
        <p v-if="errors.password" class="text-[10px] text-red-500">{{ errors.password }}</p>
      </div>
    </div>

    <div class="flex justify-end gap-2 pt-3 border-t border-gray-100 dark:border-slate-800">
      <button type="button" @click="emit('cancel')" class="px-3 py-1.5 text-xs font-medium text-gray-600 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg transition-colors">Batal</button>
      <button type="submit" :disabled="saving" class="px-3 py-1.5 text-xs font-medium text-white bg-primary hover:bg-primary-dark disabled:opacity-50 rounded-lg transition-colors">{{ saving ? 'Menyimpan...' : 'Simpan' }}</button>
    </div>
  </form>
</template>
