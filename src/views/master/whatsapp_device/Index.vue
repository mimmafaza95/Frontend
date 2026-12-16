<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from "vue";
import { useRouter } from "vue-router";
import AppIcon from "@/components/AppIcon.vue";
import { useToastStore } from "@/stores/toast";
import { useConfirmStore } from "@/stores/confirm";
import { useWhatsappStore } from "@/store/modules/whatsapp";

const router = useRouter();
const toast = useToastStore();
const confirm = useConfirmStore();
const wa = useWhatsappStore();

const searchQuery = ref("");
const openEdit = ref(false);
const typeOpen = ref("");
const loadingSubmit = ref(false);
const idSmtp = ref("");
const showEye = ref(false);

const visibleTestWa = ref(false);
const targetNumber = ref("");
const selectedDeviceId = ref(null);
const loadingTestWa = ref({});

const visibleQr = ref(false);
const qrImageUrl = ref("");
const qrDeviceId = ref(null);
const qrLoading = ref(false);
let qrPollTimer = null;

const baseDeviceTypes = [
  { label: "Official WhatsApp Business API", value: "waba_official" },
];

const legacyDeviceTypeLabels = {
  baileys: "Scan QR Code (WhatsApp Web)",
  fonnte: "fonnte.com",
  apico: "Api.co.id (WABA)",
  waba_official: "Official WhatsApp Business",
};

const deviceTypes = computed(() => {
  const options = [...baseDeviceTypes];
  const currentType = formData.value.deviceType;
  if (currentType && !options.some((option) => option.value === currentType)) {
    options.push({ label: legacyDeviceTypeLabels[currentType] || currentType, value: currentType });
  }
  return options;
});

const apiMethods = [
  { label: "POST", value: "POST" },
  { label: "GET", value: "GET" },
  { label: "PUT", value: "PUT" },
];

const emptyForm = () => ({
  name: "",
  token: "",
  deviceType: "waba_official",
  number: "",
  phoneNumberId: "",
  wabaId: "",
  apiUrl: "",
  apiMethod: "POST",
  apiHeaders: "",
  apiPayloadTemplate: "",
  isWaba: false,
});

const emptyValidation = () => ({
  name: "",
  token: "",
  deviceType: "",
  number: "",
  phoneNumberId: "",
  wabaId: "",
  apiUrl: "",
  apiHeaders: "",
  apiPayloadTemplate: "",
});

const formData = ref(emptyForm());
const validateData = ref(emptyValidation());
let skipDeviceTypeWatch = false;

watch(() => formData.value.deviceType, (newType, oldType) => {
  if (newType === oldType || skipDeviceTypeWatch) {
    skipDeviceTypeWatch = false;
    return;
  }
  formData.value.token = "";
  formData.value.wabaId = "";
  formData.value.phoneNumberId = "";
  formData.value.apiUrl = "";
  formData.value.apiMethod = "POST";
  formData.value.apiHeaders = "";
  formData.value.apiPayloadTemplate = "";
  formData.value.isWaba = false;
  validateData.value = emptyValidation();
});

function resetForm() {
  formData.value = emptyForm();
  validateData.value = emptyValidation();
  showEye.value = false;
}

const webhookUrl = (token) => {
  if (!token) return "";
  return `${import.meta.env.VITE_APP_BASE_URL}/wa/fonnte-webhook?deviceToken=${token}`;
};

const deviceTypeLabel = (item) => {
  if (item.deviceType === "waba_official") return "Official API";
  if (item.deviceType === "general") return item.isWaba ? "General API (WABA)" : "General API";
  return legacyDeviceTypeLabels[item.deviceType] || item.deviceType || "-";
};

const copyText = (text) => {
  navigator.clipboard.writeText(text).then(() => {
    toast.success("Berhasil", "Teks berhasil disalin");
  }).catch(() => {
    toast.error("Gagal", "Gagal menyalin teks");
  });
};

const filteredList = computed(() => {
  if (!searchQuery.value) return wa.list;
  const q = searchQuery.value.toLowerCase();
  return wa.list.filter(r =>
    r.name.toLowerCase().includes(q) ||
    r.number?.includes(q)
  );
});

async function getData() {
  await wa.fetchList();
}

function openDetail(values, type) {
  typeOpen.value = type;
  idSmtp.value = values.id || "";
  showEye.value = false;
  skipDeviceTypeWatch = true;
  formData.value = {
    ...emptyForm(),
    name: values.name || "",
    token: values.token || "",
    deviceType: values.deviceType || "waba_official",
    number: values.number || "",
    phoneNumberId: values.phoneNumberId || "",
    wabaId: values.wabaId || "",
    apiUrl: values.apiUrl || "",
    apiMethod: values.apiMethod || "POST",
    apiHeaders: values.apiHeaders || "",
    apiPayloadTemplate: values.apiPayloadTemplate || "",
    isWaba: values.isWaba === true || values.isWaba === 1,
  };
  validateData.value = emptyValidation();
  openEdit.value = true;
}

async function submitEdit() {
  let hasError = false;
  const vd = validateData.value;
  const fd = formData.value;

  if (!fd.name) { vd.name = "Nama device wajib diisi"; hasError = true; } else { vd.name = ""; }
  if (!fd.number) { vd.number = "Nomor WhatsApp wajib diisi"; hasError = true; } else { vd.number = ""; }
  if ((fd.deviceType === "fonnte" || fd.deviceType === "waba_official") && !fd.token) {
    vd.token = fd.deviceType === "waba_official" ? "Permanent Access Token wajib diisi" : "Token API wajib diisi";
    hasError = true;
  } else { vd.token = ""; }
  if (fd.deviceType === "waba_official") {
    if (!fd.phoneNumberId) { vd.phoneNumberId = "Phone Number ID wajib diisi"; hasError = true; } else { vd.phoneNumberId = ""; }
    if (!fd.wabaId) { vd.wabaId = "WABA ID wajib diisi"; hasError = true; } else { vd.wabaId = ""; }
  }
  if (fd.deviceType === "general") {
    if (!fd.apiUrl) { vd.apiUrl = "API URL wajib diisi"; hasError = true; } else { vd.apiUrl = ""; }
    if (fd.apiHeaders) {
      try {
        const cleaned = fd.apiHeaders.replace(/[“”„‟‘’‚‛]/g, '"').replace(/[–—]/g, "-");
        JSON.parse(cleaned);
        fd.apiHeaders = cleaned;
        vd.apiHeaders = "";
      } catch {
        vd.apiHeaders = "Format Headers tidak valid (harus JSON)";
        hasError = true;
      }
    } else { vd.apiHeaders = ""; }
    if (fd.apiPayloadTemplate) {
      try {
        const cleaned = fd.apiPayloadTemplate.replace(/[“”„‟‘’‚‛]/g, '"').replace(/[–—]/g, "-");
        JSON.parse(cleaned.replace(/\[[a-zA-Z_]+\]/g, "test"));
        fd.apiPayloadTemplate = cleaned;
        vd.apiPayloadTemplate = "";
      } catch {
        vd.apiPayloadTemplate = "Format Payload Template tidak valid (harus JSON)";
        hasError = true;
      }
    } else { vd.apiPayloadTemplate = ""; }
  } else {
    vd.apiUrl = "";
    vd.apiHeaders = "";
    vd.apiPayloadTemplate = "";
  }
  if (hasError) {
    toast.warn("Peringatan", "Lengkapi semua field yang wajib diisi");
    return;
  }

  loadingSubmit.value = true;
  try {
    let res;
    if (typeOpen.value === "Tambah Device") {
      res = await wa.create(fd);
    } else {
      res = await wa.update(idSmtp.value, fd);
    }
    if (res.success) {
      openEdit.value = false;
      toast.success("Berhasil", res.message);
      wa.fetchList();
    } else {
      toast.error("Gagal", res.message);
    }
  } catch (err) {
    const errData = err.response?.data;
    let errMsg = "Terjadi kesalahan sistem";
    if (errData?.message === "SequelizeValidationError" && errData?.error) {
      errData.error.forEach(item => { validateData.value[item.path] = item.message; });
      errMsg = errData.error.map(e => e.message).join(", ");
    } else if (errData?.message) {
      errMsg = errData.message;
    }
    toast.error("Gagal", errMsg);
  } finally {
    loadingSubmit.value = false;
  }
}

function deleteData(id) {
  confirm.show({
    title: "Hapus Device",
    message: "Anda yakin ingin menghapus device WhatsApp ini?",
    onAccept: async () => {
      try {
        const res = await wa.remove(id);
        if (res.success) {
          toast.success("Berhasil", res.message);
          wa.fetchList();
        } else {
          toast.error("Gagal", res.message);
        }
      } catch (err) {
        toast.error("Gagal", err.response?.data?.message || "Terjadi kesalahan sistem");
      }
    },
  });
}

function disconnectDevice(id) {
  confirm.show({
    title: "Putuskan Koneksi",
    message: "Anda yakin ingin memutuskan koneksi device ini?",
    onAccept: async () => {
      try {
        const res = await wa.logout(id);
        if (res.success) {
          toast.success("Berhasil", "Device berhasil diputuskan");
          wa.fetchList();
        } else {
          toast.error("Gagal", res.message);
        }
      } catch {
        toast.error("Gagal", "Terjadi kesalahan sistem");
      }
    },
  });
}

function goChat(id) {
  router.push({ name: "whatsapp_index", query: { deviceId: id } });
}

function openQrDialog(item) {
  qrDeviceId.value = item.id;
  qrImageUrl.value = "";
  visibleQr.value = true;
  loadQr();
  startQrPolling();
}

async function loadQr() {
  if (!qrDeviceId.value) return;
  qrLoading.value = true;
  try {
    const res = await wa.start(qrDeviceId.value);
    const contentType = res.headers?.["content-type"] || "";

    if (contentType.includes("application/json")) {
      const text = await res.data.text();
      const json = JSON.parse(text);
      if (json.message === "Device sudah terhubung" || json.status === "connected") {
        toast.success("Berhasil", "Device berhasil terhubung!");
        closeQrDialog();
        wa.fetchList();
        return;
      }
      toast.error("Gagal", json.message || "Gagal mendapatkan QR");
      closeQrDialog();
      return;
    }

    if (qrImageUrl.value) URL.revokeObjectURL(qrImageUrl.value);
    qrImageUrl.value = URL.createObjectURL(res.data);
  } catch (err) {
    let msg = "Gagal memulai koneksi device";
    if (err.response?.data instanceof Blob) {
      try {
        const json = JSON.parse(await err.response.data.text());
        msg = json.message || msg;
      } catch {}
    } else if (err.response?.data?.message) {
      msg = err.response.data.message;
    }
    toast.error("Gagal", msg);
    closeQrDialog();
  } finally {
    qrLoading.value = false;
  }
}

function startQrPolling() {
  stopQrPolling();
  qrPollTimer = setInterval(async () => {
    await wa.fetchList(true); // silent: tidak menyalakan skeleton loading
    const item = wa.list.find((d) => d.id === qrDeviceId.value);
    if (item && item.status == 1) {
      toast.success("Berhasil", "Device berhasil terhubung!");
      closeQrDialog();
    }
  }, 3000);
}

function stopQrPolling() {
  if (qrPollTimer) {
    clearInterval(qrPollTimer);
    qrPollTimer = null;
  }
}

function closeQrDialog() {
  stopQrPolling();
  if (qrImageUrl.value) {
    URL.revokeObjectURL(qrImageUrl.value);
    qrImageUrl.value = "";
  }
  visibleQr.value = false;
  qrDeviceId.value = null;
}

function openTestWa(item) {
  selectedDeviceId.value = item.id;
  targetNumber.value = "";
  visibleTestWa.value = true;
}

async function testWhatsapp() {
  const id = selectedDeviceId.value;
  if (!targetNumber.value) {
    toast.warn("Peringatan", "Nomor tujuan wajib diisi");
    return;
  }
  if (loadingTestWa.value[id]) return;
  loadingTestWa.value[id] = true;
  visibleTestWa.value = false;
  try {
    const res = await wa.testWhatsapp(id, { targetNumber: targetNumber.value });
    if (res.success) {
      toast.success("Berhasil", res.message);
    } else {
      toast.error("Gagal", res.message);
    }
  } catch (err) {
    toast.error("Gagal", err.response?.data?.message || "Terjadi kesalahan sistem");
  } finally {
    setTimeout(() => { loadingTestWa.value[id] = false; }, 2000);
  }
}

onMounted(() => {
  getData();
});

onUnmounted(() => {
  stopQrPolling();
  if (qrImageUrl.value) URL.revokeObjectURL(qrImageUrl.value);
});
</script>

<template>
  <div class="h-full flex flex-col">
    <!-- Toolbar -->
    <div class="flex flex-wrap items-center gap-2 px-3 sm:px-4 py-2 border-b border-gray-200 dark:border-[#262626] flex-shrink-0">
      <div class="flex items-center gap-1.5 text-[10px] text-gray-500 dark:text-[#878787] mr-auto">
        <AppIcon name="message-circle" size="13" color="#25D366" />
        <span class="font-semibold text-gray-700 dark:text-zinc-300">WhatsApp Devices</span>
      </div>
      <div class="flex flex-wrap items-center gap-2 text-gray-500 dark:text-[#878787] w-full sm:w-auto">
        <div class="flex items-center gap-1.5 bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded px-2 py-1 text-[11px] flex-1 sm:flex-none sm:min-w-[160px]">
          <AppIcon name="search" size="11" class="shrink-0" />
          <input v-model="searchQuery" placeholder="Cari device..." class="bg-transparent border-0 outline-none text-gray-700 dark:text-zinc-300 placeholder-gray-400 dark:placeholder-[#878787] w-full min-w-0 text-[11px]" />
        </div>
        <div class="flex overflow-hidden rounded bg-primary text-white cursor-pointer shrink-0">
          <span @click="resetForm(); openDetail({}, 'Tambah Device')" class="px-2.5 py-1 text-[11px] font-medium border-r border-primary-dark flex items-center gap-1 hover:bg-primary-hover transition-colors">
            <AppIcon name="plus" size="11" />
            <span class="hidden sm:inline">Tambah Device</span>
            <span class="sm:hidden">Tambah</span>
          </span>
          <span @click="resetForm(); openDetail({}, 'Tambah Device')" class="px-1.5 py-1 hover:bg-primary-hover transition-colors"><AppIcon name="chevron-down" size="11" /></span>
        </div>
      </div>
    </div>

    <!-- Content -->
    <div class="flex-1 overflow-auto p-4">
      <!-- Info Alerts -->
      <div class="space-y-3 mb-6">
        <div v-if="wa.list.length === 0 && !wa.loading" class="flex items-start gap-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-900/50 rounded-xl p-3">
          <AppIcon name="info" size="16" class="text-amber-500 mt-0.5 shrink-0" />
          <div class="text-xs text-amber-700 dark:text-amber-400">
            <span class="font-semibold">Info:</span> Tambahkan device menggunakan Official WhatsApp Business API atau General API sesuai provider yang Anda gunakan.
          </div>
        </div>
        <div class="flex items-start gap-3 bg-blue-50 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/50 rounded-xl p-3">
          <AppIcon name="shield" size="16" class="text-primary mt-0.5 shrink-0" />
          <div class="text-xs text-gray-600 dark:text-zinc-400">
            <span class="font-semibold text-primary">Catatan Penting:</span> Gunakan device sesuai ketentuan WhatsApp dan provider API Anda untuk menghindari pemblokiran nomor.
          </div>
        </div>
      </div>

      <!-- Loading -->
      <div v-if="wa.loading" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div v-for="n in 3" :key="n" class="bg-white dark:bg-[#151515] border border-gray-200 dark:border-[#262626] rounded-lg p-4 space-y-3">
          <div class="h-4 bg-gray-200 dark:bg-[#333] rounded animate-pulse w-3/4" />
          <div class="h-3 bg-gray-200 dark:bg-[#333] rounded animate-pulse w-1/2" />
          <div class="h-12 bg-gray-200 dark:bg-[#333] rounded animate-pulse" />
        </div>
      </div>

      <!-- Empty State -->
      <div v-else-if="filteredList.length === 0" class="flex items-center justify-center py-16 text-[11px] text-gray-400 dark:text-[#878787]">
        <div class="text-center">
          <AppIcon name="message-circle" size="32" class="mx-auto mb-2 text-gray-300 dark:text-[#555]" />
          <p>Belum ada device WhatsApp</p>
        </div>
      </div>

      <!-- Card Grid -->
      <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div v-for="item in filteredList" :key="item.id" class="relative group bg-white dark:bg-[#151515] border border-gray-200 dark:border-[#262626] rounded-lg p-4 hover:shadow-md dark:hover:shadow-[#111] transition-all overflow-hidden">
          <!-- Top accent -->
          <div class="absolute top-0 left-0 w-full h-1" :class="item.device_status === 'connect' ? 'bg-green-500' : 'bg-red-500'" />

          <div class="flex items-start justify-between mb-4 pt-1">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-10 h-10 rounded-full flex items-center justify-center shrink-0" :class="item.device_status === 'connect' ? 'bg-green-50 dark:bg-green-900/20' : 'bg-red-50 dark:bg-red-900/20'">
                <AppIcon name="message-circle" size="20" :color="item.device_status === 'connect' ? '#25D366' : '#EF4444'" />
              </div>
              <div class="min-w-0">
                <p class="text-sm font-semibold text-gray-900 dark:text-white truncate">{{ item.name }}</p>
                <div class="flex items-center gap-1.5 mt-0.5">
                  <span class="w-2 h-2 rounded-full" :class="item.device_status === 'connect' ? 'bg-green-500' : 'bg-red-500'" />
                  <span class="text-[10px] text-gray-500 dark:text-zinc-400">{{ item.device_status === 'connect' ? 'Connected' : 'Disconnected' }}</span>
                </div>
              </div>
            </div>
            <div class="flex items-center gap-0.5 shrink-0">
              <button @click="openDetail(item, 'Edit Device'); idSmtp = item.id" title="Edit" class="p-1.5 rounded text-gray-400 hover:text-primary hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">
                <AppIcon name="pencil" size="12" />
              </button>
              <button @click="deleteData(item.id)" :disabled="item.isActive" title="Hapus" class="p-1.5 rounded text-gray-400 hover:text-red-500 hover:bg-gray-100 dark:hover:bg-[#222] transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer border-0 bg-transparent">
                <AppIcon name="trash-2" size="12" />
              </button>
            </div>
          </div>

          <div class="bg-gray-50 dark:bg-[#1a1a1a] rounded-lg p-3 mb-4 border border-gray-100 dark:border-[#262626] space-y-1.5">
            <div class="flex items-center justify-between text-[11px]">
              <span class="text-gray-500 dark:text-zinc-500 font-medium">Nomor</span>
              <span class="text-gray-800 dark:text-zinc-200 font-semibold truncate ml-2">{{ item.number || '-' }}</span>
            </div>
            <div class="flex items-center justify-between text-[11px]">
              <span class="text-gray-500 dark:text-zinc-500 font-medium">Tipe</span>
              <span class="text-gray-800 dark:text-zinc-200 font-semibold uppercase text-[10px]">
                {{ deviceTypeLabel(item) }}
              </span>
            </div>
          </div>

          <!-- Token display (fonnte legacy / official / general) -->
          <div v-if="item.deviceType === 'fonnte' || item.deviceType === 'waba_official' || item.deviceType === 'general'" class="mb-2">
            <div class="flex items-center border border-gray-200 dark:border-[#333] rounded-lg overflow-hidden">
              <input :type="showEye ? 'text' : 'password'" :value="item.token" disabled class="flex-1 px-2 py-1.5 text-[10px] font-mono bg-white dark:bg-[#222] text-gray-700 dark:text-zinc-300 border-0 outline-none opacity-100" />
              <button @click="copyText(item.token)" class="px-2 py-1.5 text-gray-400 hover:text-primary hover:bg-gray-100 dark:hover:bg-[#222] transition-colors border-0 bg-transparent cursor-pointer">
                <AppIcon name="copy" size="11" />
              </button>
            </div>
          </div>

          <!-- Webhook URL for fonnte -->
          <div v-if="item.deviceType === 'fonnte' && item.token" class="mb-3">
            <div class="bg-blue-50 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/50 rounded-lg p-2 space-y-1">
              <p class="text-[9px] font-semibold text-blue-700 dark:text-blue-400">Webhook URL</p>
              <div class="flex items-center border border-blue-200 dark:border-blue-800 rounded overflow-hidden">
                <input :value="webhookUrl(item.token)" readonly class="flex-1 px-2 py-1 text-[8px] font-mono bg-white dark:bg-[#222] text-gray-600 dark:text-zinc-400 border-0 outline-none" />
                <button @click="copyText(webhookUrl(item.token))" class="px-1.5 py-1 text-gray-400 hover:text-blue-600 hover:bg-blue-100 dark:hover:bg-blue-900/30 transition-colors border-0 bg-transparent cursor-pointer">
                  <AppIcon name="copy" size="10" />
                </button>
              </div>
            </div>
          </div>

          <!-- Official API details -->
          <div v-if="item.deviceType === 'waba_official'" class="space-y-1 mb-3">
            <div class="flex items-center justify-between text-[10px]">
              <span class="text-gray-500 dark:text-zinc-500">Phone ID:</span>
              <span class="font-mono text-gray-700 dark:text-zinc-300 truncate ml-2">{{ item.phoneNumberId }}</span>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <button @click="openTestWa(item)" :disabled="loadingTestWa[item.id]" class="flex items-center justify-center gap-1 px-2 py-1 rounded-lg text-[10px] font-medium border border-gray-300 dark:border-zinc-700 text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">
                <AppIcon name="send" size="11" /> Test
              </button>
              <button @click="goChat(item.id)" class="flex items-center justify-center gap-1 px-2 py-1 rounded-lg text-[10px] font-medium text-white bg-green-500 hover:bg-green-600 transition-colors cursor-pointer border-0">
                <AppIcon name="message-circle" size="11" /> Dashboard
              </button>
            </div>
          </div>

          <!-- General API details -->
          <div v-else-if="item.deviceType === 'general'" class="space-y-2 mb-3">
            <div class="flex items-center justify-between text-[10px]">
              <span class="text-gray-500 dark:text-zinc-500">Endpoint:</span>
              <span class="font-mono text-gray-700 dark:text-zinc-300 truncate ml-2" :title="item.apiUrl">{{ item.apiUrl || '-' }}</span>
            </div>
            <div class="flex items-center gap-2">
              <span :class="item.isWaba ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' : 'bg-gray-100 text-gray-500 dark:bg-[#222] dark:text-zinc-400'" class="text-[10px] px-2 py-0.5 rounded-full font-medium">{{ item.isWaba ? 'WABA' : 'Non-WABA' }}</span>
              <span class="text-[10px] text-gray-400">{{ item.apiMethod || 'POST' }}</span>
            </div>
            <button @click="openTestWa(item)" :disabled="loadingTestWa[item.id]" class="w-full flex items-center justify-center gap-1 px-2 py-1 rounded-lg text-[10px] font-medium border border-gray-300 dark:border-zinc-700 text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent disabled:opacity-50">
              <AppIcon name="send" size="11" /> Test
            </button>
          </div>

          <!-- Device internal (scan QR) actions -->
          <div v-else-if="item.deviceType === 'baileys'">
            <template v-if="item.status == 0">
              <button @click="openQrDialog(item)" class="w-full flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-medium text-white bg-primary hover:bg-primary/90 transition-colors cursor-pointer border-0">
                <AppIcon name="qrcode" size="12" /> Hubungkan Device
              </button>
            </template>
            <div v-else class="flex gap-2">
              <span class="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[10px] font-medium bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 border border-green-200 dark:border-green-800">
                <AppIcon name="check" size="11" /> Connected
              </span>
              <button @click="openTestWa(item)" :disabled="loadingTestWa[item.id]" class="px-2 py-1.5 rounded-lg text-[10px] font-medium border border-gray-300 dark:border-zinc-700 text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">
                <AppIcon name="send" size="11" />
              </button>
              <button @click="disconnectDevice(item.id)" class="px-2 py-1.5 rounded-lg text-[10px] font-medium text-red-500 border border-red-200 dark:border-red-900 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors cursor-pointer border-0 bg-transparent">
                <AppIcon name="power-off" size="11" />
              </button>
            </div>
          </div>

          <!-- Fonnte device status -->
          <div v-else class="flex gap-2">
            <button @click="openTestWa(item)" :disabled="loadingTestWa[item.id]" class="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[10px] font-medium border border-gray-300 dark:border-zinc-700 text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">
              <AppIcon name="send" size="11" /> Test
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Test WhatsApp Dialog -->
    <Teleport to="body">
      <div v-if="visibleTestWa" class="fixed inset-0 z-[9995] flex items-start justify-center pt-[10vh]">
        <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" />
        <div class="relative bg-white dark:bg-[#181818] rounded-lg shadow-xl border border-gray-200 dark:border-[#2a2a2a] w-full max-w-sm mx-3 max-h-[80vh] overflow-y-auto">
          <div class="flex items-center justify-between px-3.5 py-2.5 border-b border-gray-100 dark:border-[#2a2a2a]">
            <h3 class="text-sm font-semibold text-gray-900 dark:text-white">Test Kirim WhatsApp</h3>
            <button @click="visibleTestWa = false" class="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 cursor-pointer border-0 bg-transparent p-1">&times;</button>
          </div>
          <div class="px-3.5 py-3">
            <label class="block text-xs font-medium text-gray-700 dark:text-zinc-300 mb-1.5">Nomor Tujuan</label>
            <input v-model="targetNumber" placeholder="Contoh: 08123456789" class="w-full px-2.5 py-1.5 text-xs border border-gray-300 dark:border-[#444] rounded-lg bg-white dark:bg-[#222] text-gray-900 dark:text-zinc-200 placeholder-gray-400 dark:placeholder-[#666] focus:outline-none focus:ring-1 focus:ring-primary mb-1" />
            <p class="text-[10px] text-gray-400 dark:text-zinc-500">Nomor akan otomatis dikonversi ke format internasional. Template yang sudah disetujui akan dipakai otomatis.</p>
          </div>
          <div class="flex justify-end gap-2 px-3.5 py-2.5 border-t border-gray-100 dark:border-[#2a2a2a]">
            <button @click="visibleTestWa = false" class="px-3 py-1 rounded-lg text-xs font-medium text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">Batal</button>
            <button @click="testWhatsapp" :disabled="loadingTestWa[selectedDeviceId]" class="px-3 py-1 rounded-lg text-xs font-medium text-white bg-primary hover:bg-primary/90 disabled:opacity-50 transition-colors cursor-pointer border-0">
              <template v-if="loadingTestWa[selectedDeviceId]">
                <span class="flex items-center gap-1"><AppIcon name="loader-2" size="11" class="animate-spin" /> Mengirim...</span>
              </template>
              <template v-else>Kirim Test</template>
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- QR Connect Dialog -->
    <Teleport to="body">
      <div v-if="visibleQr" class="fixed inset-0 z-[9995] flex items-start justify-center pt-[8vh]">
        <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" @click="closeQrDialog" />
        <div class="relative bg-white dark:bg-[#181818] rounded-lg shadow-xl border border-gray-200 dark:border-[#2a2a2a] w-full max-w-sm mx-3">
          <div class="flex items-center justify-between px-3.5 py-2.5 border-b border-gray-100 dark:border-[#2a2a2a]">
            <h3 class="text-sm font-semibold text-gray-900 dark:text-white">Hubungkan Device</h3>
            <button @click="closeQrDialog" class="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 cursor-pointer border-0 bg-transparent p-1">&times;</button>
          </div>
          <div class="px-3.5 py-4 flex flex-col items-center gap-3">
            <template v-if="qrLoading && !qrImageUrl">
              <div class="w-52 h-52 flex items-center justify-center bg-gray-50 dark:bg-[#1a1a1a] rounded-lg border border-gray-200 dark:border-[#2a2a2a]">
                <span class="flex items-center gap-2 text-xs text-gray-500 dark:text-zinc-400"><AppIcon name="loader-2" size="16" class="animate-spin" /> Menyiapkan QR...</span>
              </div>
            </template>
            <template v-else-if="qrImageUrl">
              <img :src="qrImageUrl" alt="QR Code" class="w-52 h-52 object-contain rounded-lg border border-gray-200 dark:border-[#2a2a2a] bg-white p-2" />
            </template>
            <template v-else>
              <div class="w-52 h-52 flex items-center justify-center bg-gray-50 dark:bg-[#1a1a1a] rounded-lg border border-dashed border-gray-300 dark:border-[#444]">
                <span class="text-xs text-gray-400 dark:text-zinc-500 text-center px-4">QR tidak tersedia</span>
              </div>
            </template>
            <p class="text-[11px] text-gray-500 dark:text-zinc-400 text-center leading-relaxed">
              Buka <b>WhatsApp</b> di HP → <b>Perangkat Tertaut</b> → <b>Tautkan Perangkat</b>, lalu scan kode di atas.
            </p>
            <button @click="loadQr" :disabled="qrLoading" class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-primary hover:bg-primary/10 transition-colors cursor-pointer border-0 bg-transparent disabled:opacity-50">
              <AppIcon name="refresh-cw" size="12" :class="qrLoading ? 'animate-spin' : ''" /> Muat Ulang QR
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Add/Edit Dialog -->
    <Teleport to="body">
      <div v-if="openEdit" class="fixed inset-0 z-[9995] flex items-start justify-center pt-[5vh]">
        <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" />
        <div class="relative bg-white dark:bg-[#181818] rounded-lg shadow-xl border border-gray-200 dark:border-[#2a2a2a] w-full max-w-lg mx-3 max-h-[90vh] overflow-y-auto">
          <div class="flex items-center justify-between px-3.5 py-2.5 border-b border-gray-100 dark:border-[#2a2a2a] sticky top-0 bg-white dark:bg-[#181818] z-10">
            <h3 class="text-sm font-semibold text-gray-900 dark:text-white">{{ typeOpen }}</h3>
            <button @click="openEdit = false" class="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 cursor-pointer border-0 bg-transparent p-1">&times;</button>
          </div>
          <form @submit.prevent="submitEdit" class="px-3.5 py-3 space-y-4">
            <!-- QR info -->
            <div v-if="formData.deviceType === 'baileys'" class="flex items-center gap-2 bg-blue-50 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/50 rounded-lg p-2.5">
              <AppIcon name="info" size="13" class="text-blue-500 shrink-0" />
              <span class="text-[11px] text-blue-600 dark:text-blue-400">Device akan dihubungkan dengan scan QR code setelah disimpan.</span>
            </div>

            <!-- Device Type -->
            <div class="space-y-1">
              <label class="text-xs font-medium text-gray-700 dark:text-zinc-300">Platform Device</label>
              <WSelect v-model="formData.deviceType" :options="deviceTypes" class="w-full" />
            </div>

            <!-- Official API fields -->
            <div v-if="formData.deviceType === 'waba_official'" class="space-y-3 p-3 bg-gray-50 dark:bg-[#1a1a1a] rounded-xl border border-gray-200 dark:border-[#333]">
              <div class="space-y-1">
                <label class="text-[10px] font-bold text-gray-500 dark:text-zinc-400 uppercase">Access Token</label>
                <div class="relative">
                  <input :type="showEye ? 'text' : 'password'" v-model="formData.token" placeholder="EAAG..." class="w-full px-2.5 py-1.5 pr-8 text-xs border border-gray-300 dark:border-[#444] rounded-lg bg-white dark:bg-[#222] text-gray-900 dark:text-zinc-200 placeholder-gray-400 dark:placeholder-[#666] focus:outline-none focus:ring-1 focus:ring-primary" />
                  <button type="button" @click="showEye = !showEye" class="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-zinc-300 cursor-pointer border-0 bg-transparent p-0">
                    <AppIcon :name="showEye ? 'eye' : 'eye-off'" size="12" />
                  </button>
                </div>
                <p v-if="validateData.token" class="text-[10px] text-red-500">{{ validateData.token }}</p>
              </div>
              <div class="space-y-1">
                <label class="text-[10px] font-bold text-gray-500 dark:text-zinc-400 uppercase">Phone Number ID</label>
                <input v-model="formData.phoneNumberId" placeholder="123456789..." class="w-full px-2.5 py-1.5 text-xs border border-gray-300 dark:border-[#444] rounded-lg bg-white dark:bg-[#222] text-gray-900 dark:text-zinc-200 placeholder-gray-400 dark:placeholder-[#666] focus:outline-none focus:ring-1 focus:ring-primary" />
                <p v-if="validateData.phoneNumberId" class="text-[10px] text-red-500">{{ validateData.phoneNumberId }}</p>
              </div>
              <div class="space-y-1">
                <label class="text-[10px] font-bold text-gray-500 dark:text-zinc-400 uppercase">WABA ID</label>
                <input v-model="formData.wabaId" placeholder="123456789..." class="w-full px-2.5 py-1.5 text-xs border border-gray-300 dark:border-[#444] rounded-lg bg-white dark:bg-[#222] text-gray-900 dark:text-zinc-200 placeholder-gray-400 dark:placeholder-[#666] focus:outline-none focus:ring-1 focus:ring-primary" />
                <p v-if="validateData.wabaId" class="text-[10px] text-red-500">{{ validateData.wabaId }}</p>
              </div>
            </div>

            <!-- General API fields -->
            <div v-if="formData.deviceType === 'general'" class="space-y-3 p-3 bg-gray-50 dark:bg-[#1a1a1a] rounded-xl border border-gray-200 dark:border-[#333]">
              <div class="flex items-center justify-between gap-3 p-2.5 bg-white dark:bg-[#222] rounded-lg border border-gray-200 dark:border-[#333]">
                <div>
                  <p class="text-xs font-semibold text-gray-700 dark:text-zinc-300">Terhubung ke WABA</p>
                  <p class="text-[10px] text-gray-400 mt-0.5">Aktifkan jika provider menggunakan WhatsApp Business API</p>
                </div>
                <label class="relative inline-flex items-center cursor-pointer shrink-0">
                  <input type="checkbox" v-model="formData.isWaba" class="sr-only peer" />
                  <div class="w-9 h-5 bg-gray-200 dark:bg-gray-700 rounded-full peer peer-checked:bg-primary after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-full"></div>
                </label>
              </div>
              <div v-if="formData.isWaba" class="bg-blue-50 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/50 rounded-lg p-2.5 text-[11px] text-blue-700 dark:text-blue-400">
                Gunakan variabel <code class="bg-blue-100 dark:bg-blue-900/40 px-1 rounded">[template_name]</code> dan <code class="bg-blue-100 dark:bg-blue-900/40 px-1 rounded">[parameters_json]</code> di Payload Template.
              </div>
              <div class="space-y-1">
                <label class="text-[10px] font-bold text-gray-500 dark:text-zinc-400 uppercase">Token / API Key (Opsional)</label>
                <div class="relative">
                  <input :type="showEye ? 'text' : 'password'" v-model="formData.token" placeholder="Bisa dipakai sebagai [token]" class="w-full px-2.5 py-1.5 pr-8 text-xs border border-gray-300 dark:border-[#444] rounded-lg bg-white dark:bg-[#222] text-gray-900 dark:text-zinc-200 placeholder-gray-400 dark:placeholder-[#666] focus:outline-none focus:ring-1 focus:ring-primary" />
                  <button type="button" @click="showEye = !showEye" class="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-zinc-300 cursor-pointer border-0 bg-transparent p-0">
                    <AppIcon :name="showEye ? 'eye' : 'eye-off'" size="12" />
                  </button>
                </div>
              </div>
              <div class="space-y-1">
                <label class="text-[10px] font-bold text-gray-500 dark:text-zinc-400 uppercase">API URL</label>
                <input v-model="formData.apiUrl" placeholder="https://api.provider.com/v1/send" class="w-full px-2.5 py-1.5 text-xs border border-gray-300 dark:border-[#444] rounded-lg bg-white dark:bg-[#222] text-gray-900 dark:text-zinc-200 placeholder-gray-400 dark:placeholder-[#666] focus:outline-none focus:ring-1 focus:ring-primary" />
                <p v-if="validateData.apiUrl" class="text-[10px] text-red-500">{{ validateData.apiUrl }}</p>
              </div>
              <div class="space-y-1">
                <label class="text-[10px] font-bold text-gray-500 dark:text-zinc-400 uppercase">HTTP Method</label>
                <WSelect v-model="formData.apiMethod" :options="apiMethods" class="w-full" />
              </div>
              <div class="space-y-1">
                <label class="text-[10px] font-bold text-gray-500 dark:text-zinc-400 uppercase">Headers (JSON)</label>
                <textarea v-model="formData.apiHeaders" rows="3" placeholder='{"Authorization": "Bearer [token]"}' class="w-full px-2.5 py-1.5 text-[11px] font-mono border border-gray-300 dark:border-[#444] rounded-lg bg-white dark:bg-[#222] text-gray-900 dark:text-zinc-200 placeholder-gray-400 dark:placeholder-[#666] focus:outline-none focus:ring-1 focus:ring-primary"></textarea>
                <p v-if="validateData.apiHeaders" class="text-[10px] text-red-500">{{ validateData.apiHeaders }}</p>
              </div>
              <div class="space-y-1">
                <label class="text-[10px] font-bold text-gray-500 dark:text-zinc-400 uppercase">Payload Template (JSON)</label>
                <textarea v-model="formData.apiPayloadTemplate" rows="4" placeholder='{"to": "[number]", "body": "[message]"}' class="w-full px-2.5 py-1.5 text-[11px] font-mono border border-gray-300 dark:border-[#444] rounded-lg bg-white dark:bg-[#222] text-gray-900 dark:text-zinc-200 placeholder-gray-400 dark:placeholder-[#666] focus:outline-none focus:ring-1 focus:ring-primary"></textarea>
                <p v-if="validateData.apiPayloadTemplate" class="text-[10px] text-red-500">{{ validateData.apiPayloadTemplate }}</p>
                <p class="text-[10px] text-gray-400">Variabel: <code>[number]</code> <code>[message]</code> <code>[token]</code> <code>[device_id]</code><template v-if="formData.isWaba"> <code>[template_name]</code> <code>[parameters_json]</code></template></p>
              </div>
            </div>

            <!-- Name -->
            <div class="space-y-1">
              <label class="text-xs font-medium text-gray-700 dark:text-zinc-300">Nama Device</label>
              <input v-model="formData.name" placeholder="Contoh: CS Utama" class="w-full px-2.5 py-1.5 text-xs border border-gray-300 dark:border-[#444] rounded-lg bg-white dark:bg-[#222] text-gray-900 dark:text-zinc-200 placeholder-gray-400 dark:placeholder-[#666] focus:outline-none focus:ring-1 focus:ring-primary" />
              <p v-if="validateData.name" class="text-[10px] text-red-500">{{ validateData.name }}</p>
            </div>

            <!-- Number -->
            <div class="space-y-1">
              <label class="text-xs font-medium text-gray-700 dark:text-zinc-300">Nomor WhatsApp Terhubung</label>
              <input v-model="formData.number" placeholder="08123456789" class="w-full px-2.5 py-1.5 text-xs border border-gray-300 dark:border-[#444] rounded-lg bg-white dark:bg-[#222] text-gray-900 dark:text-zinc-200 placeholder-gray-400 dark:placeholder-[#666] focus:outline-none focus:ring-1 focus:ring-primary font-mono" />
              <p v-if="validateData.number" class="text-[10px] text-red-500">{{ validateData.number }}</p>
            </div>

            <!-- Fonnte token -->
            <div v-if="formData.deviceType === 'fonnte'" class="space-y-2">
              <div class="space-y-1">
                <label class="text-xs font-medium text-gray-700 dark:text-zinc-300">Token API Fonnte</label>
                <div class="relative">
                  <input :type="showEye ? 'text' : 'password'" v-model="formData.token" placeholder="Masukkan Token Fonnte" class="w-full px-2.5 py-1.5 pr-8 text-xs border border-gray-300 dark:border-[#444] rounded-lg bg-white dark:bg-[#222] text-gray-900 dark:text-zinc-200 placeholder-gray-400 dark:placeholder-[#666] focus:outline-none focus:ring-1 focus:ring-primary" />
                  <button type="button" @click="showEye = !showEye" class="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-zinc-300 cursor-pointer border-0 bg-transparent p-0">
                    <AppIcon :name="showEye ? 'eye' : 'eye-off'" size="12" />
                  </button>
                </div>
                <p v-if="validateData.token" class="text-[10px] text-red-500">{{ validateData.token }}</p>
              </div>
              <div v-if="formData.token" class="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 rounded-xl p-3 space-y-1.5">
                <p class="text-[10px] font-semibold text-blue-700 dark:text-blue-400">Webhook URL</p>
                <div class="flex items-center border border-blue-200 dark:border-blue-800 rounded-lg overflow-hidden">
                  <input :value="webhookUrl(formData.token)" readonly class="flex-1 px-2 py-1.5 text-[9px] font-mono bg-white dark:bg-[#222] text-gray-600 dark:text-zinc-400 border-0 outline-none" />
                  <button type="button" @click="copyText(webhookUrl(formData.token))" class="px-2 py-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-100 dark:hover:bg-blue-900/30 transition-colors border-0 bg-transparent cursor-pointer">
                    <AppIcon name="copy" size="11" />
                  </button>
                </div>
                <p class="text-[9px] text-blue-600 dark:text-blue-400">Set URL ini di dashboard Fonnte → Settings → Webhook untuk menerima pembayaran otomatis.</p>
              </div>
            </div>

            <!-- Buttons -->
            <div class="flex justify-end gap-2 pt-2 border-t border-gray-100 dark:border-[#2a2a2a]">
              <button type="button" @click="openEdit = false; showEye = false" class="px-3 py-1.5 rounded-lg text-xs font-medium text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">Batal</button>
              <button type="submit" :disabled="loadingSubmit" class="px-4 py-1.5 rounded-lg text-xs font-medium text-white bg-primary hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer border-0">
                <template v-if="loadingSubmit">
                  <span class="flex items-center gap-1"><AppIcon name="loader-2" size="11" class="animate-spin" /> Menyimpan...</span>
                </template>
                <template v-else>Simpan</template>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>
  </div>
</template>
