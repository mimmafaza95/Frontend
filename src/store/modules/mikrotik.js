import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import ApiService from '@/service/ApiService'

export const useMikrotikStore = defineStore('mikrotik', () => {
  const list = ref([])
  const detail = ref(null)
  const loading = ref(false)
  const totalRows = computed(() => list.value.length)

  async function fetchMikrotik() {
    loading.value = true
    try {
      const res = await ApiService.query('isp/mikrotik/list')
      if (res.data?.success) {
        list.value = res.data.data || []
      }
    } catch {
      list.value = []
    } finally {
      loading.value = false
    }
  }

  async function fetchDetail(id) {
    loading.value = true
    try {
      const res = await ApiService.get('isp/mikrotik/summary', id)
      if (res.data?.success) {
        detail.value = res.data.data
      }
    } catch {
      detail.value = null
    } finally {
      loading.value = false
    }
  }

  async function createMikrotik(payload) {
    return ApiService.post('isp/mikrotik/create', payload, {
      headers: { 'Content-Type': 'application/json' }
    })
      .then(res => res.data)
      .catch(err => err.response?.data || { success: false, message: 'Gagal terhubung ke server' })
  }

  async function updateMikrotik(id, payload) {
    return ApiService.put(`isp/mikrotik/update/${id}`, payload, {
      headers: { 'Content-Type': 'application/json' }
    })
      .then(res => res.data)
      .catch(err => err.response?.data || { success: false, message: 'Gagal terhubung ke server' })
  }

  async function deleteMikrotik(id) {
    return ApiService.delete(`isp/mikrotik/delete/${id}`)
      .then(res => res.data)
      .catch(err => err.response?.data || { success: false, message: 'Gagal terhubung ke server' })
  }

  async function testConnection(id) {
    return ApiService.post(`isp/mikrotik/test_connection/${id}`, {}, {
      headers: { 'Content-Type': 'application/json' }
    })
      .then(res => res.data)
      .catch(err => err.response?.data || { success: false, message: 'Gagal terhubung ke server' })
  }

  return {
    list,
    detail,
    loading,
    totalRows,
    fetchMikrotik,
    fetchDetail,
    createMikrotik,
    updateMikrotik,
    deleteMikrotik,
    testConnection,
  }
})