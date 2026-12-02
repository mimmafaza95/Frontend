<script setup>
import { ref, computed, watch } from 'vue'
import ApiService from '@/service/ApiService'
import { useToastStore } from '@/stores/toast'

const props = defineProps(['openDelete', 'memberId', 'memberName'])
const emit = defineEmits(['close', 'saved'])

const toast = useToastStore()
const loading = ref(false)
const isDeleteUsername = ref(false)

async function confirmDelete() {
  loading.value = true
  try {
    const res = await ApiService.delete(`isp/member/delete/${props.memberId}?isDeleteUsername=${isDeleteUsername.value}`)
    if (res.data.success) {
      toast.success('Berhasil', res.data.message || 'Pelanggan berhasil dihapus', 3000)
      emit('saved')
      emit('close')
    } else {
      toast.error('Gagal', res.data.message || 'Gagal menghapus pelanggan', 3000)
    }
  } catch (e) {
    toast.error('Gagal', e.response?.data?.message || 'Terjadi kesalahan', 3000)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-[9995] flex items-center justify-center">
      <div class="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      <div class="relative bg-white dark:bg-[#1a1a1a] border border-gray-200 dark:border-[#262626] rounded-xl shadow-xl w-full max-w-sm mx-4 p-5">
        <h3 class="text-sm font-bold text-gray-800 dark:text-zinc-200 mb-2">Hapus Pelanggan?</h3>
        <p class="text-xs text-gray-500 dark:text-gray-400 mb-4">
          Yakin ingin menghapus <strong class="text-gray-700 dark:text-zinc-300">{{ memberName }}</strong>? Tindakan ini tidak dapat dibatalkan.
        </p>
        <label class="flex items-center gap-2 mb-4 cursor-pointer">
          <input type="checkbox" v-model="isDeleteUsername" class="rounded border-gray-300 dark:border-zinc-600" />
          <span class="text-xs text-gray-600 dark:text-gray-400">Hapus beserta user MikroTik</span>
        </label>
        <div class="flex justify-end gap-2">
          <button @click="emit('close')" class="px-3 py-1.5 text-[11px] font-medium text-gray-600 dark:text-gray-400 bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded-lg hover:bg-gray-200 dark:hover:bg-[#2a2a2a] cursor-pointer">Batal</button>
          <button @click="confirmDelete" :disabled="loading" class="px-3 py-1.5 text-[11px] font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50 cursor-pointer">
            {{ loading ? 'Menghapus...' : 'Hapus' }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
