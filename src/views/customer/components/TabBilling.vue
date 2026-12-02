<script setup>
import { ref, computed, watch } from 'vue'

const props = defineProps(['billingDate', 'billingType', 'dueDateInterval', 'isolirInterval', 'createInvoice', 'installationFee', 'uniqueCodes'])
const emit = defineEmits(['update'])

const form = ref({
  billingDate: 15,
  billingType: 'fixed',
  dueDateInterval: 5,
  isolirInterval: 3,
  createInvoice: true,
  uniqueCodes: null,
})

const dates = computed(() => Array.from({ length: 29 }, (_, i) => i + 1))

watch(() => props.billingDate, (v) => { form.value.billingDate = v ? Number(v) : 15 }, { immediate: true })
watch(() => props.billingType, (v) => { form.value.billingType = (v === 'fixed' || v === 'rolling') ? v : 'fixed' }, { immediate: true })
watch(() => props.dueDateInterval, (v) => { form.value.dueDateInterval = v != null ? Number(v) : 5 }, { immediate: true })
watch(() => props.isolirInterval, (v) => { form.value.isolirInterval = v != null ? Number(v) : 3 }, { immediate: true })
watch(() => props.createInvoice, (v) => { form.value.createInvoice = v !== undefined ? v : true }, { immediate: true })
watch(() => props.uniqueCodes, (v) => { form.value.uniqueCodes = v }, { immediate: true })

watch(form, (v) => emit('update', { ...v }), { deep: true })
</script>

<template>
  <div class="space-y-4">
    <div>
      <label class="text-[11px] font-bold text-gray-500 uppercase tracking-wider block mb-2">Tipe Penagihan</label>
      <div class="space-y-3">
        <label class="flex items-start gap-2.5 cursor-pointer">
          <input type="radio" v-model="form.billingType" value="fixed" class="mt-0.5" />
          <div>
            <span class="text-xs font-semibold text-gray-700 dark:text-slate-300">Siklus Tetap</span>
            <p class="text-[10px] text-gray-400">Tagihan otomatis sesuai tanggal penagihan tetap.</p>
          </div>
        </label>
        <label class="flex items-start gap-2.5 cursor-pointer">
          <input type="radio" v-model="form.billingType" value="rolling" class="mt-0.5" />
          <div>
            <span class="text-xs font-semibold text-gray-700 dark:text-slate-300">Masa Aktif</span>
            <p class="text-[10px] text-gray-400">Tanggal penagihan mengikuti pembayaran terakhir.</p>
          </div>
        </label>
      </div>
    </div>

    <div>
      <label class="flex items-center gap-2 text-xs text-gray-600 dark:text-slate-300 cursor-pointer">
        <input type="checkbox" v-model="form.createInvoice" class="w-3.5 h-3.5" />
        Buat Invoice Otomatis
      </label>
      <p class="text-[10px] text-red-500 mt-1 ml-5">Invoice pertama dibuat saat pelanggan dibuat, lalu otomatis setiap bulan.</p>
    </div>

    <div>
      <label class="text-[11px] font-bold text-gray-500 uppercase tracking-wider block mb-1">Tanggal Penagihan</label>
      <WSelect v-model="form.billingDate" :options="dates" :option-label="(d) => 'Tanggal ' + d" placeholder="Pilih Tanggal" class="w-full" />
    </div>

    <div>
      <label class="text-[11px] font-bold text-gray-500 uppercase tracking-wider block mb-1">Kode Unik Invoice</label>
      <input v-model="form.uniqueCodes" type="number" min="1" placeholder="Contoh: 1, 2, 3..." class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary" />
      <p class="text-[10px] text-gray-400 mt-0.5">Kode unik tetap untuk pembuatan invoice pelanggan.</p>
    </div>

    <div class="grid grid-cols-2 gap-3">
      <div>
        <label class="text-[11px] font-bold text-gray-500 uppercase tracking-wider block mb-1">Jatuh Tempo (H+)</label>
        <input v-model="form.dueDateInterval" type="number" min="0" placeholder="5" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary" />
      </div>
      <div>
        <label class="text-[11px] font-bold text-gray-500 uppercase tracking-wider block mb-1">Isolir (H+)</label>
        <input v-model="form.isolirInterval" type="number" min="0" placeholder="3" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary" />
      </div>
    </div>
  </div>
</template>
