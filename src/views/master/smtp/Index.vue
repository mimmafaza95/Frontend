<script setup>
import { ref, computed, onMounted, onUnmounted } from "vue";
import WikuIcon from "@/components/WikuIcon.vue";
import { useToastStore } from "@/stores/toast";
import { useConfirmStore } from "@/stores/confirm";
import { useSmtpStore } from "@/store/modules/smtp";

const toast = useToastStore();
const confirm = useConfirmStore();
const smtp = useSmtpStore();
const searchQuery = ref("");
const openEdit = ref(false);
const typeOpen = ref("");
const loadingSubmit = ref(false);
const idSmtp = ref("");
const showEye = ref(false);
const visibleTestEmail = ref(false);
const targetEmail = ref("");
const selectedSmtpId = ref(null);
const loadingTest = ref({});

const securityOption = [
  { name: "Auto", value: "auto" },
  { name: "None", value: "none" },
  { name: "SSL", value: "ssl" },
  { name: "TLS", value: "tls" },
];

const formData = ref({
  name: "",
  email: "",
  host: "",
  security: "",
  port: "",
  username: "",
  password: "",
  imapHost: "",
  imapPort: "",
  imapSecurity: "",
  isMutationActive: false,
  authType: "manual",
});

function resetForm() {
  formData.value = {
    name: "", email: "", host: "", security: "", port: "",
    username: "", password: "", imapHost: "", imapPort: "",
    imapSecurity: "", isMutationActive: false, authType: "manual",
  };
}

const filteredList = computed(() => {
  if (!searchQuery.value) return smtp.list;
  const q = searchQuery.value.toLowerCase();
  return smtp.list.filter(r =>
    r.name.toLowerCase().includes(q) ||
    r.email?.toLowerCase().includes(q) ||
    r.host?.toLowerCase().includes(q)
  );
});

const openTestEmail = (item) => {
  selectedSmtpId.value = item.id;
  targetEmail.value = "";
  visibleTestEmail.value = true;
};

const testEmail = async () => {
  const id = selectedSmtpId.value;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!targetEmail.value) {
    toast.warn("Peringatan", "Email tujuan wajib diisi");
    return;
  }
  if (!emailRegex.test(targetEmail.value)) {
    toast.error("Gagal", "Format email tidak valid");
    return;
  }
  if (loadingTest.value[id]) return;
  loadingTest.value[id] = true;
  visibleTestEmail.value = false;
  try {
    const res = await smtp.testEmail(id, targetEmail.value);
    if (res.success) {
      toast.success("Berhasil", res.message);
    } else {
      toast.error("Gagal", res.message);
    }
  } catch (err) {
    toast.error("Gagal", err.response?.data?.message || "Terjadi kesalahan sistem");
  } finally {
    setTimeout(() => { loadingTest.value[id] = false; }, 2000);
  }
};

const maskEmail = (email) => {
  if (!email || !email.includes("@")) return email;
  const [user, domain] = email.split("@");
  if (user.length <= 3) return `${user}***@${domain}`;
  return `${user.substring(0, 3)}***@${domain}`;
};

function openDetail(values, type) {
  typeOpen.value = type;
  idSmtp.value = values.id || "";
  showEye.value = false;
  formData.value = {
    name: values.name || "",
    email: values.email || "",
    host: values.host || "",
    port: values.port || "",
    username: values.username || "",
    password: "",
    security: values.security || "",
    imapHost: values.imapHost || "",
    imapPort: values.imapPort || "",
    imapSecurity: values.imapSecurity || "",
    isMutationActive: values.isMutationActive ? true : false,
    authType: values.authType || "manual",
  };
  openEdit.value = true;
}

async function submitEdit() {
  loadingSubmit.value = true;
  try {
    const payload = { ...formData.value };
    if (!payload.password) delete payload.password;
    let res;
    if (typeOpen.value === "Tambah Konfigurasi") {
      res = await smtp.create(payload);
    } else {
      res = await smtp.update(idSmtp.value, payload);
    }
    if (res.success) {
      openEdit.value = false;
      toast.success("Berhasil", res.message);
      smtp.fetchList();
    } else {
      toast.error("Gagal", res.message);
    }
  } catch (err) {
    toast.error("Gagal", err.response?.data?.message || "Terjadi kesalahan sistem");
  } finally {
    loadingSubmit.value = false;
  }
}

function deleteData(id) {
  confirm.show({
    title: "Hapus SMTP",
    message: "Anda yakin ingin menghapus konfigurasi SMTP ini?",
    onAccept: async () => {
      try {
        const res = await smtp.remove(id);
        if (res.success) {
          toast.success("Berhasil", res.message);
          smtp.fetchList();
        } else {
          toast.error("Gagal", res.message);
        }
      } catch (err) {
        toast.error("Gagal", err.response?.data?.message || "Terjadi kesalahan sistem");
      }
    },
  });
}

const loginGoogle = async () => {
  const width = 500;
  const height = 600;
  const left = (window.screen.width / 2) - (width / 2);
  const top = (window.screen.height / 2) - (height / 2);
  const popup = window.open("about:blank", "Google Login", `width=${width},height=${height},left=${left},top=${top}`);
  if (!popup) {
    toast.error("Gagal", "Popup diblokir browser. Izinkan popup untuk situs ini lalu coba lagi.");
    return;
  }
  try {
    const res = await smtp.googleAuth();
    if (res.success && res.url) {
      popup.location.href = res.url;
    } else {
      popup.close();
      toast.error("Gagal", res.message || "Gagal menghubungkan akun Google");
    }
  } catch (err) {
    popup.close();
    toast.error("Gagal", err.response?.data?.message || "Gagal menghubungkan akun Google");
  }
};

const handleMessage = (event) => {
  const data = event.data;
  if (!data || typeof data !== "object") return;
  if (data.type === "GOOGLE_SMTP_SUCCESS") {
    toast.success("Berhasil", "Akun Google berhasil dihubungkan");
    smtp.fetchList();
  } else if (data.type === "GOOGLE_SMTP_FAILED") {
    toast.error("Gagal", data.message || "Gagal menghubungkan akun Google");
  }
};

onMounted(() => {
  smtp.fetchList();
  window.addEventListener("message", handleMessage);
});

onUnmounted(() => {
  window.removeEventListener("message", handleMessage);
});
</script>

<template>
  <div class="h-full flex flex-col">
    <!-- Toolbar -->
    <div class="flex flex-wrap items-center gap-2 px-3 sm:px-4 py-2 border-b border-gray-200 dark:border-[#262626] flex-shrink-0">
      <div class="flex items-center gap-1.5 text-[10px] text-gray-500 dark:text-[#878787] mr-auto">
        <WikuIcon name="mail" size="13" color="#059669" />
        <span class="font-semibold text-gray-700 dark:text-zinc-300">SMTP Setup</span>
      </div>
      <div class="flex flex-wrap items-center gap-2 text-gray-500 dark:text-[#878787] w-full sm:w-auto">
        <div class="flex items-center gap-1.5 bg-gray-100 dark:bg-[#222] border border-gray-200 dark:border-[#333] rounded px-2 py-1 text-[11px] flex-1 sm:flex-none sm:min-w-[160px]">
          <WikuIcon name="search" size="11" class="shrink-0" />
          <input v-model="searchQuery" placeholder="Cari SMTP..." class="bg-transparent border-0 outline-none text-gray-700 dark:text-zinc-300 placeholder-gray-400 dark:placeholder-[#878787] w-full min-w-0 text-[11px]" />
        </div>
        <div class="flex overflow-hidden rounded bg-primary text-white cursor-pointer shrink-0">
          <span @click="resetForm(); openDetail({}, 'Tambah Konfigurasi')" class="px-2.5 py-1 text-[11px] font-medium border-r border-primary-dark flex items-center gap-1 hover:bg-primary-hover transition-colors">
            <WikuIcon name="plus" size="11" />
            <span class="hidden sm:inline">Tambah Manual</span>
            <span class="sm:hidden">Tambah</span>
          </span>
          <span @click="resetForm(); openDetail({}, 'Tambah Konfigurasi')" class="px-1.5 py-1 hover:bg-primary-hover transition-colors"><WikuIcon name="chevron-down" size="11" /></span>
        </div>
        <button @click="loginGoogle" class="flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded bg-amber-500 hover:bg-amber-600 text-white transition-colors cursor-pointer border-0 shrink-0">
          <WikuIcon name="globe" size="11" />
          Login Google
        </button>
      </div>
    </div>

    <!-- Content -->
    <div class="flex-1 overflow-auto p-4">
      <!-- Info Banner -->
      <div class="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-blue-50 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/50 rounded-xl p-3">
        <div class="flex items-start sm:items-center gap-3">
          <div class="flex shrink-0 w-9 h-9 sm:w-10 sm:h-10 bg-blue-100 dark:bg-blue-900/50 rounded-full items-center justify-center">
            <WikuIcon name="info" size="18" class="text-blue-600 dark:text-blue-400" />
          </div>
          <div class="min-w-0">
            <div class="text-xs sm:text-sm font-bold text-blue-900 dark:text-blue-300">Gagal login saat pakai Gmail manual?</div>
            <div class="text-[11px] sm:text-xs text-blue-700 dark:text-blue-400">
              Gmail mewajibkan penggunaan <b>"App Password"</b> (bukan password akun biasa) untuk SMTP manual.
            </div>
          </div>
        </div>
        <a href="https://www.rumahweb.com/journal/cara-mengaktifkan-application-password-gmail/" target="_blank" class="flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors whitespace-nowrap cursor-pointer border-0 bg-transparent shrink-0 self-start sm:self-auto">
          <WikuIcon name="external-link" size="12" />
          Lihat Tutorial
        </a>
      </div>

      <!-- Loading Skeleton -->
      <div v-if="smtp.loading" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div v-for="n in 3" :key="n" class="bg-white dark:bg-[#151515] border border-gray-200 dark:border-[#262626] rounded-lg p-4 space-y-3">
          <div class="h-4 bg-gray-200 dark:bg-[#333] rounded animate-pulse w-3/4" />
          <div class="space-y-2">
            <div v-for="i in 4" :key="i" class="h-3 bg-gray-200 dark:bg-[#333] rounded animate-pulse" :style="{ width: i === 1 ? '40%' : i === 2 ? '60%' : i === 3 ? '35%' : '55%' }" />
          </div>
        </div>
      </div>

      <!-- Empty State -->
      <div v-else-if="filteredList.length === 0" class="flex items-center justify-center py-16 text-[11px] text-gray-400 dark:text-[#878787]">
        <div class="text-center">
          <WikuIcon name="mail" size="32" class="mx-auto mb-2 text-gray-300 dark:text-[#555]" />
          <p>SMTP belum di buat</p>
        </div>
      </div>

      <!-- Card Grid -->
      <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div v-for="item in filteredList" :key="item.id" class="bg-white dark:bg-[#151515] border border-gray-200 dark:border-[#262626] rounded-lg p-4 hover:shadow-md dark:hover:shadow-[#111] transition-shadow group">
          <div class="flex items-start justify-between mb-3">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="w-8 h-8 rounded-lg flex items-center justify-center text-white text-xs font-bold flex-shrink-0" style="background-color: #059669">
                <WikuIcon name="mail" size="14" />
              </div>
              <div class="min-w-0">
                <p class="text-xs font-semibold text-gray-900 dark:text-white truncate">{{ item.name }}</p>
                <span class="inline-flex items-center gap-1 text-[9px] font-bold mt-0.5"
                  :class="item.authType === 'google' ? 'text-green-500' : 'text-blue-400'">
                  <span class="w-1.5 h-1.5 rounded-full" :class="item.authType === 'google' ? 'bg-green-500' : 'bg-blue-400'" />
                  {{ item.authType === 'google' ? 'Google OAuth2' : 'Manual' }}
                </span>
              </div>
            </div>
            <div class="flex items-center gap-0.5">
              <button @click="openTestEmail(item)" title="Test Email" class="p-1 rounded text-gray-400 hover:text-blue-500 dark:hover:text-blue-400 hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">
                <WikuIcon name="send" size="13" />
              </button>
              <button @click="openDetail(item, 'Edit Konfigurasi')" title="Edit" class="p-1 rounded text-gray-400 hover:text-gray-600 dark:hover:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">
                <WikuIcon name="pencil" size="13" />
              </button>
              <button @click="deleteData(item.id)" title="Hapus" class="p-1 rounded text-gray-400 hover:text-red-500 dark:hover:text-red-400 hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">
                <WikuIcon name="trash-2" size="13" />
              </button>
            </div>
          </div>
          <div class="space-y-1.5 pt-2.5 border-t border-gray-100 dark:border-[#262626]">
            <div class="flex items-center justify-between text-[11px]">
              <span class="text-gray-400 dark:text-[#878787]">Host</span>
              <span class="font-medium text-gray-700 dark:text-zinc-300 truncate ml-2">{{ item.host ? item.host.substring(0, 5) + '***' : '-' }}</span>
            </div>
            <div class="flex items-center justify-between text-[11px]">
              <span class="text-gray-400 dark:text-[#878787]">Port</span>
              <span class="font-medium text-gray-700 dark:text-zinc-300">{{ item.port ?? '-' }}</span>
            </div>
            <div class="flex items-center justify-between text-[11px]">
              <span class="text-gray-400 dark:text-[#878787]">Security</span>
              <span class="font-medium text-gray-700 dark:text-zinc-300">{{ item.security ?? '-' }}</span>
            </div>
            <div class="flex items-center justify-between text-[11px]">
              <span class="text-gray-400 dark:text-[#878787]">Email</span>
              <span class="font-medium text-gray-700 dark:text-zinc-300 truncate ml-2" :title="item.email">{{ maskEmail(item.email) }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Test Email Dialog -->
    <Teleport to="body">
      <div v-if="visibleTestEmail" class="fixed inset-0 z-[9995] flex items-start justify-center pt-[10vh]">
        <div class="fixed inset-0 bg-black/50 backdrop-blur-sm" />
        <div class="relative bg-white dark:bg-[#181818] rounded-lg shadow-xl border border-gray-200 dark:border-[#2a2a2a] w-full max-w-sm mx-3">
          <div class="flex items-center justify-between px-3.5 py-2.5 border-b border-gray-100 dark:border-[#2a2a2a]">
            <h3 class="text-sm font-semibold text-gray-900 dark:text-white">Test Kirim Email</h3>
            <button @click="visibleTestEmail = false" class="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 cursor-pointer border-0 bg-transparent p-1">&times;</button>
          </div>
          <div class="px-3.5 py-3">
            <label class="block text-xs font-medium text-gray-700 dark:text-zinc-300 mb-1.5">Email Tujuan</label>
            <input v-model="targetEmail" placeholder="Masukkan email tujuan test" class="w-full px-2.5 py-1.5 text-xs border border-gray-300 dark:border-[#444] rounded-lg bg-white dark:bg-[#222] text-gray-900 dark:text-zinc-200 placeholder-gray-400 dark:placeholder-[#666] focus:outline-none focus:ring-1 focus:ring-primary mb-1" />
            <p class="text-[10px] text-gray-400 dark:text-zinc-500">Masukkan email untuk menerima pesan percobaan ini.</p>
          </div>
          <div class="flex justify-end gap-2 px-3.5 py-2.5 border-t border-gray-100 dark:border-[#2a2a2a]">
            <button @click="visibleTestEmail = false" class="px-3 py-1 rounded-lg text-xs font-medium text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">Batal</button>
            <button @click="testEmail" class="px-3 py-1 rounded-lg text-xs font-medium text-white bg-primary hover:bg-primary/90 transition-colors cursor-pointer border-0">Kirim Sekarang</button>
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
          <form @submit.prevent="submitEdit" class="px-3.5 py-3 space-y-3">
            <div class="space-y-1">
              <label class="text-xs font-medium text-gray-700 dark:text-zinc-300">Nama SMTP</label>
              <input v-model="formData.name" placeholder="SMTP Admin" class="w-full px-2.5 py-1.5 text-xs border border-gray-300 dark:border-[#444] rounded-lg bg-white dark:bg-[#222] text-gray-900 dark:text-zinc-200 placeholder-gray-400 dark:placeholder-[#666] focus:outline-none focus:ring-1 focus:ring-primary" />
              <p class="text-[10px] text-gray-400 dark:text-zinc-500">Contoh: SMTP 1</p>
            </div>

            <template v-if="formData.authType === 'manual'">
              <div class="space-y-1">
                <label class="text-xs font-medium text-gray-700 dark:text-zinc-300">Host</label>
                <input v-model="formData.host" placeholder="smtp.gmail.com" class="w-full px-2.5 py-1.5 text-xs border border-gray-300 dark:border-[#444] rounded-lg bg-white dark:bg-[#222] text-gray-900 dark:text-zinc-200 placeholder-gray-400 dark:placeholder-[#666] focus:outline-none focus:ring-1 focus:ring-primary" />
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div class="space-y-1">
                  <label class="text-xs font-medium text-gray-700 dark:text-zinc-300">Port</label>
                  <input v-model="formData.port" placeholder="587" class="w-full px-2.5 py-1.5 text-xs border border-gray-300 dark:border-[#444] rounded-lg bg-white dark:bg-[#222] text-gray-900 dark:text-zinc-200 placeholder-gray-400 dark:placeholder-[#666] focus:outline-none focus:ring-1 focus:ring-primary" />
                </div>
                <div class="space-y-1">
                  <label class="text-xs font-medium text-gray-700 dark:text-zinc-300">Security</label>
                  <WSelect v-model="formData.security" :options="securityOption" option-label="name" option-value="value" placeholder="Pilih Security" class="w-full" />
                </div>
              </div>
            </template>

            <div class="space-y-1">
              <label class="text-xs font-medium text-gray-700 dark:text-zinc-300">Email</label>
              <input v-model="formData.email" type="email" placeholder="admin@gmail.com" :disabled="formData.authType === 'google'" class="w-full px-2.5 py-1.5 text-xs border border-gray-300 dark:border-[#444] rounded-lg bg-white dark:bg-[#222] text-gray-900 dark:text-zinc-200 placeholder-gray-400 dark:placeholder-[#666] focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50" />
            </div>

            <template v-if="formData.authType === 'manual'">
              <div class="space-y-1">
                <label class="text-xs font-medium text-gray-700 dark:text-zinc-300">Password / App Password</label>
                <div class="relative">
                  <input :type="showEye ? 'text' : 'password'" v-model="formData.password" placeholder="Password" class="w-full px-2.5 py-1.5 pr-8 text-xs border border-gray-300 dark:border-[#444] rounded-lg bg-white dark:bg-[#222] text-gray-900 dark:text-zinc-200 placeholder-gray-400 dark:placeholder-[#666] focus:outline-none focus:ring-1 focus:ring-primary" />
                  <button type="button" @click="showEye = !showEye" class="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-zinc-300 cursor-pointer border-0 bg-transparent p-0">
                    <WikuIcon :name="showEye ? 'eye' : 'eye-off'" size="13" />
                  </button>
                </div>
              </div>
            </template>

            <div class="flex justify-end gap-2 pt-2 border-t border-gray-100 dark:border-[#2a2a2a]">
              <button type="button" @click="openEdit = false; showEye = false" class="px-3 py-1.5 rounded-lg text-xs font-medium text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-[#222] transition-colors cursor-pointer border-0 bg-transparent">Batal</button>
              <button type="submit" :disabled="loadingSubmit" class="px-4 py-1.5 rounded-lg text-xs font-medium text-white bg-primary hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer border-0">
                <template v-if="loadingSubmit">
                  <span class="flex items-center gap-1"><WikuIcon name="loader-2" size="11" class="animate-spin" /> Menyimpan...</span>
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
