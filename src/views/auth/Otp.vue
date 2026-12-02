<script setup>
import { ref, onMounted } from "vue";
import { useRouter } from "vue-router";
import { useToastStore } from '@/stores/toast'
import ApiService from "@/service/ApiService";
import { useBrandingStore } from "@/store/branding";

const router = useRouter();
const toast = useToastStore();
const branding = useBrandingStore();

const otp = ref("");
const loading = ref(false);
const resending = ref(false);
const timer = ref(60);
const canResend = ref(false);

let interval;

function startTimer() {
  timer.value = 60;
  canResend.value = false;
  interval = setInterval(() => {
    timer.value--;
    if (timer.value <= 0) {
      clearInterval(interval);
      canResend.value = true;
    }
  }, 1000);
}

onMounted(() => {
  startTimer();
  checkVerified();
});

async function checkVerified() {
  try {
    const res = await ApiService.query("check_verified");
    if (res.data.success && res.data.redirect) {
      router.push("/dashboard");
    }
  } catch {}
}

async function verifyOtp() {
  if (otp.value.length < 4) {
    toast.add("warn", "Lengkapi", "Masukkan kode OTP", 3000);
    return;
  }
  loading.value = true;
  try {
    const res = await ApiService.post("verify_otp", { valueOtp: otp.value });
    if (res.data.success) {
      if (res.data.accessToken) {
        localStorage.setItem("accessToken", res.data.accessToken);
        ApiService.setHeader();
      }
      toast.add("success", "Berhasil", "Akun berhasil diverifikasi", 3000);
      setTimeout(() => router.push("/dashboard"), 500);
    } else {
      toast.add("error", "Gagal", res.data.message || "Kode OTP salah", 4000);
    }
  } catch {
    toast.add("error", "Error", "Gagal verifikasi", 4000);
  } finally {
    loading.value = false;
  }
}

async function resendOtp() {
  resending.value = true;
  try {
    await ApiService.query("generate_otp");
    toast.add("info", "Terkirim", "Kode OTP baru telah dikirim", 3000);
    startTimer();
  } catch {
    toast.add("error", "Gagal", "Gagal mengirim ulang OTP", 4000);
  } finally {
    resending.value = false;
  }
}
</script>

<template>
  <div class="min-h-screen w-full flex overflow-hidden bg-slate-50 dark:bg-slate-950 font-sans">
    <div class="w-full lg:w-[42%] flex flex-col justify-between p-6 md:p-12 lg:p-16 z-10 bg-white dark:bg-slate-900 border-r border-gray-100 dark:border-slate-800 transition-colors duration-300">

      <div class="flex items-center gap-2.5">
        <img :src="branding.logo || '/img/logo/logo.jpeg'" alt="Logo" class="h-8 w-auto" />
        <div class="min-w-0 leading-none">
          <span class="block font-black text-base text-gray-900 dark:text-white tracking-tight truncate">{{ branding.name }}</span>
          <span class="block text-[9px] font-bold tracking-[0.35em] text-primary uppercase mt-0.5">{{ branding.slogan }}</span>
        </div>
      </div>

      <div class="w-full max-w-md mx-auto my-auto py-8">
        <div class="mb-8">
          <h1 class="text-3xl font-extrabold text-gray-900 dark:text-white tracking-tight mb-2">
            Verifikasi Akun
          </h1>
          <p class="text-sm text-gray-500 dark:text-slate-400">
            Masukkan kode OTP yang telah dikirim ke WhatsApp Anda.
          </p>
        </div>

        <div class="space-y-6">
          <div class="space-y-2">
            <label class="block text-[11px] font-bold text-gray-600 dark:text-slate-300 uppercase tracking-wider">
              Kode OTP
            </label>
            <div class="relative flex items-center">
              <i class="pi pi-shield absolute left-4 text-gray-400 dark:text-slate-500 z-10 text-sm"></i>
              <input
                v-model="otp"
                placeholder="0000"
                maxlength="4"
                class="w-full pl-11 pr-4 py-3 text-lg tracking-[0.5em] text-center font-bold border border-gray-200 dark:border-slate-700 rounded-xl focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all bg-gray-50/50 dark:bg-slate-800/50 dark:text-white"
                @keyup.enter="verifyOtp"
              />
            </div>
          </div>

          <button
            :disabled="loading"
            @click="verifyOtp"
            class="w-full py-3.5 text-sm font-semibold rounded-xl bg-gradient-to-r from-primary to-primary-dark hover:shadow-lg hover:shadow-primary/25 active:scale-[0.98] transition-all duration-200 text-white border-none cursor-pointer flex justify-center items-center gap-2 disabled:opacity-70"
          >
            <i v-if="loading" class="pi pi-spin pi-spinner text-sm"></i>
            <span v-else>Verifikasi</span>
          </button>

          <div class="text-center">
            <p v-if="!canResend" class="text-xs text-gray-400 dark:text-slate-500">
              Kirim ulang dalam <span class="font-bold text-primary">{{ timer }}</span> detik
            </p>
            <button
              v-else
              :disabled="resending"
              @click="resendOtp"
              class="text-xs font-bold text-primary hover:text-primary-dark transition-colors disabled:opacity-50 bg-transparent border-none cursor-pointer"
            >
              {{ resending ? 'Mengirim...' : 'Kirim Ulang OTP' }}
            </button>
          </div>
        </div>

        <div class="text-center mt-8 pt-6 border-t border-gray-100 dark:border-slate-800/50">
          <p class="text-xs text-gray-500 dark:text-slate-400">
            Sudah punya akun?
            <RouterLink to="/login" class="text-primary hover:text-primary-dark font-bold transition-colors">
              Masuk
            </RouterLink>
          </p>
        </div>
      </div>

      <div class="text-xs text-gray-400 dark:text-slate-500">
        &copy; {{ new Date().getFullYear() }} PT. Industri Quality Internasional. All rights reserved.
      </div>
    </div>

    <div class="hidden lg:flex lg:w-[58%] bg-slate-950 relative overflow-hidden flex-col justify-between p-16 select-none animate-fade-in">
      <div class="absolute inset-0 overflow-hidden pointer-events-none">
        <div class="absolute top-[-15%] left-[-15%] w-[600px] h-[600px] rounded-full bg-violet-600/30 blur-[130px] animate-blob-1"></div>
        <div class="absolute bottom-[-15%] right-[-15%] w-[700px] h-[700px] rounded-full bg-indigo-600/20 blur-[140px] animate-blob-2"></div>
        <div class="absolute top-[30%] right-[10%] w-[450px] h-[450px] rounded-full bg-pink-500/15 blur-[110px] animate-blob-3"></div>
        <div class="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0)_0%,rgba(9,15,30,0.6)_100%)]"></div>
      </div>

      <div class="relative z-10">
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 backdrop-blur-md mb-6">
          <span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
          <span class="text-[10px] font-semibold text-slate-300 uppercase tracking-wider">Ekosistem ISP PT. Industri Quality Internasional v1.0</span>
        </div>
        <h2 class="text-4xl lg:text-5xl font-black text-white leading-tight tracking-tight">
          Satu Langkah Lagi<br />
          <span class="text-transparent bg-clip-text bg-gradient-to-r from-violet-400 via-indigo-300 to-pink-400">
            Verifikasi Akun Anda
          </span>
        </h2>
        <p class="text-slate-400 text-sm mt-4 max-w-md leading-relaxed">
          Kami telah mengirimkan kode OTP ke nomor WhatsApp Anda. Masukkan kode tersebut untuk mengaktifkan akun dan mulai mengelola mitra ISP Anda.
        </p>
      </div>

      <div class="relative flex justify-center items-center py-12 z-10 w-full max-w-lg mx-auto">
        <div class="w-full bg-white/[0.03] border border-white/[0.08] backdrop-blur-xl rounded-2xl p-6 shadow-2xl relative animate-float-dashboard">
          <div class="flex items-center justify-between border-b border-white/[0.06] pb-4 mb-4">
            <div class="flex items-center gap-2">
              <span class="w-2.5 h-2.5 rounded-full bg-red-500/60"></span>
              <span class="w-2.5 h-2.5 rounded-full bg-yellow-500/60"></span>
              <span class="w-2.5 h-2.5 rounded-full bg-green-500/60"></span>
              <span class="text-[10px] text-slate-500 font-mono ml-2">isp.industriquality.id/otp</span>
            </div>
            <div class="h-4 w-12 bg-white/10 rounded-full"></div>
          </div>
          <div class="py-6 text-center">
            <div class="w-16 h-16 rounded-2xl bg-violet-500/20 border border-violet-500/30 flex items-center justify-center mx-auto mb-4">
              <i class="pi pi-shield text-2xl text-violet-400"></i>
            </div>
            <h3 class="text-white font-bold text-lg">Cek WhatsApp Anda</h3>
            <p class="text-slate-400 text-xs mt-2 max-w-xs mx-auto">Kode OTP 4 digit telah dikirim. Kode berlaku selama 10 menit.</p>
          </div>
        </div>
      </div>

      <div class="flex justify-between items-center text-xs text-slate-500 border-t border-white/[0.06] pt-4 relative z-10">
        <span>PT. Industri Quality Internasional ISP Hub &copy; 2026</span>
        <div class="flex gap-4">
          <a href="#" class="hover:text-slate-300 transition-colors">Panduan</a>
          <a href="#" class="hover:text-slate-300 transition-colors">Bantuan</a>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
@keyframes float-blob-1 {
  0% { transform: translate(0px, 0px) scale(1); }
  33% { transform: translate(40px, -60px) scale(1.1); }
  66% { transform: translate(-30px, 30px) scale(0.95); }
  100% { transform: translate(0px, 0px) scale(1); }
}
@keyframes float-blob-2 {
  0% { transform: translate(0px, 0px) scale(1); }
  50% { transform: translate(-50px, 50px) scale(1.15); }
  100% { transform: translate(0px, 0px) scale(1); }
}
@keyframes float-blob-3 {
  0% { transform: translate(0px, 0px) scale(1); }
  40% { transform: translate(60px, 30px) scale(0.9); }
  100% { transform: translate(0px, 0px) scale(1); }
}
@keyframes float-dashboard {
  0% { transform: translateY(0px) rotate(0deg); }
  50% { transform: translateY(-8px) rotate(0.5deg); }
  100% { transform: translateY(0px) rotate(0deg); }
}
.animate-blob-1 { animation: float-blob-1 16s infinite ease-in-out; }
.animate-blob-2 { animation: float-blob-2 20s infinite ease-in-out; }
.animate-blob-3 { animation: float-blob-3 14s infinite ease-in-out; }
.animate-float-dashboard { animation: float-dashboard 8s infinite ease-in-out; }
</style>
