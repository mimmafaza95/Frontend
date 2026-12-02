<script setup>
import { ref, computed, onMounted } from "vue";
import WikuIcon from "@/components/WikuIcon.vue";
import { useToastStore } from "@/stores/toast";
import { useReportStore } from "@/store/modules/report";
import { useAuthStore } from "@/store/auth";
import ApiService from "@/service/ApiService";
import ModalReport from "./component/ModalReport.vue";
import ReportPreview from "./component/ReportPreview.vue";

const toast = useToastStore();
const reportStore = useReportStore();
const auth = useAuthStore();

const openModal = ref(false);
const reportSelected = ref("");
const headerLabel = ref("");
const reportData = ref([]);
const loadingReport = computed(() => reportStore.loading);

const menuList = [
  {
    name: "Laba / Rugi",
    icon: "trending-up",
    color: "text-emerald-600 dark:text-emerald-400",
    bg: "bg-emerald-50 dark:bg-emerald-500/10",
    desc: "Analisa pendapatan dan pengeluaran bersih berdasarkan periode.",
    value: "profit_loss",
  },
  {
    name: "Arus Kas",
    icon: "banknote",
    color: "text-blue-600 dark:text-blue-400",
    bg: "bg-blue-50 dark:bg-blue-500/10",
    desc: "Laporan aliran masuk dan keluar kas & setara kas.",
    value: "cash_flow",
  },
  {
    name: "Mutasi Kas & Bank",
    icon: "arrow-left-right",
    color: "text-purple-600 dark:text-purple-400",
    bg: "bg-purple-50 dark:bg-purple-500/10",
    desc: "Pergerakan masuk dan keluar uang per akun Kas & Bank.",
    value: "cash_bank_mutation",
  },
  {
    name: "Neraca",
    icon: "landmark",
    color: "text-amber-600 dark:text-amber-400",
    bg: "bg-amber-50 dark:bg-amber-500/10",
    desc: "Ringkasan posisi keuangan: Aset, Kewajiban, dan Ekuitas.",
    value: "balance_sheet",
  },
];

const formReport = ref({
  mitraId: null,
  vendorId: null,
  startDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  endDate: new Date(),
});

const servers = ref([]);
const mitras = ref([]);

const ownerName = computed(() => {
  if (formReport.value.vendorId != null) {
    const s = servers.value.find((x) => (x.vendorId ?? x.id) === formReport.value.vendorId);
    if (s) return s.name;
  }
  if (formReport.value.mitraId != null) {
    const m = mitras.value.find((x) => x.id === formReport.value.mitraId);
    if (m) return m.name;
  }
  if (auth.isMitra) return auth.user?.name || auth.user?.user?.name || "Mitra";
  return "Akun ISP";
});

async function fetchReportServers() {
  try {
    const res = await ApiService.query("isp/report/servers");
    servers.value = res.data?.data || [];
  } catch {
    servers.value = [];
  }
}

async function fetchReportMitras() {
  try {
    const res = await ApiService.query("isp/report/mitras");
    mitras.value = res.data?.data || [];
  } catch {
    mitras.value = [];
  }
  if (mitras.value.length && formReport.value.mitraId == null) {
    formReport.value.mitraId = mitras.value[0].id;
  }
}

onMounted(() => {
  fetchReportServers();
  fetchReportMitras();
});

function toIso(d) {
  if (!d) return null;
  const dt = d instanceof Date ? d : new Date(d);
  const pad = (n) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

function openPopUp(item) {
  reportSelected.value = item.value;
  reportData.value = [];
  headerLabel.value = `Filter Laporan ${item.name}`;
  openModal.value = true;
}

function resolveReportVendorIds() {
  const f = formReport.value;
  let ids = null;
  if (f.mitraId != null) {
    const m = mitras.value.find((x) => x.id === f.mitraId);
    ids = m ? [...m.vendorIds] : [];
  }
  if (f.vendorId != null) {
    ids = ids ? ids.filter((id) => id === f.vendorId) : [f.vendorId];
  }
  if (ids && !ids.length) return [-1];
  return ids;
}

async function submitReport() {
  openModal.value = false;
  const payload = {
    startDate: toIso(formReport.value.startDate),
    endDate: toIso(formReport.value.endDate),
  };
  if (reportSelected.value === "balance_sheet") {
    payload.startDate = payload.endDate;
  }
  const vendorIds = resolveReportVendorIds();
  if (vendorIds) payload.vendorId = vendorIds;
  const res = await reportStore.fetchReport(reportSelected.value, payload);
  if (res.success) {
    reportData.value = res.data;
  } else {
    reportData.value = [];
    toast.error("Gagal", res.message || "Laporan tidak ditemukan");
  }
}
</script>

<template>
  <div class="px-4 py-4 max-w-7xl mx-auto space-y-5">
    <div class="flex items-center justify-between flex-wrap gap-2">
      <div>
        <h1 class="text-lg font-bold text-gray-900 dark:text-white">Laporan Keuangan</h1>
        <p class="text-xs text-gray-500 dark:text-slate-400 mt-0.5">Pilih jenis laporan keuangan yang ingin Anda tampilkan.</p>
      </div>
    </div>

    <ModalReport
      v-model:visible="openModal"
      v-model:form="formReport"
      :header="headerLabel"
      :report-type="reportSelected"
      :servers="servers"
      :mitras="mitras"
      @submit="submitReport"
    />

    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div
        v-for="item in menuList"
        :key="item.value"
        @click="openPopUp(item)"
        class="group rounded-xl border border-gray-100 dark:border-slate-800 hover:border-primary/30 hover:shadow-md cursor-pointer transition-all p-4"
        :class="reportSelected === item.value && reportData.length ? 'border-primary/40 shadow-sm' : ''"
      >
        <div class="flex items-start gap-3">
          <div class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-110" :class="[item.bg, item.color]">
            <WikuIcon :name="item.icon" size="18" />
          </div>
          <div class="flex-1 min-w-0">
            <h3 class="text-sm font-semibold text-gray-900 dark:text-white group-hover:text-primary transition-colors">{{ item.name }}</h3>
            <p class="text-xs text-gray-500 dark:text-slate-400 mt-0.5 leading-relaxed">{{ item.desc }}</p>
          </div>
        </div>
      </div>
    </div>

    <div v-if="loadingReport" class="flex items-center justify-center py-20 text-xs text-gray-400 dark:text-[#878787]">
      <WikuIcon name="loader-2" size="18" class="animate-spin mr-2" />
      Memuat laporan...
    </div>
    <ReportPreview v-else-if="reportData.length" :report-data="reportData" :report-type="reportSelected" :form-report="formReport" :owner-name="ownerName" />
  </div>
</template>
