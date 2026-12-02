<script setup>
import { ref, computed, onMounted, onUnmounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import ApiService from "@/service/ApiService";
import { useToastStore } from "@/stores/toast";
import { generateInvoice } from "@/service/Helper";
import WikuIcon from "@/components/WikuIcon.vue";
import WButton from "@/components/ui/WButton.vue";

const route = useRoute();
const router = useRouter();
const toast = useToastStore();

const paymentData = ref({});
const vendorData = ref({});
const paymentUrl = ref(null);
const paymentMethod = ref("");
const actionLoading = ref(false);
const pageLoading = ref(true);
const isTripay = ref(false);
const paymentList = ref({});
const loadingTripay = ref(false);
const isAvailable = ref(true);
const showPaymentDrawer = ref(false);
const showInstructionDrawer = ref(false);
const senderBankType = ref("");
const openInstructionIdx = ref(0);
let pollTimer = null;
let prevStatus = null;

const fmtIDR = (v) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(
    Math.round(parseFloat(v || 0)),
  );
const fmtNum = (v) =>
  new Intl.NumberFormat("id-ID", { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(
    Math.round(parseFloat(v || 0)),
  );

const BANK_PLACEHOLDER =
  "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MCIgaGVpZ2h0PSI0MCIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiBzdHJva2U9IiM5Y2EzYWYiIHN0cm9rZS13aWR0aD0iMiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIj48cmVjdCB4PSIzIiB5PSI4IiB3aWR0aD0iMTgiIGhlaWdodD0iMTIiIHJ4PSIyIi8+PHBhdGggZD0iTTMgMTBoMTgiLz48cGF0aCBkPSJNNyAxNGg0Ii8+PC9zdmc+";

const handleImageError = (e) => {
  if (!e.target.src.startsWith("data:")) e.target.src = BANK_PLACEHOLDER;
};

const bankIcon = (name) => {
  const n = (name || "").toLowerCase();
  const map = {
    bca: "/img/bank/bca.webp",
    bni: "/img/bank/bni.png",
    bri: "/img/bank/bri.png",
    mandiri: "/img/bank/mandiri.png",
    dana: "/img/bank/dana.png",
    cimb: "/img/bank/cimb.png",
    seabank: "/img/bank/seabank.png",
    alfafamart: "/img/bank_payment/gopay.png",
    indomaret: "/img/bank_payment/ovo.png",
  };
  return map[n] || BANK_PLACEHOLDER;
};

const calculatedAdminFee = computed(() => {
  const subtotal = parseFloat(paymentData.value.amount || 0);
  const adminCap =
    vendorData.value.customerAdminFee !== undefined && vendorData.value.customerAdminFee !== null
      ? parseFloat(vendorData.value.customerAdminFee)
      : 4000;

  const policy = vendorData.value.feePolicy || "full";

  if (paymentMethod.value?.startsWith("MANUAL_")) return 0;
  if (!paymentMethod.value && parseFloat(paymentData.value.uniqueCode || 0) > 0) return 0;

  if (!paymentMethod.value || !paymentList.value) {
    if (policy === "subsidi") return adminCap;
    return parseFloat(paymentData.value.adminFee || 0);
  }

  let selectedBank = null;
  for (const category in paymentList.value) {
    const found = paymentList.value[category].find((b) => b.code === paymentMethod.value);
    if (found) {
      selectedBank = found;
      break;
    }
  }

  if (selectedBank && selectedBank.total_fee && !selectedBank.isManual) {
    const flat = parseFloat(selectedBank.total_fee.flat || 0);
    const percent = parseFloat(selectedBank.total_fee.percent || 0);
    const divisor = 1 - percent / 100;
    const actualFee = divisor > 0 ? Math.ceil((subtotal + flat) / divisor - subtotal) : 0;

    if (policy === "free") return 0;
    if (policy === "full") return isNaN(actualFee) ? 0 : actualFee;
    if (policy === "subsidi") {
      const result = Math.max(0, actualFee - adminCap);
      return isNaN(result) ? 0 : result;
    }
    return isNaN(actualFee) ? 0 : actualFee;
  }

  if (policy === "subsidi") return adminCap;
  const dbAdminFee = parseFloat(paymentData.value.adminFee || 0);
  return isNaN(dbAdminFee) ? 0 : dbAdminFee;
});

const displayAdminFee = computed(() => {
  const fee = parseFloat(calculatedAdminFee.value || 0);
  const unique = parseFloat(paymentData.value.uniqueCode || 0);
  if (isNaN(fee)) return 0;

  if (paymentMethod.value?.startsWith("MANUAL_")) {
    if (unique > 0 && Math.round(fee) === Math.round(unique)) return 0;
    if (!(unique > 0) && fee > 0 && fee < 1000) return 0;
  }
  return fee;
});

const displayActualAdminFee = computed(() => {
  const policy = vendorData.value.feePolicy || "full";
  if (policy !== "subsidi") return displayAdminFee.value;

  if (!paymentMethod.value || paymentMethod.value.startsWith("MANUAL_")) return displayAdminFee.value;

  let selectedBank = null;
  for (const category in paymentList.value) {
    const found = paymentList.value[category].find((b) => b.code === paymentMethod.value);
    if (found) {
      selectedBank = found;
      break;
    }
  }

  if (selectedBank && selectedBank.total_fee && !selectedBank.isManual) {
    const flat = parseFloat(selectedBank.total_fee.flat || 0);
    const percent = parseFloat(selectedBank.total_fee.percent || 0);
    const subtotal = parseFloat(paymentData.value.amount || 0);
    const divisor = 1 - percent / 100;
    return divisor > 0 ? Math.ceil((subtotal + flat) / divisor - subtotal) : 0;
  }
  return displayAdminFee.value;
});

const displaySubsidi = computed(() => {
  const policy = vendorData.value.feePolicy || "full";
  if (policy !== "subsidi") return 0;
  if (!paymentMethod.value || paymentMethod.value.startsWith("MANUAL_")) return 0;

  let selectedBank = null;
  for (const category in paymentList.value) {
    const found = paymentList.value[category].find((b) => b.code === paymentMethod.value);
    if (found) {
      selectedBank = found;
      break;
    }
  }

  if (selectedBank && selectedBank.total_fee && !selectedBank.isManual) {
    const flat = parseFloat(selectedBank.total_fee.flat || 0);
    const percent = parseFloat(selectedBank.total_fee.percent || 0);
    const subtotal = parseFloat(paymentData.value.amount || 0);
    const adminCap =
      vendorData.value.customerAdminFee !== undefined && vendorData.value.customerAdminFee !== null
        ? parseFloat(vendorData.value.customerAdminFee)
        : 0;
    const divisor = 1 - percent / 100;
    const actualFee = divisor > 0 ? Math.ceil((subtotal + flat) / divisor - subtotal) : 0;
    return Math.min(adminCap, actualFee);
  }
  return 0;
});

const displayUniqueCode = computed(() => {
  if (paymentMethod.value && !paymentMethod.value?.startsWith("MANUAL_")) return 0;

  const uCode = parseFloat(paymentData.value.uniqueCode || 0);
  const fee = parseFloat(paymentData.value.adminFee || 0);

  if (!isNaN(uCode) && uCode > 0) return uCode;
  if (!isNaN(fee) && paymentMethod.value?.startsWith("MANUAL_") && fee > 0 && fee < 1000) {
    return fee;
  }
  return 0;
});

const totalPayment = computed(() =>
  Math.round(
    parseFloat(paymentData.value.totalAmount || 0) +
      parseFloat(displayAdminFee.value || 0) +
      parseFloat(displayUniqueCode.value || 0),
  ),
);

const billingConfig = computed(() => vendorData.value?.vendor_billings?.[0] || null);

const config = computed(() => {
  const raw = billingConfig.value?.invoiceConfig;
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
    showPackage: true,
    showDiscount: true,
    showTax: true,
    showServiceFee: true,
    showUniqueCode: true,
    showPeriod: true,
    showStatus: true,
  };
  if (!raw) return defaultConfig;
  try {
    return { ...defaultConfig, ...JSON.parse(raw) };
  } catch (e) {
    return defaultConfig;
  }
});

const paymentDetail = computed(() => {
  if (!paymentData.value?.payload) return null;
  try {
    return typeof paymentData.value.payload === "string"
      ? JSON.parse(paymentData.value.payload)
      : paymentData.value.payload;
  } catch (e) {
    return null;
  }
});

const selectedManualQris = computed(() => {
  if (!paymentMethod.value?.startsWith("MANUAL_qris_")) return null;
  for (const category in paymentList.value) {
    const found = paymentList.value[category].find((b) => b.code === paymentMethod.value);
    if (found && found.isQris) return found.manualData;
  }
  return null;
});

const statusLabel = computed(() => {
  const s = paymentData.value.status;
  if (s === "SUCCESS") return "Berhasil";
  if (s === "PENDING") return "Menunggu Pembayaran";
  if (s === "CANCEL") return "Dibatalkan";
  if (s === "FAILED") return "Gagal";
  return s || "-";
});

const backTarget = () => {
  if (route.query.mobile) {
    if (window.history.length > 1) router.go(-1);
    else router.push("/");
  }
};

const getHistory = async (isBackground = false) => {
  if (!isBackground) pageLoading.value = true;
  const params = { invoiceId: route.query.code };
  const response = await ApiService.query("cek_payment_status", { params }).catch(() => null);
  if (!isBackground) pageLoading.value = false;

  if (!response) {
    if (!isBackground) isAvailable.value = false;
    return;
  }
  if (!response.data?.success) {
    isAvailable.value = false;
    return;
  }

  isTripay.value = response.data.isTripay;
  vendorData.value = response.data.vendor;
  paymentData.value = response.data.payment;
  paymentUrl.value = response.data.paymentUrl;
  if (!showPaymentDrawer.value) {
    paymentMethod.value = response.data.payment.paymentMethod || "";
  }

  const newStatus = response.data.payment.status;
  if (prevStatus && prevStatus !== "SUCCESS" && newStatus === "SUCCESS") {
    showPaymentDrawer.value = false;
    showInstructionDrawer.value = false;
    toast.success("Pembayaran Berhasil", "Pembayaran Anda telah dikonfirmasi!", 5000);
  }
  prevStatus = newStatus;

  if (response.data.isTripay) {
    getPaymentList(response.data.vendor.userId);
  } else {
    injectManualPayments();
  }

  if (newStatus === "PENDING") startPolling();
  else stopPolling();
};

const startPolling = () => {
  if (pollTimer) return;
  pollTimer = setInterval(async () => {
    if (paymentData.value?.status === "PENDING" && isAvailable.value) {
      await getHistory(true);
    } else {
      stopPolling();
    }
  }, 5000);
};

const stopPolling = () => {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
};

const getPaymentList = async (id) => {
  if (!id) return;

  if (Object.keys(paymentList.value).length > 0) {
    loadingTripay.value = false;
    return;
  }

  loadingTripay.value = true;
  const params = { userId: id };
  try {
    const response = await ApiService.query("member/payment_method_list", { params });
    if (response.data.success) {
      paymentList.value = response.data.data;
    } else {
      toast.warn("Info", response.data.message || "Gagal memuat metode pembayaran");
    }
  } catch (error) {
    toast.warn("Info", "Gagal memuat metode pembayaran bank");
  } finally {
    injectManualPayments();
    loadingTripay.value = false;
  }
};

const injectManualPayments = () => {
  const manualConfigStr = vendorData.value?.manualPaymentConfig;
  if (!manualConfigStr) return;

  let manualConfig = null;
  try {
    manualConfig = typeof manualConfigStr === "string" ? JSON.parse(manualConfigStr) : manualConfigStr;
  } catch (e) {
    return;
  }

  if (!manualConfig || !manualConfig.isActive || !manualConfig.methods || manualConfig.methods.length === 0) return;

  const bankList = [];
  const qrisList = [];

  manualConfig.methods.forEach((method) => {
    if (method.type === "dana") {
      const noHp = method.phoneNumber;
      bankList.push({
        code: `MANUAL_dana_DANA_${method.id}`,
        name: "DANA App",
        icon_url: "/img/bank/dana.png",
        total_fee: { flat: 0, percent: 0 },
        isManual: true,
        manualData: { ...method, vaNumber: noHp, bankName: "DANA" },
      });
      bankList.push({
        code: `MANUAL_dana_BCA_${method.id}`,
        name: "BCA (DANA VA)",
        icon_url: "/img/bank/bca.webp",
        total_fee: { flat: 0, percent: 0 },
        isManual: true,
        manualData: { ...method, vaNumber: `3901${noHp}`, bankName: "BCA" },
      });
      bankList.push({
        code: `MANUAL_dana_MANDIRI_${method.id}`,
        name: "Mandiri (DANA VA)",
        icon_url: "/img/bank/mandiri.png",
        total_fee: { flat: 0, percent: 0 },
        isManual: true,
        manualData: { ...method, vaNumber: `89508${noHp}`, bankName: "Mandiri" },
      });
      bankList.push({
        code: `MANUAL_dana_BNI_${method.id}`,
        name: "BNI (DANA VA)",
        icon_url: "/img/bank/bni.png",
        total_fee: { flat: 0, percent: 0 },
        isManual: true,
        manualData: { ...method, vaNumber: `8810${noHp}`, bankName: "BNI" },
      });
      bankList.push({
        code: `MANUAL_dana_BRI_${method.id}`,
        name: "BRI (DANA VA)",
        icon_url: "/img/bank/bri.png",
        total_fee: { flat: 0, percent: 0 },
        isManual: true,
        manualData: { ...method, vaNumber: `88810${noHp}`, bankName: "BRI" },
      });
    } else if (method.type === "bank") {
      bankList.push({
        code: `MANUAL_bank_${method.id}`,
        name: `${method.label || method.bankName} (Manual)`,
        icon_url: bankIcon(method.bankName),
        total_fee: { flat: 0, percent: 0 },
        isManual: true,
        manualData: { ...method, vaNumber: method.accountNumber, bankName: method.bankName || method.label },
      });
    } else if (method.type === "qris") {
      qrisList.push({
        code: `MANUAL_qris_${method.id}`,
        name: `${method.label || "QRIS"}`,
        icon_url: method.imageUrl || "/img/bank_payment/qris.png",
        total_fee: { flat: 0, percent: 0 },
        isManual: true,
        isQris: true,
        manualData: { ...method },
      });
    }
  });

  if (bankList.length > 0 || qrisList.length > 0) {
    const newPaymentList = {};

    if (bankList.length > 0) newPaymentList["Transfer Bank (Bebas Admin)"] = bankList;
    if (qrisList.length > 0) newPaymentList["QRIS (Bebas Admin)"] = qrisList;

    if (paymentList.value && Object.keys(paymentList.value).length > 0) {
      for (const key in paymentList.value) {
        if (key !== "Transfer Bank (Bebas Admin)" && key !== "QRIS (Bebas Admin)") {
          newPaymentList[key] = paymentList.value[key];
        }
      }
    }

    paymentList.value = newPaymentList;
    isTripay.value = true;
  }
};

const toPayment = () => {
  const isRetry = ["CANCEL", "FAILED"].includes(paymentData.value.status);

  if (isTripay.value && (isRetry || (!paymentUrl.value && !paymentData.value?.paymentUrl))) {
    showPaymentDrawer.value = true;
    return;
  }

  if (paymentUrl.value && !isRetry) {
    window.location.href = paymentUrl.value;
  } else {
    processPayment();
  }
};

const processPayment = () => {
  actionLoading.value = true;
  ApiService.post("member/billing/payment", {
    historyPaymentId: paymentData.value.id,
    paymentMethod: paymentMethod.value,
    senderBankType: senderBankType.value,
  })
    .then((response) => {
      actionLoading.value = false;
      showPaymentDrawer.value = false;
      if (response.data.success) {
        paymentData.value.payload = response.data.data;
        paymentUrl.value = response.data.paymentUrl;
        if (response.data.data?.amount && paymentData.value.totalAmount) {
          const totalGross = parseFloat(response.data.data.amount);
          const unique = parseFloat(response.data.data.uniqueCode || 0);
          paymentData.value.uniqueCode = unique;
          paymentData.value.adminFee = totalGross - parseFloat(paymentData.value.totalAmount) - unique;
        }

        if (isTripay.value) {
          showInstructionDrawer.value = true;
        } else {
          setTimeout(() => {
            window.location.href = response.data.paymentUrl;
          }, 300);
        }
      } else {
        toast.error("Gagal", response.data.message || "Gagal memproses pembayaran", 5000);
      }
    })
    .catch((error) => {
      actionLoading.value = false;
      toast.error(
        "Gagal",
        error?.response ? error.response.data.message || error.message : error.message,
        5000,
      );
    });
};

const confirmPayment = () => {
  if (!paymentMethod.value) {
    toast.warn("Perhatian", "Silakan pilih metode pembayaran terlebih dahulu");
    return;
  }
  processPayment();
};

const changePaymentMethod = () => {
  showInstructionDrawer.value = false;
  showPaymentDrawer.value = true;
};

const copyText = async (text) => {
  try {
    await navigator.clipboard.writeText(String(text));
    toast.success("Disalin", "Disalin ke clipboard");
  } catch (e) {
    toast.error("Gagal", "Gagal menyalin");
  }
};

const downloadQRIS = async (url_qris) => {
  try {
    const proxyUrl = `${import.meta.env.VITE_APP_BASE_URL}/proxy-image?url=${encodeURIComponent(url_qris)}`;
    const response = await fetch(proxyUrl);
    const json = await response.json();
    if (!json.success) throw new Error("proxy failed");
    const link = document.createElement("a");
    link.href = json.data;
    link.download = `QRIS-${route.query.code}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Berhasil", "QRIS berhasil diunduh");
  } catch (error) {
    toast.error("Gagal", "Gagal mengunduh QRIS");
  }
};

const printInvoice = async () => {
  try {
    await generateInvoice([paymentData.value], vendorData.value, {
      config: config.value,
      billingConfig: billingConfig.value,
    });
  } catch (e) {
    toast.error("Gagal", "Gagal mencetak invoice", 4000);
  }
};

const statusChipClass = computed(() => {
  const s = paymentData.value.status;
  if (s === "SUCCESS") return "bg-green-50 text-green-700 border-green-200";
  if (s === "PENDING") return "bg-amber-50 text-amber-700 border-amber-200";
  if (s === "CANCEL") return "bg-red-50 text-red-700 border-red-200";
  if (s === "FAILED") return "bg-red-50 text-red-700 border-red-200";
  return "bg-gray-50 text-gray-600 border-gray-200";
});

onMounted(async () => {
  await getHistory();
});

onUnmounted(() => {
  stopPolling();
});
</script>

<template>
  <div class="min-h-screen bg-gray-100 flex justify-center">
    <div class="w-full max-w-md bg-white min-h-screen shadow-xl relative">
      <!-- Header -->
      <div class="bg-navy px-4 py-4 sticky top-0 z-20">
        <div class="flex items-center gap-3">
          <button
            v-if="route.query?.mobile"
            @click="backTarget"
            class="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-white hover:bg-white/30 transition-colors cursor-pointer border-0 flex-shrink-0"
          >
            <WikuIcon name="arrow-left" size="16" />
          </button>
          <div class="text-white font-semibold text-lg leading-tight">
            {{ vendorData?.invoiceTitle || "Tagihan Pembayaran" }}
          </div>
        </div>
      </div>

      <!-- Loading -->
      <div v-if="pageLoading && isAvailable" class="flex flex-col items-center justify-center py-24 gap-4">
        <div class="w-10 h-10 border-4 border-gray-200 border-t-primary rounded-full animate-spin" />
        <p class="text-xs text-gray-500 font-medium">Memuat tagihan...</p>
      </div>

      <!-- Not Found -->
      <div v-else-if="!isAvailable" class="flex flex-col items-center justify-center min-h-[60vh] p-6 text-center">
        <div class="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mb-5">
          <WikuIcon name="file-x" size="28" class="text-gray-400" />
        </div>
        <h6 class="text-gray-700 font-semibold mb-2 text-sm">Pembayaran Tidak Ditemukan</h6>
        <p class="text-gray-500 text-xs mb-6">
          Invoice yang Anda cari tidak tersedia atau sudah kedaluwarsa.
        </p>
        <WButton size="md" @click="router.push('/')">
          <WikuIcon name="home" size="14" /> Kembali ke Home
        </WButton>
      </div>

      <!-- Content -->
      <div v-else class="p-4 space-y-4">
        <!-- Status Section -->
        <div class="text-center py-3">
          <!-- Cancelled / Failed -->
          <div v-if="['CANCEL', 'FAILED'].includes(paymentData.status)" class="space-y-3">
            <div class="w-16 h-16 bg-red-500 rounded-full flex items-center justify-center mx-auto shadow-lg">
              <WikuIcon name="x" size="30" class="text-white" />
            </div>
            <p class="text-gray-500 text-sm">
              {{ paymentData.status === "CANCEL" ? "Tagihan dibatalkan" : "Pembayaran Gagal" }}
            </p>
          </div>

          <!-- Success -->
          <div v-if="paymentData.status === 'SUCCESS'" class="space-y-3">
            <div class="w-16 h-16 bg-green-500 rounded-full flex items-center justify-center mx-auto shadow-lg">
              <WikuIcon name="check" size="30" class="text-white" />
            </div>
            <p class="text-gray-700 font-medium text-sm">
              {{ vendorData?.successMessage || "Pembayaran Berhasil" }}
            </p>
          </div>

          <!-- Amount -->
          <div
            v-if="config.showBillingAmount && ['PENDING', 'CANCEL', 'FAILED'].includes(paymentData.status)"
            class="space-y-1"
          >
            <div class="text-3xl font-bold text-primary">
              <span class="text-base font-normal">Rp</span>{{ fmtNum(totalPayment) }}
            </div>
          </div>
        </div>

        <!-- Vendor Card -->
        <div class="bg-gray-50 rounded-xl p-4 flex items-center gap-3 border border-gray-100">
          <img
            :src="vendorData.vendorLogo ?? '/img/avatar.png'"
            class="w-12 h-12 rounded-full object-cover border-2 border-white shadow"
            alt="Vendor"
            @error="handleImageError"
          />
          <div class="min-w-0">
            <div class="font-semibold text-gray-800 text-sm truncate">{{ vendorData.name }}</div>
            <p class="text-xs text-gray-500 m-0 truncate">{{ vendorData?.address }}</p>
          </div>
        </div>

        <!-- Invoice Details -->
        <div class="space-y-0">
          <div
            v-if="config.showInvoiceId"
            class="flex justify-between items-center py-2.5 border-b border-gray-100 gap-3"
          >
            <span class="text-gray-500 text-xs">Invoice</span>
            <span class="font-semibold text-gray-800 text-xs text-right">{{ route.query.code }}</span>
          </div>

          <div
            v-if="config.showMemberName"
            class="flex justify-between items-center py-2.5 border-b border-gray-100 gap-3"
          >
            <span class="text-gray-500 text-xs">Nama Pelanggan</span>
            <span class="font-semibold text-gray-800 text-xs text-right">{{ paymentData?.name }}</span>
          </div>

          <div
            v-if="config.showMemberId"
            class="flex justify-between items-center py-2.5 border-b border-gray-100 gap-3"
          >
            <span class="text-gray-500 text-xs">ID Pelanggan</span>
            <span class="font-semibold text-gray-800 text-xs text-right">
              {{ paymentData.member?.customerCode }}
            </span>
          </div>

          <div
            v-if="config.showAddress && paymentData.member?.address"
            class="flex justify-between items-center py-2.5 border-b border-gray-100 gap-3"
          >
            <span class="text-gray-500 text-xs flex-shrink-0">Alamat</span>
            <span class="font-semibold text-gray-800 text-xs text-right max-w-[60%] break-words">
              {{ paymentData.member?.address }}
            </span>
          </div>

          <div
            v-if="config.showMemberWa && paymentData.member?.whatsappNo"
            class="flex justify-between items-center py-2.5 border-b border-gray-100 gap-3"
          >
            <span class="text-gray-500 text-xs">WhatsApp</span>
            <span class="font-semibold text-gray-800 text-xs text-right">
              {{ paymentData.member?.whatsappNo }}
            </span>
          </div>

          <div
            v-if="config.showMemberEmail && paymentData.member?.user?.email"
            class="flex justify-between items-center py-2.5 border-b border-gray-100 gap-3"
          >
            <span class="text-gray-500 text-xs">Email</span>
            <span class="font-semibold text-gray-800 text-xs text-right">
              {{ paymentData.member?.user?.email }}
            </span>
          </div>

          <div
            v-if="config.showMemberRegion && paymentData.member?.vendorRegion?.name"
            class="flex justify-between items-center py-2.5 border-b border-gray-100 gap-3"
          >
            <span class="text-gray-500 text-xs">Wilayah</span>
            <span class="font-semibold text-gray-800 text-xs text-right">
              {{ paymentData.member?.vendorRegion?.name }}
            </span>
          </div>

          <div
            v-if="config.showMemberOdp && paymentData.member?.vendor_odp?.name"
            class="flex justify-between items-center py-2.5 border-b border-gray-100 gap-3"
          >
            <span class="text-gray-500 text-xs">Nama ODP</span>
            <span class="font-semibold text-gray-800 text-xs text-right">
              {{ paymentData.member?.vendor_odp?.name }}
            </span>
          </div>

          <!-- Billing Period -->
          <div v-if="config.showPeriod" class="py-2.5 border-b border-gray-100">
            <span class="text-gray-500 text-xs block mb-1.5">Periode Tagihan</span>
            <ul class="list-disc list-inside space-y-1 ml-1">
              <li class="text-gray-800 font-medium text-xs">{{ paymentData?.["monthYearview"] }}</li>
              <template v-for="(item, i) in paymentData?.history" :key="i">
                <li class="text-gray-800 font-medium text-xs">{{ item.monthYearView }}</li>
              </template>
            </ul>
          </div>

          <div
            v-if="config.showPaymentDate && paymentData.approveDate"
            class="flex justify-between items-center py-2.5 border-b border-gray-100 gap-3"
          >
            <span class="text-gray-500 text-xs">Tanggal Bayar</span>
            <span class="font-semibold text-gray-800 text-xs text-right">
              {{
                new Intl.DateTimeFormat("id-ID", {
                  day: "2-digit",
                  month: "long",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                }).format(new Date(paymentData.approveDate))
              }}
            </span>
          </div>

          <div
            v-if="config.showBillingDate && paymentData.member?.billingDate"
            class="flex justify-between items-center py-2.5 border-b border-gray-100 gap-3"
          >
            <span class="text-gray-500 text-xs">Tanggal Tagihan</span>
            <span class="font-semibold text-gray-800 text-xs text-right">
              Tanggal {{ paymentData.member?.billingDate }} setiap bulan
            </span>
          </div>

          <div
            v-if="config.showPaymentMethod && paymentData.paymentMethod"
            class="flex justify-between items-center py-2.5 border-b border-gray-100 gap-3"
          >
            <span class="text-gray-500 text-xs">Metode Bayar</span>
            <span class="font-semibold text-gray-800 text-xs text-right">
              {{ paymentData.paymentMethod }}
            </span>
          </div>

          <div
            v-if="config.showApprovedBy && paymentData.approveBy"
            class="flex justify-between items-center py-2.5 border-b border-gray-100 gap-3"
          >
            <span class="text-gray-500 text-xs">Penerima</span>
            <span class="font-semibold text-gray-800 text-xs text-right">
              {{ paymentData.approveBy }}
            </span>
          </div>

          <!-- Status -->
          <div
            v-if="config.showStatus"
            class="flex justify-between items-center py-2.5 border-b border-gray-100 gap-3"
          >
            <span class="text-gray-500 text-xs">Status Pembayaran</span>
            <span class="px-2.5 py-1 rounded-full text-[11px] font-semibold border" :class="statusChipClass">
              {{ statusLabel }}
            </span>
          </div>

          <!-- Billing Amount -->
          <div
            v-if="config.showBillingAmount"
            class="flex justify-between items-center py-2.5 border-b border-gray-100 gap-3"
          >
            <span class="text-gray-500 text-xs">Tagihan Pokok</span>
            <span class="font-semibold text-gray-800 text-xs text-right">
              {{ fmtIDR(paymentData.amount || 0) }}
            </span>
          </div>

          <!-- Admin Fee -->
          <div
            v-if="displayActualAdminFee > 0 && config.showServiceFee"
            class="flex justify-between items-center py-2.5 border-b border-gray-100 gap-3"
          >
            <span class="text-gray-500 text-xs">Biaya Admin</span>
            <span class="font-semibold text-gray-800 text-xs text-right">
              {{ fmtIDR(Math.round(displayActualAdminFee)) }}
            </span>
          </div>

          <!-- Subsidi -->
          <div
            v-if="displaySubsidi > 0"
            class="flex justify-between items-center py-2.5 border-b border-gray-100 gap-3"
          >
            <span class="text-gray-500 text-xs">Diskon Perusahaan</span>
            <span class="font-semibold text-green-600 text-xs text-right">
              - {{ fmtIDR(Math.round(displaySubsidi)) }}
            </span>
          </div>

          <!-- Package -->
          <div
            v-if="config.showPackage && paymentData.member?.vendor_package?.name"
            class="flex justify-between items-center py-2.5 border-b border-gray-100 gap-3"
          >
            <span class="text-gray-500 text-xs">Paket</span>
            <span class="font-semibold text-primary text-xs text-right">
              {{ paymentData.member?.vendor_package?.name }}
            </span>
          </div>

          <!-- Discount -->
          <div
            v-if="config.showDiscount && paymentData.discount_master"
            class="flex justify-between items-center py-2.5 border-b border-gray-100 gap-3"
          >
            <span class="text-gray-500 text-xs">Diskon ({{ paymentData.discount_master.name }})</span>
            <span class="font-semibold text-red-500 text-xs text-right">
              {{
                paymentData.discount_master.discountType === "percentage"
                  ? paymentData.discount_master.discountValue + "%"
                  : fmtIDR(paymentData.discount_master.discountValue)
              }}
            </span>
          </div>

          <!-- Unique Code -->
          <div
            v-if="displayUniqueCode > 0 && config.showUniqueCode"
            class="flex justify-between items-center py-2.5 border-b border-gray-100 gap-3"
          >
            <span class="text-gray-500 text-xs">Kode Unik</span>
            <span class="font-semibold text-gray-800 text-xs text-right">
              {{ fmtIDR(displayUniqueCode) }}
            </span>
          </div>

          <!-- Additional Details -->
          <template v-if="paymentData?.history_payment_details?.length > 0 && config.showTax">
            <template v-for="(item, i) in paymentData?.history_payment_details" :key="i">
              <div
                v-if="item?.showInvoice && !String(item?.title || '').toLowerCase().includes('diskon')"
                class="flex justify-between items-center py-2.5 border-b border-gray-100 gap-3"
              >
                <span class="text-gray-500 text-xs">{{ item.title }}</span>
                <span class="font-semibold text-gray-800 text-xs text-right">
                  {{ fmtIDR(item.amount) }}
                </span>
              </div>
            </template>
          </template>

          <!-- Total -->
          <div class="bg-navy rounded-xl p-4 flex justify-between items-center mt-4 gap-3">
            <span class="font-medium text-white text-sm">Total Pembayaran</span>
            <span class="font-bold text-xl text-white text-right">{{ fmtIDR(totalPayment) }}</span>
          </div>
        </div>

        <!-- In-App Payment Instructions Banner -->
        <div v-if="paymentData.status === 'PENDING' && paymentDetail" class="mt-1">
          <div class="bg-primary/5 rounded-xl p-3.5 flex items-center justify-between border border-primary/20 gap-2">
            <div class="flex items-center gap-3 min-w-0">
              <WikuIcon name="info" size="18" class="text-primary flex-shrink-0" />
              <div class="min-w-0">
                <span class="text-xs text-gray-800 font-medium block">Instruksi Pembayaran</span>
                <span class="text-[10px] text-gray-500 truncate block">{{ paymentDetail.payment_name }}</span>
              </div>
            </div>
            <div class="flex gap-1 flex-shrink-0">
              <button
                @click="changePaymentMethod"
                class="text-xs text-gray-500 hover:text-primary font-semibold cursor-pointer border-0 bg-transparent px-2 py-1"
              >
                Ubah
              </button>
              <button
                @click="showInstructionDrawer = true"
                class="text-xs text-primary font-semibold cursor-pointer border-0 bg-transparent px-2 py-1"
              >
                Lihat
              </button>
            </div>
          </div>
        </div>

        <!-- Invoice Note -->
        <div
          v-if="vendorData?.invoiceNote"
          class="bg-amber-50 rounded-xl p-3.5 border border-amber-100"
        >
          <div class="flex items-start gap-2.5">
            <WikuIcon name="info" size="15" class="text-amber-500 mt-0.5 flex-shrink-0" />
            <p class="text-xs text-amber-800 m-0 leading-relaxed">{{ vendorData.invoiceNote }}</p>
          </div>
        </div>

        <!-- Invoice Footer -->
        <div v-if="vendorData?.invoiceFooter" class="text-center pt-1">
          <p class="text-[11px] text-gray-400 m-0 italic leading-relaxed">{{ vendorData.invoiceFooter }}</p>
        </div>

        <!-- Action Buttons -->
        <div class="pt-2 space-y-2.5">
          <WButton
            v-if="['CANCEL', 'FAILED'].includes(paymentData.status) || (paymentData.status === 'PENDING' && !paymentDetail)"
            size="lg"
            class="w-full !py-2.5"
            :loading="actionLoading"
            :disabled="actionLoading"
            @click="toPayment()"
          >
            Bayar Sekarang
          </WButton>
          <WButton
            v-else-if="paymentData.status === 'SUCCESS'"
            size="lg"
            class="w-full !py-2.5"
            variant="outline"
            severity="info"
            @click="printInvoice"
          >
            <WikuIcon name="printer" size="15" /> Cetak Invoice
          </WButton>
          <WButton
            v-else-if="paymentData.status === 'PENDING' && paymentDetail"
            size="lg"
            class="w-full !py-2.5"
            severity="info"
            :loading="actionLoading"
            @click="getHistory()"
          >
            <WikuIcon name="refresh-cw" size="14" /> Cek Status Pembayaran
          </WButton>
        </div>
      </div>
    </div>

    <!-- ══════════ DRAWER: PILIH METODE ══════════ -->
    <Teleport to="body">
      <div v-if="showPaymentDrawer" class="fixed inset-0 z-[9995] flex items-end justify-center">
        <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" @click="showPaymentDrawer = false" />
        <div class="relative bg-white w-full max-w-md max-h-[85vh] rounded-t-2xl shadow-2xl flex flex-col animate-[slideUp_.25s_ease]">
          <!-- header -->
          <div class="flex items-center gap-3 px-4 py-3.5 border-b border-gray-100 flex-shrink-0">
            <div class="w-9 h-9 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0">
              <WikuIcon name="wallet" size="17" class="text-primary" />
            </div>
            <div class="min-w-0 flex-1">
              <div class="font-semibold text-gray-800 text-sm">Metode Pembayaran</div>
              <p class="text-[11px] text-gray-500 m-0 truncate">Pilih pembayaran untuk melanjutkan</p>
            </div>
            <button
              @click="showPaymentDrawer = false"
              class="w-7 h-7 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-400 cursor-pointer border-0 bg-transparent"
            >
              <WikuIcon name="x" size="16" />
            </button>
          </div>

          <!-- body -->
          <div class="flex-1 overflow-y-auto pb-2">
            <!-- Loading -->
            <div v-if="loadingTripay && Object.keys(paymentList).length === 0" class="p-4 space-y-3">
              <div class="h-12 bg-gray-100 rounded-lg animate-pulse" />
              <div class="h-12 bg-gray-100 rounded-lg animate-pulse" />
              <div class="h-12 bg-gray-100 rounded-lg animate-pulse" />
            </div>

            <!-- Empty -->
            <div
              v-else-if="Object.keys(paymentList).length === 0"
              class="p-8 text-center text-xs text-gray-400"
            >
              Tidak ada metode pembayaran tersedia
            </div>

            <!-- Categories -->
            <div v-else class="p-3">
              <template v-for="(categoryName, idx) in Object.keys(paymentList)" :key="idx">
                <div class="mb-4 pt-2">
                  <h6 class="font-semibold text-gray-800 mb-2 flex items-center gap-2 text-xs">
                    <WikuIcon name="credit-card" size="14" class="text-primary" />
                    {{ categoryName }}
                  </h6>
                  <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <div
                      v-for="(bank, bankIdx) in paymentList[categoryName]"
                      :key="bankIdx"
                      @click="
                        paymentMethod = bank.code;
                        senderBankType = categoryName;
                      "
                      :class="
                        paymentMethod === bank.code
                          ? 'border-primary bg-primary/5'
                          : 'border-gray-200 hover:border-gray-300'
                      "
                      class="border-2 rounded-xl p-2.5 cursor-pointer transition-all duration-200 text-center relative"
                    >
                      <div v-if="paymentMethod === bank.code" class="absolute -top-1.5 -right-1.5">
                        <div
                          class="w-4 h-4 bg-green-500 rounded-full flex items-center justify-center shadow"
                        >
                          <WikuIcon name="check" size="9" class="text-white" />
                        </div>
                      </div>
                      <img
                        :src="bank.icon_url"
                        class="h-6 sm:h-7 mx-auto object-contain mb-1.5"
                        :alt="bank.name"
                        @error="handleImageError"
                      />
                      <p class="mb-0 text-[9px] sm:text-[10px] text-gray-800 font-semibold truncate">
                        {{ bank.name }}
                      </p>
                      <p class="mb-0 text-[8px] text-primary font-medium">
                        Fee:
                        <template v-if="bank.total_fee">
                          {{ bank.total_fee.flat > 0 ? "Rp " + fmtNum(bank.total_fee.flat) : "" }}
                          {{ bank.total_fee.flat > 0 && parseFloat(bank.total_fee.percent) > 0 ? " + " : "" }}
                          {{ parseFloat(bank.total_fee.percent) > 0 ? bank.total_fee.percent + "%" : "" }}
                          {{ bank.total_fee.flat == 0 && parseFloat(bank.total_fee.percent) == 0 ? "Gratis" : "" }}
                        </template>
                        <template v-else>...</template>
                      </p>
                    </div>
                  </div>
                </div>
              </template>
            </div>
          </div>

          <!-- footer -->
          <div class="border-t border-gray-100 px-4 py-3 flex-shrink-0 bg-white">
            <!-- Fee breakdown ketika subsidi -->
            <div
              v-if="paymentMethod && !paymentMethod.startsWith('MANUAL_') && displaySubsidi > 0"
              class="mb-3 bg-gray-50 rounded-xl p-3 space-y-1.5"
            >
              <div class="flex justify-between items-center">
                <span class="text-xs text-gray-500">Tagihan Pokok</span>
                <span class="text-xs text-gray-700 font-medium">{{ fmtIDR(paymentData.totalAmount) }}</span>
              </div>
              <div class="flex justify-between items-center">
                <span class="text-xs text-gray-500">Biaya Admin</span>
                <span class="text-xs text-gray-700 font-medium">
                  {{ fmtIDR(Math.round(displayActualAdminFee)) }}
                </span>
              </div>
              <div class="flex justify-between items-center">
                <span class="text-xs text-green-600">Diskon Perusahaan</span>
                <span class="text-xs text-green-600 font-medium">- {{ fmtIDR(Math.round(displaySubsidi)) }}</span>
              </div>
              <div class="border-t border-gray-200 pt-1.5 flex justify-between items-center">
                <span class="text-xs text-gray-600 font-semibold">Total Pembayaran</span>
                <span class="text-sm text-primary font-bold">{{ fmtIDR(totalPayment) }}</span>
              </div>
            </div>
            <div v-else class="flex justify-between items-center mb-2.5 px-0.5">
              <span class="text-xs text-gray-500 font-medium">Total:</span>
              <span class="text-lg font-bold text-primary">{{ fmtIDR(totalPayment) }}</span>
            </div>

            <WButton
              size="lg"
              class="w-full !py-2.5"
              :disabled="!paymentMethod || actionLoading"
              :loading="actionLoading"
              @click="confirmPayment()"
            >
              {{ paymentMethod?.startsWith("MANUAL_qris_") ? "Bayar dengan QRIS" : "Bayar Sekarang" }}
            </WButton>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ══════════ DRAWER: INSTRUKSI ══════════ -->
    <Teleport to="body">
      <div v-if="showInstructionDrawer && paymentDetail" class="fixed inset-0 z-[9995] flex items-end justify-center">
        <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" @click="showInstructionDrawer = false" />
        <div class="relative bg-white w-full max-w-md max-h-[85vh] rounded-t-2xl shadow-2xl flex flex-col">
          <!-- header -->
          <div class="flex items-center gap-3 px-4 py-3.5 border-b border-gray-100 flex-shrink-0">
            <div class="w-9 h-9 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0">
              <WikuIcon name="info" size="17" class="text-primary" />
            </div>
            <div class="min-w-0 flex-1">
              <div class="font-semibold text-gray-800 text-sm">Instruksi Pembayaran</div>
              <p class="text-[11px] text-gray-500 m-0 truncate">Selesaikan pembayaran sesuai detail di bawah</p>
            </div>
            <button
              @click="showInstructionDrawer = false"
              class="w-7 h-7 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-400 cursor-pointer border-0 bg-transparent"
            >
              <WikuIcon name="x" size="16" />
            </button>
          </div>

          <!-- body -->
          <div class="flex-1 overflow-y-auto p-4 space-y-5">
            <!-- Total Amount Card -->
            <div class="bg-navy rounded-2xl p-5 text-white shadow relative overflow-hidden">
              <div class="text-white/10 absolute -right-3 -top-3">
                <WikuIcon name="wallet" size="72" />
              </div>
              <div class="relative z-10">
                <p class="text-white/70 text-xs mb-1 font-medium">Total yang harus dibayar</p>
                <div class="flex items-center justify-between gap-2">
                  <div class="text-2xl font-semibold m-0 break-all">
                    {{ fmtNum(paymentDetail.amount) }}
                  </div>
                  <button
                    @click="copyText(paymentDetail.amount)"
                    class="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center text-white cursor-pointer border-0 flex-shrink-0"
                  >
                    <WikuIcon name="copy" size="15" />
                  </button>
                </div>

                <!-- Breakdown manual -->
                <div
                  v-if="displayUniqueCode > 0"
                  class="mt-3 pt-3 border-t border-white/20 space-y-1.5"
                >
                  <div class="flex justify-between text-xs text-white/80">
                    <span>Tagihan Pokok</span>
                    <span>{{ fmtIDR(paymentData.totalAmount || 0) }}</span>
                  </div>
                  <div class="flex justify-between text-xs text-white/80">
                    <span>Kode Unik</span>
                    <span class="font-bold text-yellow-300">+ {{ fmtIDR(displayUniqueCode) }}</span>
                  </div>
                </div>

                <div
                  v-if="!selectedManualQris"
                  class="mt-3 pt-3 border-t border-white/10 flex items-center gap-2"
                >
                  <WikuIcon name="info" size="11" class="text-white/70 flex-shrink-0" />
                  <span class="text-[10px] text-white/70">Transfer tepat sesuai nominal hingga digit terakhir</span>
                </div>
              </div>
            </div>

            <!-- QRIS Section -->
            <div
              v-if="paymentDetail.qr_url || (paymentMethod?.startsWith('MANUAL_qris_') && selectedManualQris)"
              class="text-center bg-white p-4 rounded-2xl border-2 border-dashed border-primary/20"
            >
              <h6 class="font-semibold text-gray-800 mb-3 text-sm">Scan QRIS untuk Bayar</h6>
              <img
                :src="paymentDetail.qr_url || selectedManualQris?.imageUrl"
                class="w-52 h-52 sm:w-60 sm:h-60 mx-auto mb-3 shadow-sm rounded-lg object-contain bg-white"
                alt="QRIS"
                @error="handleImageError"
              />
              <WButton
                v-if="paymentDetail.qr_url"
                size="sm"
                class="w-full mb-2"
                severity="success"
                @click="downloadQRIS(paymentDetail.qr_url)"
              >
                <WikuIcon name="download" size="13" /> Download QRIS
              </WButton>
              <div class="flex items-center justify-center gap-1.5 text-[10px] text-gray-500">
                <WikuIcon name="info" size="11" />
                <span>Simpan atau scan QR di atas</span>
              </div>
            </div>

            <!-- VA / Code Section -->
            <div
              v-if="paymentDetail.pay_code && !selectedManualQris"
              class="bg-white rounded-2xl border border-gray-200 overflow-hidden"
            >
              <div class="bg-gray-50 p-3 border-b border-gray-100 flex justify-between items-center gap-2">
                <div class="text-xs text-gray-600 min-w-0 truncate">
                  Nomor {{ paymentDetail.payment_name }}
                </div>
                <button
                  @click="copyText(paymentDetail.pay_code)"
                  class="text-xs bg-primary/10 text-primary px-2.5 py-1 rounded-full font-semibold cursor-pointer hover:bg-primary/20 transition-colors border-0 flex-shrink-0"
                >
                  Salin
                </button>
              </div>
              <div class="p-5 text-center">
                <div class="text-base sm:text-lg font-bold text-gray-900 break-all">
                  {{ paymentDetail.pay_code }}
                </div>
                <div v-if="paymentDetail.account_name" class="text-sm text-gray-500 mt-1.5 font-medium">
                  a.n. {{ paymentDetail.account_name }}
                </div>
              </div>
            </div>

            <!-- Instructions -->
            <div v-if="paymentDetail.instructions" class="space-y-2">
              <h6 class="font-semibold text-gray-800 text-sm flex items-center gap-2">
                <WikuIcon name="list" size="14" class="text-primary" />
                Cara Pembayaran
              </h6>
              <div class="space-y-2">
                <div
                  v-for="(instr, idx) in paymentDetail.instructions"
                  :key="idx"
                  class="border border-gray-200 rounded-xl overflow-hidden"
                >
                  <button
                    @click="openInstructionIdx = openInstructionIdx === idx ? -1 : idx"
                    class="w-full flex justify-between items-center px-3.5 py-2.5 bg-gray-50 text-xs font-semibold text-gray-700 cursor-pointer border-0 text-left"
                  >
                    {{ instr.title }}
                    <WikuIcon :name="openInstructionIdx === idx ? 'chevron-up' : 'chevron-down'" size="14" class="text-gray-400" />
                  </button>
                  <div v-if="openInstructionIdx === idx" class="px-3.5 py-3">
                    <ol class="list-decimal pl-4 space-y-2.5">
                      <li
                        v-for="(step, sIdx) in instr.steps"
                        :key="sIdx"
                        class="text-xs text-gray-600 leading-relaxed"
                        v-html="step"
                      />
                    </ol>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- footer -->
          <div class="border-t border-gray-100 px-4 py-3 flex-shrink-0 bg-white space-y-2">
            <WButton size="lg" class="w-full !py-2.5" severity="info" :loading="actionLoading" @click="getHistory()">
              Saya Sudah Bayar
            </WButton>
            <button
              @click="changePaymentMethod"
              class="w-full text-xs text-gray-400 hover:text-primary font-medium cursor-pointer border-0 bg-transparent py-1"
            >
              Ganti Metode Pembayaran
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
@keyframes slideUp {
  from {
    transform: translateY(100%);
  }
  to {
    transform: translateY(0);
  }
}
</style>
