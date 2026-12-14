<script setup>
import { ref, computed, onMounted, watch } from "vue";
import ApiService from "@/service/ApiService";
import AppIcon from "@/components/AppIcon.vue";
import { useToastStore } from "@/stores/toast";
import { useCustomerMonitoringStore } from "@/store/modules/customerMonitoring";
import TableAlertConfig from "./components/TableAlertConfig.vue";
import AddRule from "./components/AddRule.vue";

const props = defineProps({
  scope: { type: String, default: "customer" },
});

const toast = useToastStore();
const monitoring = useCustomerMonitoringStore();

const devices = ref([]);
const smtpList = ref([]);
const loadingSave = ref(false);
const testingToast = ref(false);

const openModal = ref(false);
const detailData = ref({});
const refreshSignal = ref(0);

const config = computed(() => monitoring.config);

async function loadDevices() {
  try {
    const res = await ApiService.query("isp/whatsapp/list", { params: { pageSize: 100 } });
    devices.value = res.data?.success ? (res.data.data || []) : [];
  } catch { devices.value = []; }
}

async function loadSmtp() {
  try {
    const res = await ApiService.query("isp/smtp/get");
    smtpList.value = res.data?.success ? (res.data.data || []) : [];
  } catch { smtpList.value = []; }
}

async function save() {
  loadingSave.value = true;
  const res = await monitoring.updateConfig();
  loadingSave.value = false;
  if (res?.success) {
    toast.success("Berhasil", "Konfigurasi berhasil diperbarui", 3000);
  } else {
    toast.error("Gagal", res?.message || "Validasi gagal", 3000);
  }
}

async function testToast() {
  testingToast.value = true;
  try {
    const res = await ApiService.post("isp/monitoring/test_session_toast", {
      down: !!config.value.isToastDown,
      up: !!config.value.isToastUp,
    });
    if (res.data?.success) {
      toast.success("Berhasil", res.data.message || "Toast test terkirim", 3000);
    } else {
      toast.error("Gagal", res.data?.message || "Gagal mengirim toast test", 3000);
    }
  } catch (e) {
    toast.error("Gagal", e.response?.data?.message || "Gagal mengirim toast test", 3000);
  } finally {
    testingToast.value = false;
  }
}

function openCreate() {
  detailData.value = {};
  openModal.value = true;
}

function onEdit(rule) {
  detailData.value = rule;
  openModal.value = true;
}

function onSaved() {
  refreshSignal.value++;
}

watch(() => monitoring.config, (val) => {
  if (!val) return;
  if (!val.isEmail) val.vendorSmtpId = null;
  if (!val.isWhatsapp) val.whatsappModuleId = null;
}, { deep: true });

onMounted(async () => {
  await monitoring.getConfig(props.scope);
  loadDevices();
  loadSmtp();
});
</script>

<template>
  <div class="p-4">
    <AddRule v-model="openModal" :detail-data="detailData" @saved="onSaved" />

    <div class="flex flex-col gap-5">
      <!-- Header -->
      <div class="rounded-xl border border-gray-200 dark:border-[#2a2a2a] bg-white dark:bg-[#151515] p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <div class="flex items-center gap-3 mb-1">
            <h3 class="text-base font-bold text-gray-900 dark:text-white">Aturan & Notifikasi Monitoring</h3>
            <button type="button" @click="config.isActive = !config.isActive; save()" class="relative w-9 h-5 rounded-full transition-colors cursor-pointer border-0" :class="config.isActive ? 'bg-primary' : 'bg-gray-300 dark:bg-slate-600'">
              <span class="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all" :class="config.isActive ? 'left-[18px]' : 'left-0.5'" />
            </button>
          </div>
          <p class="text-xs text-gray-500 dark:text-[#8e8e8e]">Konfigurasi aturan monitoring otomatis dan saluran notifikasi untuk peristiwa pelanggan.</p>
        </div>
        <button v-if="config.isActive" @click="openCreate" class="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-primary hover:bg-primary-dark rounded-lg cursor-pointer border-0">
          <AppIcon name="plus" size="12" /> Buat Aturan Baru
        </button>
      </div>

      <!-- Active content -->
      <div v-if="config.isActive" class="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <!-- Channels -->
        <div class="lg:col-span-1 rounded-xl border border-gray-200 dark:border-[#2a2a2a] bg-white dark:bg-[#151515] p-4">
          <div class="flex items-center gap-2 mb-4">
            <AppIcon name="settings" size="16" class="text-primary" />
            <span class="text-sm font-semibold text-gray-900 dark:text-white">Konfigurasi Global</span>
          </div>

          <div class="flex flex-col gap-3">
            <!-- WhatsApp -->
            <div class="p-3 rounded-lg bg-gray-50 dark:bg-[#1a1a1a] border border-gray-100 dark:border-[#262626]">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-3">
                  <div class="w-9 h-9 rounded-full bg-green-100 dark:bg-green-500/10 text-green-600 flex items-center justify-center">
                    <AppIcon name="message-circle" size="16" />
                  </div>
                  <div>
                    <div class="text-xs font-semibold text-gray-900 dark:text-white">WhatsApp Gateway</div>
                    <p class="text-[10px] text-gray-500 dark:text-[#8e8e8e]">
                      {{ config.whatsapp_module?.status == 1 ? 'Terhubung' : 'Tidak Terhubung' }}: {{ config.whatsapp_module?.number || '-' }}
                    </p>
                  </div>
                </div>
                <button type="button" @click="config.isWhatsapp = !config.isWhatsapp" class="relative w-9 h-5 rounded-full transition-colors cursor-pointer border-0" :class="config.isWhatsapp ? 'bg-primary' : 'bg-gray-300 dark:bg-slate-600'">
                  <span class="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all" :class="config.isWhatsapp ? 'left-[18px]' : 'left-0.5'" />
                </button>
              </div>
            </div>

            <!-- Email -->
            <div class="p-3 rounded-lg bg-gray-50 dark:bg-[#1a1a1a] border border-gray-100 dark:border-[#262626]">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-3">
                  <div class="w-9 h-9 rounded-full bg-blue-100 dark:bg-blue-500/10 text-blue-600 flex items-center justify-center">
                    <AppIcon name="mail" size="16" />
                  </div>
                  <div>
                    <div class="text-xs font-semibold text-gray-900 dark:text-white">Email SMTP</div>
                    <p class="text-[10px] text-gray-500 dark:text-[#8e8e8e]">{{ config.vendor_smtp?.email || '-' }}</p>
                  </div>
                </div>
                <button type="button" @click="config.isEmail = !config.isEmail" class="relative w-9 h-5 rounded-full transition-colors cursor-pointer border-0" :class="config.isEmail ? 'bg-primary' : 'bg-gray-300 dark:bg-slate-600'">
                  <span class="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all" :class="config.isEmail ? 'left-[18px]' : 'left-0.5'" />
                </button>
              </div>
            </div>

            <!-- Selects -->
            <div v-if="config.isWhatsapp || config.isEmail" class="p-3 rounded-lg bg-gray-50 dark:bg-[#1a1a1a] border border-gray-100 dark:border-[#262626] space-y-3">
              <div v-if="config.isWhatsapp" class="space-y-0.5">
                <label class="text-[10px] font-bold text-gray-500 uppercase">WhatsApp Device</label>
                <WSelect v-model="config.whatsappModuleId" :options="devices" option-label="name" option-value="id" placeholder="Pilih Device" clearable class="w-full" />
              </div>
              <div v-if="config.isEmail" class="space-y-0.5">
                <label class="text-[10px] font-bold text-gray-500 uppercase">SMTP</label>
                <WSelect v-model="config.vendorSmtpId" :options="smtpList" :option-label="(s) => s.name || s.email" option-value="id" placeholder="Pilih SMTP" clearable class="w-full" />
              </div>
            </div>

            <!-- Notifikasi Down / Up (toast in-app) -->
            <div class="p-3 rounded-lg bg-gray-50 dark:bg-[#1a1a1a] border border-gray-100 dark:border-[#262626]">
              <div class="flex items-start justify-between gap-3">
                <div class="flex gap-3 min-w-0">
                  <div class="w-9 h-9 rounded-full bg-orange-100 dark:bg-orange-500/10 text-orange-600 flex items-center justify-center shrink-0">
                    <AppIcon name="bell" size="16" />
                  </div>
                  <div class="min-w-0">
                    <div class="text-xs font-semibold text-gray-900 dark:text-white">Notifikasi Down / Up</div>
                    <p class="text-[10px] text-gray-500 dark:text-[#8e8e8e]">
                      Toast otomatis di aplikasi saat pelanggan terhubung atau terputus. Event dalam 5 detik digabung agar tidak spam.
                    </p>
                    <div class="flex flex-wrap gap-x-4 gap-y-1.5 mt-2">
                      <label class="flex items-center gap-1.5 text-[11px] text-gray-700 dark:text-gray-300 cursor-pointer">
                        <input type="checkbox" v-model="config.isToastDown" class="w-3.5 h-3.5 rounded border-gray-300 dark:border-[#444] accent-primary cursor-pointer" />
                        Down (terputus)
                      </label>
                      <label class="flex items-center gap-1.5 text-[11px] text-gray-700 dark:text-gray-300 cursor-pointer">
                        <input type="checkbox" v-model="config.isToastUp" class="w-3.5 h-3.5 rounded border-gray-300 dark:border-[#444] accent-primary cursor-pointer" />
                        Up (terhubung)
                      </label>
                    </div>
                  </div>
                </div>
                <button @click="testToast" :disabled="testingToast" class="shrink-0 px-2.5 py-1 text-[11px] font-medium text-gray-600 dark:text-gray-300 bg-white dark:bg-[#222] border border-gray-200 dark:border-[#333] hover:bg-gray-100 dark:hover:bg-[#2a2a2a] disabled:opacity-50 rounded-lg cursor-pointer transition-colors">
                  {{ testingToast ? 'Mengirim...' : 'Test' }}
                </button>
              </div>
            </div>

            <button @click="save" :disabled="loadingSave" class="w-full py-1.5 text-xs font-medium text-white bg-primary hover:bg-primary-dark disabled:opacity-50 rounded-lg cursor-pointer border-0">
              {{ loadingSave ? 'Menyimpan...' : 'Simpan' }}
            </button>
          </div>
        </div>

        <!-- Rules table -->
        <TableAlertConfig :refresh-signal="refreshSignal" @edit="onEdit" />
      </div>

      <div v-else class="rounded-xl border border-gray-200 dark:border-[#2a2a2a] bg-white dark:bg-[#151515] p-10 text-center">
        <AppIcon name="frown" size="28" class="text-gray-300 dark:text-[#555] mb-2 mx-auto" />
        <p class="text-xs text-gray-400 dark:text-[#8e8e8e]">Konfigurasi belum diatur!</p>
      </div>
    </div>
  </div>
</template>
