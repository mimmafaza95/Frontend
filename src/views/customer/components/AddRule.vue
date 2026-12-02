<script setup>
import { ref, computed, watch } from "vue";
import ApiService from "@/service/ApiService";
import WikuIcon from "@/components/WikuIcon.vue";
import { useToastStore } from "@/stores/toast";
import { useCustomerMonitoringStore } from "@/store/modules/customerMonitoring";

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  detailData: { type: Object, default: () => ({}) },
});
const emit = defineEmits(["update:modelValue", "saved"]);

const toast = useToastStore();
const monitoring = useCustomerMonitoringStore();

const scopeOptions = [
  { label: "Semua Pelanggan (Global)", value: "global" },
  { label: "Pelanggan Tertentu", value: "member" },
];
const memberTypeOptions = [
  { label: "Semua", value: "all" },
  { label: "Hotspot", value: "hotspot" },
  { label: "PPPoE", value: "ppoe" },
  { label: "Static", value: "static" },
];
const severityOptions = [
  { label: "Kritis", value: "critical" },
  { label: "Peringatan", value: "warning" },
  { label: "Informasi", value: "info" },
  { label: "Rendah", value: "low" },
];
const metricOptions = [
  { label: "RX (Download)", value: "rx" },
  { label: "TX (Upload)", value: "tx" },
  { label: "Total Traffic", value: "total" },
  { label: "Status Koneksi", value: "status" },
];
const operatorOptions = [
  { label: ">=", value: ">=" },
  { label: ">", value: ">" },
  { label: "<=", value: "<=" },
  { label: "<", value: "<" },
  { label: "=", value: "=" },
];
const unitOptions = [
  { label: "KB", value: "KB" },
  { label: "MB", value: "MB" },
  { label: "GB", value: "GB" },
];
const unitMultiplier = { KB: 1024, MB: 1024 * 1024, GB: 1024 * 1024 * 1024 };

const form = ref(defaultForm());
const loadingSubmit = ref(false);
const members = ref([]);
const recipients = ref([]);
const memberSearch = ref("");
const memberOpen = ref(false);
const recipientOpen = ref(false);

function defaultForm() {
  return {
    name: "",
    scope: "global",
    memberIds: [],
    memberType: "all",
    metric: "total",
    operator: ">=",
    thresholdValue: 100,
    unit: "MB",
    durationMinutes: 15,
    cooldownMinutes: 60,
    isActive: true,
    sendWhatsapp: true,
    sendEmail: false,
    severity: "warning",
    recipientIds: [],
  };
}

const showUnit = (m) => ["rx", "tx", "total"].includes(m);
const filteredMembers = computed(() => {
  let list = members.value;
  if (form.value.memberType !== "all") list = list.filter((m) => m.memberType === form.value.memberType);
  if (memberSearch.value) {
    const q = memberSearch.value.toLowerCase();
    list = list.filter((m) => (m.user?.name || m.username || "").toLowerCase().includes(q));
  }
  return list.slice(0, 200);
});
const memberLabel = (m) => m.user?.name || m.username || "-";
const recipientLabel = (r) => r.name || r.email || "-";

const isFormValid = computed(() => {
  if (!form.value.name) return false;
  if (form.value.scope === "member" && form.value.memberIds.length === 0) return false;
  if (form.value.thresholdValue <= 0 && form.value.metric !== "status") return false;
  return true;
});

function toggleId(arr, id) {
  const i = arr.indexOf(id);
  if (i > -1) arr.splice(i, 1);
  else arr.push(id);
}

function formatBytesToUnit(bytes) {
  const map = { KB: 1024, MB: 1024 * 1024, GB: 1024 * 1024 * 1024 };
  if (bytes >= map.GB) return { value: bytes / map.GB, unit: "GB" };
  if (bytes >= map.MB) return { value: bytes / map.MB, unit: "MB" };
  if (bytes >= map.KB) return { value: bytes / map.KB, unit: "KB" };
  return { value: bytes, unit: "B" };
}

async function loadMembers() {
  try {
    const res = await ApiService.query("isp/customer/list", { params: { pageSize: 1000 } });
    members.value = res.data?.success ? (res.data.data.rows || []) : [];
  } catch { members.value = []; }
}

async function loadRecipients() {
  try {
    const res = await ApiService.query("isp/user/list", { params: { includeSelf: "true", reseller: "false" } });
    const rows = res.data?.success ? (res.data.data?.rows || []) : [];
    recipients.value = rows.filter((u) => u.role !== "reseller");
  } catch { recipients.value = []; }
}

watch(() => props.modelValue, async (open) => {
  if (!open) return;
  form.value = defaultForm();
  const d = props.detailData;
  if (d?.id) {
    form.value.name = d.name;
    form.value.scope = d.scope;
    form.value.memberIds = (d.members || []).map((m) => m.memberId);
    form.value.memberType = d.memberType;
    form.value.metric = d.metric;
    form.value.operator = d.operator;
    if (["rx", "tx", "total"].includes(d.metric)) {
      const { value, unit } = formatBytesToUnit(d.thresholdValue);
      form.value.thresholdValue = Number(value.toFixed(2));
      form.value.unit = unit;
    } else {
      form.value.thresholdValue = d.thresholdValue;
      form.value.unit = d.metric === "latency" ? "ms" : "";
    }
    form.value.durationMinutes = d.durationSec ? d.durationSec / 60 : 0;
    form.value.cooldownMinutes = d.cooldownSec ? d.cooldownSec / 60 : 0;
    form.value.isActive = d.isActive;
    form.value.sendEmail = d.sendEmail;
    form.value.sendWhatsapp = d.sendWhatsapp;
    form.value.severity = d.severity;
    form.value.recipientIds = (d.member_alert_recipients || []).map((r) => r.userId);
  }
  if (members.value.length === 0) await loadMembers();
  if (recipients.value.length === 0) await loadRecipients();
});

watch(() => form.value.metric, (m) => {
  if (m === "status") { form.value.thresholdValue = 0; form.value.operator = "="; }
});

function close() { emit("update:modelValue", false); }

async function submit() {
  const payload = {
    name: form.value.name,
    scope: form.value.scope,
    memberIds: form.value.scope === "member" ? form.value.memberIds : [],
    memberType: form.value.memberType,
    metric: form.value.metric,
    operator: form.value.operator,
    thresholdValue: form.value.metric !== "status"
      ? Number(form.value.thresholdValue) * (unitMultiplier[form.value.unit] || 1)
      : form.value.thresholdValue,
    thresholdType: form.value.durationMinutes > 0 ? "duration" : "absolute",
    durationSec: form.value.durationMinutes * 60,
    cooldownSec: form.value.cooldownMinutes * 60,
    isActive: form.value.isActive,
    sendWhatsapp: form.value.sendWhatsapp,
    sendEmail: form.value.sendEmail,
    severity: form.value.severity,
    recipientIds: form.value.recipientIds,
  };

  loadingSubmit.value = true;
  try {
    const res = props.detailData?.id
      ? await ApiService.put(`isp/member/alert_config/update/${props.detailData.id}`, payload, { headers: { "Content-Type": "application/json" } })
      : await ApiService.post("isp/member/alert_config/create", payload, { headers: { "Content-Type": "application/json" } });
    if (res.data?.success) {
      toast.success("Berhasil", res.data.message || "Aturan disimpan", 4000);
      emit("saved");
      close();
    } else {
      toast.error("Gagal", res.data?.message || "Gagal menyimpan aturan", 5000);
    }
  } catch (e) {
    toast.error("Gagal", e.response?.data?.message || "Gagal menyimpan aturan", 5000);
  } finally {
    loadingSubmit.value = false;
  }
}
</script>

<template>
  <Teleport to="body">
    <div v-if="modelValue" class="fixed inset-0 z-[9995] flex items-center justify-center p-3 sm:p-4">
      <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" />
      <div class="relative bg-white dark:bg-slate-900 rounded-xl shadow-xl w-full max-w-3xl max-h-[90vh] flex flex-col">
        <div class="flex items-center gap-2 px-5 py-3 border-b border-gray-100 dark:border-slate-800">
          <WikuIcon name="bell" size="16" class="text-primary" />
          <span class="text-sm font-bold text-gray-900 dark:text-white">{{ detailData?.id ? 'Edit Aturan Alert' : 'Buat Aturan Alert' }}</span>
          <button @click="close" class="ml-auto text-gray-400 hover:text-gray-600 cursor-pointer border-0 bg-transparent">
            <WikuIcon name="x" size="16" />
          </button>
        </div>

        <div class="flex-1 overflow-auto px-5 py-4 space-y-5">
          <!-- Info -->
          <div>
            <p class="text-xs font-semibold text-gray-700 dark:text-[#a3a3a3] mb-2">Informasi Aturan</p>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input v-model="form.name" placeholder="Contoh: Deteksi Traffic Tinggi" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary" />
              <WSelect v-model="form.severity" :options="severityOptions" class="w-full" />
            </div>
          </div>

          <!-- Scope -->
          <div>
            <p class="text-xs font-semibold text-gray-700 dark:text-[#a3a3a3] mb-2">Scope & Tipe Pelanggan</p>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
              <WSelect v-model="form.scope" :options="scopeOptions" class="w-full" />
              <WSelect v-model="form.memberType" :options="memberTypeOptions" class="w-full" />
            </div>
          </div>

          <!-- Member selector -->
          <div v-if="form.scope === 'member'" class="relative">
            <p class="text-xs font-semibold text-gray-700 dark:text-[#a3a3a3] mb-2">Pilih Pelanggan ({{ form.memberIds.length }} dipilih)</p>
            <button @click="memberOpen = !memberOpen" class="w-full flex items-center justify-between rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-left outline-none focus:border-primary cursor-pointer">
              <span class="text-gray-400">{{ form.memberIds.length ? form.memberIds.length + ' pelanggan dipilih' : 'Pilih member' }}</span>
              <WikuIcon name="chevron-down" size="12" class="text-gray-400" />
            </button>
            <div v-if="memberOpen" @click="memberOpen = false" class="fixed inset-0 z-10" />
            <div v-if="memberOpen" class="absolute left-0 right-0 top-full mt-1 z-20 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg shadow-lg p-2">
              <input v-model="memberSearch" placeholder="Cari pelanggan..." class="w-full rounded border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs outline-none mb-1" />
              <div class="max-h-48 overflow-y-auto">
                <label v-for="m in filteredMembers" :key="m.id" class="flex items-center gap-2 px-2 py-1 text-xs cursor-pointer hover:bg-gray-50 dark:hover:bg-slate-700 rounded">
                  <input type="checkbox" :checked="form.memberIds.includes(m.id)" @change="toggleId(form.memberIds, m.id)" class="w-3.5 h-3.5" />
                  <span class="text-gray-700 dark:text-slate-300">{{ memberLabel(m) }}</span>
                </label>
              </div>
            </div>
          </div>

          <!-- Trigger -->
          <div>
            <p class="text-xs font-semibold text-gray-700 dark:text-[#a3a3a3] mb-2">Kondisi Trigger</p>
            <div class="grid grid-cols-1 md:grid-cols-4 gap-3">
              <WSelect v-model="form.metric" :options="metricOptions" class="w-full" />
              <WSelect v-model="form.operator" :options="form.metric === 'status' ? operatorOptions.filter(x => x.value === '=') : operatorOptions" class="w-full" />
              <input v-if="form.metric !== 'status'" v-model="form.thresholdValue" type="number" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary" />
              <WSelect v-else v-model="form.thresholdValue" :options="[{ label: 'Online', value: 1 }, { label: 'Offline', value: 0 }]" class="w-full" />
              <WSelect v-if="showUnit(form.metric)" v-model="form.unit" :options="unitOptions" class="w-full" />
            </div>
          </div>

          <!-- Duration -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label class="text-xs text-gray-600 dark:text-[#a3a3a3]">Durasi (menit)</label>
              <input v-model="form.durationMinutes" type="number" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary" />
            </div>
            <div>
              <label class="text-xs text-gray-600 dark:text-[#a3a3a3]">Cooldown (menit)</label>
              <input v-model="form.cooldownMinutes" type="number" class="w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-primary" />
            </div>
          </div>

          <!-- Channels -->
          <div class="flex items-center gap-4">
            <label v-if="monitoring.config?.isWhatsapp" class="flex items-center gap-1.5 text-xs text-gray-600 dark:text-[#a3a3a3] cursor-pointer">
              <input type="checkbox" v-model="form.sendWhatsapp" class="w-3.5 h-3.5" /> Kirim WhatsApp
            </label>
            <label v-if="monitoring.config?.isEmail" class="flex items-center gap-1.5 text-xs text-gray-600 dark:text-[#a3a3a3] cursor-pointer">
              <input type="checkbox" v-model="form.sendEmail" class="w-3.5 h-3.5" /> Kirim Email
            </label>
          </div>

          <!-- Recipients -->
          <div class="relative">
            <p class="text-xs font-semibold text-gray-700 dark:text-[#a3a3a3] mb-2">Pilih Penerima Notifikasi ({{ form.recipientIds.length }} dipilih)</p>
            <button @click="recipientOpen = !recipientOpen" class="w-full flex items-center justify-between rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-left outline-none focus:border-primary cursor-pointer">
              <span class="text-gray-400">{{ form.recipientIds.length ? form.recipientIds.length + ' penerima dipilih' : 'Pilih penerima' }}</span>
              <WikuIcon name="chevron-down" size="12" class="text-gray-400" />
            </button>
            <div v-if="recipientOpen" @click="recipientOpen = false" class="fixed inset-0 z-10" />
            <div v-if="recipientOpen" class="absolute left-0 right-0 top-full mt-1 z-20 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg shadow-lg p-2 max-h-48 overflow-y-auto">
              <label v-for="r in recipients" :key="r.id" class="flex items-center gap-2 px-2 py-1 text-xs cursor-pointer hover:bg-gray-50 dark:hover:bg-slate-700 rounded">
                <input type="checkbox" :checked="form.recipientIds.includes(r.id)" @change="toggleId(form.recipientIds, r.id)" class="w-3.5 h-3.5" />
                <span class="text-gray-700 dark:text-slate-300">{{ recipientLabel(r) }}</span>
              </label>
            </div>
          </div>
        </div>

        <div class="flex justify-end gap-2 px-5 py-3 border-t border-gray-100 dark:border-slate-800">
          <button @click="close" class="px-4 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer border-0 bg-transparent">Batal</button>
          <button :disabled="!isFormValid || loadingSubmit" @click="submit" class="px-4 py-1.5 text-xs font-medium text-white bg-primary hover:bg-primary-dark disabled:opacity-50 rounded-lg cursor-pointer border-0">
            {{ loadingSubmit ? 'Menyimpan...' : 'Simpan' }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
