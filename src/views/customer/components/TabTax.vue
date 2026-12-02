<script setup>
import { ref, computed, watch } from 'vue'
import ApiService from '@/service/ApiService'

const props = defineProps(['memberData', 'validate'])
const emit = defineEmits(['updateTaxData'])

const taxList = ref([])
const discList = ref([])

const form = ref({ taxable: false, inclusiveTax: false, taxMasterId: null, discountMasterId: null })
const taxSelected = ref(null)
const discountSelected = ref(null)
const discountAmount = ref(0)
const taxAmount = ref(0)
const totalAmount = ref(0)
const totalBhp = ref(0)
const totalUso = ref(0)

ApiService.query('isp/tax/list').then(r => { if (r.data.success) taxList.value = r.data.data?.rows || r.data.data || [] })
ApiService.query('isp/discount/list').then(r => { if (r.data.success) discList.value = r.data.data?.rows || r.data.data || [] })

const discLabel = (d) => `${d.name} — ${d.discountType === 'percentage' ? (Number(d.discountValue) || 0) + '%' : 'Rp ' + (Number(d.discountValue) || 0).toLocaleString('id-ID')}`
const taxLabel = (t) => t.description

function calc() {
  const price = Number(props.memberData?.price || 0)

  const discArr = Array.isArray(discList.value) ? discList.value : []
  const disc = discArr.find(d => d.id === form.value.discountMasterId)
  discountSelected.value = disc
  let discAmt = 0
  if (disc) {
    discAmt = disc.discountType === 'percentage' ? price * ((Number(disc.discountValue) || 0) / 100) : (Number(disc.discountValue) || 0)
    if (discAmt > price) discAmt = price
  }
  discountAmount.value = discAmt
  const afterDisc = price - discAmt

  if (form.value.taxable) {
    const taxArr = Array.isArray(taxList.value) ? taxList.value : []
    const tax = taxArr.find(t => t.id === form.value.taxMasterId)
    taxSelected.value = tax
    if (tax) {
      const pct = Number(tax.percentage)
      if (form.value.inclusiveTax) {
        const dpp = afterDisc / (1 + pct / 100)
        taxAmount.value = dpp * (pct / 100)
        totalAmount.value = afterDisc
      } else {
        taxAmount.value = afterDisc * (pct / 100)
        totalAmount.value = afterDisc + taxAmount.value
      }
      if (tax.isBhpUso) {
        totalBhp.value = afterDisc * (Number(tax.bhpPercentage) / 100)
        totalUso.value = afterDisc * (Number(tax.usoPercentage) / 100)
      }
    }
  } else {
    taxAmount.value = 0; totalAmount.value = afterDisc; taxSelected.value = null
  }
  if (!price) { discountAmount.value = 0; taxAmount.value = 0; totalAmount.value = 0; totalBhp.value = 0; totalUso.value = 0 }
}
watch(form, (v) => { emit('updateTaxData', v); setTimeout(() => calc(), 0) }, { deep: true })

watch(() => props.memberData?.price, () => setTimeout(() => calc(), 0), { immediate: true })
watch(() => props.memberData, (n) => {
  if (!n || typeof n !== 'object' || Object.keys(n).length === 0) return
  if (n.taxable !== undefined) form.value.taxable = n.taxable
  if (n.inclusiveTax !== undefined) form.value.inclusiveTax = n.inclusiveTax
  if (n.taxMasterId) form.value.taxMasterId = n.taxMasterId
  form.value.discountMasterId = n.discountMasterId || null
  calc()
}, { deep: true, immediate: true })

const fmt = (v) => v ? 'Rp ' + Number(v).toLocaleString('id-ID') : 'Rp 0'
</script>

<template>
  <div class="space-y-4">
    <div>
      <label class="text-[11px] font-bold text-gray-500 uppercase tracking-wider block mb-1">Diskon / Promo</label>
      <WSelect v-model="form.discountMasterId" :options="discList" :option-label="discLabel" option-value="id" placeholder="Pilih Diskon (Opsional)" clearable @change="calc" class="w-full" />
    </div>

    <label class="flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
      <input type="checkbox" v-model="form.taxable" @change="form.taxable && !form.taxMasterId && taxList.length && (form.taxMasterId = taxList[0].id)" class="w-3.5 h-3.5" />
      Kena Pajak
    </label>

    <template v-if="form.taxable">
      <div>
        <label class="text-[11px] font-bold text-gray-500 uppercase tracking-wider block mb-1">Tipe Pajak</label>
        <WSelect v-model="form.taxMasterId" :options="taxList" :option-label="taxLabel" option-value="id" placeholder="Pilih Pajak" @change="calc" class="w-full" />
      </div>
      <label class="flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
        <input type="checkbox" v-model="form.inclusiveTax" @change="calc" class="w-3.5 h-3.5" />
        Termasuk Pajak
      </label>
    </template>

    <div class="border border-gray-200 dark:border-slate-700 rounded-lg p-3 space-y-2 bg-gray-50 dark:bg-slate-800/50 text-xs">
      <div class="flex justify-between"><span class="text-gray-500">Subtotal</span><span class="font-semibold">{{ fmt(props.memberData?.price) }}</span></div>
      <div v-if="discountAmount > 0" class="flex justify-between text-green-600"><span>Diskon</span><span>- {{ fmt(discountAmount) }}</span></div>
      <template v-if="form.taxable">
        <div class="flex justify-between"><span>PPN</span><span>{{ fmt(taxAmount) }}</span></div>
        <div v-if="taxSelected?.isBhpUso" class="flex justify-between text-red-500"><span>BHP</span><span>{{ fmt(totalBhp) }}</span></div>
        <div v-if="taxSelected?.isBhpUso" class="flex justify-between text-red-500"><span>USO</span><span>{{ fmt(totalUso) }}</span></div>
      </template>
      <div class="flex justify-between font-bold border-t border-gray-200 dark:border-slate-700 pt-2 mt-1"><span>Total Tagihan</span><span class="text-primary">{{ fmt(totalAmount) }}</span></div>
    </div>
  </div>
</template>
