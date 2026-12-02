<script setup>
import { ref } from 'vue'
import * as XLSX from 'xlsx'
import { saveAs } from 'file-saver'
import ApiService from '@/service/ApiService'
import { useToastStore } from '@/stores/toast'
import WikuIcon from '@/components/WikuIcon.vue'

const props = defineProps(['filterParams'])
const emit = defineEmits(['close'])

const toast = useToastStore()
const loadingExport = ref(false)

async function fetchAllMembersForExport() {
  const params = { ...(props.filterParams || {}), page: 1, pageSize: 100000 }
  const response = await ApiService.query('isp/customer/list', { params })
  if (response.data.success) return response.data.data.rows || []
  return []
}

function serviceLabel(t) {
  return t === 'hotspot' ? 'Hotspot' : t === 'ppoe' ? 'PPPoE' : t === 'static' ? 'IP Static' : (t || '-')
}

function statusLabel(m) {
  if (m.status === 0) return 'Disable'
  if (m.isolir) return 'Isolir'
  return 'Aktif'
}

function fmtDate(v) {
  if (!v) return '-'
  const d = new Date(v)
  if (isNaN(d.getTime())) return '-'
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
}

async function exportToExcel() {
  loadingExport.value = true
  try {
    const members = await fetchAllMembersForExport()
    if (members.length === 0) {
      toast.warn('Peringatan', 'Tidak ada data pelanggan untuk diexport', 4000)
      loadingExport.value = false
      return
    }

    const excelData = members.map((m, index) => ({
      'No': index + 1,
      'ID Pelanggan': m.customerCode || '-',
      'Nama': m.user?.name || '-',
      'Email': m.user?.email || '-',
      'No WhatsApp': m.whatsappNo || '-',
      'Username': m.username || '-',
      'Password': m.password || '-',
      'Service': serviceLabel(m.memberType),
      'Profile': m.profile || '-',
      'Paket': m.vendor_package?.name || '-',
      'Harga': m.price || 0,
      'Status': statusLabel(m),
      'Tanggal Tagihan': m.billingDate || '-',
      'Alamat': m.address || '-',
      'NIK': m.nik || '-',
      'Tgl Dibuat': fmtDate(m.createdAt),
    }))

    const worksheet = XLSX.utils.json_to_sheet(excelData)
    const colWidths = Object.keys(excelData[0]).map(key => ({
      wch: Math.max(key.length, ...excelData.map(row => String(row[key] ?? '').length)) + 2,
    }))
    worksheet['!cols'] = colWidths

    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Data Pelanggan')

    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' })
    const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    const dateStr = new Date().toISOString().slice(0, 10)
    saveAs(blob, `Data_Pelanggan_${dateStr}.xlsx`)

    toast.success('Berhasil', `${members.length} data pelanggan berhasil diexport ke Excel`, 4000)
    emit('close')
  } catch (e) {
    toast.error('Gagal', e.response?.data?.message || 'Gagal export data ke Excel', 4000)
  } finally {
    loadingExport.value = false
  }
}

async function exportToScript() {
  loadingExport.value = true
  try {
    const members = await fetchAllMembersForExport()
    if (members.length === 0) {
      toast.warn('Peringatan', 'Tidak ada data pelanggan untuk diexport', 4000)
      loadingExport.value = false
      return
    }

    const lines = []
    lines.push('# =============================================')
    lines.push('# MikroTik Script - Tambah User Pelanggan')
    lines.push(`# Generated: ${new Date().toLocaleString('id-ID')}`)
    lines.push(`# Total: ${members.length} pelanggan`)
    lines.push('# =============================================')
    lines.push('')

    const ppoe = members.filter(m => m.memberType === 'ppoe')
    const hotspot = members.filter(m => m.memberType === 'hotspot')
    const staticM = members.filter(m => m.memberType === 'static')

    if (ppoe.length) {
      lines.push('# PPP Secret (PPPoE) - ' + ppoe.length + ' user', '')
      ppoe.forEach(m => lines.push(`/ppp secret add name="${m.username || ''}" password="${m.password || ''}" service=pppoe profile="${m.profile || 'default'}" comment="${m.user?.name || ''}"`))
      lines.push('')
    }
    if (hotspot.length) {
      lines.push('# Hotspot User - ' + hotspot.length + ' user', '')
      hotspot.forEach(m => lines.push(`/ip hotspot user add name="${m.username || ''}" password="${m.password || ''}" profile="${m.profile || 'default'}" comment="${m.user?.name || ''}"`))
      lines.push('')
    }
    if (staticM.length) {
      lines.push('# Static User - ' + staticM.length + ' user', '')
      staticM.forEach(m => lines.push(`# Static user: ${m.user?.name || ''} (${m.username || ''}) - Profile: ${m.profile || 'default'}`))
      lines.push('')
    }

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' })
    const dateStr = new Date().toISOString().slice(0, 10)
    saveAs(blob, `MikroTik_Script_${dateStr}.txt`)

    toast.success('Berhasil', `Script MikroTik berhasil diexport (${ppoe.length} PPPoE, ${hotspot.length} Hotspot)`, 4000)
    emit('close')
  } catch (e) {
    toast.error('Gagal', e.response?.data?.message || 'Gagal export script MikroTik', 4000)
  } finally {
    loadingExport.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-[9995] flex items-center justify-center p-3 sm:p-4">
      <div class="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      <div class="relative bg-white dark:bg-[#1a1a1a] border border-gray-200 dark:border-[#262626] rounded-xl shadow-xl w-full max-w-lg max-h-[calc(100dvh-1.5rem)] flex flex-col">
        <div class="flex items-center justify-between px-5 py-3 border-b border-gray-200 dark:border-[#262626] shrink-0">
          <h3 class="text-sm font-bold text-gray-800 dark:text-zinc-200">Export Data Pelanggan</h3>
          <button @click="emit('close')" class="text-gray-400 hover:text-gray-600 dark:hover:text-zinc-300 cursor-pointer"><WikuIcon name="x" size="16" /></button>
        </div>

        <div class="p-5 space-y-3">
          <p class="text-xs text-gray-500 dark:text-gray-400">
            Pilih format export. Data mengikuti filter yang sedang aktif.
          </p>

          <div @click="!loadingExport && exportToExcel()"
            class="flex items-center gap-4 p-4 rounded-xl border border-gray-200 dark:border-slate-700 cursor-pointer transition-all hover:border-green-400 hover:bg-green-50 dark:hover:bg-green-500/10"
            :class="{ 'opacity-50 pointer-events-none': loadingExport }">
            <div class="w-11 h-11 rounded-lg bg-green-100 dark:bg-green-500/20 flex items-center justify-center shrink-0">
              <WikuIcon name="file-spreadsheet" size="20" class="text-green-600 dark:text-green-400" />
            </div>
            <div class="flex-1">
              <p class="font-semibold text-sm text-gray-800 dark:text-zinc-200">Export ke Excel</p>
              <p class="text-[11px] text-gray-500 dark:text-gray-400">Download data pelanggan format .xlsx</p>
            </div>
            <WikuIcon name="chevron-right" size="16" class="text-gray-400" />
          </div>

          <div @click="!loadingExport && exportToScript()"
            class="flex items-center gap-4 p-4 rounded-xl border border-gray-200 dark:border-slate-700 cursor-pointer transition-all hover:border-blue-400 hover:bg-blue-50 dark:hover:bg-blue-500/10"
            :class="{ 'opacity-50 pointer-events-none': loadingExport }">
            <div class="w-11 h-11 rounded-lg bg-blue-100 dark:bg-blue-500/20 flex items-center justify-center shrink-0">
              <WikuIcon name="code" size="20" class="text-blue-600 dark:text-blue-400" />
            </div>
            <div class="flex-1">
              <p class="font-semibold text-sm text-gray-800 dark:text-zinc-200">Export Script MikroTik</p>
              <p class="text-[11px] text-gray-500 dark:text-gray-400">Generate script .txt PPP Secret / Hotspot User</p>
            </div>
            <WikuIcon name="chevron-right" size="16" class="text-gray-400" />
          </div>

          <div v-if="loadingExport" class="flex items-center justify-center gap-2 pt-2">
            <WikuIcon name="loader" size="16" class="animate-spin text-primary" />
            <span class="text-xs text-gray-500">Sedang memproses export...</span>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
