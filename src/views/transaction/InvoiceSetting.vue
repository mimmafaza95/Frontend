<script setup>
import { ref, computed, watch, onMounted } from "vue";
import ApiService from "@/service/ApiService";
import { useToastStore } from "@/stores/toast";
import { useAuthStore } from "@/store/auth";
import WikuIcon from "@/components/WikuIcon.vue";
import WButton from "@/components/ui/WButton.vue";

const toast = useToastStore();
const auth = useAuthStore();

const loadingPage = ref(true);
const loadingSubmit = ref(false);

const billingConfig = ref({
  invoiceFooter: "",
  invoiceNote: "",
  invoiceTitle: "",
  successMessage: "",
  invoiceConfig: null,
});

const fieldsConfig = ref({
  showMemberName: true,
  showMemberId: true,
  showAddress: true,
  showMemberWa: false,
  showMemberRegion: false,
  showMemberOdp: false,
  showInvoiceId: true,
  showPaymentDate: true,
  showPaymentMethod: true,
  showApprovedBy: false,
  showBillingAmount: true,
  showTax: true,
  showUniqueCode: true,
  showServiceFee: true,
  showPeriod: true,
  showStatus: true,
  showMemberEmail: true,
  showBillingDate: true,
  showPackage: true,
  showDiscount: true,
});

const groups = [
  {
    title: "Data Pelanggan",
    icon: "user",
    fields: {
      showMemberName: "Nama Pelanggan",
      showMemberId: "ID Pelanggan",
      showAddress: "Alamat",
      showMemberWa: "WhatsApp",
      showMemberEmail: "Email Pelanggan",
      showMemberRegion: "Wilayah/Region",
      showMemberOdp: "Nama ODP",
    },
  },
  {
    title: "Data Transaksi",
    icon: "receipt",
    fields: {
      showInvoiceId: "No. Invoice",
      showPaymentDate: "Tanggal Bayar",
      showBillingDate: "Tanggal Tagihan",
      showPaymentMethod: "Metode Bayar",
      showApprovedBy: "Admin/Petugas",
    },
  },
  {
    title: "Rincian Biaya",
    icon: "wallet",
    fields: {
      showBillingAmount: "Tagihan Pokok",
      showPackage: "Nama Paket",
      showDiscount: "Diskon",
      showTax: "PPN (jika ada)",
      showUniqueCode: "Kode Unik",
      showServiceFee: "Biaya Admin",
    },
  },
  {
    title: "Status & Periode",
    icon: "flag",
    fields: {
      showPeriod: "Periode Tagihan",
      showStatus: "Status Bayar",
    },
  },
];

watch(
  () => billingConfig.value.invoiceConfig,
  (newVal) => {
    if (newVal && typeof newVal === "string") {
      try {
        const parsed = JSON.parse(newVal);
        fieldsConfig.value = { ...fieldsConfig.value, ...parsed };
      } catch {}
    }
  },
  { immediate: true }
);

const companyName = computed(() => auth.user?.name || auth.user?.user?.name || "Nama Perusahaan");
const companyAddress = computed(() => auth.user?.address || "Alamat Perusahaan");
const companyLogo = computed(() => auth.user?.vendorLogo || auth.user?.company_information?.vendorLogo || null);
const companyWa = computed(() => auth.user?.whatsappNo || "08xxxxxxxxx");

function getBillingConfig() {
  loadingPage.value = true;
  ApiService.query("isp/billing/list", {})
    .then((res) => {
      if (res.data.success && res.data.data) billingConfig.value = res.data.data;
    })
    .catch(() => {})
    .finally(() => {
      loadingPage.value = false;
    });
}

function submitConfig() {
  billingConfig.value.invoiceConfig = JSON.stringify(fieldsConfig.value);
  loadingSubmit.value = true;
  ApiService.post("isp/billing/update", billingConfig.value)
    .then((res) => {
      if (res.data.success) {
        toast.success("Berhasil", "Pengaturan invoice berhasil disimpan", 3000);
      } else {
        toast.error("Gagal", res.data.message || "Gagal menyimpan pengaturan", 4000);
      }
    })
    .catch(() => toast.error("Error", "Terjadi kesalahan saat menyimpan", 3000))
    .finally(() => {
      loadingSubmit.value = false;
    });
}

onMounted(getBillingConfig);
</script>

<template>
  <div class="h-full overflow-y-auto px-4 py-4">
    <div v-if="loadingPage" class="flex items-center justify-center py-20">
      <WikuIcon name="loader-2" size="26" class="text-primary animate-spin" />
    </div>

    <div v-else class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <!-- Left: Form -->
      <div class="space-y-4">
        <!-- Visibilitas -->
        <div class="bg-white dark:bg-[#181818] rounded-lg border border-gray-200 dark:border-[#2a2a2a] overflow-hidden">
          <div class="px-3 py-2.5 border-b border-gray-100 dark:border-[#2a2a2a] flex items-center gap-2">
            <div class="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <WikuIcon name="sliders-horizontal" size="14" />
            </div>
            <div>
              <h2 class="text-xs font-semibold text-gray-900 dark:text-white">Visibilitas Informasi</h2>
              <p class="text-[10px] text-gray-400 dark:text-[#878787]">Tentukan informasi yang dicetak pada struk</p>
            </div>
          </div>
          <div class="p-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div v-for="g in groups" :key="g.title" class="bg-gray-50 dark:bg-white/5 rounded-lg border border-gray-100 dark:border-[#262626] p-2.5">
              <div class="flex items-center gap-1.5 mb-2 pb-2 border-b border-gray-100 dark:border-[#262626]">
                <WikuIcon :name="g.icon" size="12" class="text-primary" />
                <span class="text-[10px] font-bold text-gray-700 dark:text-zinc-300 uppercase tracking-wide">{{ g.title }}</span>
              </div>
              <div class="space-y-1.5">
                <label v-for="(label, key) in g.fields" :key="key" class="flex items-center gap-2 cursor-pointer group">
                  <input type="checkbox" v-model="fieldsConfig[key]" class="w-3.5 h-3.5 rounded border-gray-300 text-primary focus:ring-primary/20 cursor-pointer" />
                  <span class="text-[11px] font-medium text-gray-600 dark:text-zinc-400 group-hover:text-primary transition-colors">{{ label }}</span>
                </label>
              </div>
            </div>
          </div>
        </div>

        <!-- Teks Invoice -->
        <div class="bg-white dark:bg-[#181818] rounded-lg border border-gray-200 dark:border-[#2a2a2a] p-3 space-y-3">
          <div>
            <label class="block text-[11px] font-semibold text-gray-700 dark:text-zinc-300 mb-1">Judul Invoice</label>
            <input v-model="billingConfig.invoiceTitle" placeholder="Contoh: KWITANSI, STRUK PEMBAYARAN" class="w-full px-3 py-2 text-xs bg-white dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded-lg text-gray-700 dark:text-zinc-300 outline-none focus:border-primary" />
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-gray-700 dark:text-zinc-300 mb-1">Catatan Invoice</label>
            <p class="text-[10px] text-gray-400 dark:text-[#878787] mb-1">Muncul setelah rincian biaya</p>
            <textarea v-model="billingConfig.invoiceNote" rows="3" placeholder="Contoh: Jatuh tempo pembayaran tanggal 15 setiap bulan." class="w-full px-3 py-2 text-xs bg-white dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded-lg text-gray-700 dark:text-zinc-300 outline-none focus:border-primary resize-none"></textarea>
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-gray-700 dark:text-zinc-300 mb-1">Footer Invoice</label>
            <p class="text-[10px] text-gray-400 dark:text-[#878787] mb-1">Muncul di paling bawah invoice</p>
            <textarea v-model="billingConfig.invoiceFooter" rows="3" placeholder="Contoh: Terima kasih atas kepercayaan Anda." class="w-full px-3 py-2 text-xs bg-white dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded-lg text-gray-700 dark:text-zinc-300 outline-none focus:border-primary resize-none"></textarea>
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-gray-700 dark:text-zinc-300 mb-1">Pesan Pembayaran Berhasil</label>
            <p class="text-[10px] text-gray-400 dark:text-[#878787] mb-1">Muncul saat pelanggan sudah bayar</p>
            <textarea v-model="billingConfig.successMessage" rows="2" placeholder="Contoh: Terima kasih! Layanan internet Anda telah aktif kembali." class="w-full px-3 py-2 text-xs bg-white dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded-lg text-gray-700 dark:text-zinc-300 outline-none focus:border-primary resize-none"></textarea>
          </div>
          <WButton :loading="loadingSubmit" @click="submitConfig">
            <WikuIcon name="save" size="12" class="mr-1" /> Simpan Pengaturan
          </WButton>
        </div>
      </div>

      <!-- Right: Preview -->
      <div class="space-y-3">
        <div class="flex items-center gap-2">
          <WikuIcon name="eye" size="12" class="text-gray-400" />
          <span class="text-[11px] font-semibold text-gray-500 dark:text-[#878787] uppercase tracking-wider">Preview Struk</span>
        </div>
        <div class="bg-gray-50 dark:bg-white/5 rounded-lg p-4 border border-dashed border-gray-200 dark:border-[#333]">
          <div class="bg-white rounded-lg shadow-sm p-4 max-w-[280px] mx-auto font-mono text-[10px] leading-relaxed text-gray-700">
            <div class="text-center mb-3">
              <img v-if="companyLogo" :src="companyLogo" class="w-12 h-12 object-contain mx-auto mb-1" />
              <div class="font-bold text-[11px] text-black">{{ companyName }}</div>
              <div class="text-gray-500 text-[9px]">{{ companyAddress }}</div>
              <div class="text-[10px] mt-1.5 text-black uppercase tracking-wide">{{ billingConfig.invoiceTitle || "INVOICE" }}</div>
            </div>

            <div class="space-y-1 mb-2">
              <div v-if="fieldsConfig.showInvoiceId" class="flex justify-between"><span class="font-bold text-[9px] text-black">Invoice :</span><span class="font-bold text-[9px] text-black">INV-11035864080</span></div>
              <div v-if="fieldsConfig.showPaymentDate" class="flex justify-between"><span class="text-[8px] text-gray-500">Tgl Bayar :</span><span class="text-[8px] text-gray-500">07 Mei 2026 19:54</span></div>
              <div v-if="fieldsConfig.showBillingDate" class="flex justify-between"><span class="text-[8px] text-gray-500">Tgl Tagihan :</span><span class="text-[8px] text-gray-500">Tanggal 15 tiap bulan</span></div>
            </div>
            <div class="border-t border-gray-200 my-1.5"></div>

            <div class="space-y-1 mb-2 text-[9px]">
              <div v-if="fieldsConfig.showMemberName" class="flex justify-between"><span class="text-gray-500">Nama Pelanggan :</span><span class="text-right text-black">Budiman</span></div>
              <div v-if="fieldsConfig.showMemberId" class="flex justify-between"><span class="text-gray-500">ID Pelanggan :</span><span class="text-right text-black">5064063370</span></div>
              <div v-if="fieldsConfig.showAddress" class="flex justify-between"><span class="text-gray-500">Alamat :</span><span class="text-right text-black">Jakarta</span></div>
              <div v-if="fieldsConfig.showMemberWa" class="flex justify-between"><span class="text-gray-500">WhatsApp :</span><span class="text-right text-black">0858xxxxxx</span></div>
              <div v-if="fieldsConfig.showMemberEmail" class="flex justify-between"><span class="text-gray-500">Email :</span><span class="text-right text-black">pelanggan@mail.com</span></div>
              <div v-if="fieldsConfig.showMemberRegion" class="flex justify-between"><span class="text-gray-500">Wilayah :</span><span class="text-right text-black">Region A</span></div>
              <div v-if="fieldsConfig.showMemberOdp" class="flex justify-between"><span class="text-gray-500">Nama ODP :</span><span class="text-right text-black">ODP-IND01</span></div>
              <div v-if="fieldsConfig.showPaymentMethod" class="flex justify-between"><span class="text-gray-500">Metode Bayar :</span><span class="text-right text-black">TRANSFER</span></div>
              <div v-if="fieldsConfig.showApprovedBy" class="flex justify-between"><span class="text-gray-500">Petugas :</span><span class="text-right text-black">Admin</span></div>
              <div v-if="fieldsConfig.showPeriod" class="flex justify-between"><span class="text-gray-500">Periode Tagihan :</span><span class="text-right text-black">Mei 2026</span></div>
              <div v-if="fieldsConfig.showStatus" class="flex justify-between"><span class="text-gray-500">Status Pembayaran :</span><span class="text-right text-black">Berhasil</span></div>
            </div>
            <div class="border-t border-gray-200 my-1.5"></div>

            <div class="space-y-1 mb-2 text-[9px]">
              <div v-if="fieldsConfig.showBillingAmount" class="flex justify-between"><span>Tagihan Pokok :</span><span>Rp 50.000</span></div>
              <div v-if="fieldsConfig.showPackage" class="flex justify-between"><span>Paket :</span><span>Paket Premium 10Mbps</span></div>
              <div v-if="fieldsConfig.showDiscount" class="flex justify-between"><span>Diskon (Promo) :</span><span class="text-red-500">-Rp 5.000</span></div>
              <div v-if="fieldsConfig.showTax" class="flex justify-between"><span>PPN (11%) :</span><span>Rp 5.500</span></div>
              <div v-if="fieldsConfig.showServiceFee" class="flex justify-between"><span>Biaya Admin :</span><span>Rp 2.500</span></div>
              <div v-if="fieldsConfig.showUniqueCode" class="flex justify-between"><span>Kode Unik :</span><span>Rp 706</span></div>
              <div class="border-t border-gray-200 my-1"></div>
              <div class="flex justify-between font-bold text-[10px]"><span>Total :</span><span>Rp 58.706</span></div>
            </div>

            <div class="border-t border-dashed border-gray-300 my-3"></div>

            <div v-if="!billingConfig.invoiceNote && !billingConfig.invoiceFooter" class="text-center text-gray-400 text-[9px] mb-2">
              <div>----------- Layanan Pelanggan -----------</div>
              <div>Hubungi kami :</div>
              <div>Whatsapp : {{ companyWa }}</div>
            </div>
            <div v-if="billingConfig.invoiceNote" class="text-center text-[9px] text-gray-600 italic bg-amber-50/60 rounded p-2 mb-2 border border-amber-100">{{ billingConfig.invoiceNote }}</div>
            <div v-if="billingConfig.invoiceFooter" class="text-center text-[9px] text-gray-400 leading-normal">{{ billingConfig.invoiceFooter }}</div>
          </div>
        </div>

        <div class="bg-primary/5 p-3 rounded-lg border border-primary/20 flex gap-2.5">
          <WikuIcon name="info" size="13" class="text-primary shrink-0 mt-0.5" />
          <div class="text-[11px] text-primary leading-relaxed">
            Pengaturan ini diterapkan pada semua cetakan invoice — baik dari halaman transaksi maupun struk yang dilihat pelanggan.
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
