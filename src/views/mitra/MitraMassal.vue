<script setup>
import { ref } from 'vue'
import * as XLSX from 'xlsx'
import { saveAs } from 'file-saver'
import ApiService from '@/service/ApiService'
import { useToastStore } from '@/stores/toast'
import WikuIcon from '@/components/WikuIcon.vue'

const emit = defineEmits(['close', 'saved'])
const toast = useToastStore()

const loading = ref(false)
const fileInput = ref(null)
const errors = ref([])

const emptyRow = () => ({ name: '', email: '', whatsappNo: '', password: '', address: '' })
const rows = ref([emptyRow(), emptyRow(), emptyRow()])

function addRow() { rows.value.push(emptyRow()) }
function removeRow(i) { rows.value.splice(i, 1); if (rows.value.length === 0) addRow() }

function downloadTemplate() {
  const ws = XLSX.utils.json_to_sheet([
    { Nama: 'RT/RW Net Contoh', Email: 'mitra@contoh.id', WhatsApp: '08123456789', Password: 'rahasia123', Alamat: 'Jl. Contoh No. 1' },
  ], { header: ['Nama', 'Email', 'WhatsApp', 'Password', 'Alamat'] })
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Template Mitra')
  const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' })
  saveAs(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'Template_Mitra.xlsx')
}

function pickFile() { fileInput.value?.click() }

function onFileChange(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file) return
  const reader = new FileReader()
  reader.onload = (evt) => {
    try {
      const wb = XLSX.read(evt.target.result, { type: 'array' })
      const ws = wb.Sheets[wb.SheetNames[0]]
      const json = XLSX.utils.sheet_to_json(ws, { defval: '' })
      const mapped = json.map((r) => ({
        name: r['Nama'] || r['name'] || '',
        email: r['Email'] || r['email'] || '',
        whatsappNo: String(r['WhatsApp'] || r['whatsappNo'] || r['No WhatsApp'] || ''),
        password: String(r['Password'] || r['password'] || ''),
        address: r['Alamat'] || r['address'] || '',
      })).filter((r) => r.name || r.email)
      if (mapped.length === 0) {
        toast.warn('Peringatan', 'Tidak ada data terbaca dari file', 3000)
        return
      }
      rows.value = mapped
      toast.success('Berhasil', `${mapped.length} baris dimuat dari Excel`, 3000)
    } catch {
      toast.error('Gagal', 'Gagal membaca file Excel', 3000)
    }
  }
  reader.readAsArrayBuffer(file)
}

async function submit() {
  errors.value = []
  const data = rows.value
    .filter((r) => r.name || r.email || r.whatsappNo || r.password)
    .map((r) => ({ ...r, whatsappNo: String(r.whatsappNo) }))
  if (data.length === 0) {
    toast.warn('Validasi', 'Isi minimal 1 baris data', 3000)
    return
  }
  loading.value = true
  try {
    const res = await ApiService.post('isp/mitra/bulk_create', { data })
    if (res.data?.success) {
      const errs = res.data.data?.errors || []
      errors.value = errs
      if (errs.length) {
        toast.warn('Sebagian berhasil', res.data.message, 4000)
      } else {
        toast.success('Berhasil', res.data.message, 3000)
      }
      emit('saved')
      if (!errs.length) emit('close')
    } else {
      toast.error('Gagal', res.data?.message || 'Gagal menambahkan mitra', 3000)
    }
  } catch (e) {
    toast.error('Error', e.response?.data?.message || 'Gagal menghubungi server', 3000)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-[9995] flex items-center justify-center p-3 sm:p-4">
      <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" />
      <div class="relative bg-white dark:bg-[#151515] rounded-xl shadow-xl w-full max-w-4xl max-h-[calc(100dvh-1.5rem)] sm:max-h-[92vh] flex flex-col">
        <div class="flex items-center gap-2 px-5 py-3 border-b border-gray-100 dark:border-[#2a2a2a] shrink-0">
          <WikuIcon name="users" size="15" class="text-primary" />
          <span class="text-sm font-bold text-gray-900 dark:text-white">Input Massal Mitra</span>
          <button @click="emit('close')" class="ml-auto text-gray-400 hover:text-gray-600 dark:hover:text-zinc-300"><WikuIcon name="x" size="16" /></button>
        </div>

        <div class="px-5 py-3 flex flex-wrap items-center gap-2 border-b border-gray-100 dark:border-[#2a2a2a] shrink-0">
          <button @click="downloadTemplate" class="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-gray-700 dark:text-zinc-200 bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded-lg hover:bg-gray-200 dark:hover:bg-[#2a2a2a] cursor-pointer">
            <WikuIcon name="download" size="12" /> Template Excel
          </button>
          <button @click="pickFile" class="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-white bg-primary hover:bg-primary-hover rounded-lg cursor-pointer">
            <WikuIcon name="upload" size="12" /> Import Excel
          </button>
          <input ref="fileInput" type="file" accept=".xlsx,.xls,.csv" class="hidden" @change="onFileChange" />
          <button @click="addRow" class="ml-auto inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-primary bg-primary/10 rounded-lg hover:bg-primary/20 cursor-pointer">
            <WikuIcon name="plus" size="12" /> Tambah Baris
          </button>
        </div>

        <div class="flex-1 overflow-auto p-4">
          <table class="w-full border-collapse min-w-[720px]">
            <thead>
              <tr>
                <th class="text-[10px] font-bold uppercase tracking-wider text-gray-500 text-left px-2 py-1.5 border-b border-gray-200 dark:border-[#2a2a2a] w-8">#</th>
                <th class="text-[10px] font-bold uppercase tracking-wider text-gray-500 text-left px-2 py-1.5 border-b border-gray-200 dark:border-[#2a2a2a]">Nama</th>
                <th class="text-[10px] font-bold uppercase tracking-wider text-gray-500 text-left px-2 py-1.5 border-b border-gray-200 dark:border-[#2a2a2a]">Email</th>
                <th class="text-[10px] font-bold uppercase tracking-wider text-gray-500 text-left px-2 py-1.5 border-b border-gray-200 dark:border-[#2a2a2a]">WhatsApp</th>
                <th class="text-[10px] font-bold uppercase tracking-wider text-gray-500 text-left px-2 py-1.5 border-b border-gray-200 dark:border-[#2a2a2a]">Password</th>
                <th class="text-[10px] font-bold uppercase tracking-wider text-gray-500 text-left px-2 py-1.5 border-b border-gray-200 dark:border-[#2a2a2a]">Alamat</th>
                <th class="px-2 py-1.5 border-b border-gray-200 dark:border-[#2a2a2a] w-8"></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, i) in rows" :key="i">
                <td class="px-2 py-1 border-b border-gray-100 dark:border-[#222] text-[10px] text-gray-400 align-top pt-2.5">{{ i + 1 }}</td>
                <td class="px-1 py-1 border-b border-gray-100 dark:border-[#222]">
                  <input v-model="row.name" placeholder="Nama mitra" class="w-full rounded border border-gray-300 dark:border-[#333] bg-white dark:bg-[#222] px-2 py-1 text-[11px] outline-none focus:border-primary" />
                </td>
                <td class="px-1 py-1 border-b border-gray-100 dark:border-[#222]">
                  <input v-model="row.email" type="email" placeholder="email@contoh.id" class="w-full rounded border border-gray-300 dark:border-[#333] bg-white dark:bg-[#222] px-2 py-1 text-[11px] outline-none focus:border-primary" />
                </td>
                <td class="px-1 py-1 border-b border-gray-100 dark:border-[#222]">
                  <input v-model="row.whatsappNo" placeholder="0812..." class="w-full rounded border border-gray-300 dark:border-[#333] bg-white dark:bg-[#222] px-2 py-1 text-[11px] outline-none focus:border-primary" />
                </td>
                <td class="px-1 py-1 border-b border-gray-100 dark:border-[#222]">
                  <input v-model="row.password" placeholder="Password" class="w-full rounded border border-gray-300 dark:border-[#333] bg-white dark:bg-[#222] px-2 py-1 text-[11px] outline-none focus:border-primary" />
                </td>
                <td class="px-1 py-1 border-b border-gray-100 dark:border-[#222]">
                  <input v-model="row.address" placeholder="Alamat" class="w-full rounded border border-gray-300 dark:border-[#333] bg-white dark:bg-[#222] px-2 py-1 text-[11px] outline-none focus:border-primary" />
                </td>
                <td class="px-1 py-1 border-b border-gray-100 dark:border-[#222] text-center">
                  <button @click="removeRow(i)" class="p-1 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 cursor-pointer border-0 bg-transparent"><WikuIcon name="trash-2" size="12" /></button>
                </td>
              </tr>
            </tbody>
          </table>

          <div v-if="errors.length" class="mt-3 rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-900/20 p-3 space-y-1">
            <p class="text-[11px] font-semibold text-amber-700 dark:text-amber-400">{{ errors.length }} baris gagal:</p>
            <p v-for="(e, i) in errors" :key="i" class="text-[10px] text-amber-700 dark:text-amber-400">Baris {{ e.index + 1 }}: {{ e.message }}</p>
          </div>
        </div>

        <div class="flex justify-end gap-2 px-5 py-3 border-t border-gray-100 dark:border-[#2a2a2a] shrink-0">
          <button @click="emit('close')" class="px-4 py-2 text-[11px] font-medium text-gray-600 dark:text-gray-400 bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded-lg hover:bg-gray-200 dark:hover:bg-[#2a2a2a] cursor-pointer">Batal</button>
          <button @click="submit" :disabled="loading" class="px-4 py-2 text-[11px] font-medium text-white bg-primary hover:bg-primary-hover disabled:opacity-50 rounded-lg cursor-pointer">{{ loading ? 'Menyimpan...' : 'Simpan' }}</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
