<script setup>
import { ref } from "vue";
import { useToastStore } from "@/stores/toast";
import ApiService from "@/service/ApiService";
import WikuIcon from "@/components/WikuIcon.vue";
import WInput from "@/components/ui/WInput.vue";
import WButton from "@/components/ui/WButton.vue";

const toast = useToastStore();

const form = ref({ oldPassword: "", newPassword: "", confirmPassword: "" });
const show = ref({ old: false, new: false, confirm: false });
const errors = ref({ oldPassword: "", newPassword: "", confirmPassword: "" });
const saving = ref(false);

function extractError(payload) {
  const errArray = payload?.error;
  if (Array.isArray(errArray) && errArray.length) {
    const fields = {};
    errArray.forEach((e) => { if (e?.path) fields[e.path] = e.message; });
    return { message: errArray.map((e) => e?.message).filter(Boolean).join(", "), fields };
  }
  return { message: payload?.message || "Terjadi kesalahan", fields: {} };
}

async function submit() {
  errors.value = { oldPassword: "", newPassword: "", confirmPassword: "" };
  if (!form.value.oldPassword) return (errors.value.oldPassword = "Password lama wajib diisi");
  if (!form.value.newPassword) return (errors.value.newPassword = "Password baru wajib diisi");
  if (form.value.newPassword.length < 6) return (errors.value.newPassword = "Password minimal 6 karakter");
  if (form.value.newPassword !== form.value.confirmPassword)
    return (errors.value.confirmPassword = "Konfirmasi password tidak sama");

  saving.value = true;
  try {
    const res = await ApiService.post("isp/settings/reset_password", { ...form.value });
    if (res.data.success) {
      toast.success("Berhasil", res.data.message || "Password berhasil diubah");
      form.value = { oldPassword: "", newPassword: "", confirmPassword: "" };
    } else {
      const { message, fields } = extractError(res.data);
      errors.value = { ...errors.value, ...fields };
      toast.error("Gagal", message, 5000);
    }
  } catch (error) {
    const { message, fields } = extractError(error?.response?.data);
    errors.value = { ...errors.value, ...fields };
    toast.error("Gagal", message, 5000);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="p-4">
    <div class="mb-4">
      <h1 class="text-lg font-bold text-gray-900 dark:text-white">Reset Password</h1>
      <p class="text-xs text-gray-500 dark:text-[#8e8e8e] mt-0.5">Ubah password akun Anda.</p>
    </div>

    <div class="bg-white dark:bg-[#151515] rounded-xl border border-gray-100 dark:border-slate-800">
      <div class="flex items-center gap-3 p-4 border-b border-gray-100 dark:border-slate-800">
        <div class="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
          <WikuIcon name="lock" size="18" class="text-primary" />
        </div>
        <div class="min-w-0">
          <h3 class="text-sm font-semibold text-gray-900 dark:text-white">Ubah Password</h3>
          <p class="text-[11px] text-gray-500 dark:text-[#8e8e8e]">Masukkan password lama lalu password baru Anda.</p>
        </div>
      </div>

      <form class="p-4 space-y-4" @submit.prevent="submit">
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          <div class="space-y-1.5">
            <label class="block text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">Password Lama</label>
            <div class="relative">
              <WInput v-model="form.oldPassword" :type="show.old ? 'text' : 'password'" fluid placeholder="Password lama" class="pr-8" />
              <button type="button" @click="show.old = !show.old" class="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 cursor-pointer border-0 bg-transparent">
                <WikuIcon :name="show.old ? 'eye' : 'eye-off'" size="14" />
              </button>
            </div>
            <p v-if="errors.oldPassword" class="text-[11px] text-red-500">{{ errors.oldPassword }}</p>
          </div>

          <div class="space-y-1.5">
            <label class="block text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">Password Baru</label>
            <div class="relative">
              <WInput v-model="form.newPassword" :type="show.new ? 'text' : 'password'" fluid placeholder="Password baru" class="pr-8" />
              <button type="button" @click="show.new = !show.new" class="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 cursor-pointer border-0 bg-transparent">
                <WikuIcon :name="show.new ? 'eye' : 'eye-off'" size="14" />
              </button>
            </div>
            <p v-if="errors.newPassword" class="text-[11px] text-red-500">{{ errors.newPassword }}</p>
          </div>

          <div class="space-y-1.5">
            <label class="block text-xs font-medium text-gray-700 dark:text-[#a3a3a3]">Konfirmasi Password</label>
            <div class="relative">
              <WInput v-model="form.confirmPassword" :type="show.confirm ? 'text' : 'password'" fluid placeholder="Ulangi password baru" class="pr-8" />
              <button type="button" @click="show.confirm = !show.confirm" class="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 cursor-pointer border-0 bg-transparent">
                <WikuIcon :name="show.confirm ? 'eye' : 'eye-off'" size="14" />
              </button>
            </div>
            <p v-if="errors.confirmPassword" class="text-[11px] text-red-500">{{ errors.confirmPassword }}</p>
          </div>
        </div>

        <div class="pt-3 border-t border-gray-100 dark:border-slate-800">
          <WButton type="submit" :loading="saving">Simpan Password</WButton>
        </div>
      </form>
    </div>
  </div>
</template>
