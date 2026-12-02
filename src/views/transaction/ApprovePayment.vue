<script setup>
import { ref, computed, watch } from "vue";
import ApiService from "@/service/ApiService";
import { useToastStore } from "@/stores/toast";
import { useAuthStore } from "@/store/auth";
import { formatCurrency } from "@/service/Helper";
import WikuIcon from "@/components/WikuIcon.vue";
import WDialog from "@/components/ui/WDialog.vue";
import WSelect from "@/components/ui/WSelect.vue";
import WButton from "@/components/ui/WButton.vue";

const props = defineProps({
  visible: { type: Boolean, default: false },
  payment: { type: Object, default: null },
  paymentIds: { type: Array, default: () => [] },
  isMultiple: { type: Boolean, default: false },
});
const emit = defineEmits(["update:visible", "refresh"]);

const toast = useToastStore();
const auth = useAuthStore();

const loadingSubmit = ref(false);
const coaList = ref([]);
const listWhatsapp = ref([]);

const chartOfAccountId = ref(null);
const description = ref("");
const sendMessage = ref(false);
const whatsappDeviceId = ref("");
const message = ref("");

const visible = computed({
  get: () => props.visible,
  set: (v) => emit("update:visible", v),
});

const detail = computed(() => props.payment || {});
const isPartial = computed(() => detail.value?.status === "PARTIAL");
const baseAmount = computed(() => parseFloat(detail.value?.amount || 0));
const totalAmountVal = computed(() => parseFloat(detail.value?.totalAmount || 0));
const remainingAmount = computed(() => parseFloat(detail.value?.remainingAmount || 0));
const discountAmount = computed(() => {
  const dm = detail.value?.discount_master;
  if (!dm) return 0;
  if (dm.discountType === "percentage") return (baseAmount.value * parseFloat(dm.discountValue || 0)) / 100;
  return parseFloat(dm.discountValue || 0);
});
const detailItems = computed(() =>
  (detail.value?.history_payment_details || []).filter((i) => !String(i?.title || "").toLowerCase().includes("diskon"))
);
const displayAmount = computed(() => (isPartial.value ? remainingAmount.value : totalAmountVal.value));
const approveAmount = displayAmount;

const coaOptions = computed(() =>
  coaList.value
    .filter((v) => v.accountName === "Kas" || v.accountName === "Bank" || v.userId != null)
    .map((v) => ({ label: `${v.accountNo ? v.accountNo + " - " : ""}${v.accountName}`, value: v.id }))
);

const selectedDevice = computed(() => listWhatsapp.value.find((d) => d.id === whatsappDeviceId.value));
const isCustomMessageDevice = computed(() => {
  const dt = selectedDevice.value?.deviceType;
  return dt === "wiku" || dt === "fonnte";
});

function buildDefaultMessage() {
  const now = new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date());
  const vendor = auth.user?.name || auth.user?.user?.name || "";
  const amount = formatCurrency(approveAmount.value);
  if (props.isMultiple) {
    return `Terima kasih!\nPembayaran Anda telah kami terima.\n\nInvoice : [invoice_id]\nJumlah: *[jumlah]*\nTanggal Pembayaran: ${now}\n\nTerima kasih telah menggunakan layanan kami.\n\nSalam Hangat,\n*${vendor}*`;
  }
  return `Terima kasih!\nPembayaran Anda telah kami terima.\n\nInvoice : ${detail.value?.invoiceId || "-"}\nJumlah: *${amount}*\nPeriode Tagihan : ${detail.value?.monthYearView || "-"}\nTanggal Pembayaran: ${now}\n\nTerima kasih telah menggunakan layanan kami.\n\nSalam Hangat,\n*${vendor}*`;
}

async function loadCoa() {
  if (coaList.value.length) return;
  try {
    const res = await ApiService.query("isp/chart_of_account/list", {
      params: { shortBy: "ASC", orderBy: "accountNo" },
    });
    if (res.data.success) coaList.value = res.data.data?.rows || [];
  } catch {}
}

async function loadWhatsapp() {
  if (listWhatsapp.value.length) return;
  try {
    const res = await ApiService.query("isp/whatsapp/list", {});
    if (res.data.success) {
      listWhatsapp.value = res.data.data || [];
      if (listWhatsapp.value.length) whatsappDeviceId.value = listWhatsapp.value[0].id;
    }
  } catch {}
}

watch(
  () => props.visible,
  (val) => {
    if (!val) return;
    chartOfAccountId.value = null;
    sendMessage.value = false;
    whatsappDeviceId.value = listWhatsapp.value[0]?.id || "";
    description.value = props.payment?.name || "";
    message.value = buildDefaultMessage();
    loadCoa();
    loadWhatsapp();
  }
);

async function submit() {
  if (!chartOfAccountId.value) {
    toast.warn("Validasi", "Akun perkiraan wajib dipilih", 3000);
    return;
  }
  if (sendMessage.value && !whatsappDeviceId.value) {
    toast.warn("Validasi", "Device WhatsApp belum tersedia", 3000);
    return;
  }
  loadingSubmit.value = true;
  const baseParams = {
    chartOfAccountId: chartOfAccountId.value ?? null,
    sendMessage: sendMessage.value,
  };
  if (sendMessage.value) {
    baseParams.whatsappDeviceId = whatsappDeviceId.value;
    if (isCustomMessageDevice.value) baseParams.message = message.value;
  }
  try {
    let res;
    if (props.isMultiple && props.paymentIds.length) {
      res = await ApiService.post("isp/history_payment/approve_multiple", { ...baseParams, invoiceIds: props.paymentIds });
    } else {
      res = await ApiService.post(`isp/history_payment/approve/${props.payment?.id}`, { ...baseParams, description: description.value || null });
    }
    if (res.data.success) {
      toast.success("Berhasil", res.data.message || (props.isMultiple ? `${props.paymentIds.length} pembayaran berhasil diterima` : "Pembayaran berhasil diterima"), 4000);
      visible.value = false;
      emit("refresh");
    } else {
      toast.error("Gagal", res.data.message || "Gagal menerima pembayaran", 4000);
    }
  } catch (e) {
    toast.error("Gagal", e.response?.data?.message || "Gagal menerima pembayaran", 4000);
  } finally {
    loadingSubmit.value = false;
  }
}
</script>

<template>
  <WDialog :visible="visible" :header="isMultiple ? `Terima ${paymentIds.length} Pembayaran` : 'Terima Pembayaran'" width="max-w-md" @update:visible="visible = $event">
    <div class="space-y-3">
      <div v-if="isMultiple" class="bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20 rounded-lg p-2.5 flex items-center gap-2 text-[11px] text-blue-700 dark:text-blue-300">
        <WikuIcon name="info" size="13" />
        <span>Anda akan menerima <b>{{ paymentIds.length }}</b> pembayaran sekaligus.</span>
      </div>

      <!-- Ringkasan pembayaran (single) -->
      <div v-if="!isMultiple && payment" class="bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-[#2a2a2a] rounded-lg p-3 space-y-2 text-xs">
        <div class="flex justify-between"><span class="text-gray-500 dark:text-[#878787]">Tagihan</span><span class="font-medium text-gray-900 dark:text-zinc-200">{{ formatCurrency(baseAmount) }}</span></div>
        <div v-if="discountAmount > 0" class="flex justify-between"><span class="text-gray-500 dark:text-[#878787]">Diskon ({{ detail.discount_master?.name }})</span><span class="font-semibold text-red-500">- {{ detail.discount_master?.discountType === 'percentage' ? detail.discount_master?.discountValue + '%' : formatCurrency(discountAmount) }}</span></div>
        <div v-for="(item, i) in detailItems" :key="i" class="flex justify-between">
          <span class="text-gray-500 dark:text-[#878787]">{{ item.title }}</span>
          <span :class="item.amount < 0 ? 'text-green-600 font-semibold' : 'font-medium text-gray-900 dark:text-zinc-200'">{{ formatCurrency(item.amount) }}</span>
        </div>
        <div class="flex justify-between pt-2 border-t border-gray-200/60 dark:border-[#2a2a2a]">
          <span class="font-bold text-gray-900 dark:text-white">Total Tagihan</span>
          <span class="font-bold text-primary">{{ formatCurrency(totalAmountVal) }}</span>
        </div>
        <div v-if="isPartial" class="bg-amber-50 dark:bg-amber-500/10 rounded-md p-2 space-y-1">
          <div class="flex justify-between text-[11px]"><span class="text-amber-700 dark:text-amber-300">Sudah Dibayar</span><span class="text-amber-700 dark:text-amber-300">{{ formatCurrency(totalAmountVal - remainingAmount) }}</span></div>
          <div class="flex justify-between text-[11px]"><span class="text-amber-700 dark:text-amber-300 font-semibold">Sisa Tagihan</span><span class="text-amber-700 dark:text-amber-300 font-bold">{{ formatCurrency(remainingAmount) }}</span></div>
        </div>
      </div>

      <!-- Akun perkiraan -->
      <div>
        <label class="block text-[11px] font-medium text-gray-600 dark:text-zinc-400 mb-1">Akun Perkiraan <span class="text-red-500">*</span></label>
        <WSelect v-model="chartOfAccountId" :options="coaOptions" size="xs" placeholder="Pilih akun" class="w-full" />
      </div>

      <!-- Keterangan (single) -->
      <div v-if="!isMultiple">
        <label class="block text-[11px] font-medium text-gray-600 dark:text-zinc-400 mb-1">Keterangan</label>
        <input v-model="description" placeholder="Deskripsi" class="w-full px-3 py-2 text-xs bg-white dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded-lg text-gray-700 dark:text-zinc-300 outline-none focus:border-primary" />
      </div>

      <label class="flex items-center gap-2 cursor-pointer">
        <input type="checkbox" v-model="sendMessage" class="w-3.5 h-3.5 rounded border-gray-300 text-primary focus:ring-primary/20 cursor-pointer" />
        <span class="text-[11px] font-medium text-gray-600 dark:text-zinc-400">Kirim Pesan WhatsApp</span>
      </label>

      <template v-if="sendMessage">
        <div>
          <label class="block text-[11px] font-medium text-gray-600 dark:text-zinc-400 mb-1">Whatsapp Device</label>
          <WSelect v-model="whatsappDeviceId" :options="listWhatsapp" option-label="name" option-value="id" size="xs" placeholder="Pilih Device WhatsApp" class="w-full" />
        </div>
        <div v-if="isCustomMessageDevice">
          <label class="block text-[11px] font-medium text-gray-600 dark:text-zinc-400 mb-1">Isi Pesan</label>
          <p v-if="isMultiple" class="text-[10px] text-gray-400 dark:text-[#878787] mb-1">Placeholder: <code>[nama_pelanggan]</code>, <code>[kode_pelanggan]</code>, <code>[invoice_id]</code>, <code>[jumlah]</code></p>
          <textarea v-model="message" rows="6" class="w-full px-3 py-2 text-xs bg-white dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded-lg text-gray-700 dark:text-zinc-300 outline-none focus:border-primary resize-none"></textarea>
        </div>
        <div v-else class="text-[11px] text-gray-500 dark:text-[#878787] bg-gray-50 dark:bg-white/5 p-2 rounded-lg flex items-center gap-2">
          <WikuIcon name="info" size="12" /> Pesan akan menggunakan template dari pengaturan Billing.
        </div>
      </template>
    </div>

    <template #footer>
      <div class="flex items-center justify-end gap-2">
        <WButton severity="secondary" @click="visible = false">Batal</WButton>
        <WButton :loading="loadingSubmit" @click="submit">
          <WikuIcon name="hand-coins" size="12" class="mr-1" /> {{ isMultiple ? 'Terima Semua' : 'Simpan' }}
        </WButton>
      </div>
    </template>
  </WDialog>
</template>
