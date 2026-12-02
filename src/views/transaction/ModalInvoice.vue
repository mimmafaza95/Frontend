<script setup>
import { ref, computed, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import ApiService from "@/service/ApiService";
import { useToastStore } from "@/stores/toast";
import { useAuthStore } from "@/store/auth";
import { formatCurrency, formatDate, generateInvoice } from "@/service/Helper";
import WikuIcon from "@/components/WikuIcon.vue";
import WButton from "@/components/ui/WButton.vue";

const route = useRoute();
const router = useRouter();
const toast = useToastStore();
const auth = useAuthStore();

const dataDetail = ref({});
const billingConfig = ref({});
const loading = ref(true);

const defaultConfig = {
  showMemberName: true,
  showMemberId: true,
  showAddress: true,
  showMemberWa: false,
  showMemberEmail: true,
  showMemberRegion: false,
  showMemberOdp: false,
  showInvoiceId: true,
  showPaymentDate: true,
  showBillingDate: true,
  showPaymentMethod: true,
  showApprovedBy: false,
  showBillingAmount: true,
  showTax: true,
  showUniqueCode: true,
  showServiceFee: true,
  showPeriod: true,
  showStatus: true,
  showPackage: true,
  showDiscount: true,
};

const config = computed(() => {
  const raw = billingConfig.value?.invoiceConfig;
  if (raw) {
    try {
      const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
      return { ...defaultConfig, ...parsed };
    } catch {}
  }
  return defaultConfig;
});

const detail = computed(() => dataDetail.value || {});
const member = computed(() => detail.value.member || {});
const vendorName = computed(() => auth.user?.name || auth.user?.user?.name || "Nama Perusahaan");
const vendorAddress = computed(() => auth.user?.address || "");
const vendorLogo = computed(() => auth.user?.vendorLogo || null);

const displayAdminFee = computed(() => {
  const fee = parseFloat(detail.value.adminFee || 0);
  const unique = parseFloat(detail.value.uniqueCode || 0);
  const method = detail.value.paymentMethod || "";
  if (isNaN(fee)) return 0;
  if (method.startsWith("MANUAL_")) {
    if (unique > 0 && Math.round(fee) === Math.round(unique)) return 0;
    if (!(unique > 0) && fee > 0 && fee < 1000) return 0;
  }
  return fee;
});

const displayUniqueCode = computed(() => {
  const u = parseFloat(detail.value.uniqueCode || 0);
  const fee = parseFloat(detail.value.adminFee || 0);
  const method = detail.value.paymentMethod || "";
  if (!isNaN(u) && u > 0) return u;
  if (!isNaN(fee) && method.startsWith("MANUAL_") && fee > 0 && fee < 1000) return fee;
  return 0;
});

const baseAmount = computed(() => parseFloat(detail.value.amount || 0));
const totalPayment = computed(
  () => parseFloat(detail.value.totalAmount || 0) + displayAdminFee.value + displayUniqueCode.value
);

const periodLabel = computed(() => {
  if (detail.value.lasmMonthYearView) return `${detail.value.lasmMonthYearView} - ${detail.value.monthYearView}`;
  return detail.value.monthYearView || detail.value.monthYear || "-";
});

function statusMeta(status) {
  switch (status) {
    case "SUCCESS":
      return { label: "Berhasil", cls: "bg-green-100 dark:bg-green-500/10 text-green-700 dark:text-green-400" };
    case "PENDING":
      return { label: "Pending", cls: "bg-amber-100 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400" };
    case "FAILED":
      return { label: "Gagal", cls: "bg-red-100 dark:bg-red-500/10 text-red-700 dark:text-red-400" };
    case "CANCEL":
      return { label: "Dibatalkan", cls: "bg-orange-100 dark:bg-orange-500/10 text-orange-700 dark:text-orange-400" };
    case "PARTIAL":
      return { label: "Partial", cls: "bg-amber-100 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400" };
    default:
      return { label: status || "-", cls: "bg-gray-100 dark:bg-white/5 text-gray-500 dark:text-zinc-400" };
  }
}

async function getDetail() {
  loading.value = true;
  try {
    const res = await ApiService.get("isp/history_payment/detail", route.params.invoiceId);
    if (res.data.success) dataDetail.value = res.data.data;
    else toast.error("Gagal", res.data.message || "Detail invoice tidak ditemukan", 4000);
  } catch (e) {
    toast.error("Gagal", e.response?.data?.message || "Gagal memuat detail invoice", 4000);
  } finally {
    loading.value = false;
  }
}

async function getBillingConfig() {
  try {
    const res = await ApiService.query("isp/billing/list", {});
    if (res.data.success && res.data.data) billingConfig.value = res.data.data;
  } catch {}
}

function closeModal() {
  router.back();
}

async function printInvoice() {
  try {
    await generateInvoice([detail.value], auth.user, {
      config: config.value,
      billingConfig: billingConfig.value,
    });
  } catch (e) {
    toast.error("Gagal", "Gagal mencetak invoice", 4000);
  }
}

onMounted(() => {
  document.body.style.overflow = "hidden";
  getDetail();
  getBillingConfig();
});
</script>

<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-[9995] flex items-center justify-center p-3 sm:p-4">
      <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" @click="closeModal" />
      <div class="relative bg-white dark:bg-[#181818] rounded-xl shadow-xl border border-gray-200 dark:border-[#2a2a2a] w-full max-w-md max-h-[calc(100dvh-1.5rem)] sm:max-h-[90vh] flex flex-col overflow-hidden">
        <!-- Header -->
        <div class="flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-[#2a2a2a] shrink-0">
          <div class="text-sm font-bold text-gray-900 dark:text-white">{{ billingConfig?.invoiceTitle || 'Detail Invoice' }}</div>
          <div class="flex items-center gap-2">
            <span class="text-[11px] font-mono bg-gray-100 dark:bg-[#222] px-2 py-0.5 rounded text-gray-500 dark:text-zinc-400">#{{ detail.invoiceId }}</span>
            <button @click="closeModal" class="text-gray-400 hover:text-red-500 cursor-pointer border-0 bg-transparent"><WikuIcon name="x" size="16" /></button>
          </div>
        </div>

        <div class="flex-1 overflow-y-auto p-4">
          <div v-if="loading" class="flex items-center justify-center py-16">
            <WikuIcon name="loader-2" size="24" class="text-primary animate-spin" />
          </div>

          <template v-else>
            <!-- Vendor -->
            <div class="flex items-center gap-3 mb-4">
              <img v-if="vendorLogo" :src="vendorLogo" class="w-11 h-11 rounded-full object-cover border border-gray-200 dark:border-[#2a2a2a] shrink-0" />
              <div v-else class="w-11 h-11 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold shrink-0">{{ (vendorName || '?').charAt(0).toUpperCase() }}</div>
              <div class="min-w-0">
                <div class="text-sm font-bold text-gray-900 dark:text-white truncate">{{ vendorName }}</div>
                <p class="text-[11px] text-gray-500 dark:text-[#878787] truncate">{{ vendorAddress || '-' }}</p>
              </div>
            </div>

            <!-- Detail card -->
            <div class="bg-gray-50 dark:bg-white/5 rounded-lg p-3 space-y-2 text-xs mb-4">
              <div v-if="config.showMemberName" class="flex justify-between gap-3"><span class="text-gray-500 dark:text-[#878787]">Nama Pelanggan</span><span class="font-semibold text-gray-900 dark:text-zinc-200 text-right truncate max-w-[180px]">{{ detail.name }}</span></div>
              <div v-if="config.showMemberId && member.customerCode" class="flex justify-between gap-3"><span class="text-gray-500 dark:text-[#878787]">ID Pelanggan</span><span class="font-mono text-gray-700 dark:text-zinc-300">{{ member.customerCode }}</span></div>
              <div v-if="config.showMemberWa && member.whatsappNo" class="flex justify-between gap-3"><span class="text-gray-500 dark:text-[#878787]">WhatsApp</span><span class="text-gray-700 dark:text-zinc-300">{{ member.whatsappNo }}</span></div>
              <div v-if="config.showAddress && member.address" class="flex justify-between gap-3"><span class="text-gray-500 dark:text-[#878787]">Alamat</span><span class="text-gray-700 dark:text-zinc-300 text-right max-w-[180px]">{{ member.address }}</span></div>
              <div v-if="config.showMemberEmail && member.user?.email" class="flex justify-between gap-3"><span class="text-gray-500 dark:text-[#878787]">Email</span><span class="text-gray-700 dark:text-zinc-300">{{ member.user.email }}</span></div>
              <div v-if="config.showMemberRegion && member.vendorRegion?.name" class="flex justify-between gap-3"><span class="text-gray-500 dark:text-[#878787]">Wilayah</span><span class="text-gray-700 dark:text-zinc-300">{{ member.vendorRegion.name }}</span></div>
              <div v-if="config.showMemberOdp && member.vendor_odp?.name" class="flex justify-between gap-3"><span class="text-gray-500 dark:text-[#878787]">Nama ODP</span><span class="text-gray-700 dark:text-zinc-300">{{ member.vendor_odp.name }}</span></div>
              <div v-if="config.showPeriod" class="flex justify-between gap-3"><span class="text-gray-500 dark:text-[#878787]">Periode</span><span class="text-gray-700 dark:text-zinc-300">{{ periodLabel }}</span></div>
              <div v-if="config.showBillingDate && member.billingDate" class="flex justify-between gap-3"><span class="text-gray-500 dark:text-[#878787]">Tgl Tagihan</span><span class="text-gray-700 dark:text-zinc-300">Tanggal {{ member.billingDate }}</span></div>
              <div v-if="config.showPaymentDate && detail.approveDate" class="flex justify-between gap-3"><span class="text-gray-500 dark:text-[#878787]">Tgl Bayar</span><span class="text-gray-700 dark:text-zinc-300">{{ formatDate(detail.approveDate) }}</span></div>
              <div v-if="config.showPaymentMethod && detail.paymentMethod" class="flex justify-between gap-3"><span class="text-gray-500 dark:text-[#878787]">Metode Bayar</span><span class="text-gray-700 dark:text-zinc-300">{{ detail.paymentMethod }}</span></div>
              <div v-if="config.showApprovedBy && (detail.approveByUser?.name || detail.approveBy)" class="flex justify-between gap-3"><span class="text-gray-500 dark:text-[#878787]">Penerima</span><span class="text-gray-700 dark:text-zinc-300">{{ detail.approveByUser?.name || detail.approveBy }}</span></div>
              <div v-if="config.showStatus" class="flex justify-between items-center gap-3 pt-2 border-t border-gray-200/60 dark:border-[#2a2a2a]">
                <span class="text-gray-500 dark:text-[#878787]">Status</span>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold" :class="statusMeta(detail.status).cls">{{ statusMeta(detail.status).label }}</span>
              </div>
            </div>

            <!-- Rincian -->
            <div class="space-y-2 text-xs mb-4">
              <div v-if="config.showBillingAmount" class="flex justify-between"><span class="text-gray-600 dark:text-zinc-400">Jumlah Tagihan</span><span class="font-medium text-gray-900 dark:text-zinc-200">{{ formatCurrency(baseAmount) }}</span></div>
              <div v-if="config.showPackage && member.vendor_package?.name" class="flex justify-between"><span class="text-gray-600 dark:text-zinc-400">Paket Layanan</span><span class="font-medium text-primary">{{ member.vendor_package.name }}</span></div>
              <div v-if="config.showDiscount && detail.discount_master" class="flex justify-between"><span class="text-gray-600 dark:text-zinc-400">Diskon ({{ detail.discount_master.name }})</span><span class="font-semibold text-red-500">- {{ detail.discount_master.discountType === 'percentage' ? detail.discount_master.discountValue + '%' : formatCurrency(detail.discount_master.discountValue) }}</span></div>
              <template v-if="detail.history_payment_details?.length && config.showTax">
                <div v-for="(item, i) in detail.history_payment_details" :key="i" v-show="!String(item?.title || '').toLowerCase().includes('diskon')" class="flex justify-between">
                  <span class="text-gray-600 dark:text-zinc-400">{{ item.title }}</span>
                  <span :class="item.amount < 0 ? 'text-green-600 font-bold' : 'text-gray-900 dark:text-zinc-200 font-medium'">{{ formatCurrency(item.amount) }}</span>
                </div>
              </template>
              <div v-if="config.showServiceFee && displayAdminFee > 0" class="flex justify-between"><span class="text-gray-600 dark:text-zinc-400">Biaya Admin</span><span class="font-medium text-gray-900 dark:text-zinc-200">{{ formatCurrency(displayAdminFee) }}</span></div>
              <div v-if="config.showUniqueCode && displayUniqueCode > 0" class="flex justify-between"><span class="text-gray-600 dark:text-zinc-400">Kode Unik</span><span class="font-medium text-gray-900 dark:text-zinc-200">{{ formatCurrency(displayUniqueCode) }}</span></div>
              <div class="flex justify-between items-center pt-2 border-t border-gray-200/60 dark:border-[#2a2a2a]">
                <span class="font-bold text-gray-900 dark:text-white">Total Pembayaran</span>
                <span class="font-bold text-primary text-base">{{ formatCurrency(totalPayment) }}</span>
              </div>
            </div>

            <!-- Note & footer -->
            <div v-if="billingConfig?.invoiceNote || billingConfig?.invoiceFooter" class="space-y-2 mb-2">
              <div v-if="billingConfig.invoiceNote" class="bg-amber-50 dark:bg-amber-500/10 rounded-lg p-2.5 border border-amber-100 dark:border-amber-500/20 text-[10px] text-amber-800 dark:text-amber-300 leading-relaxed">{{ billingConfig.invoiceNote }}</div>
              <p v-if="billingConfig.invoiceFooter" class="text-center text-[10px] text-gray-400 dark:text-[#878787] italic">{{ billingConfig.invoiceFooter }}</p>
            </div>
          </template>
        </div>

        <!-- Footer actions -->
        <div class="flex items-center justify-end gap-2 px-4 py-3 border-t border-gray-100 dark:border-[#2a2a2a] shrink-0">
          <WButton severity="secondary" @click="closeModal">Tutup</WButton>
          <WButton :disabled="loading" @click="printInvoice"><WikuIcon name="printer" size="12" class="mr-1" /> Cetak</WButton>
        </div>
      </div>
    </div>
  </Teleport>
</template>
