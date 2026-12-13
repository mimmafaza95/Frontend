<script setup>
import { ref, computed, onMounted, watch } from "vue";
import { useAuthStore } from "@/store/auth";
import { useToastStore } from "@/stores/toast";
import ApiService from "@/service/ApiService";
import AppIcon from "@/components/AppIcon.vue";
import WButton from "@/components/ui/WButton.vue";
import WInput from "@/components/ui/WInput.vue";
import WSelect from "@/components/ui/WSelect.vue";

const auth = useAuthStore();
const toast = useToastStore();

const isMitra = computed(() => auth.isMitra);
const isMainAccount = computed(() => auth.isMainAccount);

const timeZoneOptions = [
  { label: "Asia/Jakarta (WIB)", value: "Asia/Jakarta" },
  { label: "Asia/Makassar (WITA)", value: "Asia/Makassar" },
  { label: "Asia/Jayapura (WIT)", value: "Asia/Jayapura" },
  { label: "Asia/Pontianak (WIB)", value: "Asia/Pontianak" },
];

const personal = ref({ name: "", email: "", imageProfile: "" });
const company = ref({
  vendorCode: "",
  name: "",
  slogan: "",
  email: "",
  whatsappNo: "",
  address: "",
  timeZone: "",
  vendorLogo: "",
});

const savingPersonal = ref(false);
const savingCompany = ref(false);
const uploadingPersonal = ref(false);
const uploadingCompany = ref(false);

const personalErrors = ref({});
const companyErrors = ref({});

function extractError(payload) {
  const errArray = payload?.error;
  if (Array.isArray(errArray) && errArray.length) {
    const fields = {};
    errArray.forEach((e) => {
      if (e?.path) fields[e.path] = e.message;
    });
    return {
      message: errArray.map((e) => e?.message).filter(Boolean).join(", "),
      fields,
    };
  }
  return { message: payload?.message || "Terjadi kesalahan", fields: {} };
}

function loadForm() {
  const u = auth.user || {};
  const inner = u.user || {};
  personal.value = {
    name: inner.name || "",
    email: inner.email || "",
    imageProfile: inner.imageProfile || "",
  };
  company.value = {
    vendorCode: u.vendorCode || "",
    name: u.name || "",
    slogan: u.slogan || "",
    email: u.email || "",
    whatsappNo: u.whatsappNo || "",
    address: u.address || "",
    timeZone: u.timeZone || "Asia/Jakarta",
    vendorLogo: u.vendorLogo || "",
  };
}

onMounted(loadForm);

watch(
  () => auth.user,
  (val) => {
    if (val) loadForm();
  },
  { deep: true }
);

function initial(name) {
  return (name || "?").trim().charAt(0).toUpperCase();
}

async function savePersonal() {
  if (!personal.value.name.trim()) {
    return toast.warn("Peringatan", "Nama lengkap wajib diisi");
  }
  personalErrors.value = {};
  savingPersonal.value = true;
  try {
    const res = await ApiService.post("isp/profile/update", {
      type: "user",
      user: { name: personal.value.name },
    });
    if (res.data.success) {
      toast.success("Berhasil", res.data.message);
      await auth.checkAuth();
      loadForm();
    } else {
      const { message, fields } = extractError(res.data);
      personalErrors.value = fields;
      toast.error("Gagal", message, 5000);
    }
  } catch (error) {
    const { message, fields } = extractError(error?.response?.data);
    personalErrors.value = fields;
    toast.error("Gagal", message, 5000);
  } finally {
    savingPersonal.value = false;
  }
}

async function saveCompany() {
  if (!isMitra.value && !company.value.name.trim()) {
    return toast.warn("Peringatan", "Nama perusahaan wajib diisi");
  }
  companyErrors.value = {};
  savingCompany.value = true;
  try {
    const res = await ApiService.post("isp/profile/update", {
      type: "vendor",
      name: company.value.name,
      slogan: company.value.slogan,
      email: company.value.email,
      whatsappNo: company.value.whatsappNo,
      address: company.value.address,
      timeZone: company.value.timeZone,
    });
    if (res.data.success) {
      toast.success("Berhasil", res.data.message);
      await auth.checkAuth();
      loadForm();
    } else {
      const { message, fields } = extractError(res.data);
      companyErrors.value = fields;
      toast.error("Gagal", message, 5000);
    }
  } catch (error) {
    const { message, fields } = extractError(error?.response?.data);
    companyErrors.value = fields;
    toast.error("Gagal", message, 5000);
  } finally {
    savingCompany.value = false;
  }
}

async function onProfileImageChange(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  if (file.size > 3000000) {
    event.target.value = "";
    return toast.warn("Peringatan", "Ukuran foto maksimal 3MB");
  }
  uploadingPersonal.value = true;
  try {
    const uid = auth.user?.user?.id ?? auth.user?.userId ?? localStorage.getItem("userId");
    if (!uid || Number.isNaN(Number(uid))) {
      return toast.error("Gagal", "ID pengguna tidak valid, silakan login ulang");
    }
    const formImage = new FormData();
    formImage.append("userId", uid);
    formImage.append("imageProfile", file);
    const res = await ApiService.post("update_image_profile", formImage);
    if (res.data.success) {
      toast.success("Berhasil", "Foto profil berhasil diperbarui");
      await auth.checkAuth();
      loadForm();
    } else {
      toast.error("Gagal", res.data.message);
    }
  } catch (error) {
    toast.error("Gagal", error?.response?.data?.message || "Terjadi kesalahan");
  } finally {
    uploadingPersonal.value = false;
    event.target.value = "";
  }
}

async function onLogoChange(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  if (file.size > 3000000) {
    event.target.value = "";
    return toast.warn("Peringatan", "Ukuran logo maksimal 3MB");
  }
  uploadingCompany.value = true;
  try {
    const formImage = new FormData();
    formImage.append("vendorLogo", file);
    const res = await ApiService.post("isp/profile/update_logo", formImage);
    if (res.data.success) {
      toast.success("Berhasil", "Logo perusahaan berhasil diperbarui");
      await auth.checkAuth();
      loadForm();
    } else {
      toast.error("Gagal", res.data.message);
    }
  } catch (error) {
    toast.error("Gagal", error?.response?.data?.message || "Terjadi kesalahan");
  } finally {
    uploadingCompany.value = false;
    event.target.value = "";
  }
}
</script>

<template>
  <div class="p-4">
    <div class="mb-4">
      <h1 class="text-lg font-bold text-gray-900 dark:text-white">Profil</h1>
      <p class="text-xs text-gray-500 dark:text-[#8e8e8e] mt-0.5">Kelola profil dan data akun Anda</p>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <!-- Data Pribadi -->
      <div class="bg-white dark:bg-[#151515] rounded-xl border border-gray-100 dark:border-slate-800">
        <div class="flex items-center gap-3 p-4 border-b border-gray-100 dark:border-slate-800">
          <div class="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
            <AppIcon name="user" size="18" class="text-primary" />
          </div>
          <div class="min-w-0">
            <h3 class="text-sm font-semibold text-gray-900 dark:text-white">Data Pribadi</h3>
            <p class="text-[11px] text-gray-500 dark:text-[#8e8e8e]">Informasi akun personal Anda</p>
          </div>
        </div>

        <form class="p-4 space-y-4" @submit.prevent="savePersonal">
          <div class="space-y-2">
            <label class="block text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">Foto Profil</label>
            <div class="flex flex-col sm:flex-row sm:items-center gap-3">
              <div class="w-16 h-16 rounded-full overflow-hidden bg-primary text-white flex items-center justify-center flex-shrink-0 border-4 border-primary/20">
                <img v-if="personal.imageProfile" :src="personal.imageProfile" alt="Foto Profil" class="w-full h-full object-cover" />
                <span v-else class="text-xl font-semibold">{{ initial(personal.name) }}</span>
              </div>
              <div class="flex-1">
                <input id="updateProfile" type="file" accept=".jpeg,.png,.jpg" class="hidden" @change="onProfileImageChange" />
                <label
                  for="updateProfile"
                  class="inline-flex items-center justify-center gap-1.5 w-full sm:w-auto px-3 py-1.5 text-xs font-medium rounded-md bg-gray-100 dark:bg-[#222] text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-[#333] cursor-pointer transition-colors"
                  :class="uploadingPersonal ? 'opacity-50 pointer-events-none' : ''"
                >
                  <AppIcon :name="uploadingPersonal ? 'loader-2' : 'upload'" size="14" :class="uploadingPersonal ? 'animate-spin' : ''" />
                  <span>{{ uploadingPersonal ? 'Mengunggah...' : 'Ubah Foto' }}</span>
                </label>
                <p class="text-[11px] text-gray-400 dark:text-[#8e8e8e] mt-1.5">JPG, PNG (Maks 3MB)</p>
              </div>
            </div>
          </div>

          <div class="space-y-1.5">
            <label class="block text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">
              Nama Lengkap <span class="text-red-500">*</span>
            </label>
            <WInput v-model="personal.name" fluid placeholder="Masukkan nama lengkap" />
            <p v-if="personalErrors.name" class="text-[11px] text-red-500">{{ personalErrors.name }}</p>
          </div>

          <div class="space-y-1.5">
            <label class="flex items-center gap-1 text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">
              Email
              <AppIcon name="lock" size="12" class="text-gray-400" />
            </label>
            <WInput v-model="personal.email" fluid disabled placeholder="Email" />
          </div>

          <div class="pt-3 border-t border-gray-100 dark:border-slate-800">
            <WButton type="submit" :loading="savingPersonal" class="w-full sm:w-auto">Simpan Perubahan</WButton>
          </div>
        </form>
      </div>

      <!-- Data Perusahaan (khusus ISP; mitra mengikuti nama ISP) -->
      <div v-if="isMainAccount && !isMitra" class="bg-white dark:bg-[#151515] rounded-xl border border-gray-100 dark:border-slate-800">
        <div class="flex items-center gap-3 p-4 border-b border-gray-100 dark:border-slate-800">
          <div class="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-500/10 flex items-center justify-center flex-shrink-0">
            <AppIcon name="building-2" size="18" class="text-blue-600 dark:text-blue-400" />
          </div>
          <div class="min-w-0">
            <h3 class="text-sm font-semibold text-gray-900 dark:text-white">Data Perusahaan</h3>
            <p class="text-[11px] text-gray-500 dark:text-[#8e8e8e]">Informasi perusahaan Anda</p>
          </div>
        </div>

        <form class="p-4 space-y-4" @submit.prevent="saveCompany">
          <div class="space-y-2">
            <label class="block text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">Logo Perusahaan</label>
            <div class="flex flex-col sm:flex-row sm:items-center gap-3">
              <div class="w-16 h-16 rounded-full overflow-hidden bg-blue-600 text-white flex items-center justify-center flex-shrink-0 border-4 border-blue-100 dark:border-blue-500/20">
                <img v-if="company.vendorLogo" :src="company.vendorLogo" alt="Logo Perusahaan" class="w-full h-full object-cover" />
                <span v-else class="text-xl font-semibold">{{ initial(company.name) }}</span>
              </div>
              <div class="flex-1">
                <input id="updateVendorLogo" type="file" accept=".jpeg,.png,.jpg" class="hidden" @change="onLogoChange" />
                <label
                  for="updateVendorLogo"
                  class="inline-flex items-center justify-center gap-1.5 w-full sm:w-auto px-3 py-1.5 text-xs font-medium rounded-md bg-gray-100 dark:bg-[#222] text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-[#333] cursor-pointer transition-colors"
                  :class="uploadingCompany ? 'opacity-50 pointer-events-none' : ''"
                >
                  <AppIcon :name="uploadingCompany ? 'loader-2' : 'upload'" size="14" :class="uploadingCompany ? 'animate-spin' : ''" />
                  <span>{{ uploadingCompany ? 'Mengunggah...' : 'Ubah Logo' }}</span>
                </label>
                <p class="text-[11px] text-gray-400 dark:text-[#8e8e8e] mt-1.5">JPG, PNG (Maks 3MB)</p>
              </div>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3 sm:gap-4">
            <div class="space-y-1.5">
              <label class="block text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">
                Nama Perusahaan <span class="text-red-500">*</span>
              </label>
              <WInput v-model="company.name" fluid placeholder="Masukkan nama perusahaan" />
              <p v-if="companyErrors.name" class="text-[11px] text-red-500">{{ companyErrors.name }}</p>
            </div>

            <div class="space-y-1.5">
              <label class="flex items-center gap-1 text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">
                Slogan
                <span class="relative group inline-flex items-center cursor-help">
                  <AppIcon name="alert-circle" size="12" class="text-gray-400 group-hover:text-primary transition-colors" />
                  <span class="pointer-events-none absolute left-0 bottom-full mb-1.5 w-48 rounded-md bg-gray-900 dark:bg-[#333] text-white text-[10px] leading-snug px-2 py-1 opacity-0 group-hover:opacity-100 transition-opacity z-20 shadow-lg">
                    Ditampilkan di bawah nama perusahaan pada halaman publik.
                  </span>
                </span>
              </label>
              <WInput v-model="company.slogan" fluid placeholder="Contoh: MY BRIDGE" />
            </div>

            <div class="space-y-1.5">
              <label class="block text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">Email Perusahaan</label>
              <WInput v-model="company.email" type="email" fluid placeholder="email@perusahaan.com" />
              <p v-if="companyErrors.email" class="text-[11px] text-red-500">{{ companyErrors.email }}</p>
            </div>

            <div class="space-y-1.5">
              <label class="block text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">Nomor WhatsApp</label>
              <WInput v-model="company.whatsappNo" fluid placeholder="08xxxxxxxxxx" />
              <p v-if="companyErrors.whatsappNo" class="text-[11px] text-red-500">{{ companyErrors.whatsappNo }}</p>
            </div>

          </div>
          
          <div class="space-y-1.5">
            <label class="block text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">Zona Waktu</label>
            <WSelect v-model="company.timeZone" :options="timeZoneOptions" placeholder="Pilih Zona Waktu" :error="!!companyErrors.timeZone" />
            <p v-if="companyErrors.timeZone" class="text-[11px] text-red-500">{{ companyErrors.timeZone }}</p>
          </div>

          <div class="space-y-1.5">
            <label class="block text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">Alamat</label>
            <textarea
              v-model="company.address"
              rows="3"
              placeholder="Masukkan alamat lengkap perusahaan"
              class="w-full rounded-md bg-white dark:bg-[#222] border text-gray-900 dark:text-gray-200 placeholder-gray-400 dark:placeholder-[#878787] px-2 py-1 text-[11px] outline-none focus:border-primary transition-colors resize-none"
              :class="companyErrors.address ? 'border-red-400' : 'border-gray-200 dark:border-[#333]'"
            ></textarea>
            <p v-if="companyErrors.address" class="text-[11px] text-red-500">{{ companyErrors.address }}</p>
          </div>

          <div class="pt-3 border-t border-gray-100 dark:border-slate-800">
            <WButton type="submit" :loading="savingCompany" class="w-full sm:w-auto">Simpan Perubahan</WButton>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>
