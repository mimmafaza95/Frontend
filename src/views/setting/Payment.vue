<script setup>
import { ref, computed, onMounted } from "vue";
import { useAuthStore } from "@/store/auth";
import { useToastStore } from "@/stores/toast";
import ApiService from "@/service/ApiService";
import WikuIcon from "@/components/WikuIcon.vue";
import WButton from "@/components/ui/WButton.vue";
import WInput from "@/components/ui/WInput.vue";
import WDialog from "@/components/ui/WDialog.vue";

const auth = useAuthStore();
const toast = useToastStore();

const isIsp = computed(() => auth.isIsp);

const loading = ref(true);
const savingCredential = ref(false);
const savingFee = ref(false);
const savingMethods = ref(false);
const savingBank = ref(false);
const loadingChannels = ref(false);

const apiKey = ref("");
const privateKey = ref("");
const merchantCode = ref("");
const keySaved = ref(false);
const tripayReady = ref(false);

const feePolicy = ref("full");
const customerAdminFee = ref(0);

const selectedMethods = ref([]);
const channelGroups = ref({});
const channelError = ref("");
const showMethodsDialog = ref(false);

function findChannel(code) {
  for (const group of Object.values(channelGroups.value)) {
    const found = group.find((c) => c.code === code);
    if (found) return found;
  }
  return null;
}

const bank = ref({ bankName: "", accountNumber: "", accountName: "" });

const feeOptions = [
  { value: "full", label: "Dibebankan ke Pelanggan", desc: "Pelanggan menanggung seluruh biaya admin." },
  { value: "subsidi", label: "Subsidi Perusahaan", desc: "Perusahaan menanggung sebagian, sisanya dibayar pelanggan." },
  { value: "free", label: "Gratis Biaya Admin", desc: "Perusahaan menanggung seluruh biaya admin." },
];

function extractError(payload) {
  if (Array.isArray(payload?.error) && payload.error.length) {
    return payload.error.map((e) => e.message).filter(Boolean).join(", ");
  }
  return payload?.message || "Terjadi kesalahan";
}

async function loadSettings() {
  loading.value = true;
  try {
    const res = await ApiService.query("isp/payment_settings/get");
    if (res.data.success) {
      const d = res.data.data;
      keySaved.value = d.keySaved;
      tripayReady.value = d.tripayReady;
      merchantCode.value = d.merchantCode || "";
      feePolicy.value = d.feePolicy;
      customerAdminFee.value = d.customerAdminFee;
      selectedMethods.value = d.paymentMethodSelected || [];
      bank.value = {
        bankName: d.bankName === "-" ? "" : d.bankName,
        accountNumber: d.accountNumber === "-" ? "" : d.accountNumber,
        accountName: d.accountName === "-" ? "" : d.accountName,
      };
    }
  } catch (error) {
    toast.error("Gagal", extractError(error?.response?.data));
  } finally {
    loading.value = false;
  }
  await loadChannels();
}

async function loadChannels() {
  loadingChannels.value = true;
  channelError.value = "";
  try {
    const res = await ApiService.query("isp/payment_settings/channels");
    if (res.data.success) {
      channelGroups.value = res.data.data || {};
    } else {
      channelGroups.value = {};
      channelError.value = res.data.message || "Gagal memuat metode pembayaran.";
    }
  } catch (error) {
    channelGroups.value = {};
    channelError.value = extractError(error?.response?.data);
  } finally {
    loadingChannels.value = false;
  }
}

async function saveCredential() {
  if (!apiKey.value && !privateKey.value && !merchantCode.value) {
    return toast.warn("Peringatan", "Isi minimal salah satu kredensial Tripay");
  }
  savingCredential.value = true;
  try {
    const res = await ApiService.post("isp/payment_settings/update", {
      apiKey: apiKey.value || undefined,
      privateKey: privateKey.value || undefined,
      merchantCode: merchantCode.value || undefined,
    });
    if (res.data.success) {
      toast.success("Berhasil", "Kredensial disimpan. Memuat metode pembayaran...");
      apiKey.value = "";
      privateKey.value = "";
      await loadSettings();
    } else {
      toast.error("Gagal", extractError(res.data));
    }
  } catch (error) {
    toast.error("Gagal", extractError(error?.response?.data));
  } finally {
    savingCredential.value = false;
  }
}

async function saveFee() {
  savingFee.value = true;
  try {
    const res = await ApiService.post("isp/payment_settings/update", {
      feePolicy: feePolicy.value,
      customerAdminFee: customerAdminFee.value,
    });
    if (res.data.success) toast.success("Berhasil", "Kebijakan biaya admin disimpan");
    else toast.error("Gagal", extractError(res.data));
  } catch (error) {
    toast.error("Gagal", extractError(error?.response?.data));
  } finally {
    savingFee.value = false;
  }
}

function toggleMethod(code) {
  const idx = selectedMethods.value.indexOf(code);
  if (idx > -1) selectedMethods.value.splice(idx, 1);
  else selectedMethods.value.push(code);
}

function selectAllMethods() {
  const all = [];
  Object.values(channelGroups.value).forEach((group) => group.forEach((m) => all.push(m.code)));
  selectedMethods.value = all;
}

async function saveMethods() {
  savingMethods.value = true;
  try {
    const res = await ApiService.post("isp/payment_settings/update", {
      paymentMethodSelected: selectedMethods.value,
    });
    if (res.data.success) {
      toast.success("Berhasil", "Metode pembayaran aktif disimpan");
      showMethodsDialog.value = false;
    } else {
      toast.error("Gagal", extractError(res.data));
    }
  } catch (error) {
    toast.error("Gagal", extractError(error?.response?.data));
  } finally {
    savingMethods.value = false;
  }
}

async function saveBank() {
  savingBank.value = true;
  try {
    const res = await ApiService.post("isp/payment_settings/bank", bank.value);
    if (res.data.success) toast.success("Berhasil", res.data.message);
    else toast.error("Gagal", extractError(res.data));
  } catch (error) {
    toast.error("Gagal", extractError(error?.response?.data));
  } finally {
    savingBank.value = false;
  }
}

onMounted(loadSettings);
</script>

<template>
  <div class="p-4 space-y-4">
    <div>
      <h1 class="text-lg font-bold text-gray-900 dark:text-white">Pembayaran</h1>
      <p class="text-xs text-gray-500 dark:text-[#8e8e8e] mt-0.5">Kelola payment gateway, biaya admin, dan rekening penarikan.</p>
    </div>

    <div v-if="loading" class="flex justify-center py-16">
      <WikuIcon name="loader-2" size="24" class="text-primary animate-spin" />
    </div>

    <template v-else>
      <!-- Payment Gateway (Tripay) -->
      <div class="bg-white dark:bg-[#151515] rounded-xl border border-gray-100 dark:border-slate-800">
        <div class="flex items-center gap-3 p-4 border-b border-gray-100 dark:border-slate-800">
          <div class="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
            <WikuIcon name="credit-card" size="18" class="text-primary" />
          </div>
          <div class="flex-1 min-w-0">
            <h3 class="text-sm font-semibold text-gray-900 dark:text-white">Payment Gateway — Tripay</h3>
            <p class="text-[11px] text-gray-500 dark:text-[#8e8e8e]">
              {{ isIsp ? "Masukkan kredensial API Tripay milik ISP." : "Payment gateway dikelola oleh ISP." }}
            </p>
          </div>
          <span
            class="text-[10px] font-bold px-2 py-1 rounded-full"
            :class="tripayReady ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10' : 'bg-amber-50 text-amber-600 dark:bg-amber-500/10'"
          >
            {{ tripayReady ? "Aktif" : "Belum diatur" }}
          </span>
        </div>

        <div class="p-4 space-y-4">
          <template v-if="isIsp">
            <div class="grid sm:grid-cols-3 gap-4">
              <div class="space-y-1.5">
                <label class="block text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">API Key</label>
                <WInput v-model="apiKey" type="password" fluid :placeholder="keySaved ? 'Tersimpan — isi untuk mengganti' : 'Masukkan API Key Tripay'" />
              </div>
              <div class="space-y-1.5">
                <label class="block text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">Private Key</label>
                <WInput v-model="privateKey" type="password" fluid placeholder="Masukkan Private Key Tripay" />
              </div>
              <div class="space-y-1.5">
                <label class="block text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">Merchant Code</label>
                <WInput v-model="merchantCode" fluid placeholder="Contoh: T48527" />
              </div>
            </div>
            <p class="text-[11px] text-gray-400 dark:text-[#8e8e8e]">Kredensial API & Private Key disimpan terenkripsi. Kosongkan jika tidak ingin mengubah.</p>
            <WButton :loading="savingCredential" @click="saveCredential">Simpan Kredensial</WButton>
          </template>
          <p v-else class="text-xs text-gray-500 dark:text-[#8e8e8e]">
            Pembayaran pelanggan Anda diproses melalui payment gateway Tripay milik ISP. Anda hanya perlu memilih metode pembayaran yang aktif.
          </p>
        </div>
      </div>

      <!-- Biaya Admin -->
      <div class="bg-white dark:bg-[#151515] rounded-xl border border-gray-100 dark:border-slate-800">
        <div class="flex items-center gap-3 p-4 border-b border-gray-100 dark:border-slate-800">
          <div class="w-9 h-9 rounded-lg bg-amber-50 dark:bg-amber-500/10 flex items-center justify-center flex-shrink-0">
            <WikuIcon name="receipt" size="18" class="text-amber-600" />
          </div>
          <div class="min-w-0">
            <h3 class="text-sm font-semibold text-gray-900 dark:text-white">Biaya Admin</h3>
            <p class="text-[11px] text-gray-500 dark:text-[#8e8e8e]">Atur siapa yang menanggung biaya admin transaksi.</p>
          </div>
        </div>

        <div class="p-4 space-y-3">
          <label
            v-for="opt in feeOptions"
            :key="opt.value"
            class="flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors"
            :class="feePolicy === opt.value ? 'border-primary bg-primary/5' : 'border-gray-200 dark:border-[#333] hover:border-gray-300'"
          >
            <input type="radio" :value="opt.value" v-model="feePolicy" class="mt-0.5 accent-primary" />
            <div>
              <p class="text-xs font-semibold text-gray-800 dark:text-gray-200">{{ opt.label }}</p>
              <p class="text-[11px] text-gray-500 dark:text-[#8e8e8e]">{{ opt.desc }}</p>
            </div>
          </label>

          <div v-if="feePolicy === 'subsidi'" class="space-y-1.5 pl-1">
            <label class="block text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">Nominal dibayar pelanggan (Rp)</label>
            <WInput v-model="customerAdminFee" type="number" fluid placeholder="0" />
          </div>

          <div class="pt-1">
            <WButton :loading="savingFee" @click="saveFee">Simpan Biaya Admin</WButton>
          </div>
        </div>
      </div>

      <!-- Rekening Penarikan (mitra) -->
      <div v-if="!isIsp" class="bg-white dark:bg-[#151515] rounded-xl border border-gray-100 dark:border-slate-800">
        <div class="flex items-center gap-3 p-4 border-b border-gray-100 dark:border-slate-800">
          <div class="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
            <WikuIcon name="landmark" size="18" class="text-emerald-600" />
          </div>
          <div class="min-w-0">
            <h3 class="text-sm font-semibold text-gray-900 dark:text-white">Rekening Penarikan</h3>
            <p class="text-[11px] text-gray-500 dark:text-[#8e8e8e]">Rekening tujuan saat mengajukan penarikan ke ISP.</p>
          </div>
        </div>
        <div class="p-4 space-y-4">
          <div class="grid sm:grid-cols-3 gap-4">
            <div class="space-y-1.5">
              <label class="block text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">Nama Bank</label>
              <WInput v-model="bank.bankName" fluid placeholder="Contoh: BCA" />
            </div>
            <div class="space-y-1.5">
              <label class="block text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">Nomor Rekening</label>
              <WInput v-model="bank.accountNumber" fluid placeholder="1234567890" />
            </div>
            <div class="space-y-1.5">
              <label class="block text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">Nama Pemilik</label>
              <WInput v-model="bank.accountName" fluid placeholder="Nama sesuai rekening" />
            </div>
          </div>
          <WButton :loading="savingBank" @click="saveBank">Simpan Rekening</WButton>
        </div>
      </div>

      <!-- Metode Pembayaran Aktif -->
      <div class="bg-white dark:bg-[#151515] rounded-xl border border-gray-100 dark:border-slate-800">
        <div class="flex items-center justify-between gap-3 p-4 border-b border-gray-100 dark:border-slate-800">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-500/10 flex items-center justify-center flex-shrink-0">
              <WikuIcon name="list-checks" size="18" class="text-indigo-600" />
            </div>
            <div class="min-w-0">
              <h3 class="text-sm font-semibold text-gray-900 dark:text-white">Metode Pembayaran Aktif</h3>
              <p class="text-[11px] text-gray-500 dark:text-[#8e8e8e]">{{ selectedMethods.length }} metode dipilih.</p>
            </div>
          </div>
          <WButton v-if="Object.keys(channelGroups).length" @click="showMethodsDialog = true">Kelola Metode</WButton>
        </div>

        <div class="p-4">
          <div v-if="loadingChannels" class="flex justify-center py-8">
            <WikuIcon name="loader-2" size="20" class="text-primary animate-spin" />
          </div>
          <div v-else-if="!Object.keys(channelGroups).length" class="py-8 text-center">
            <WikuIcon name="inbox" size="24" class="text-gray-300 mb-2 block mx-auto" />
            <p class="text-xs text-gray-400">{{ channelError || (tripayReady ? "Gagal memuat metode dari Tripay." : "Kredensial Tripay belum diatur.") }}</p>
            <button v-if="tripayReady" class="text-[11px] font-medium text-primary hover:underline mt-2 bg-transparent border-none cursor-pointer" @click="loadChannels">Muat ulang</button>
          </div>
          <div v-else-if="selectedMethods.length" class="flex flex-wrap gap-2">
            <div
              v-for="code in selectedMethods"
              :key="code"
              :title="findChannel(code)?.name || code"
              class="w-12 h-12 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#222] flex items-center justify-center p-1.5"
            >
              <img v-if="findChannel(code)?.icon_url" :src="findChannel(code).icon_url" :alt="code" class="w-full h-full object-contain" />
              <span v-else class="text-[9px] font-bold text-gray-500">{{ code }}</span>
            </div>
          </div>
          <div v-else class="py-8 text-center">
            <WikuIcon name="inbox" size="24" class="text-gray-300 mb-2 block mx-auto" />
            <p class="text-xs text-gray-400">Belum ada metode pembayaran dipilih.</p>
            <button class="text-[11px] font-medium text-primary hover:underline mt-2 bg-transparent border-none cursor-pointer" @click="showMethodsDialog = true">Kelola Metode</button>
          </div>
        </div>
      </div>

      <!-- Dialog pilih metode -->
      <WDialog v-model:visible="showMethodsDialog" header="Kelola Metode Pembayaran" width="max-w-2xl">
        <div class="space-y-4">
          <div class="flex items-center justify-between">
            <p class="text-[11px] text-gray-500">{{ selectedMethods.length }} metode dipilih</p>
            <div class="flex items-center gap-3">
              <button class="text-[11px] font-medium text-primary hover:underline bg-transparent border-none cursor-pointer" @click="selectAllMethods">Pilih Semua</button>
              <button class="text-[11px] font-medium text-red-500 hover:underline bg-transparent border-none cursor-pointer" @click="selectedMethods = []">Hapus Semua</button>
            </div>
          </div>
          <div class="max-h-[55vh] overflow-y-auto space-y-4 pr-0.5">
            <div v-for="(methods, group) in channelGroups" :key="group">
              <p class="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-2">{{ group }}</p>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  v-for="m in methods"
                  :key="m.code"
                  type="button"
                  class="flex items-center gap-2.5 p-2.5 rounded-lg border text-left transition-colors cursor-pointer bg-transparent"
                  :class="selectedMethods.includes(m.code) ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-500/10' : 'border-gray-200 dark:border-[#333] hover:border-gray-300'"
                  @click="toggleMethod(m.code)"
                >
                  <img v-if="m.icon_url" :src="m.icon_url" :alt="m.name" class="w-8 h-8 object-contain flex-shrink-0" />
                  <div class="flex-1 min-w-0">
                    <p class="text-[11px] font-semibold text-gray-800 dark:text-gray-200 truncate">{{ m.name }}</p>
                    <p class="text-[10px] text-gray-400 truncate">{{ m.code }}</p>
                  </div>
                  <WikuIcon :name="selectedMethods.includes(m.code) ? 'check-circle' : 'circle'" size="15" :class="selectedMethods.includes(m.code) ? 'text-indigo-500' : 'text-gray-300'" class="flex-shrink-0" />
                </button>
              </div>
            </div>
          </div>
        </div>
        <template #footer>
          <div class="flex justify-end gap-2">
            <WButton variant="text" @click="showMethodsDialog = false">Batal</WButton>
            <WButton :loading="savingMethods" @click="saveMethods">Selesai</WButton>
          </div>
        </template>
      </WDialog>
    </template>
  </div>
</template>
