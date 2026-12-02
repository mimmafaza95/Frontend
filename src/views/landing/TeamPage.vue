<script setup>
import { ref, onMounted } from "vue";
import axios from "axios";
import Navbar from "./Navbar.vue";
import FooterSection from "./FooterSection.vue";
import WikuIcon from "@/components/WikuIcon.vue";
import { toInisialName } from "@/service/Helper";
import { BRAND } from "./brand";

const members = ref([]);
const loading = ref(true);

onMounted(async () => {
  try {
    const res = await axios.get(`${import.meta.env.VITE_APP_BASE_URL}/public/landing/team`);
    if (res.data?.success) members.value = res.data.data || [];
  } catch {
    members.value = [];
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div class="font-sans antialiased bg-white min-h-screen flex flex-col">
    <Navbar />
    <main class="flex-1 pt-28 sm:pt-32 pb-16 sm:pb-24">
      <div class="max-w-7xl mx-auto px-4 sm:px-6">
        <div class="text-center max-w-2xl mx-auto">
          <span class="text-xs font-bold tracking-[0.3em] uppercase text-accent">Tim Kami</span>
          <h1 class="text-3xl sm:text-4xl font-extrabold text-navy mt-3">Orang-Orang di Balik Koneksi</h1>
          <p class="text-gray-500 mt-3">
            Didukung tim profesional yang siap melayani dan menjaga jaringan Anda tetap stabil.
          </p>
        </div>

        <div v-if="loading" class="mt-14 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5 sm:gap-6">
          <div v-for="i in 8" :key="i" class="animate-pulse bg-gray-50 rounded-2xl border border-gray-100 p-5 sm:p-6 text-center">
            <div class="w-20 h-20 sm:w-24 sm:h-24 mx-auto rounded-full bg-gray-200" />
            <div class="h-4 bg-gray-200 rounded w-2/3 mx-auto mt-4" />
            <div class="h-3 bg-gray-200 rounded w-1/2 mx-auto mt-2" />
          </div>
        </div>

        <div v-else-if="!members.length" class="mt-14 text-center text-gray-400 py-16">
          <WikuIcon name="users" size="40" class="mx-auto mb-3" />
          <p class="text-sm">Belum ada data tim yang dipublikasikan.</p>
        </div>

        <div v-else class="mt-14 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5 sm:gap-6">
          <div
            v-for="(m, i) in members"
            :key="m.id"
            v-reveal="{ delay: (i % 8) * 40 }"
            class="text-center bg-gray-50 rounded-2xl border border-gray-100 p-5 sm:p-6 hover:shadow-lg hover:-translate-y-1 transition-all"
          >
            <div class="w-20 h-20 sm:w-24 sm:h-24 mx-auto rounded-full overflow-hidden bg-navy/10 flex items-center justify-center">
              <img v-if="m.photo" :src="m.photo" :alt="m.name" class="w-full h-full object-cover" loading="lazy" />
              <span v-else class="text-lg sm:text-xl font-extrabold text-navy">{{ toInisialName(m.name) }}</span>
            </div>
            <h3 class="mt-3 sm:mt-4 text-sm sm:text-base font-bold text-navy">{{ m.name }}</h3>
            <p v-if="m.position" class="text-xs sm:text-sm text-gray-500 mt-1">{{ m.position }}</p>
            <div v-if="m.whatsapp || m.socialLink" class="flex items-center justify-center gap-2 mt-2.5">
              <a
                v-if="m.whatsapp"
                :href="`https://wa.me/${m.whatsapp}`"
                target="_blank"
                rel="noopener"
                class="inline-flex items-center gap-1 text-[11px] font-semibold text-white bg-green-500 hover:bg-green-600 px-2.5 py-1 rounded-lg transition-colors"
              >
                <WikuIcon name="message-circle" size="11" /> WhatsApp
              </a>
              <a
                v-if="m.socialLink"
                :href="m.socialLink"
                target="_blank"
                rel="noopener"
                class="inline-flex items-center gap-1 text-[11px] font-semibold text-accent hover:underline"
              >
                <WikuIcon name="link" size="11" /> Profil
              </a>
            </div>
          </div>
        </div>
      </div>
    </main>
    <FooterSection />
  </div>
</template>
