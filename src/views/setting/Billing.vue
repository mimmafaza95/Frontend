<script setup>
import { ref, computed, onMounted } from "vue";
import { useToastStore } from "@/stores/toast";
import ApiService from "@/service/ApiService";
import WikuIcon from "@/components/WikuIcon.vue";
import WInput from "@/components/ui/WInput.vue";
import WSelect from "@/components/ui/WSelect.vue";
import WButton from "@/components/ui/WButton.vue";
import WRichTextEditor from "@/components/ui/WRichTextEditor.vue";
import ModalIsolir from "./component/ModalIsolir.vue";
import { useAuthStore } from "@/store/auth";

const auth = useAuthStore();
const toast = useToastStore();

const openIsolir = ref(false);
const loading = ref(true);
const saving = ref(false);

const devices = ref([]);
const smtps = ref([]);

const waTab = ref("billing");
const waTabs = [
  { key: "billing", label: "Tagihan", icon: "receipt" },
  { key: "dueDate", label: "Jatuh Tempo", icon: "clock" },
  { key: "isolir", label: "Isolir", icon: "shield-off" },
  { key: "success", label: "Sukses Bayar", icon: "check-circle" },
];

const defaultMessages = {
  billing: `Halo [nama_pelanggan],

Kami ingin mengingatkan bahwa tagihan internet Anda untuk bulan ini sudah tersedia. Berikut rincian tagihan Anda:

📅 Tanggal Tagihan: [tanggal_tagihan]
🆔 ID Pelanggan: [id_pelanggan]
💵 Jumlah Tagihan: [jumlah_tagihan]

Mohon lakukan pembayaran sebelum [expired_date] agar layanan internet Anda tetap aktif.

💳 Link Pembayaran: [payment_link]

Jika Anda telah melakukan pembayaran, abaikan pesan ini. Jika ada pertanyaan, hubungi kami di [contact].

Terima kasih 🙏`,
  dueDate: `Halo [nama_pelanggan],

Hari ini adalah batas akhir (jatuh tempo) pembayaran tagihan internet Anda.

📅 Jatuh Tempo: [expired_date]
🆔 ID Pelanggan: [id_pelanggan]
💵 Jumlah Tagihan: [jumlah_tagihan]

Segera lakukan pembayaran melalui: [payment_link]

Jika sudah membayar, abaikan pesan ini. Terima kasih 🙏`,
  isolir: `Halo [nama_pelanggan],

Layanan internet Anda telah diisolir sementara karena tagihan belum dibayar.

📅 Periode Tagihan: [tanggal_tagihan]
🆔 ID Pelanggan: [id_pelanggan]
💵 Jumlah Tagihan: [jumlah_tagihan]

Pembayaran dapat dilakukan melalui: [payment_link]

Terima kasih 🙏`,
  success: `Halo [nama_pelanggan],

Terima kasih, pembayaran tagihan internet Anda dengan Invoice [invoice_id] sebesar [total] telah kami terima. Layanan Anda tetap aktif.

Terima kasih telah berlangganan.`,
};

const form = ref({
  isActive: false,
  billingTime: "",
  autoSuspend: false,
  isWhatsapp: false,
  whatsappModuleId: null,
  messageWhatsapp: "",
  messageWhatsappDueDate: "",
  messageWhatsappIsolir: "",
  isWhatsappSuccess: false,
  messageWhatsappSuccess: "",
  isEmail: false,
  vendorSmtpId: null,
  messageEmail: "",
});

const deviceOptions = computed(() => devices.value.map((d) => ({ label: d.name || d.deviceName || `Device ${d.id}`, value: d.id })));
const smtpOptions = computed(() => smtps.value.map((s) => ({ label: s.name || s.username || `SMTP ${s.id}`, value: s.id })));

function extractError(payload) {
  if (Array.isArray(payload?.error) && payload.error.length) {
    return payload.error.map((e) => e.message).filter(Boolean).join(", ");
  }
  return payload?.message || "Terjadi kesalahan";
}

async function load() {
  loading.value = true;
  try {
    const [b, d, s] = await Promise.all([
      ApiService.query("isp/billing/list"),
      ApiService.query("isp/whatsapp/list"),
      ApiService.query("isp/smtp/list"),
    ]);
    if (d.data?.success) devices.value = d.data.data || [];
    if (s.data?.success) smtps.value = s.data.data || [];

    const data = b.data?.data;
    if (data) {
      form.value = {
        isActive: !!data.isActive,
        billingTime: data.billingTime || "",
        autoSuspend: !!data.autoSuspend,
        isWhatsapp: !!data.isWhatsapp,
        whatsappModuleId: data.whatsappModuleId ?? null,
        messageWhatsapp: data.messageWhatsapp || defaultMessages.billing,
        messageWhatsappDueDate: data.messageWhatsappDueDate || defaultMessages.dueDate,
        messageWhatsappIsolir: data.messageWhatsappIsolir || defaultMessages.isolir,
        isWhatsappSuccess: !!data.isWhatsappSuccess,
        messageWhatsappSuccess: data.messageWhatsappSuccess || defaultMessages.success,
        isEmail: !!data.isEmail,
        vendorSmtpId: data.vendorSmtpId ?? null,
        messageEmail: data.messageEmail || "",
      };
    } else {
      form.value.whatsappModuleId = devices.value[0]?.id ?? null;
      form.value.vendorSmtpId = smtps.value[0]?.id ?? null;
    }
  } catch (error) {
    toast.error("Gagal", extractError(error?.response?.data));
  } finally {
    loading.value = false;
  }
}

async function save() {
  if (form.value.isActive && !form.value.billingTime) {
    return toast.warn("Peringatan", "Jam penagihan wajib diisi");
  }
  if (form.value.isWhatsapp && !form.value.whatsappModuleId) {
    return toast.warn("Peringatan", "Pilih device WhatsApp terlebih dahulu");
  }
  if (form.value.isEmail && (!form.value.vendorSmtpId || !form.value.messageEmail)) {
    return toast.warn("Peringatan", "Lengkapi pengaturan email (SMTP & isi pesan)");
  }

  saving.value = true;
  try {
    const payload = {
      ...form.value,
      messageEmail: form.value.isEmail ? form.value.messageEmail : null,
      vendorSmtpId: form.value.isEmail ? form.value.vendorSmtpId : null,
      whatsappModuleId: form.value.isWhatsapp ? form.value.whatsappModuleId : null,
    };
    const res = await ApiService.post("isp/billing/update", payload);
    if (res.data.success) {
      toast.success("Berhasil", res.data.message || "Konfigurasi penagihan disimpan");
    } else {
      toast.error("Gagal", extractError(res.data), 5000);
    }
  } catch (error) {
    toast.error("Gagal", extractError(error?.response?.data), 5000);
  } finally {
    saving.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div class="p-4 space-y-4">
      <div class="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 class="text-lg font-bold text-gray-900 dark:text-white">Konfigurasi Penagihan</h1>
          <p class="text-xs text-gray-500 dark:text-[#8e8e8e] mt-0.5">Atur jadwal tagihan, isolir otomatis, dan notifikasi.</p>
        </div>
        <WButton v-if="form.isActive" :loading="saving" :disabled="loading" @click="save">Simpan Konfigurasi</WButton>
      </div>

      <div v-if="loading" class="flex justify-center py-16">
        <WikuIcon name="loader-2" size="24" class="text-primary animate-spin" />
      </div>

      <template v-else>
        <!-- Tutorial Isolir -->
        <div class="bg-white dark:bg-[#151515] rounded-xl border border-gray-100 dark:border-slate-800 flex items-center justify-between gap-3 p-4">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-9 h-9 rounded-lg bg-slate-100 dark:bg-[#222] flex items-center justify-center flex-shrink-0">
              <WikuIcon name="book-open" size="18" class="text-slate-600 dark:text-slate-300" />
            </div>
            <div class="min-w-0">
              <h3 class="text-sm font-semibold text-gray-900 dark:text-white">Tutorial Isolir</h3>
              <p class="text-[11px] text-gray-500 dark:text-[#8e8e8e]">Panduan konfigurasi MikroTik untuk isolir pelanggan.</p>
            </div>
          </div>
          <WButton @click="openIsolir = true">Buka Tutorial</WButton>
        </div>

        <!-- Status -->
        <div class="bg-white dark:bg-[#151515] rounded-xl border border-gray-100 dark:border-slate-800">
        <div class="flex items-center justify-between gap-3 p-4">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
              <WikuIcon name="receipt" size="18" class="text-primary" />
            </div>
            <div class="min-w-0">
              <h3 class="text-sm font-semibold text-gray-900 dark:text-white">Aktifkan Penagihan Otomatis</h3>
              <p class="text-[11px] text-gray-500 dark:text-[#8e8e8e]">Invoice dibuat & dikirim otomatis sesuai jadwal.</p>
            </div>
          </div>
          <label class="relative inline-flex items-center cursor-pointer flex-shrink-0">
            <input type="checkbox" v-model="form.isActive" class="sr-only peer" />
            <div class="w-9 h-5 bg-gray-200 dark:bg-gray-700 rounded-full peer-checked:bg-primary after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-full"></div>
          </label>
        </div>
      </div>

      <template v-if="form.isActive">
        <!-- Penagihan & Isolir -->
        <div class="bg-white dark:bg-[#151515] rounded-xl border border-gray-100 dark:border-slate-800">
          <div class="flex items-center gap-3 p-4 border-b border-gray-100 dark:border-slate-800">
            <div class="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-500/10 flex items-center justify-center flex-shrink-0">
              <WikuIcon name="calendar-clock" size="18" class="text-indigo-600" />
            </div>
            <div class="min-w-0">
              <h3 class="text-sm font-semibold text-gray-900 dark:text-white">Penagihan & Isolir</h3>
              <p class="text-[11px] text-gray-500 dark:text-[#8e8e8e]">Jam proses penagihan dan isolir otomatis. Jadwal tagihan/jatuh tempo/isolir mengikuti masing-masing pelanggan.</p>
            </div>
          </div>
          <div class="p-4 grid grid-cols-1 lg:grid-cols-2 gap-4 items-center">
            <div class="space-y-1.5 max-w-xs">
              <label class="block text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">Jam Penagihan</label>
              <WInput v-model="form.billingTime" type="time" fluid placeholder="12:30" />
            </div>
            <div class="flex items-center justify-between gap-3 lg:justify-end lg:gap-6">
              <div class="min-w-0">
                <h4 class="text-sm font-semibold text-gray-900 dark:text-white">Isolir Otomatis</h4>
                <p class="text-[11px] text-gray-500 dark:text-[#8e8e8e]">Isolir pelanggan otomatis setelah lewat jatuh tempo.</p>
              </div>
              <label class="relative inline-flex items-center cursor-pointer flex-shrink-0">
                <input type="checkbox" v-model="form.autoSuspend" class="sr-only peer" />
                <div class="w-9 h-5 bg-gray-200 dark:bg-gray-700 rounded-full peer-checked:bg-primary after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-full"></div>
              </label>
            </div>
          </div>
        </div>

        <!-- Dokumentasi Variabel -->
        <div class="bg-white dark:bg-[#151515] rounded-xl border border-gray-100 dark:border-slate-800">
          <div class="flex items-center gap-3 p-4 border-b border-gray-100 dark:border-slate-800">
            <div class="w-9 h-9 rounded-lg bg-slate-100 dark:bg-[#222] flex items-center justify-center flex-shrink-0">
              <WikuIcon name="book-open" size="18" class="text-slate-600 dark:text-slate-300" />
            </div>
            <div class="min-w-0">
              <h3 class="text-sm font-semibold text-gray-900 dark:text-white">Dokumentasi Variabel</h3>
              <p class="text-[11px] text-gray-500 dark:text-[#8e8e8e]">Variabel dinamis untuk pesan notifikasi.</p>
            </div>
          </div>
          <div class="p-4">
            <div class="bg-gray-50 dark:bg-[#1a1a1a] border border-gray-200 dark:border-[#333] rounded-lg p-3 overflow-x-auto">
              <code class="text-xs text-gray-700 dark:text-gray-300 whitespace-normal">
                [nama_pelanggan], [id_pelanggan], [wilayah], [odp], [paket], [harga_paket], [company_email], [company_whatsapp], [company_name], [ppn], [jatuh_tempo], [tanggal_tagihan], [jumlah_tagihan], [contact], [payment_link], [total]
              </code>
            </div>
            <p class="text-[11px] text-gray-400 dark:text-[#8e8e8e] mt-2">
              Text berisi <code class="bg-gray-100 dark:bg-[#222] px-1 rounded">[variable]</code> jangan diubah karena untuk data dinamis.
            </p>
          </div>
        </div>

        <!-- WhatsApp -->
        <div class="bg-white dark:bg-[#151515] rounded-xl border border-gray-100 dark:border-slate-800">
          <div class="flex items-center justify-between gap-3 p-4 border-b border-gray-100 dark:border-slate-800">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
                <WikuIcon name="message-circle" size="18" class="text-emerald-600" />
              </div>
              <div class="min-w-0">
                <h3 class="text-sm font-semibold text-gray-900 dark:text-white">Notifikasi WhatsApp</h3>
                <p class="text-[11px] text-gray-500 dark:text-[#8e8e8e]">Kirim pesan tagihan via WhatsApp.</p>
              </div>
            </div>
            <label class="relative inline-flex items-center cursor-pointer flex-shrink-0">
              <input type="checkbox" v-model="form.isWhatsapp" class="sr-only peer" />
              <div class="w-9 h-5 bg-gray-200 dark:bg-gray-700 rounded-full peer-checked:bg-primary after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-full"></div>
            </label>
          </div>
          <div v-if="form.isWhatsapp" class="p-4 space-y-4">
            <div class="space-y-1.5 max-w-sm">
              <label class="block text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">Device WhatsApp</label>
              <WSelect v-model="form.whatsappModuleId" :options="deviceOptions" placeholder="Pilih device" />
              <p v-if="!deviceOptions.length" class="text-[11px] text-amber-600">Belum ada device WhatsApp. Tambahkan di Master → Whatsapp Device.</p>
            </div>

            <div class="space-y-3">
              <div class="flex items-center gap-0.5 border-b border-gray-200 dark:border-[#262626] overflow-x-auto">
                <button
                  v-for="t in waTabs"
                  :key="t.key"
                  type="button"
                  class="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer border-0 bg-transparent"
                  :class="waTab === t.key ? 'text-primary border-b-2 border-primary' : 'text-gray-500 dark:text-[#878787] hover:text-gray-700 dark:hover:text-zinc-300'"
                  @click="waTab = t.key"
                >
                  <WikuIcon :name="t.icon" size="12" /> {{ t.label }}
                </button>
              </div>

              <div v-show="waTab === 'billing'" class="space-y-1.5">
                <label class="block text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">Pesan Tagihan</label>
                <textarea v-model="form.messageWhatsapp" rows="8" class="w-full rounded-md bg-white dark:bg-[#222] border border-gray-200 dark:border-[#333] text-gray-900 dark:text-gray-200 px-2 py-1.5 text-[11px] outline-none focus:border-primary resize-y"></textarea>
              </div>
              <div v-show="waTab === 'dueDate'" class="space-y-1.5">
                <label class="block text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">Pesan Jatuh Tempo</label>
                <textarea v-model="form.messageWhatsappDueDate" rows="8" class="w-full rounded-md bg-white dark:bg-[#222] border border-gray-200 dark:border-[#333] text-gray-900 dark:text-gray-200 px-2 py-1.5 text-[11px] outline-none focus:border-primary resize-y"></textarea>
              </div>
              <div v-show="waTab === 'isolir'" class="space-y-1.5">
                <label class="block text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">Pesan Isolir</label>
                <textarea v-model="form.messageWhatsappIsolir" rows="8" class="w-full rounded-md bg-white dark:bg-[#222] border border-gray-200 dark:border-[#333] text-gray-900 dark:text-gray-200 px-2 py-1.5 text-[11px] outline-none focus:border-primary resize-y"></textarea>
              </div>
              <div v-show="waTab === 'success'" class="space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                  <label class="block text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">Pesan Sukses Bayar</label>
                  <label class="relative inline-flex items-center cursor-pointer">
                    <input type="checkbox" v-model="form.isWhatsappSuccess" class="sr-only peer" />
                    <div class="w-8 h-4 bg-gray-200 dark:bg-gray-700 rounded-full peer-checked:bg-primary after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:after:translate-x-full"></div>
                  </label>
                </div>
                <textarea v-model="form.messageWhatsappSuccess" rows="8" :disabled="!form.isWhatsappSuccess" class="w-full rounded-md bg-white dark:bg-[#222] border border-gray-200 dark:border-[#333] text-gray-900 dark:text-gray-200 px-2 py-1.5 text-[11px] outline-none focus:border-primary resize-y disabled:opacity-50"></textarea>
              </div>
            </div>

            <p class="text-[11px] text-gray-400 dark:text-[#8e8e8e]">
              Variabel tersedia: [nama_pelanggan], [id_pelanggan], [jumlah_tagihan], [total], [tanggal_tagihan], [expired_date], [payment_link], [invoice_id], [contact], [company_name]
            </p>
          </div>
        </div>

        <!-- Email -->
        <div class="bg-white dark:bg-[#151515] rounded-xl border border-gray-100 dark:border-slate-800">
          <div class="flex items-center justify-between gap-3 p-4 border-b border-gray-100 dark:border-slate-800">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-500/10 flex items-center justify-center flex-shrink-0">
                <WikuIcon name="mail" size="18" class="text-blue-600" />
              </div>
              <div class="min-w-0">
                <h3 class="text-sm font-semibold text-gray-900 dark:text-white">Notifikasi Email</h3>
                <p class="text-[11px] text-gray-500 dark:text-[#8e8e8e]">Kirim tagihan via email memakai SMTP.</p>
              </div>
            </div>
            <label class="relative inline-flex items-center cursor-pointer flex-shrink-0">
              <input type="checkbox" v-model="form.isEmail" class="sr-only peer" />
              <div class="w-9 h-5 bg-gray-200 dark:bg-gray-700 rounded-full peer-checked:bg-primary after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-full"></div>
            </label>
          </div>
          <div v-if="form.isEmail" class="p-4 space-y-4">
            <div class="space-y-1.5 max-w-sm">
              <label class="block text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">SMTP</label>
              <WSelect v-model="form.vendorSmtpId" :options="smtpOptions" placeholder="Pilih SMTP" />
              <p v-if="!smtpOptions.length" class="text-[11px] text-amber-600">Belum ada SMTP. Tambahkan di Master → SMTP.</p>
            </div>
            <div class="space-y-1.5">
              <label class="block text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">Isi Pesan Email</label>
              <WRichTextEditor
                v-model="form.messageEmail"
                placeholder="Tulis isi pesan email..."
                min-height="220px"
                :variables="['nama_pelanggan', 'id_pelanggan', 'jumlah_tagihan', 'total', 'tanggal_tagihan', 'expired_date', 'payment_link', 'invoice_id', 'contact', 'company_name']"
              />
            </div>
          </div>
        </div>
      </template>

      <div v-else class="rounded-xl border border-dashed border-gray-200 dark:border-slate-800 py-16 text-center">
        <WikuIcon name="receipt" size="26" class="text-gray-300 mb-2 block mx-auto" />
        <p class="text-xs text-gray-400">Aktifkan penagihan otomatis untuk mulai mengatur jadwal & notifikasi.</p>
      </div>
    </template>

    <ModalIsolir v-model:openIsolir="openIsolir" :vendor-code="auth.user?.vendorCode || ''" />
  </div>
</template>
