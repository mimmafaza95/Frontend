<script setup>
import { ref, onMounted } from "vue";
import { RouterLink } from "vue-router";
import axios from "axios";
import WikuIcon from "@/components/WikuIcon.vue";
import { toInisialName } from "@/service/Helper";

const members = ref([]);
const loading = ref(true);

onMounted(async () => {
  try {
    const res = await axios.get(`${import.meta.env.VITE_APP_BASE_URL}/public/landing/team?landing=1`);
    if (res.data?.success) members.value = res.data.data || [];
  } catch {
    members.value = [];
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <section v-if="!loading && members.length" id="tim" class="py-20 sm:py-24 bg-white">
    <div class="max-w-7xl mx-auto px-4 sm:px-6">
      <div v-reveal class="text-center max-w-2xl mx-auto mb-14">
        <span class="text-xs font-bold tracking-[0.3em] uppercase text-accent">Tim Kami</span>
        <h2 class="text-3xl sm:text-4xl font-extrabold text-navy mt-3">Orang-Orang di Balik Koneksi</h2>
        <p class="text-gray-500 mt-3">Didukung tim profesional yang siap melayani dan menjaga jaringan Anda tetap stabil.</p>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 max-w-5xl mx-auto">
        <div
          v-for="(m, i) in members"
          :key="m.id"
          v-reveal="{ delay: i * 80 }"
          class="text-center bg-gray-50 rounded-2xl border border-gray-100 p-6 sm:p-8 hover:shadow-lg hover:-translate-y-1 transition-all"
        >
          <div class="w-24 h-24 sm:w-28 sm:h-28 mx-auto rounded-full overflow-hidden bg-navy/10 flex items-center justify-center">
            <img v-if="m.photo" :src="m.photo" :alt="m.name" class="w-full h-full object-cover" loading="lazy" />
            <span v-else class="text-xl sm:text-2xl font-extrabold text-navy">{{ toInisialName(m.name) }}</span>
          </div>
          <h3 class="mt-4 text-base sm:text-lg font-bold text-navy">{{ m.name }}</h3>
          <p v-if="m.position" class="text-sm text-gray-500 mt-1">{{ m.position }}</p>
          <div v-if="m.whatsapp || m.socialLink" class="flex items-center justify-center gap-2 mt-3">
            <a
              v-if="m.whatsapp"
              :href="`https://wa.me/${m.whatsapp}`"
              target="_blank"
              rel="noopener"
              class="inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-green-500 hover:bg-green-600 px-3 py-1.5 rounded-lg transition-colors"
            >
              <WikuIcon name="message-circle" size="12" /> WhatsApp
            </a>
            <a
              v-if="m.socialLink"
              :href="m.socialLink"
              target="_blank"
              rel="noopener"
              class="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline"
            >
              <WikuIcon name="link" size="12" /> Profil
            </a>
          </div>
        </div>
      </div>

      <div v-reveal class="text-center mt-10">
        <RouterLink
          to="/tim"
          class="inline-flex items-center gap-2 border-2 border-navy text-navy px-6 py-3 rounded-xl text-sm font-bold hover:bg-navy hover:text-white transition-all"
        >
          Lihat Tim Kami <WikuIcon name="arrow-right" size="15" />
        </RouterLink>
      </div>
    </div>
  </section>
</template>
