<script setup>
import { ref, reactive, computed, onMounted } from "vue";
import ApiService from "@/service/ApiService";
import WikuIcon from "@/components/WikuIcon.vue";
import { useToastStore } from "@/stores/toast";
import { useAuthStore } from "@/store/auth";
import { useMikrotikStore } from "@/store/modules/mikrotik";

const props = defineProps({
  scope: { type: String, default: "customer" },
});

const toast = useToastStore();
const auth = useAuthStore();
const mikrotikStore = useMikrotikStore();

const loading = ref(false);
const saving = ref(false);
const enableSetting = ref(false);
const showAddFieldDialog = ref(false);
const pkgOpen = ref(false);
const techOpen = ref(false);

const mikrotikList = computed(() => mikrotikStore.list || []);
const memberTypePerServer = reactive({});
const memberTypeOptions = [
  { label: "Hotspot", value: "hotspot" },
  { label: "PPPoE", value: "ppoe" },
  { label: "IP Static", value: "static" },
];

const fieldIcon = {
  name: "user", whatsappNo: "phone", email: "mail", address: "map-pin",
  vendorPackage: "box", vendorRegion: "map", notes: "message-square",
  installationDate: "calendar", nik: "id-card", salesId: "briefcase",
  housePhoto: "image", documents: "file", coordinates: "map-pin",
};

const availableFields = [
  { key: "name", label: "Nama Lengkap", category: "Biodata" },
  { key: "whatsappNo", label: "No. WhatsApp", category: "Biodata" },
  { key: "email", label: "Email", category: "Biodata" },
  { key: "address", label: "Alamat Lengkap", category: "Biodata" },
  { key: "vendorPackage", label: "Paket Internet", category: "Layanan" },
  { key: "vendorRegion", label: "Wilayah", category: "Layanan" },
  { key: "notes", label: "Catatan", category: "Lainnya" },
  { key: "installationDate", label: "Tanggal Install", category: "Lainnya" },
  { key: "nik", label: "NIK / KTP", category: "Dokumen" },
  { key: "salesId", label: "Sales", category: "Biodata" },
  { key: "housePhoto", label: "Foto Rumah", category: "Dokumen" },
  { key: "documents", label: "Dokumen Lainnya", category: "Dokumen" },
  { key: "coordinates", label: "Koordinat Lokasi Rumah", category: "Lokasi" },
];

const MANDATORY = ["name", "whatsappNo", "email", "address"];

const formConfig = reactive({
  fields: {
    name: { enabled: true, required: true, label: "Nama Lengkap" },
    whatsappNo: { enabled: true, required: true, label: "No. WhatsApp" },
    email: { enabled: true, required: true, label: "Email" },
    address: { enabled: true, required: true, label: "Alamat Lengkap" },
    vendorPackage: { enabled: true, required: true, label: "Paket Internet" },
    vendorRegion: { enabled: true, required: false, label: "Wilayah" },
    notes: { enabled: true, required: false, label: "Catatan" },
    installationDate: { enabled: false, required: false, label: "Tanggal Install" },
  },
  settings: {
    showCompanyLogo: true,
    showCompanyBanner: true,
    notifyAdminWhatsapp: true,
    useRadius: false,
    whatsappDeviceId: "",
    assignedTechnicians: [],
    excludedPackages: [],
  },
});

const allPackages = ref([]);
const whatsappDevices = ref([]);
const technicians = ref([]);

const fieldList = computed(() => Object.entries(formConfig.fields).map(([key, value]) => ({ key, ...value })));
const availableFieldsToAdd = computed(() => availableFields.filter((f) => !Object.keys(formConfig.fields).includes(f.key)));

function addField(field) {
  if (formConfig.fields[field.key]) return;
  formConfig.fields[field.key] = { enabled: true, required: false, label: field.label };
}
function removeField(key) {
  if (MANDATORY.includes(key)) return;
  delete formConfig.fields[key];
}
function toggleId(arr, id) {
  const i = arr.indexOf(id);
  if (i > -1) arr.splice(i, 1); else arr.push(id);
}

function registerLink(mikrotik, memberType) {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const vendorCode = mikrotik?.vendorCode || mikrotik?.vendor?.vendorCode || auth.user?.vendorCode || "";
  const scopeQuery = props.scope === "mitra" ? "&scope=mitra" : "";
  return `${origin}/register/${vendorCode}?memberType=${memberType}${scopeQuery}`;
}
function copyLink(mikrotik, memberType) {
  navigator.clipboard.writeText(registerLink(mikrotik, memberType)).then(() => {
    toast.success("Berhasil", `Link ${props.scope === "mitra" ? "mitra" : memberType.toUpperCase()} disalin`, 3000);
  });
}
function openLink(mikrotik, memberType) {
  window.open(registerLink(mikrotik, memberType), "_blank");
}

async function fetchConfig() {
  loading.value = true;
  try {
    const res = await ApiService.get("isp/profile/register_form_config");
    if (res.data?.success) {
      const data = res.data.data || {};
      enableSetting.value = data.enabled === true || data.enabled === "true" || data.enabled === "1";
      if (data.fields) {
        Object.keys(formConfig.fields).forEach((key) => {
          if (!MANDATORY.includes(key) && !data.fields[key]) delete formConfig.fields[key];
        });
        Object.keys(data.fields).forEach((key) => {
          if (!formConfig.fields[key]) formConfig.fields[key] = { enabled: false, required: false, label: data.fields[key].label || key };
          formConfig.fields[key].enabled = Boolean(data.fields[key].enabled);
          formConfig.fields[key].required = Boolean(data.fields[key].required);
          formConfig.fields[key].label = data.fields[key].label || formConfig.fields[key].label;
        });
      }
      MANDATORY.forEach((key) => {
        if (formConfig.fields[key]) { formConfig.fields[key].enabled = true; formConfig.fields[key].required = true; }
      });
      if (data.settings) {
        formConfig.settings.showCompanyLogo = Boolean(data.settings.showCompanyLogo);
        formConfig.settings.showCompanyBanner = Boolean(data.settings.showCompanyBanner);
        formConfig.settings.notifyAdminWhatsapp = Boolean(data.settings.notifyAdminWhatsapp);
        formConfig.settings.useRadius = Boolean(data.settings.useRadius);
        formConfig.settings.whatsappDeviceId = data.settings.whatsappDeviceId || "";
        formConfig.settings.assignedTechnicians = Array.isArray(data.settings.assignedTechnicians) ? data.settings.assignedTechnicians : [];
        formConfig.settings.excludedPackages = Array.isArray(data.settings.excludedPackages) ? data.settings.excludedPackages : [];
      }
    }
  } catch {
    toast.error("Gagal", "Gagal mengambil konfigurasi", 3000);
  } finally {
    loading.value = false;
  }
}

async function fetchPackages() {
  try {
    const res = await ApiService.query("isp/package/list", { params: { pageSize: 100 } });
    if (res.data?.success) allPackages.value = res.data.data.rows || [];
  } catch {}
}
async function fetchWhatsappDevices() {
  try {
    const res = await ApiService.query("isp/whatsapp/list", { params: { pageSize: 100 } });
    if (res.data?.success) whatsappDevices.value = res.data.data || [];
  } catch {}
}
async function fetchTechnicians() {
  try {
    const res = await ApiService.query("isp/user/list", { params: { includeSelf: "true", reseller: "false" } });
    if (res.data?.success) technicians.value = res.data.data.rows || [];
  } catch {}
}

async function saveConfig() {
  saving.value = true;
  try {
    const res = await ApiService.put("isp/profile/register_form_config", {
      registerFormConfig: { enabled: enableSetting.value, fields: formConfig.fields, settings: formConfig.settings },
    }, { headers: { "Content-Type": "application/json" } });
    if (res.data?.success) toast.success("Berhasil", res.data.message || "Konfigurasi disimpan", 4000);
    else toast.error("Gagal", res.data?.message || "Gagal menyimpan", 4000);
  } catch (e) {
    toast.error("Gagal", e.response?.data?.message || "Terjadi kesalahan saat menyimpan", 4000);
  } finally {
    saving.value = false;
  }
}

onMounted(async () => {
  await Promise.all([mikrotikStore.fetchMikrotik(), fetchConfig(), fetchPackages(), fetchWhatsappDevices(), fetchTechnicians()]);
  mikrotikList.value.forEach((m) => {
    if (!memberTypePerServer[m.id]) memberTypePerServer[m.id] = "ppoe";
  });
});
</script>

<template>
  <div class="p-4">
    <div class="flex items-center justify-between mb-4">
      <div>
        <h3 class="text-base font-bold text-gray-900 dark:text-white">Pengaturan Form Pendaftaran</h3>
        <p class="text-xs text-gray-500 dark:text-[#8e8e8e]">Kelola form pendaftaran pelanggan baru</p>
      </div>
      <button @click="saveConfig" :disabled="saving" class="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-primary hover:bg-primary-dark disabled:opacity-50 rounded-lg cursor-pointer border-0">
        <WikuIcon name="save" size="12" /> {{ saving ? 'Menyimpan...' : 'Simpan' }}
      </button>
    </div>

    <div class="flex flex-col gap-4">
      <!-- Enable -->
      <div class="rounded-xl border border-gray-200 dark:border-[#2a2a2a] bg-white dark:bg-[#151515] p-4">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-full bg-indigo-100 dark:bg-indigo-500/10 flex items-center justify-center">
              <WikuIcon name="file-pen" size="18" class="text-indigo-600" />
            </div>
            <div>
              <h4 class="text-sm font-semibold text-gray-900 dark:text-white">Aktifkan Form Pendaftaran</h4>
              <p class="text-[11px] text-gray-500 dark:text-[#8e8e8e]">Izinkan {{ props.scope === 'mitra' ? 'mitra' : 'pelanggan' }} baru mendaftar melalui link</p>
            </div>
          </div>
          <button type="button" @click="enableSetting = !enableSetting" class="relative w-9 h-5 rounded-full transition-colors cursor-pointer border-0" :class="enableSetting ? 'bg-primary' : 'bg-gray-300 dark:bg-slate-600'">
            <span class="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all" :class="enableSetting ? 'left-[18px]' : 'left-0.5'" />
          </button>
        </div>

        <div v-if="enableSetting" class="mt-4 pt-4 border-t border-gray-100 dark:border-[#262626]">
          <label class="text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">Link Form Pendaftaran per Server</label>
          <p class="text-[11px] text-gray-500 dark:text-[#8e8e8e] mb-3">Bagikan link ini kepada calon {{ props.scope === 'mitra' ? 'mitra' : 'pelanggan' }} untuk pendaftaran online</p>
          <div class="flex flex-col gap-3">
            <div v-for="m in mikrotikList" :key="m.id" class="grid grid-cols-1 md:grid-cols-2 gap-3 p-3 rounded-lg bg-gray-50 dark:bg-[#1a1a1a] border border-gray-200 dark:border-[#262626]">
              <div>
                <div class="text-xs font-medium text-gray-800 dark:text-zinc-200">{{ m.name }}</div>
                <div class="text-[11px] text-gray-500 dark:text-[#8e8e8e]">{{ m.host }}</div>
              </div>
              <div class="flex items-center gap-2">
                <WSelect v-model="memberTypePerServer[m.id]" :options="memberTypeOptions" placeholder="Tipe" size="xs" class="w-28" />
                <input :value="registerLink(m, memberTypePerServer[m.id])" readonly class="flex-1 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-[11px] text-gray-500 outline-none" />
                <button @click="copyLink(m, memberTypePerServer[m.id])" class="p-1.5 rounded bg-gray-100 dark:bg-[#222] hover:bg-gray-200 dark:hover:bg-[#2a2a2a] cursor-pointer border-0" title="Salin">
                  <WikuIcon name="copy" size="12" />
                </button>
                <button @click="openLink(m, memberTypePerServer[m.id])" class="p-1.5 rounded bg-primary text-white hover:bg-primary-dark cursor-pointer border-0" title="Buka">
                  <WikuIcon name="external-link" size="12" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Field config -->
      <div v-if="enableSetting" class="rounded-xl border border-gray-200 dark:border-[#2a2a2a] bg-white dark:bg-[#151515] p-4">
        <div class="flex items-center justify-between mb-3">
          <span class="text-sm font-semibold text-gray-900 dark:text-white">Konfigurasi Field</span>
          <button v-if="availableFieldsToAdd.length" @click="showAddFieldDialog = true" class="flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-gray-600 dark:text-[#a3a3a3] bg-gray-100 dark:bg-[#222] rounded-lg hover:bg-gray-200 dark:hover:bg-[#2a2a2a] cursor-pointer border-0">
            <WikuIcon name="plus" size="11" /> Tambah Field
          </button>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full border-collapse min-w-[520px]">
            <thead>
              <tr class="bg-gray-50 dark:bg-[#151515]">
                <th class="text-left text-[10px] font-bold uppercase tracking-wide text-gray-400 px-3 py-2">Field</th>
                <th class="text-center text-[10px] font-bold uppercase tracking-wide text-gray-400 px-2 py-2">Aktif</th>
                <th class="text-center text-[10px] font-bold uppercase tracking-wide text-gray-400 px-2 py-2">Wajib</th>
                <th class="text-left text-[10px] font-bold uppercase tracking-wide text-gray-400 px-2 py-2">Label</th>
                <th class="px-2 py-2"></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="f in fieldList" :key="f.key" class="border-t border-gray-100 dark:border-[#262626]">
                <td class="px-3 py-2">
                  <div class="flex items-center gap-2 text-xs text-gray-700 dark:text-[#a3a3a3]">
                    <WikuIcon :name="fieldIcon[f.key] || 'circle'" size="13" class="text-gray-400" />
                    {{ f.label }}
                  </div>
                </td>
                <td class="px-2 py-2 text-center">
                  <input type="checkbox" v-model="formConfig.fields[f.key].enabled" :disabled="MANDATORY.includes(f.key)" class="w-3.5 h-3.5" />
                </td>
                <td class="px-2 py-2 text-center">
                  <input type="checkbox" v-model="formConfig.fields[f.key].required" :disabled="MANDATORY.includes(f.key) || !formConfig.fields[f.key].enabled" class="w-3.5 h-3.5" />
                </td>
                <td class="px-2 py-2">
                  <input v-model="formConfig.fields[f.key].label" :disabled="!formConfig.fields[f.key].enabled" class="w-32 rounded border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-[11px] outline-none focus:border-primary disabled:opacity-50" />
                </td>
                <td class="px-2 py-2 text-right">
                  <button v-if="!MANDATORY.includes(f.key)" @click="removeField(f.key)" class="p-1 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 cursor-pointer border-0 bg-transparent">
                    <WikuIcon name="trash-2" size="12" />
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Settings -->
      <div v-if="enableSetting" class="rounded-xl border border-gray-200 dark:border-[#2a2a2a] bg-white dark:bg-[#151515] p-4">
        <span class="text-sm font-semibold text-gray-900 dark:text-white">Pengaturan Form</span>
        <div class="mt-4 space-y-5">
          <!-- Visual -->
          <div>
            <div class="flex items-center gap-2 mb-2">
              <div class="w-1 h-4 bg-indigo-500 rounded-full"></div>
              <span class="text-xs font-bold text-gray-900 dark:text-white">Tampilan & Visual</span>
            </div>
            <label class="flex items-center gap-2 text-xs text-gray-600 dark:text-[#a3a3a3] cursor-pointer">
              <input type="checkbox" v-model="formConfig.settings.showCompanyLogo" class="w-3.5 h-3.5" /> Tampilkan Logo Perusahaan
            </label>
          </div>

          <div class="border-t border-gray-100 dark:border-[#262626]"></div>

          <!-- Filter paket -->
          <div>
            <div class="flex items-center gap-2 mb-2">
              <div class="w-1 h-4 bg-purple-500 rounded-full"></div>
              <span class="text-xs font-bold text-gray-900 dark:text-white">Filter Paket Internet</span>
            </div>
            <p class="text-[11px] text-gray-600 dark:text-[#a3a3a3] mb-2">Pilih paket yang dikecualikan (tidak ditampilkan) di form publik</p>
            <div class="relative">
              <button @click="pkgOpen = !pkgOpen" class="w-full flex items-center justify-between rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-left outline-none focus:border-primary cursor-pointer">
                <span :class="formConfig.settings.excludedPackages.length ? 'text-gray-700 dark:text-slate-300' : 'text-gray-400'">{{ formConfig.settings.excludedPackages.length ? formConfig.settings.excludedPackages.length + ' paket dipilih' : 'Tampilkan semua paket (default)' }}</span>
                <WikuIcon name="chevron-down" size="12" class="text-gray-400" />
              </button>
              <div v-if="pkgOpen" @click="pkgOpen = false" class="fixed inset-0 z-10" />
              <div v-if="pkgOpen" class="absolute left-0 right-0 top-full mt-1 z-20 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg shadow-lg p-2 max-h-56 overflow-y-auto">
                <label v-for="p in allPackages" :key="p.id" class="flex items-center gap-2 px-2 py-1 text-xs cursor-pointer hover:bg-gray-50 dark:hover:bg-slate-700 rounded">
                  <input type="checkbox" :checked="formConfig.settings.excludedPackages.includes(p.id)" @change="toggleId(formConfig.settings.excludedPackages, p.id)" class="w-3.5 h-3.5" />
                  <span class="text-gray-700 dark:text-slate-300">{{ p.name }}</span>
                </label>
              </div>
            </div>
          </div>

          <div class="border-t border-gray-100 dark:border-[#262626]"></div>

          <!-- Akun -->
          <div>
            <div class="flex items-center gap-2 mb-2">
              <div class="w-1 h-4 bg-blue-500 rounded-full"></div>
              <span class="text-xs font-bold text-gray-900 dark:text-white">Konfigurasi Akun</span>
            </div>
            <label class="flex items-center gap-2 text-xs text-gray-600 dark:text-[#a3a3a3] cursor-pointer">
              <input type="checkbox" v-model="formConfig.settings.useRadius" class="w-3.5 h-3.5" /> Gunakan User Radius
            </label>
          </div>

          <div class="border-t border-gray-100 dark:border-[#262626]"></div>

          <!-- Notifikasi -->
          <div>
            <div class="flex items-center gap-2 mb-2">
              <div class="w-1 h-4 bg-green-500 rounded-full"></div>
              <span class="text-xs font-bold text-gray-900 dark:text-white">Notifikasi & Penugasan Otomatis</span>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div class="space-y-3">
                <label class="flex items-center gap-2 text-xs text-gray-600 dark:text-[#a3a3a3] cursor-pointer">
                  <input type="checkbox" v-model="formConfig.settings.notifyAdminWhatsapp" class="w-3.5 h-3.5" /> Kirim notifikasi pendaftaran via WhatsApp
                </label>
                <div v-if="formConfig.settings.notifyAdminWhatsapp" class="space-y-1">
                  <label class="text-[11px] font-medium text-gray-600 dark:text-[#a3a3a3]">Pilih Device WhatsApp Untuk Notifikasi</label>
                  <WSelect v-model="formConfig.settings.whatsappDeviceId" :options="whatsappDevices" option-label="name" option-value="id" placeholder="Gunakan device default" clearable class="w-full" />
                </div>
              </div>
              <div class="space-y-1">
                <label class="text-[11px] font-medium text-gray-600 dark:text-[#a3a3a3]">Teknisi Yang Ditugaskan Otomatis</label>
                <div class="relative">
                  <button @click="techOpen = !techOpen" class="w-full flex items-center justify-between rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-left outline-none focus:border-primary cursor-pointer">
                    <span :class="formConfig.settings.assignedTechnicians.length ? 'text-gray-700 dark:text-slate-300' : 'text-gray-400'">{{ formConfig.settings.assignedTechnicians.length ? formConfig.settings.assignedTechnicians.length + ' teknisi dipilih' : 'Pilih teknisi...' }}</span>
                    <WikuIcon name="chevron-down" size="12" class="text-gray-400" />
                  </button>
                  <div v-if="techOpen" @click="techOpen = false" class="fixed inset-0 z-10" />
                  <div v-if="techOpen" class="absolute left-0 right-0 top-full mt-1 z-20 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg shadow-lg p-2 max-h-56 overflow-y-auto">
                    <label v-for="t in technicians" :key="t.id" class="flex items-center gap-2 px-2 py-1 text-xs cursor-pointer hover:bg-gray-50 dark:hover:bg-slate-700 rounded">
                      <input type="checkbox" :checked="formConfig.settings.assignedTechnicians.includes(t.id)" @change="toggleId(formConfig.settings.assignedTechnicians, t.id)" class="w-3.5 h-3.5" />
                      <span class="text-gray-700 dark:text-slate-300">{{ t.name }}</span>
                    </label>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Add field modal -->
    <Teleport to="body">
      <div v-if="showAddFieldDialog" class="fixed inset-0 z-[9995] flex items-center justify-center p-4">
        <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" />
        <div class="relative bg-white dark:bg-slate-900 rounded-xl shadow-xl w-full max-w-sm">
          <div class="px-4 py-3 border-b border-gray-100 dark:border-slate-800 text-sm font-bold text-gray-900 dark:text-white">Tambah Field</div>
          <div class="p-3 max-h-80 overflow-y-auto space-y-2">
            <button v-for="f in availableFieldsToAdd" :key="f.key" @click="addField(f)" class="w-full flex items-center gap-3 p-2.5 rounded-lg border border-gray-200 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-800 cursor-pointer text-left">
              <WikuIcon :name="fieldIcon[f.key] || 'circle'" size="14" class="text-indigo-600" />
              <div>
                <div class="text-xs font-medium text-gray-800 dark:text-zinc-200">{{ f.label }}</div>
                <div class="text-[10px] text-gray-500">{{ f.category }}</div>
              </div>
            </button>
            <p v-if="!availableFieldsToAdd.length" class="text-center text-xs text-gray-400 py-4">Semua field sudah ditambahkan</p>
          </div>
          <div class="flex justify-end px-4 py-3 border-t border-gray-100 dark:border-slate-800">
            <button @click="showAddFieldDialog = false" class="px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer border-0 bg-transparent">Tutup</button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
