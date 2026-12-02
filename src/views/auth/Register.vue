<script setup>
import { ref, computed, watch } from "vue";
import { useRouter } from "vue-router";
import { useToastStore } from '@/stores/toast'
import ApiService from "@/service/ApiService";
import { RouterLink } from "vue-router";
import WikuIcon from "@/components/WikuIcon.vue";
import { useBrandingStore } from "@/store/branding";

const router = useRouter();
const toast = useToastStore();
const branding = useBrandingStore();

const STEP_KEY = "register_step";
const FORM_KEY = "register_form";

function loadPersistedForm() {
  try {
    const saved = JSON.parse(localStorage.getItem(FORM_KEY));
    if (saved && typeof saved === "object") return saved;
  } catch {}
  return {};
}

const step = ref(parseInt(localStorage.getItem(STEP_KEY)) || 1);
const form = ref({
  name: "",
  email: "",
  password: "",
  whatsappNo: "",
  companyName: "",
  address: "",
  packageSlug: "",
  ...loadPersistedForm(),
});

watch([step, form], () => {
  localStorage.setItem(STEP_KEY, step.value);
  localStorage.setItem(FORM_KEY, JSON.stringify(form.value));
}, { deep: true });

const loading = ref(false);
const checking = ref(false);
const packages = ref([]);

const validator = ref({
  name: "",
  email: "",
  password: "",
  whatsappNo: "",
  companyName: "",
  packageSlug: "",
});

function clearErrors() {
  validator.value = { name: "", email: "", password: "", whatsappNo: "", companyName: "", packageSlug: "" };
}

function setFieldError(path, message) {
  if (path in validator.value) validator.value[path] = message;
}

function normalizeWhatsApp(no) {
  if (!no) return "";
  let cleaned = no.replace(/[^0-9]/g, "");
  if (cleaned.startsWith("62")) cleaned = "0" + cleaned.slice(2);
  return cleaned;
}

const formatPrice = (p) => {
  if (!p) return "0";
  return p.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
};

const monthlyPackages = computed(() =>
  packages.value.filter((p) => p.termine === "bulan").sort((a, b) => a.price - b.price)
);

async function loadPackages() {
  try {
    const res = await ApiService.get("isp_package/list");
    if (res.data.success) packages.value = res.data.data || [];
  } catch {
    packages.value = [];
  }
}

loadPackages();

async function nextStep() {
  clearErrors();
  if (step.value === 1) {
    if (!form.value.name) { setFieldError("name", "Nama lengkap wajib diisi"); return; }
    if (!form.value.email) { setFieldError("email", "Email wajib diisi"); return; }
    if (!form.value.password) { setFieldError("password", "Password wajib diisi"); return; }
    if (!form.value.whatsappNo) { setFieldError("whatsappNo", "Nomor WhatsApp wajib diisi"); return; }
    checking.value = true;
    try {
      const res = await ApiService.post("isp/check-register", {
        email: form.value.email,
        whatsappNo: normalizeWhatsApp(form.value.whatsappNo),
      });
      if (!res.data.success) {
        const errorField = res.data.errors?.[0]?.path;
        if (errorField) setFieldError(errorField, res.data.message);
        else toast.add("error", "Gagal", res.data.message || "Data sudah terdaftar", 5000);
        return;
      }
    } catch (e) {
      const data = e.response?.data;
      if (data?.error?.[0]?.path) setFieldError(data.error[0].path, data.error[0].message);
      else toast.add("error", "Error", data?.message || "Gagal memvalidasi data", 5000);
      return;
    } finally {
      checking.value = false;
    }
  }
  if (step.value === 2) {
    if (!form.value.companyName) { setFieldError("companyName", "Nama perusahaan wajib diisi"); return; }
    if (!form.value.packageSlug) { setFieldError("packageSlug", "Pilih paket terlebih dahulu"); return; }
  }
  if (step.value < 3) step.value++;
}

function prevStep() {
  if (step.value > 1) step.value--;
}

function selectPackage(slug) {
  form.value.packageSlug = slug;
}

const selectedPackage = computed(() =>
  packages.value.find((p) => p.slug === form.value.packageSlug)
);

async function submitRegister() {
  loading.value = true;
  try {
    const payload = {
      ...form.value,
      whatsappNo: normalizeWhatsApp(form.value.whatsappNo),
    };
    const res = await ApiService.post("isp/register", payload);
    if (res.data.success) {
      localStorage.removeItem(STEP_KEY);
      localStorage.removeItem(FORM_KEY);
      localStorage.setItem("accessToken", res.data.accessToken);
      localStorage.setItem("userId", res.data.userId);
      ApiService.setHeader();
      toast.add("success", "Berhasil", "Akun berhasil dibuat", 3000);
      setTimeout(() => router.push("/auth/otp"), 500);
    } else {
      toast.add("error", "Gagal", res.data.message || "Terjadi kesalahan", 5000);
    }
  } catch (e) {
    const data = e.response?.data;
    let msg = "Koneksi gagal";
    if (Array.isArray(data?.error) && data.error.length > 0) {
      const err = data.error[0];
      if (err.path) setFieldError(err.path, err.message);
      msg = err.message;
    } else if (data?.error?.message) {
      msg = data.error.message;
    } else if (Array.isArray(data?.errors) && data.errors.length > 0) {
      msg = data.errors[0].message;
    } else if (data?.message) {
      msg = data.message;
    }
    toast.add("error", "Gagal", msg, 5000);
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="min-h-screen flex bg-gray-50">
    <div class="flex-1 flex items-center justify-center px-6 py-12">
      <div class="w-full max-w-sm">
        <div class="mb-10">
          <div class="flex items-center gap-2.5 mb-8">
            <img v-if="branding.logo" :src="branding.logo" alt="Logo" class="w-8 h-8 object-contain rounded-lg" />
            <div v-else class="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
              <WikuIcon name="layers" size="18" color="white" />
            </div>
            <div class="min-w-0 leading-none">
              <span class="block text-base font-black tracking-tighter text-gray-900 truncate">{{ branding.name }}</span>
              <span class="block text-[9px] font-bold tracking-[0.35em] text-primary uppercase mt-0.5">{{ branding.slogan }}</span>
            </div>
          </div>
          <h1 class="text-3xl font-extrabold text-gray-900 tracking-tight mb-2">Buat Akun Baru</h1>
          <p class="text-sm text-gray-500">Daftar untuk mulai mengelola mitra ISP Anda.</p>
        </div>

        <div class="flex items-center gap-2 mb-8">
          <div v-for="s in 3" :key="s" class="flex items-center gap-2 flex-1">
            <div
              class="w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold transition-all duration-300"
              :class="step > s ? 'bg-primary text-white' : step === s ? 'bg-primary text-white ring-4 ring-primary/20' : 'bg-gray-100 text-gray-400'"
            >
              <WikuIcon v-if="step > s" name="check" size="12" />
              <span v-else>{{ s }}</span>
            </div>
            <div v-if="s < 3" class="h-0.5 flex-1 rounded-full transition-all duration-300" :class="step > s ? 'bg-primary' : 'bg-gray-200'"></div>
          </div>
        </div>

        <div v-if="step === 1" class="space-y-4">
          <div class="space-y-1.5">
            <label class="text-xs font-bold text-gray-500 uppercase tracking-wider">Nama Lengkap</label>
            <input v-model="form.name" placeholder="Nama Anda" class="w-full px-4 py-3 text-sm border rounded-xl focus:ring-2 outline-none transition-all bg-white" :class="validator.name ? 'border-red-400 focus:border-red-500 focus:ring-red/20' : 'border-gray-200 focus:border-primary focus:ring-primary/20'" />
            <p v-if="validator.name" class="text-[11px] text-red-500 mt-0.5">{{ validator.name }}</p>
          </div>
          <div class="space-y-1.5">
            <label class="text-xs font-bold text-gray-500 uppercase tracking-wider">Email</label>
            <input v-model="form.email" type="email" placeholder="email@contoh.com" class="w-full px-4 py-3 text-sm border rounded-xl focus:ring-2 outline-none transition-all bg-white" :class="validator.email ? 'border-red-400 focus:border-red-500 focus:ring-red/20' : 'border-gray-200 focus:border-primary focus:ring-primary/20'" />
            <p v-if="validator.email" class="text-[11px] text-red-500 mt-0.5">{{ validator.email }}</p>
          </div>
          <div class="space-y-1.5">
            <label class="text-xs font-bold text-gray-500 uppercase tracking-wider">No. WhatsApp</label>
            <input v-model="form.whatsappNo" placeholder="081234567890" class="w-full px-4 py-3 text-sm border rounded-xl focus:ring-2 outline-none transition-all bg-white" :class="validator.whatsappNo ? 'border-red-400 focus:border-red-500 focus:ring-red/20' : 'border-gray-200 focus:border-primary focus:ring-primary/20'" />
            <p v-if="validator.whatsappNo" class="text-[11px] text-red-500 mt-0.5">{{ validator.whatsappNo }}</p>
          </div>
          <div class="space-y-1.5">
            <label class="text-xs font-bold text-gray-500 uppercase tracking-wider">Password</label>
            <input v-model="form.password" type="password" placeholder="Min. 6 karakter" class="w-full px-4 py-3 text-sm border rounded-xl focus:ring-2 outline-none transition-all bg-white" :class="validator.password ? 'border-red-400 focus:border-red-500 focus:ring-red/20' : 'border-gray-200 focus:border-primary focus:ring-primary/20'" />
            <p v-if="validator.password" class="text-[11px] text-red-500 mt-0.5">{{ validator.password }}</p>
          </div>
          <button :disabled="checking" @click="nextStep" class="w-full py-3 text-sm font-bold rounded-xl bg-gray-900 text-white hover:bg-gray-800 transition-all cursor-pointer border-none flex items-center justify-center gap-2 mt-2 disabled:opacity-70">
            <WikuIcon v-if="checking" name="loader-circle" size="14" class="animate-spin" />
            <span v-else>Lanjutkan</span>
            <WikuIcon v-if="!checking" name="arrow-right" size="14" />
          </button>
        </div>

        <div v-if="step === 2" class="space-y-4">
          <div class="space-y-1.5">
            <label class="text-xs font-bold text-gray-500 uppercase tracking-wider">Nama Perusahaan</label>
            <input v-model="form.companyName" placeholder="Nama ISP Anda" class="w-full px-4 py-3 text-sm border rounded-xl focus:ring-2 outline-none transition-all bg-white" :class="validator.companyName ? 'border-red-400 focus:border-red-500 focus:ring-red/20' : 'border-gray-200 focus:border-primary focus:ring-primary/20'" />
            <p v-if="validator.companyName" class="text-[11px] text-red-500 mt-0.5">{{ validator.companyName }}</p>
          </div>
          <div class="space-y-1.5">
            <label class="text-xs font-bold text-gray-500 uppercase tracking-wider">Alamat</label>
            <input v-model="form.address" placeholder="Alamat kantor ISP" class="w-full px-4 py-3 text-sm border border-gray-200 rounded-xl focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all bg-white" />
          </div>

          <div class="space-y-2.5">
            <label class="text-xs font-bold text-gray-500 uppercase tracking-wider">Pilih Paket</label>
            <p v-if="validator.packageSlug" class="text-[11px] text-red-500">{{ validator.packageSlug }}</p>
            <div class="grid grid-cols-2 gap-2.5">
              <button
                v-for="pkg in monthlyPackages"
                :key="pkg.slug"
                type="button"
                @click="selectPackage(pkg.slug)"
                class="relative text-left p-3 rounded-xl border-2 transition-all duration-200 cursor-pointer"
                :class="form.packageSlug === pkg.slug
                  ? 'border-primary bg-primary/5'
                  : 'border-gray-100 bg-white hover:border-gray-200'"
              >
                <div v-if="pkg.price === 0" class="text-sm font-extrabold text-gray-900">Gratis</div>
                <div v-else>
                  <span class="text-[10px] font-bold text-gray-500">Rp</span>
                  <span class="text-sm font-extrabold text-gray-900">{{ formatPrice(pkg.price) }}</span>
                  <span class="text-[9px] text-gray-400">/bln</span>
                </div>
                <div class="text-[10px] text-gray-500 mt-0.5">{{ pkg.name }}</div>
                <div v-if="form.packageSlug === pkg.slug" class="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                  <WikuIcon name="check" size="10" color="white" />
                </div>
              </button>
            </div>
          </div>

          <div class="flex gap-2 pt-1">
            <button @click="prevStep" class="py-3 text-sm font-bold rounded-xl flex-1 border border-gray-200 text-gray-700 bg-white hover:bg-gray-50 transition-all cursor-pointer flex items-center justify-center gap-2">
              <WikuIcon name="arrow-left" size="14" />
              Kembali
            </button>
            <button @click="nextStep" class="py-3 text-sm font-bold rounded-xl bg-gray-900 text-white hover:bg-gray-800 transition-all cursor-pointer border-none flex-1 flex items-center justify-center gap-2">
              Lanjutkan
              <WikuIcon name="arrow-right" size="14" />
            </button>
          </div>
        </div>

        <div v-if="step === 3" class="space-y-4">
          <div class="bg-gray-50 border border-gray-100 rounded-xl p-4 space-y-3">
            <div class="flex justify-between items-center text-xs">
              <span class="text-gray-500">Nama</span>
              <span class="font-bold text-gray-900 text-right">{{ form.name }}</span>
            </div>
            <div class="flex justify-between items-center text-xs">
              <span class="text-gray-500">Email</span>
              <span class="font-bold text-gray-900 text-right">{{ form.email }}</span>
            </div>
            <div class="flex justify-between items-center text-xs">
              <span class="text-gray-500">WA</span>
              <span class="font-bold text-gray-900 text-right">{{ form.whatsappNo }}</span>
            </div>
            <div class="flex justify-between items-center text-xs">
              <span class="text-gray-500">Perusahaan</span>
              <span class="font-bold text-gray-900 text-right">{{ form.companyName }}</span>
            </div>
            <div class="border-t border-gray-100 pt-3 flex justify-between items-center text-xs">
              <span class="text-gray-500">Paket</span>
              <span class="font-bold text-primary text-right">
                {{ selectedPackage?.name || '-' }}
                <template v-if="selectedPackage?.price > 0">(Rp{{ formatPrice(selectedPackage.price) }}/bln)</template>
                <template v-else>(Gratis)</template>
              </span>
            </div>
          </div>

          <div class="flex gap-2">
            <button @click="prevStep" class="py-3 text-sm font-bold rounded-xl flex-1 border border-gray-200 text-gray-700 bg-white hover:bg-gray-50 transition-all cursor-pointer flex items-center justify-center gap-2">
              <WikuIcon name="arrow-left" size="14" />
              Kembali
            </button>
            <button :disabled="loading" @click="submitRegister" class="py-3 text-sm font-bold rounded-xl bg-gray-900 text-white hover:bg-gray-800 transition-all cursor-pointer border-none flex-1 flex items-center justify-center gap-2 disabled:opacity-70">
              <WikuIcon v-if="loading" name="loader-circle" size="14" class="animate-spin" />
              <span v-else>Daftar Sekarang</span>
            </button>
          </div>
        </div>

        <div class="text-center mt-8 pt-6 border-t border-gray-100">
          <p class="text-xs text-gray-500">
            Sudah punya akun?
            <RouterLink to="/login" class="font-bold text-primary hover:text-primary-hover transition-colors">Masuk</RouterLink>
          </p>
        </div>
      </div>
    </div>

    <div class="hidden lg:flex flex-1 bg-gray-900 relative overflow-hidden items-center justify-center">
      <div class="absolute inset-0 opacity-[0.03]" style="background-image: radial-gradient(#fff 1px, transparent 1px); background-size: 24px 24px;"></div>
      <div class="relative max-w-md text-center px-12">
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/10 mb-8">
          <span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
          <span class="text-[10px] font-bold text-slate-300 uppercase tracking-wider">Ekosistem ISP PT. Industri Quality Internasional</span>
        </div>
        <h2 class="text-3xl font-black text-white leading-tight mb-4">
          Satu Langkah Lagi Menuju<br>
          <span class="text-primary-light">Manajemen ISP Modern</span>
        </h2>
        <p class="text-sm text-slate-400 leading-relaxed mb-10">Bergabunglah dengan ribuan ISP lain yang sudah menggunakan PT. Industri Quality Internasional untuk mengelola bisnis mereka.</p>

        <div class="grid grid-cols-1 gap-3">
          <div class="flex items-center gap-3 bg-white/[0.03] border border-white/[0.08] rounded-xl p-4 text-left">
            <div class="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center">
              <WikuIcon name="zap" size="18" class="text-primary-light" />
            </div>
            <div>
              <p class="text-xs font-bold text-white">Setup Cepat</p>
              <p class="text-[10px] text-slate-400">Daftar dan mulai dalam 5 menit</p>
            </div>
          </div>
          <div class="flex items-center gap-3 bg-white/[0.03] border border-white/[0.08] rounded-xl p-4 text-left">
            <div class="w-10 h-10 rounded-lg bg-emerald-500/20 flex items-center justify-center">
              <WikuIcon name="shield" size="18" class="text-emerald-400" />
            </div>
            <div>
              <p class="text-xs font-bold text-white">Aman & Terpercaya</p>
              <p class="text-[10px] text-slate-400">Data terenkripsi end-to-end</p>
            </div>
          </div>
          <div class="flex items-center gap-3 bg-white/[0.03] border border-white/[0.08] rounded-xl p-4 text-left">
            <div class="w-10 h-10 rounded-lg bg-violet-500/20 flex items-center justify-center">
              <WikuIcon name="headphones" size="18" class="text-violet-400" />
            </div>
            <div>
              <p class="text-xs font-bold text-white">Support 24/7</p>
              <p class="text-[10px] text-slate-400">Tim support siap membantu Anda</p>
            </div>
          </div>
        </div>

        <div class="flex justify-center gap-6 mt-10 text-xs text-slate-500">
          <a href="#" class="hover:text-slate-300 transition-colors">Panduan</a>
          <a href="#" class="hover:text-slate-300 transition-colors">Bantuan</a>
          <span>&copy; {{ new Date().getFullYear() }}</span>
        </div>
      </div>
    </div>
  </div>
</template>
