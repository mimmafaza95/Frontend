<script setup>
import { ref } from "vue";
import { useRouter } from "vue-router";
import { useAuthStore } from "@/store/auth";
import { useToastStore } from '@/stores/toast'
import { RouterLink } from "vue-router";
import AppIcon from "@/components/AppIcon.vue";
import { useBrandingStore } from "@/store/branding";

const router = useRouter();
const auth = useAuthStore();
const toast = useToastStore();
const branding = useBrandingStore();

const email = ref("");
const password = ref("");
const remember = ref(false);
const loading = ref(false);
const showPassword = ref(false);

async function handleLogin() {
  loading.value = true;
  try {
    const res = await auth.login({ email: email.value, password: password.value, select_by: "login" });
    if (res.success) {
      toast.add("success", "Berhasil", "Selamat datang kembali", 3000);
      const target = res.redirect === "bussiness_form_otp" ? "/auth/otp" : "/dashboard";
      router.push(target);
    } else {
      toast.add("error", "Gagal", res.message || "Email atau password salah", 5000);
    }
  } catch {
    toast.add("error", "Error", "Terjadi kesalahan koneksi", 5000);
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
              <AppIcon name="layers" size="18" color="white" />
            </div>
            <div class="min-w-0 leading-none">
              <span class="block text-base font-black tracking-tighter text-gray-900 truncate">{{ branding.name }}</span>
              <span class="block text-[9px] font-bold tracking-[0.35em] text-primary uppercase mt-0.5">{{ branding.slogan }}</span>
            </div>
          </div>
          <h1 class="text-3xl font-extrabold text-gray-900 tracking-tight mb-2">Selamat datang kembali</h1>
          <p class="text-sm text-gray-500">Masuk ke akun Anda untuk melanjutkan.</p>
        </div>

        <form @submit.prevent="handleLogin" class="space-y-5">
          <div class="space-y-1.5">
            <label class="text-xs font-bold text-gray-500 uppercase tracking-wider">Email</label>
            <input
              v-model="email"
              type="email"
              placeholder="admin@email.com"
              class="w-full px-4 py-3 text-sm border border-gray-200 rounded-xl focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all bg-white"
              required
            />
          </div>

          <div class="space-y-1.5">
            <div class="flex justify-between items-center">
              <label class="text-xs font-bold text-gray-500 uppercase tracking-wider">Password</label>
              <a href="#" class="text-xs font-bold text-primary hover:text-primary-hover transition-colors">Lupa?</a>
            </div>
            <div class="relative">
              <input
                v-model="password"
                :type="showPassword ? 'text' : 'password'"
                placeholder="Masukkan password"
                class="w-full px-4 py-3 pr-12 text-sm border border-gray-200 rounded-xl focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all bg-white"
                required
              />
              <button
                type="button"
                @click="showPassword = !showPassword"
                :aria-label="showPassword ? 'Sembunyikan password' : 'Tampilkan password'"
                class="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors cursor-pointer"
              >
                <AppIcon :name="showPassword ? 'eye-off' : 'eye'" size="16" />
              </button>
            </div>
          </div>

          <div class="flex items-center gap-2.5">
            <input v-model="remember" type="checkbox" id="remember" class="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary/20" />
            <label for="remember" class="text-xs font-medium text-gray-500 cursor-pointer select-none">Ingat saya</label>
          </div>

          <button
            type="submit"
            :disabled="loading"
            class="w-full py-3 text-sm font-bold rounded-xl bg-gray-900 text-white hover:bg-gray-800 transition-all cursor-pointer border-none flex items-center justify-center gap-2 disabled:opacity-70"
          >
            <AppIcon v-if="loading" name="loader-circle" size="14" class="animate-spin" />
            <span v-else>Masuk</span>
          </button>
        </form>

        <div class="text-center mt-8 pt-6 border-t border-gray-100">
          <p class="text-xs text-gray-500">
            Belum punya akun?
            <RouterLink to="/register" class="font-bold text-primary hover:text-primary-hover transition-colors">Daftar</RouterLink>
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
          Satu Platform untuk<br>
          <span class="text-primary-light">Seluruh Mitra ISP Anda</span>
        </h2>
        <p class="text-sm text-slate-400 leading-relaxed mb-10">Kelola mitra, pantau performa, dan optimalkan laporan keuangan bisnis ISP Anda secara tersentralisasi.</p>

        <div class="bg-white/[0.03] border border-white/[0.08] rounded-2xl p-6 text-left">
          <div class="flex items-center gap-2 mb-4">
            <span class="w-2.5 h-2.5 rounded-full bg-red-500/60"></span>
            <span class="w-2.5 h-2.5 rounded-full bg-yellow-500/60"></span>
            <span class="w-2.5 h-2.5 rounded-full bg-green-500/60"></span>
            <span class="text-[10px] text-slate-500 font-mono ml-2">isp.industriquality.id/dashboard</span>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div class="bg-white/[0.02] border border-white/[0.05] rounded-xl p-3.5">
              <p class="text-[9px] text-slate-400 uppercase tracking-wider font-semibold">Pendapatan</p>
              <h4 class="text-base font-bold text-white mt-1">Rp45.280.000</h4>
            </div>
            <div class="bg-white/[0.02] border border-white/[0.05] rounded-xl p-3.5">
              <p class="text-[9px] text-slate-400 uppercase tracking-wider font-semibold">Mitra Aktif</p>
              <h4 class="text-base font-bold text-white mt-1">42 Mitra</h4>
            </div>
          </div>
          <div class="mt-3 space-y-2">
            <div class="flex items-center justify-between bg-white/[0.01] border border-white/[0.04] rounded-lg p-2.5">
              <div class="flex items-center gap-2">
                <div class="w-7 h-7 rounded-full bg-violet-500/20 flex items-center justify-center text-xs font-bold text-violet-300">MB</div>
                <span class="text-[11px] font-semibold text-slate-200">Mitra Berkah Net</span>
              </div>
              <span class="text-[11px] font-bold text-white">Rp8.450.000</span>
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
